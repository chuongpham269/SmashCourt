const vndFormatter = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
  maximumFractionDigits: 0,
})

/** Chữ viết tắt cho avatar: chữ đầu của họ và của tên, ví dụ "Nguyễn Văn An" -> "NA". */
export function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return "?"
  const first = words[0][0]
  const last = words.length > 1 ? words[words.length - 1][0] : ""
  return (first + last).toLocaleUpperCase("vi")
}

/** Định dạng tiền Việt Nam, ví dụ 80000 -> "80.000 ₫". */
export function formatVnd(amount: number): string {
  // Intl chèn khoảng trắng không ngắt (U+00A0) trước ký hiệu ₫; đổi về khoảng trắng thường cho dễ so sánh.
  return vndFormatter.format(amount).replace(/ /g, " ")
}

/**
 * Tên rút gọn để hiện công khai (ví dụ người đánh giá): "Nguyễn Văn An" -> "An N.".
 * Không lộ họ tên đầy đủ của khách cho người lạ.
 */
export function publicDisplayName(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return "Khách"
  if (words.length === 1) return words[0]
  return `${words[words.length - 1]} ${words[0][0].toLocaleUpperCase("vi")}.`
}

const ratingFormatter = new Intl.NumberFormat("vi-VN", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
})

/** Điểm đánh giá 1 chữ số thập phân kiểu Việt Nam: 4.333 -> "4,3". */
export function formatRating(value: number): string {
  return ratingFormatter.format(value)
}
