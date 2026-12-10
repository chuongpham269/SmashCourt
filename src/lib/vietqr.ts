// Mã VietQR chuyển khoản (chuẩn EMVCo QR của NAPAS). Hàm thuần, không gọi dịch vụ ngoài: app
// ngân hàng nào hỗ trợ VietQR cũng quét được và tự điền ngân hàng, số tài khoản, số tiền, nội dung.

/** Ngân hàng SePay hỗ trợ ở gói miễn phí, kèm mã BIN của NAPAS. */
export const VIETQR_BANKS = {
  VCB: { bin: "970436", name: "Vietcombank" },
  VIETINBANK: { bin: "970415", name: "VietinBank" },
  BIDV: { bin: "970418", name: "BIDV" },
  MB: { bin: "970422", name: "MB Bank" },
  ACB: { bin: "970416", name: "ACB" },
  VPB: { bin: "970432", name: "VPBank" },
  TPB: { bin: "970423", name: "TPBank" },
  STB: { bin: "970403", name: "Sacombank" },
  MSB: { bin: "970426", name: "MSB" },
  OCB: { bin: "970448", name: "OCB" },
  KLB: { bin: "970452", name: "KienLongBank" },
  SHINHAN: { bin: "970424", name: "Shinhan Bank" },
} as const

export type BankAccount = { bin: string; bankName: string; accountNo: string; accountName: string }

/**
 * Đọc tài khoản nhận tiền từ biến môi trường. VIETQR_BANK nhận mã ngắn (MB, VCB...) hoặc mã BIN
 * 6 số. Thiếu thông tin thì trả null (ẩn cách thanh toán chuyển khoản).
 */
export function bankAccountFromEnv(
  env: Record<string, string | undefined> = process.env
): BankAccount | null {
  const bank = env.VIETQR_BANK?.trim().toUpperCase()
  // Số tài khoản thường chỉ có chữ số, nhưng tài khoản ảo (VA) SePay cấp cho BIDV có cả chữ cái,
  // ví dụ "96247AB123". Chuẩn VietQR cho tối đa 19 ký tự.
  const accountNo = env.VIETQR_ACCOUNT_NO?.trim().toUpperCase()
  const accountName = env.VIETQR_ACCOUNT_NAME?.trim().toUpperCase()
  if (!bank || !accountNo || !accountName || !/^[A-Z0-9]{6,19}$/.test(accountNo)) return null
  const known = (VIETQR_BANKS as Record<string, { bin: string; name: string }>)[bank]
  if (known) return { bin: known.bin, bankName: known.name, accountNo, accountName }
  if (/^\d{6}$/.test(bank)) {
    const byBin = Object.values(VIETQR_BANKS).find((b) => b.bin === bank)
    return { bin: bank, bankName: byBin?.name ?? `Ngân hàng ${bank}`, accountNo, accountName }
  }
  return null
}

/** CRC-16/CCITT-FALSE (đa thức 0x1021, khởi tạo 0xFFFF), 4 ký tự hex in hoa. */
export function crc16(text: string): string {
  let crc = 0xffff
  for (const byte of new TextEncoder().encode(text)) {
    crc ^= byte << 8
    for (let i = 0; i < 8; i++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0")
}

/** Một trường EMV: mã 2 số + độ dài 2 số + giá trị. */
function tlv(id: string, value: string): string {
  if (value.length > 99) throw new Error(`Trường ${id} quá dài`)
  return `${id}${String(value.length).padStart(2, "0")}${value}`
}

/** Nội dung chuyển khoản chỉ giữ chữ không dấu, số, khoảng trắng (an toàn với mọi ngân hàng). */
export function sanitizeTransferContent(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .replace(/[^A-Za-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 50)
}

/** Chuỗi dữ liệu của mã VietQR có sẵn số tiền và nội dung (mã QR động). */
export function buildVietQrPayload(input: {
  bin: string
  accountNo: string
  amount: number
  content: string
}): string {
  if (!Number.isInteger(input.amount) || input.amount <= 0) throw new Error("Số tiền không hợp lệ")
  const beneficiary = tlv("00", input.bin) + tlv("01", input.accountNo)
  const merchant = tlv("00", "A000000727") + tlv("01", beneficiary) + tlv("02", "QRIBFTTA")
  const content = sanitizeTransferContent(input.content)
  const body =
    tlv("00", "01") +
    tlv("01", "12") +
    tlv("38", merchant) +
    tlv("53", "704") +
    tlv("54", String(input.amount)) +
    tlv("58", "VN") +
    (content ? tlv("62", tlv("08", content)) : "") +
    "6304"
  return body + crc16(body)
}
