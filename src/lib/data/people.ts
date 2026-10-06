export type AvatarTone =
  | "primary"
  | "ocean"
  | "teal"
  | "deep"
  | "slate"
  | "emerald"
  | "violet"
  | "sky"
  | "amber"
  | "light"

export type Person = {
  id: string
  name: string
  initials: string
  tone: AvatarTone
}

export const people = {
  myHoang: { id: "u-my-hoang", name: "My Hoàng", initials: "MH", tone: "primary" },
  tranNam: { id: "u-tran-nam", name: "Trần Nam", initials: "TN", tone: "teal" },
  leKhanh: { id: "u-le-khanh", name: "Lê Khánh", initials: "LK", tone: "slate" },
  nguyenLan: { id: "u-nguyen-lan", name: "Nguyễn Hoàng Lan", initials: "NL", tone: "ocean" },
  dangTuan: { id: "u-dang-tuan", name: "Đặng Minh Tuấn", initials: "MT", tone: "deep" },
  anNguyen: { id: "u-an-nguyen", name: "An Nguyễn", initials: "AN", tone: "teal" },
  kimHa: { id: "u-kim-ha", name: "Kim Hà", initials: "KH", tone: "light" },
  linhLe: { id: "u-linh-le", name: "Linh Lê", initials: "LL", tone: "light" },
  minhHoang: { id: "u-minh-hoang", name: "Minh Hoàng", initials: "MH", tone: "primary" },
  lanPham: { id: "u-lan-pham", name: "Lan Phạm", initials: "LP", tone: "emerald" },
  namNguyen: { id: "u-nam-nguyen", name: "Nam Nguyen", initials: "NN", tone: "ocean" },
  itTeam: { id: "t-ha-tang-it", name: "Hạ tầng IT", initials: "IT", tone: "deep" },
} satisfies Record<string, Person>

export const currentUser = {
  ...people.myHoang,
  email: "my.hoang@company.com",
  headline: "Product Lead • Pro",
}
