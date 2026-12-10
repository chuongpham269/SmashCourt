// Hằng số quy tắc nghiệp vụ đặt sân. Đặc tả: docs/SPEC.md mục 3.
// Giờ tính bằng "phút trong ngày" theo giờ Việt Nam, ví dụ 07:00 = 420.
// Lưu ý: giờ mở cửa, bước 30 phút và thời lượng cũng được kiểm tra bằng CHECK trong database
// (prisma/migrations/*_init). Đổi ở đây thì phải đổi cả migration.

export const OPEN_MINUTE = 7 * 60
export const CLOSE_MINUTE = 22 * 60
export const SLOT_MINUTES = 30
export const MIN_DURATION_MINUTES = 30
export const MAX_DURATION_MINUTES = 120

/** Đặt trước tối đa bao nhiêu ngày (tính cả hôm nay là ngày 0). */
export const MAX_DAYS_AHEAD = 7
/** Phải đặt trước giờ bắt đầu ít nhất bao nhiêu phút. */
export const MIN_LEAD_MINUTES = 60
/** Số đơn đang hoạt động tối đa của một khách. */
export const MAX_ACTIVE_BOOKINGS = 3
/** Thời gian giữ sân chờ thanh toán. */
export const PAYMENT_HOLD_MINUTES = 15
/** Chỉ được hủy khi còn ít nhất bấy nhiêu giờ trước giờ bắt đầu. */
export const CANCEL_BEFORE_HOURS = 24
