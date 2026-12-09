describe("SITE_URL (site.ts)", () => {
  const original = process.env.NEXT_PUBLIC_SITE_URL
  afterEach(() => {
    if (original === undefined) delete process.env.NEXT_PUBLIC_SITE_URL
    else process.env.NEXT_PUBLIC_SITE_URL = original
  })

  /** Nạp lại module để đọc biến môi trường mới. */
  const load = async () => {
    jest.resetModules()
    return import("@/lib/site")
  }

  it("bỏ dấu / thừa ở cuối địa chỉ cấu hình qua biến môi trường", async () => {
    process.env.NEXT_PUBLIC_SITE_URL = "https://thu.example.vn///"
    expect((await load()).SITE_URL).toBe("https://thu.example.vn")
  })

  it("không cấu hình thì dùng tên miền mặc định; trang riêng tư không nằm trong trang công khai", async () => {
    delete process.env.NEXT_PUBLIC_SITE_URL
    const site = await load()
    expect(site.SITE_URL).toMatch(/^https:\/\/[^/]+[^/]$/)
    expect(site.PUBLIC_PATHS.some((p) => (site.PRIVATE_PATHS as readonly string[]).includes(p))).toBe(false)
  })
})
