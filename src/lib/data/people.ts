import type { Person } from "@/lib/data/types"

/** Người dùng đang đăng nhập trong bản demo. */
export const ME = "my"

export const people: Record<string, Person> = {
  my: {
    id: "my",
    name: "My",
    fullName: "Hoàng Trà My",
    email: "my@meetingmind.vn",
    tone: "bg-[#DCE7FF] text-[#2E5DCC]",
  },
  nam: {
    id: "nam",
    name: "Nam",
    fullName: "Nguyễn Văn Nam",
    email: "nam@meetingmind.vn",
    tone: "bg-[#D8F2E7] text-[#1D7D59]",
  },
  lan: {
    id: "lan",
    name: "Lan",
    fullName: "Trần Thị Lan",
    email: "lan@meetingmind.vn",
    tone: "bg-[#FDE1E4] text-[#B3363F]",
  },
  hung: {
    id: "hung",
    name: "Hùng",
    fullName: "Phạm Quốc Hùng",
    email: "hung@meetingmind.vn",
    tone: "bg-[#ECE6FF] text-[#5A3FC2]",
  },
  thao: {
    id: "thao",
    name: "Thảo",
    fullName: "Lê Phương Thảo",
    email: "thao@meetingmind.vn",
    tone: "bg-[#FFE9D3] text-[#A0560A]",
  },
  tuan: {
    id: "tuan",
    name: "Tuấn",
    fullName: "Đặng Minh Tuấn",
    email: "tuan@meetingmind.vn",
    tone: "bg-[#DAF0FA] text-[#1A6D90]",
  },
  ha: {
    id: "ha",
    name: "Hà",
    fullName: "Vũ Thu Hà",
    email: "ha@meetingmind.vn",
    tone: "bg-[#FBE1F0] text-[#A12F78]",
  },
  phuc: {
    id: "phuc",
    name: "Phúc",
    fullName: "Đỗ Hồng Phúc",
    email: "phuc@meetingmind.vn",
    tone: "bg-[#E2E8F6] text-[#3A4B77]",
  },
  admin: {
    id: "admin",
    name: "Admin",
    fullName: "Quản trị workspace",
    email: "admin@meetingmind.vn",
    tone: "bg-[#EFEAFF] text-[#6A4FE0]",
  },
  guest: {
    id: "guest",
    name: "Khách mời",
    fullName: "Anh Quang · đối tác",
    email: "quang@doitac.vn",
    tone: "bg-[#ECEEF3] text-[#5B6475]",
  },
  system: {
    id: "system",
    name: "Hệ thống",
    fullName: "Hệ thống",
    tone: "bg-[#ECEEF3] text-[#5B6475]",
  },
}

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

export function initialOf(person: Person) {
  return person.id === "guest" ? "K" : person.name[0]
}
