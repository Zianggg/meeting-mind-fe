import type { Person } from "@/lib/data/types"

/**
 * Id giao diện của người đang đăng nhập: adapters.ts đổi id backend của họ
 * thành ME, các phép so `assigneeId === ME` trong giao diện giữ nguyên nghĩa.
 */
export const ME = "my"

/** Thành viên workspace, nạp từ backend (registerPeople trong adapters.ts). */
export const people: Record<string, Person> = {}

export function getPerson(id: string): Person {
  return (
    people[id] ?? {
      id,
      name: id,
      fullName: id,
      tone: "bg-muted text-muted-foreground",
    }
  )
}

/** Chữ cái trên avatar: chữ đầu của tên gọi ("Nguyễn Văn Hoàng" → "H"). */
export function initialOf(person: Person) {
  return (person.shortName ?? person.name.split(/\s+/).at(-1) ?? person.name)[0]
}
