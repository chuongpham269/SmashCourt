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
