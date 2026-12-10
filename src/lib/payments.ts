// Thanh toán VNPay (docs/SPEC.md mục 3.3).
//
// - startVnpayPayment: khách bấm "Thanh toán" -> tạo Payment PENDING với txnRef mới (mỗi lần thử
//   lại một txnRef khác) -> trả URL sang VNPay. Đơn đã hết hạn giữ chỗ thì không cho thanh toán.
// - handleVnpayIpn: VNPay gọi máy chủ báo kết quả. ĐÂY là nơi DUY NHẤT cập nhật trạng thái thanh
//   toán. Kiểm tra chữ ký, mã giao dịch, số tiền; xử lý idempotent (nhận trùng trả "02").
// - Trang return (/thanh-toan/ket-qua) chỉ đọc trạng thái từ database, không cập nhật gì.
import "server-only"

import { randomInt } from "node:crypto"

import type { Prisma } from "@/generated/prisma/client"
import { writeAuditLog } from "@/lib/audit"
import { db } from "@/lib/db"
import { notify, type NotifyEvent } from "@/lib/notify"
import {
  buildPaymentUrl,
  IPN_RESPONSES,
  type IpnResponse,
  isVnpSuccess,
  verifySignature,
  VNP_RESPONSE_MESSAGES,
  vnpayConfig,
  type VnpParams,
} from "@/lib/vnpay"

/** Thời gian tối thiểu còn lại của lượt giữ chỗ để còn kịp thanh toán. */
const MIN_REMAINING_MS = 30_000

const TXN_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"

/** vnp_TxnRef: mã đơn + 6 ký tự ngẫu nhiên, ví dụ "SC7KQ2M9X4H2PA". Cột txn_ref có UNIQUE. */
export function newTxnRef(bookingCode: string): string {
  let suffix = ""
  for (let i = 0; i < 6; i++) suffix += TXN_ALPHABET[randomInt(TXN_ALPHABET.length)]
  return `${bookingCode}${suffix}`
}

export type StartPaymentResult =
  | { ok: true; url: string; txnRef: string }
  | { ok: false; code: "not_found" | "not_payable" | "expired" | "config"; message: string }

export async function startVnpayPayment(input: {
  userId: string
  bookingCode: string
  ipAddr: string
  now?: Date
}): Promise<StartPaymentResult> {
  const now = input.now ?? new Date()
  let config
  try {
    config = vnpayConfig()
  } catch (error) {
    console.error("[vnpay]", error instanceof Error ? error.message : error)
    return {
      ok: false,
      code: "config",
      message: "Cổng thanh toán đang bảo trì, vui lòng thử lại sau.",
    }
  }

  const booking = await db.booking.findUnique({ where: { code: input.bookingCode } })
  if (!booking || booking.userId !== input.userId) {
    return { ok: false, code: "not_found", message: "Không tìm thấy đơn đặt sân." }
  }
  if (booking.status !== "PENDING_PAYMENT") {
    return {
      ok: false,
      code: "not_payable",
      message: "Đơn này không còn ở trạng thái chờ thanh toán.",
    }
  }
  if (!booking.expiresAt || booking.expiresAt.getTime() - now.getTime() < MIN_REMAINING_MS) {
    return {
      ok: false,
      code: "expired",
      message: "Đơn đã hết thời gian giữ chỗ, vui lòng đặt lại.",
    }
  }

  const txnRef = newTxnRef(booking.code)
  await db.payment.create({
    data: {
      bookingId: booking.id,
      provider: "VNPAY",
      amount: booking.totalPrice,
      status: "PENDING",
      txnRef,
    },
  })

  const url = buildPaymentUrl(
    {
      txnRef,
      amount: booking.totalPrice,
      orderInfo: `Thanh toan don dat san ${booking.code}`,
      ipAddr: input.ipAddr,
      createdAt: now,
      // VNPay tự từ chối khi quá hạn giữ chỗ.
      expiresAt: booking.expiresAt,
    },
    config
  )
  return { ok: true, url, txnRef }
}

type Tx = Prisma.TransactionClient

/**
 * Tiền của một đơn đã về (VNPay báo thành công, hoặc chuyển khoản đủ số tiền). Gọi trong
 * transaction, sau khi đã khóa dòng đơn (SELECT ... FOR UPDATE).
 * - Đơn đang chờ thanh toán: xác nhận đơn.
 * - Đơn đã hết hạn/thất bại (sân đã nhả): chuyển sang chờ hoàn tiền.
 * - Đơn đã xác nhận bằng giao dịch khác hoặc đã hủy: giữ nguyên, báo admin hoàn khoản thừa.
 */
export async function settlePaidBooking(
  tx: Tx,
  input: {
    booking: { id: string; status: string }
    paymentId: string
    amount: number
    /** Mã giao dịch ghi vào ghi chú hoàn tiền. */
    reference: string
    now: Date
    events: NotifyEvent[]
  }
): Promise<"confirmed" | "late" | "duplicate"> {
  const { booking, paymentId, amount, now, events } = input
  if (booking.status === "PENDING_PAYMENT") {
    // Còn PENDING_PAYMENT nghĩa là sân vẫn đang được giữ cho đơn này (kể cả khi vừa quá hạn
    // vài giây mà cron chưa chạy): xác nhận đơn.
    await tx.booking.update({
      where: { id: booking.id },
      data: { status: "CONFIRMED", expiresAt: null },
    })
    await writeAuditLog(
      {
        actorId: null,
        action: "booking.confirm",
        entityType: "booking",
        entityId: booking.id,
        before: { status: "PENDING_PAYMENT" },
        after: { status: "CONFIRMED", paymentId },
      },
      tx
    )
    events.push({ kind: "booking.confirmed", bookingId: booking.id })
    return "confirmed"
  }

  if (booking.status === "EXPIRED" || booking.status === "PAYMENT_FAILED") {
    // Tiền về sau khi đơn đã hết hạn và sân đã được nhả: đánh dấu để admin hoàn tiền.
    await tx.booking.update({
      where: { id: booking.id },
      data: {
        status: "CANCELLED_REFUND_PENDING",
        cancelledAt: now,
        refundNote: `Tiền về sau khi đơn hết hạn giữ chỗ (giao dịch ${input.reference}). Cần hoàn tiền.`,
      },
    })
    await writeAuditLog(
      {
        actorId: null,
        action: "booking.paid_after_expiry",
        entityType: "booking",
        entityId: booking.id,
        before: { status: booking.status },
        after: { status: "CANCELLED_REFUND_PENDING", paymentId },
      },
      tx
    )
    events.push({ kind: "booking.cancelled", bookingId: booking.id, by: "late_payment" })
    return "late"
  }

  // Đơn đã xác nhận bằng giao dịch khác (khách trả 2 lần) hoặc đã hủy: giữ nguyên đơn,
  // ghi nhật ký để admin hoàn lại khoản tiền thừa.
  await writeAuditLog(
    {
      actorId: null,
      action: "payment.needs_refund",
      entityType: "booking",
      entityId: booking.id,
      after: { bookingStatus: booking.status, paymentId, amount },
    },
    tx
  )
  events.push({ kind: "payment.needs_refund", bookingId: booking.id, amount })
  return "duplicate"
}

/** Xử lý IPN của VNPay. Trả về đúng phản hồi VNPay yêu cầu; không bao giờ ném lỗi. */
export async function handleVnpayIpn(
  params: VnpParams,
  now: Date = new Date()
): Promise<IpnResponse> {
  try {
    const config = vnpayConfig()
    if (!verifySignature(params, config.hashSecret) || params.vnp_TmnCode !== config.tmnCode) {
      return IPN_RESPONSES.invalidSignature
    }

    const txnRef = params.vnp_TxnRef
    const payment = txnRef ? await db.payment.findUnique({ where: { txnRef } }) : null
    if (!payment) return IPN_RESPONSES.orderNotFound

    const amount = Number(params.vnp_Amount)
    if (!Number.isInteger(amount) || amount !== payment.amount * 100) {
      return IPN_RESPONSES.invalidAmount
    }
    if (payment.status !== "PENDING") return IPN_RESPONSES.alreadyConfirmed

    const success = isVnpSuccess(params)
    const rawData = params as Prisma.InputJsonValue

    // Sự kiện cần báo khách/admin; chỉ gửi khi transaction đã commit.
    const events: NotifyEvent[] = []
    const response = await db.$transaction(async (tx) => {
      // Khóa giao dịch và đơn: hai IPN trùng đến cùng lúc chỉ một cái được xử lý.
      const locked = await tx.$queryRaw<{ status: string }[]>`
        SELECT status::text AS status FROM payments WHERE id = ${payment.id}::uuid FOR UPDATE`
      if (locked[0]?.status !== "PENDING") return IPN_RESPONSES.alreadyConfirmed
      const [booking] = await tx.$queryRaw<
        { id: string; status: string; user_id: string | null }[]
      >`
        SELECT id, status::text AS status, user_id FROM bookings
        WHERE id = ${payment.bookingId}::uuid FOR UPDATE`

      await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: success ? "SUCCESS" : "FAILED",
          providerTxnNo: params.vnp_TransactionNo || null,
          rawData,
          paidAt: success ? now : null,
        },
      })
      await writeAuditLog(
        {
          actorId: null,
          action: success ? "payment.success" : "payment.failed",
          entityType: "payment",
          entityId: payment.id,
          before: { status: "PENDING" },
          after: {
            status: success ? "SUCCESS" : "FAILED",
            txnRef: payment.txnRef,
            responseCode: params.vnp_ResponseCode ?? null,
            transactionStatus: params.vnp_TransactionStatus ?? null,
          },
        },
        tx
      )

      // Thanh toán thất bại hoặc khách hủy: đơn vẫn chờ thanh toán, khách có thể thử lại
      // trong thời gian giữ chỗ.
      if (!success) {
        if (booking.status === "PENDING_PAYMENT") {
          const code = params.vnp_ResponseCode
          events.push({
            kind: "payment.failed",
            bookingId: booking.id,
            reason: code ? VNP_RESPONSE_MESSAGES[code] : undefined,
          })
        }
        return IPN_RESPONSES.success
      }

      await settlePaidBooking(tx, {
        booking,
        paymentId: payment.id,
        amount: payment.amount,
        reference: payment.txnRef ?? payment.id,
        now,
        events,
      })
      return IPN_RESPONSES.success
    })
    // notify() không ném lỗi: thông báo hỏng cũng không làm VNPay gửi lại IPN.
    await notify(events)
    return response
  } catch (error) {
    console.error("[vnpay] lỗi xử lý IPN", error)
    return IPN_RESPONSES.unknownError
  }
}

/** Dữ liệu cho trang kết quả: chỉ đọc, chỉ giao dịch của chính khách. */
export async function getPaymentResult(userId: string, txnRef: string) {
  const payment = await db.payment.findUnique({
    where: { txnRef },
    include: {
      booking: {
        select: {
          id: true,
          code: true,
          userId: true,
          status: true,
          expiresAt: true,
          startAt: true,
          endAt: true,
          totalPrice: true,
          court: { select: { name: true, sport: true } },
        },
      },
    },
  })
  if (!payment || payment.booking.userId !== userId) return null
  return payment
}
