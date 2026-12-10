import bcrypt from "bcryptjs"

const BCRYPT_ROUNDS = 10

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS)
}

// Bản băm giả để so sánh khi email không tồn tại: thời gian phản hồi giống như email có thật,
// kẻ xấu không đo thời gian để dò email nào đã đăng ký.
let dummyHash: string | undefined
function getDummyHash(): string {
  dummyHash ??= bcrypt.hashSync("dummy-password-for-timing", BCRYPT_ROUNDS)
  return dummyHash
}

export async function verifyPassword(
  password: string,
  hash: string | null | undefined
): Promise<boolean> {
  const ok = await bcrypt.compare(password, hash ?? getDummyHash())
  return Boolean(hash) && ok
}
