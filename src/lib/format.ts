const vndFormatter = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
  maximumFractionDigits: 0,
})

/** Định dạng tiền Việt Nam, ví dụ 80000 -> "80.000 ₫". */
export function formatVnd(amount: number): string {
  // Intl chèn khoảng trắng không ngắt (U+00A0) trước ký hiệu ₫; đổi về khoảng trắng thường cho dễ so sánh.
  return vndFormatter.format(amount).replace(/ /g, " ")
}
