import type { DemoRole } from "@/lib/data/types"
import { demoRoles } from "@/lib/permissions"

/** Cookie lưu vai trò demo đang xem; chưa có backend xác thực thật. */
export const ROLE_COOKIE = "mm_role"

export function parseRole(value: string | undefined): DemoRole | null {
  return value && value in demoRoles ? (value as DemoRole) : null
}

export function writeRoleCookie(role: DemoRole | null) {
  document.cookie = role
    ? `${ROLE_COOKIE}=${role}; path=/; max-age=${60 * 60 * 24 * 30}; samesite=lax`
    : `${ROLE_COOKIE}=; path=/; max-age=0`
}
