// Thanh toán chuyển khoản: khách quét mã VietQR (nội dung là mã đơn), SePay theo dõi tài khoản
// ngân hàng nhận tiền và gọi webhook POST /api/payments/sepay/webhook cho mỗi giao dịch.
//
// - Xác thực: header "Authorization: Apikey <SEPAY_WEBHOOK_API_KEY>", so sánh thời gian hằng.
// - Chống trùng: SePay có thể gửi lại cùng giao dịch (thử lại, gửi lại thủ công). Mỗi giao dịch
//   lưu một Payment với txnRef "SEPAY-<id>" (cột UNIQUE), gặp lại thì bỏ qua.
// - Tìm đơn theo mã đơn (SCxxxxxx) trong nội dung chuyển khoản.
// - Đủ tiền: xử lý như VNPay thành công (settlePaidBooking). Thiếu tiền: không xác nhận, báo
//   admin hoàn lại. Không tìm thấy đơn: ghi nhật ký để admin đối soát.
import "server-only"

import { timingSafeEqual } from "node:crypto"

import type { Prisma } from "@/generated/prisma/client"
import { writeAuditLog } from "@/lib/audit"
import { BOOKING_CODE_PREFIX } from "@/lib/booking-code"
import { db } from "@/lib/db"
import { notify, type NotifyEvent } from "@/lib/notify"
import { settlePaidBooking } from "@/lib/payments"

export type SepayTransaction = {
  id: number
  gateway: string
  transactionDate: string
  accountNumber: string
  code: string | null
  content: string
  transferType: "in" | "out"
  transferAmount: number
  referenceCode: string
  description: string
}

/** Kiểm tra header Authorization. Chưa cấu hình khóa thì từ chối mọi request. */
export function isSepayAuthorized(header: string | null, apiKey: string | undefined): boolean {
  if (!apiKey || !header) return false
  const expected = Buffer.from(`Apikey ${apiKey}`)
  const actual = Buffer.from(header.trim())
  return actual.length === expected.length && timingSafeEqual(actual, expected)
}

/** Đọc payload webhook; sai định dạng trả về null. */
export function parseSepayPayload(body: unknown): SepayTransaction | null {
  if (!body || typeof body !== "object") return null
  const b = body as Record<string, unknown>
  const id = Number(b.id)
  const amount = Number(b.transferAmount)
  if (!Number.isSafeInteger(id) || id <= 0) return null
  if (!Number.isSafeInteger(amount) || amount < 0) return null
  if (b.transferType !== "in" && b.transferType !== "out") return null
  const str = (v: unknown) => (typeof v === "string" ? v : "")
  return {
    id,
    gateway: str(b.gateway),
    transactionDate: str(b.transactionDate),
    accountNumber: str(b.accountNumber),
    code: typeof b.code === "string" && b.code ? b.code : null,
    content: str(b.content),
    transferType: b.transferType,
    transferAmount: amount,
    referenceCode: str(b.referenceCode),
    description: str(b.description),
  }
}

const CODE_PATTERN = new RegExp(`${BOOKING_CODE_PREFIX}[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{6}`, "g")

/**
 * Mã đơn trong nội dung chuyển khoản. Ngân hàng có thể thêm chữ trước/sau hoặc bỏ khoảng trắng,
 * nên tìm trong cả `code` (SePay tự tách) và `content`, `description`. Có nhiều mã khác nhau thì
 * không đoán (trả về null để admin đối soát).
 */
export function extractBookingCode(
  tx: Pick<SepayTransaction, "code" | "content" | "description">
): string | null {
  const found = new Set<string>()
  for (const text of [tx.code ?? "", tx.content, tx.description]) {
    for (const match of text.toUpperCase().matchAll(CODE_PATTERN)) found.add(match[0])
  }
  return found.size === 1 ? [...found][0] : null
}

export type SepayOutcome =
  | "ignored_outgoing"
  | "duplicate"
  | "unmatched"
  | "underpaid"
  | "confirmed"
  | "late"
  | "overpaid_duplicate"

const isUniqueViolation = (error: unknown) => {
  const e = error as {
    code?: string
    meta?: { driverAdapterError?: { cause?: { code?: string } } }
  }
  return e?.code === "P2002" || e?.meta?.driverAdapterError?.cause?.code === "23505"
}

/** Xử lý một giao dịch SePay. Lỗi database thì ném ra để route trả 500 (SePay gửi lại sau). */
export async function handleSepayTransaction(
  txn: SepayTransaction,
  raw: unknown,
  now: Date = new Date()
): Promise<SepayOutcome> {
  if (txn.transferType !== "in") return "ignored_outgoing"
  const txnRef = `SEPAY-${txn.id}`
  if (await db.payment.findUnique({ where: { txnRef }, select: { id: true } })) return "duplicate"

  const rawData = raw as Prisma.InputJsonValue
  const code = extractBookingCode(txn)
  const booking = code
    ? await db.booking.findUnique({ where: { code }, select: { id: true } })
    : null

  if (!booking) {
    // Tiền vào nhưng không biết của đơn nào (khách ghi sai nội dung): để admin đối soát.
    // Không có Payment (Payment phải gắn với đơn) nên chống trùng bằng nhật ký.
    const logged = await db.auditLog.findFirst({
      where: {
        action: "payment.unmatched",
        entityType: "sepay_transaction",
        entityId: String(txn.id),
      },
      select: { id: true },
    })
    if (!logged) {
      await writeAuditLog({
        actorId: null,
        action: "payment.unmatched",
        entityType: "sepay_transaction",
        entityId: String(txn.id),
        after: rawData,
      })
      console.warn(`[sepay] giao dịch ${txn.id} (${txn.transferAmount}đ) không khớp đơn nào`)
    }
    return "unmatched"
  }

  const events: NotifyEvent[] = []
  let outcome: SepayOutcome
  try {
    outcome = await db.$transaction(async (tx) => {
      const [locked] = await tx.$queryRaw<{ id: string; status: string; total_price: number }[]>`
        SELECT id, status::text AS status, total_price FROM bookings
        WHERE id = ${booking.id}::uuid FOR UPDATE`
      const enough = txn.transferAmount >= locked.total_price
      const payment = await tx.payment.create({
        data: {
          bookingId: locked.id,
          provider: "SEPAY",
          amount: txn.transferAmount,
          // Tiền đã vào tài khoản dù đủ hay thiếu; thiếu thì đơn không được xác nhận.
          status: "SUCCESS",
          txnRef,
          providerTxnNo: txn.referenceCode || null,
          rawData,
          paidAt: now,
        },
      })
      await writeAuditLog(
        {
          actorId: null,
          action: enough ? "payment.success" : "payment.underpaid",
          entityType: "payment",
          entityId: payment.id,
          after: {
            provider: "SEPAY",
            txnRef,
            amount: txn.transferAmount,
            expected: locked.total_price,
            bank: txn.gateway,
          },
        },
        tx
      )

      if (!enough) {
        // Chuyển thiếu: không xác nhận; đơn chờ thanh toán vẫn hết hạn bình thường. Admin hoàn lại.
        await writeAuditLog(
          {
            actorId: null,
            action: "payment.needs_refund",
            entityType: "booking",
            entityId: locked.id,
            after: {
              bookingStatus: locked.status,
              paymentId: payment.id,
              amount: txn.transferAmount,
              reason: `Chuyển thiếu (cần ${locked.total_price}đ)`,
            },
          },
          tx
        )
        events.push({
          kind: "payment.needs_refund",
          bookingId: locked.id,
          amount: txn.transferAmount,
        })
        if (locked.status === "PENDING_PAYMENT") {
          events.push({
            kind: "payment.failed",
            bookingId: locked.id,
            reason: `Số tiền chuyển khoản (${txn.transferAmount.toLocaleString("vi-VN")}đ) chưa đủ, sân sẽ hoàn lại khoản này.`,
          })
        }
        return "underpaid" as const
      }

      const result = await settlePaidBooking(tx, {
        booking: locked,
        paymentId: payment.id,
        amount: txn.transferAmount,
        reference: txnRef,
        now,
        events,
      })
      return result === "duplicate" ? ("overpaid_duplicate" as const) : result
    })
  } catch (error) {
    // Hai lần gửi cùng giao dịch đến cùng lúc: lần sau vướng UNIQUE txn_ref.
    if (isUniqueViolation(error)) return "duplicate"
    throw error
  }
  await notify(events)
  return outcome
}
