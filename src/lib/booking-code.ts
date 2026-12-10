import { randomInt } from "node:crypto"

// Bỏ các ký tự dễ nhầm khi đọc qua điện thoại: 0/O, 1/I/L.
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"
const CODE_LENGTH = 6
export const BOOKING_CODE_PREFIX = "SC"

/** Mã đơn ngắn để khách đọc/đối chiếu, ví dụ "SC7KQ2M9". Cột code có UNIQUE nên trùng sẽ bị database chặn. */
export function generateBookingCode(): string {
  let code = BOOKING_CODE_PREFIX
  for (let i = 0; i < CODE_LENGTH; i++) {
    code += ALPHABET[randomInt(ALPHABET.length)]
  }
  return code
}

export function isBookingCode(value: string): boolean {
  return new RegExp(`^${BOOKING_CODE_PREFIX}[${ALPHABET}]{${CODE_LENGTH}}$`).test(value)
}
