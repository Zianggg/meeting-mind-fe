import { useEffect, useRef, useState } from "react"

/**
 * Bề rộng hiện tại của một phần tử, cập nhật khi phần tử đổi kích thước.
 * `T` là loại phần tử gắn ref (div, svg…), để ref khớp kiểu với thẻ JSX.
 */
export function useElementWidth<T extends Element>() {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, width] as const
}
