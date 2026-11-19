import Anthropic from "@anthropic-ai/sdk"

import { ASSISTANT_SYSTEM } from "@/lib/assistant/guide"

/**
 * Trợ lý hướng dẫn sử dụng (chatbot góc phải): POST /assistant/chat.
 *
 * Gọi Claude từ máy chủ Next để key (ANTHROPIC_API_KEY) không lộ ra trình duyệt.
 * Không đặt dưới /api vì /api/* được chuyển tiếp sang API gateway (next.config.ts).
 *
 * Chặn lạm dụng key: chỉ người đã đăng nhập (token kiểm tra qua gateway), mỗi người
 * tối đa RATE_LIMIT câu hỏi trong RATE_WINDOW_MS, câu hỏi và lịch sử bị giới hạn độ dài.
 * Phạm vi trả lời (chỉ cách dùng MeetingMind) do prompt hệ thống quy định (guide.ts).
 *
 * Trả về chữ thuần, chảy dần theo luồng để khung chat hiện chữ ngay khi có.
 */

const API_URL = process.env.MM_API_URL ?? "http://localhost:3000"
const MODEL = process.env.ASSISTANT_MODEL ?? "claude-haiku-5-5"

const MAX_TURNS = 10
const MAX_CHARS = 1000
const RATE_LIMIT = 20
const RATE_WINDOW_MS = 10 * 60 * 1000

type Turn = { role: "user" | "assistant"; content: string }

/** Mốc thời gian các câu hỏi gần đây của từng người (trong bộ nhớ tiến trình). */
const recent = new Map<string, number[]>()

function allow(userId: string, now = Date.now()) {
  const times = (recent.get(userId) ?? []).filter((t) => now - t < RATE_WINDOW_MS)
  if (times.length >= RATE_LIMIT) {
    recent.set(userId, times)
    return false
  }
  times.push(now)
  recent.set(userId, times)
  return true
}

/** Hội thoại hợp lệ: xen kẽ user/assistant, kết thúc bằng câu hỏi của user, mỗi lượt không quá dài. */
function parseTurns(body: unknown): Turn[] | null {
  const messages = (body as { messages?: unknown })?.messages
  if (!Array.isArray(messages) || messages.length === 0) return null
  const turns: Turn[] = []
  for (const m of messages.slice(-MAX_TURNS)) {
    const role = (m as Turn)?.role
    const content = (m as Turn)?.content
    if ((role !== "user" && role !== "assistant") || typeof content !== "string") return null
    const text = content.trim().slice(0, role === "user" ? MAX_CHARS : MAX_CHARS * 3)
    if (!text) return null
    turns.push({ role, content: text })
  }
  // Cắt bớt lịch sử có thể làm lượt đầu là assistant: API cần lượt đầu là user.
  while (turns.length && turns[0].role !== "user") turns.shift()
  if (!turns.length || turns[turns.length - 1].role !== "user") return null
  if (turns.some((t, i) => i > 0 && t.role === turns[i - 1].role)) return null
  return turns
}

/** Người gọi là ai (token MeetingMind còn hiệu lực); không thì null. */
async function currentUser(request: Request): Promise<string | null> {
  const auth = request.headers.get("authorization")
  if (!auth?.startsWith("Bearer ")) return null
  const headers: Record<string, string> = { Authorization: auth, "Accept-Language": "vi" }
  const workspace = request.headers.get("x-workspace-id")
  if (workspace) headers["x-workspace-id"] = workspace
  try {
    const res = await fetch(`${API_URL}/user/me`, { headers, cache: "no-store" })
    if (!res.ok) return null
    const json = await res.json().catch(() => null)
    return json?.success === false ? null : (json?.data?._id ?? null)
  } catch {
    return null
  }
}

const error = (status: number, message: string) => Response.json({ message }, { status })

let client: Anthropic | null = null

export async function POST(request: Request) {
  if (!process.env.ANTHROPIC_API_KEY) return error(503, "Trợ lý chưa được cấu hình trên máy chủ.")

  const userId = await currentUser(request)
  if (!userId) return error(401, "Bạn cần đăng nhập để hỏi trợ lý.")

  const turns = parseTurns(await request.json().catch(() => null))
  if (!turns) return error(400, "Câu hỏi không hợp lệ.")
  if (!allow(userId)) return error(429, "Bạn hỏi hơi nhanh, thử lại sau vài phút nhé.")

  client ??= new Anthropic()
  const stream = client.messages.stream({
    model: MODEL,
    // Câu trả lời hướng dẫn ngắn; phần nghĩ ở effort low cũng tính vào đây.
    max_tokens: 2048,
    output_config: { effort: "low" },
    system: [{ type: "text", text: ASSISTANT_SYSTEM, cache_control: { type: "ephemeral" } }],
    messages: turns,
  })

  const encoder = new TextEncoder()
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      let wrote = false
      try {
        for await (const event of stream) {
          if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
            wrote = true
            controller.enqueue(encoder.encode(event.delta.text))
          }
        }
        const message = await stream.finalMessage()
        if (message.stop_reason === "refusal") {
          controller.enqueue(encoder.encode(wrote ? "" : "Mình chỉ hỗ trợ cách dùng MeetingMind thôi."))
        } else if (message.stop_reason === "max_tokens") {
          controller.enqueue(encoder.encode("…"))
        }
      } catch (err) {
        console.error("Trợ lý lỗi:", err instanceof Anthropic.APIError ? `${err.status} ${err.message}` : err)
        controller.enqueue(
          encoder.encode(`${wrote ? "\n\n" : ""}Trợ lý đang gặp sự cố, bạn thử lại sau ít phút nhé.`)
        )
      } finally {
        controller.close()
      }
    },
    cancel() {
      // Người dùng đóng khung chat giữa chừng: dừng gọi Claude cho đỡ tốn token.
      stream.abort()
    },
  })

  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  })
}
