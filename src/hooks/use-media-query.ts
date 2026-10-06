import * as React from "react"

/**
 * Theo dõi một media query. `serverValue` là giá trị dùng khi render phía server
 * và lúc hydrate, trước khi trình duyệt cho biết kết quả thật.
 */
export function useMediaQuery(query: string, serverValue = false) {
  const subscribe = React.useCallback(
    (onChange: () => void) => {
      const mql = window.matchMedia(query)
      mql.addEventListener("change", onChange)
      return () => mql.removeEventListener("change", onChange)
    },
    [query]
  )

  return React.useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => serverValue
  )
}
