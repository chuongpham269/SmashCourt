export type SportSlug = "cau-long" | "tennis" | "pickleball"

export type SportInfo = {
  slug: SportSlug
  name: string
  description: string
  courtCount: number
  /** Giá thấp nhất mỗi giờ. Dữ liệu tạm, sẽ lấy từ bảng giá ở bước 5. */
  priceFrom: number
  /** Class Tailwind theo màu nhận diện của môn. */
  colorClass: string
  softBgClass: string
}

// Dữ liệu tạm cho trang chủ. Bước 5 sẽ thay bằng dữ liệu thật từ database.
export const sports: SportInfo[] = [
  {
    slug: "cau-long",
    name: "Cầu lông",
    description: "Sân trong nhà, thảm chuyên dụng chống trơn, đèn chống chói.",
    courtCount: 10,
    priceFrom: 80000,
    colorClass: "text-badminton",
    softBgClass: "bg-badminton/12",
  },
  {
    slug: "tennis",
    name: "Tennis",
    description: "Mặt sân cứng tiêu chuẩn thi đấu, hệ thống đèn cho buổi tối.",
    courtCount: 10,
    priceFrom: 200000,
    colorClass: "text-tennis",
    softBgClass: "bg-tennis/15",
  },
  {
    slug: "pickleball",
    name: "Pickleball",
    description: "Môn thể thao hot nhất hiện nay, sân chuẩn, có cho thuê vợt.",
    courtCount: 10,
    priceFrom: 120000,
    colorClass: "text-pickleball",
    softBgClass: "bg-pickleball/12",
  },
]
