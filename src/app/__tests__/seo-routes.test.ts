import robots from "@/app/robots"
import sitemap from "@/app/sitemap"
import { PRIVATE_PATHS, SITE_URL } from "@/lib/site"

describe("sitemap.xml và robots.txt", () => {
  it("sitemap liệt kê trang giới thiệu trước, rồi đăng nhập, đăng ký", () => {
    const entries = sitemap()
    expect(entries.map((e) => e.url)).toEqual([`${SITE_URL}/`, `${SITE_URL}/login`, `${SITE_URL}/register`])
    expect(entries[0].priority).toBe(1)
  })

  it("robots cho phép trang công khai (không lặp), chặn trang trong app", () => {
    const { rules, sitemap: map } = robots()
    const rule = Array.isArray(rules) ? rules[0] : rules
    const allow = rule.allow as string[]
    expect(allow).toEqual(["/", "/login", "/register"])
    expect(new Set(allow).size).toBe(allow.length)
    expect(rule.disallow).toEqual([...PRIVATE_PATHS])
    expect(map).toBe(`${SITE_URL}/sitemap.xml`)
  })
})
