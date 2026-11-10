import type { UiRole } from "@/lib/data/types"
import { roleProfiles } from "@/lib/permissions"

/**
 * Cookie lưu vai trò giao diện (admin/pm/member) tính lúc đăng nhập, để layout
 * phía máy chủ dựng đúng menu ngay lần render đầu. Quyền thật do backend xét.
 */
export const ROLE_COOKIE = "mm_role"

export function parseRole(value: string | undefined): UiRole | null {
  return value && value in roleProfiles ? (value as UiRole) : null
}

export function writeRoleCookie(role: UiRole | null) {
  document.cookie = role
    ? `${ROLE_COOKIE}=${role}; path=/; max-age=${60 * 60 * 24 * 30}; samesite=lax`
    : `${ROLE_COOKIE}=; path=/; max-age=0`
}
