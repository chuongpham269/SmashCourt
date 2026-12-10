// Thông tin hiển thị cố định của từng môn (tên, mô tả, màu). Số sân và giá lấy từ database
// (src/lib/courts.ts).

export type SportSlug = "cau-long" | "tennis" | "pickleball"
export type SportCode = "BADMINTON" | "TENNIS" | "PICKLEBALL"

export type SportInfo = {
  slug: SportSlug
  code: SportCode
  name: string
  description: string
  /** Class Tailwind theo màu nhận diện của môn. */
  colorClass: string
  softBgClass: string
}

export const sports: SportInfo[] = [
  {
    slug: "cau-long",
    code: "BADMINTON",
    name: "Cầu lông",
    description: "Sân trong nhà, thảm chuyên dụng chống trơn, đèn chống chói.",
    colorClass: "text-badminton",
    softBgClass: "bg-badminton/12",
  },
  {
    slug: "tennis",
    code: "TENNIS",
    name: "Tennis",
    description: "Mặt sân cứng tiêu chuẩn thi đấu, hệ thống đèn cho buổi tối.",
    colorClass: "text-tennis",
    softBgClass: "bg-tennis/15",
  },
  {
    slug: "pickleball",
    code: "PICKLEBALL",
    name: "Pickleball",
    description: "Môn thể thao hot nhất hiện nay, sân chuẩn, có cho thuê vợt.",
    colorClass: "text-pickleball",
    softBgClass: "bg-pickleball/12",
  },
]

export function sportByCode(code: SportCode): SportInfo {
  return sports.find((s) => s.code === code)!
}

/** Tìm môn theo slug trên URL (?mon=tennis). Slug lạ trả về undefined. */
export function sportBySlug(slug: string | undefined | null): SportInfo | undefined {
  return sports.find((s) => s.slug === slug)
}
