import { useMediaQuery } from "@/hooks/use-media-query"

// Dưới 1024px sidebar chuyển thành drawer (đồng bộ với các class lg: trong sidebar.tsx).
const MOBILE_BREAKPOINT = 1024

export function useIsMobile() {
  return useMediaQuery(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`)
}
