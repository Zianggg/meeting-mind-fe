import { useCallback, useEffect, useState } from "react"

export type AsyncState<T> = {
  /** null khi chưa nạp xong lần đầu. */
  data: T | null
  error: string | null
  reload: () => void
}

const errorText = (err: unknown) => (err instanceof Error ? err.message : String(err))

/**
 * Nạp dữ liệu khi component mở (và mỗi khi `load` đổi), kèm hàm nạp lại sau thao tác.
 * `load` nên ổn định (hàm module hoặc useCallback), nếu không sẽ nạp lại mỗi lần vẽ.
 */
export function useAsync<T>(load: () => Promise<T>): AsyncState<T> {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const reload = useCallback(() => {
    load()
      .then((d) => {
        setData(d)
        setError(null)
      })
      .catch((err) => setError(errorText(err)))
  }, [load])
  useEffect(() => {
    reload()
  }, [reload])
  return { data, error, reload }
}
