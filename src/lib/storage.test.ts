// @vitest-environment node
import { describe, expect, it } from "vitest"

import { isCourtImagePath, newImagePath, pathOfPublicUrl, publicUrlPrefix } from "./storage"

const courtId = "0196f3c2-8b1e-7c3a-9d4e-1a2b3c4d5e6f"
const env = { NEXT_PUBLIC_SUPABASE_URL: "https://abc.supabase.co/" }

describe("đường dẫn ảnh sân", () => {
  it("đường dẫn mới hợp lệ cho đúng sân đó", () => {
    const path = newImagePath(courtId, "image/webp")
    expect(path).toMatch(/^courts\/0196f3c2-.*\.webp$/)
    expect(isCourtImagePath(courtId, path)).toBe(true)
    expect(isCourtImagePath("0196f3c2-8b1e-7c3a-9d4e-000000000000", path)).toBe(false)
  })

  it("từ chối đường dẫn tự chế", () => {
    expect(isCourtImagePath(courtId, `courts/${courtId}/../x.jpg`)).toBe(false)
    expect(isCourtImagePath(courtId, `courts/${courtId}/abc.gif`)).toBe(false)
    expect(isCourtImagePath(courtId, `other/${courtId}/x.jpg`)).toBe(false)
  })

  it("URL công khai <-> đường dẫn trong bucket", () => {
    expect(publicUrlPrefix(env)).toBe(
      "https://abc.supabase.co/storage/v1/object/public/court-images/"
    )
    expect(
      pathOfPublicUrl(
        "https://abc.supabase.co/storage/v1/object/public/court-images/courts/x/y.jpg",
        env
      )
    ).toBe("courts/x/y.jpg")
    expect(pathOfPublicUrl("https://images.example.com/a.jpg", env)).toBeNull()
    expect(publicUrlPrefix({})).toBeNull()
  })
})
