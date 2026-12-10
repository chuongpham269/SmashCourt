// Email về đơn đặt sân: đặt thành công, thanh toán thất bại/hết hạn, hủy đơn, đã hoàn tiền.
import { Section, Text } from "@react-email/components"

import {
  brand,
  EmailButton,
  EmailFallbackLink,
  EmailHeading,
  EmailLayout,
  EmailText,
} from "@/emails/email-layout"

export type BookingEmailBooking = {
  code: string
  court: string
  date: string
  time: string
  total: string
}

type Tone = "success" | "warning" | "danger" | "info"

const TONE: Record<Tone, { bg: string; color: string }> = {
  success: { bg: "#e8f5ee", color: brand.green },
  warning: { bg: "#fff6db", color: "#8a5a00" },
  danger: { bg: "#fdecec", color: "#b42318" },
  info: { bg: "#eef2f7", color: brand.text },
}

type BookingEmailProps = {
  preview: string
  name: string
  tone: Tone
  status: string
  heading: string
  paragraphs: string[]
  booking: BookingEmailBooking
  ctaLabel: string
  url: string
}

function BookingEmail({
  preview,
  name,
  tone,
  status,
  heading,
  paragraphs,
  booking,
  ctaLabel,
  url,
}: BookingEmailProps) {
  const rows: [string, string][] = [
    ["Mã đơn", booking.code],
    ["Sân", booking.court],
    ["Ngày", booking.date],
    ["Giờ", booking.time],
    ["Tổng tiền", booking.total],
  ]
  return (
    <EmailLayout preview={preview}>
      <Text
        style={{
          display: "inline-block",
          backgroundColor: TONE[tone].bg,
          color: TONE[tone].color,
          borderRadius: 999,
          fontSize: 12,
          fontWeight: 700,
          letterSpacing: 0.4,
          margin: "0 0 12px",
          padding: "4px 12px",
          textTransform: "uppercase",
        }}
      >
        {status}
      </Text>
      <EmailHeading>{heading}</EmailHeading>
      <EmailText>Chào {name},</EmailText>
      {paragraphs.map((p) => (
        <EmailText key={p}>{p}</EmailText>
      ))}
      <Section
        style={{
          backgroundColor: brand.background,
          border: `1px solid ${brand.border}`,
          borderRadius: 12,
          margin: "16px 0",
          padding: "8px 16px",
        }}
      >
        {rows.map(([label, value]) => (
          <Text key={label} style={{ fontSize: 14, lineHeight: "22px", margin: "6px 0" }}>
            <span style={{ color: brand.muted, display: "inline-block", width: 90 }}>{label}</span>
            <strong style={{ color: brand.text }}>{value}</strong>
          </Text>
        ))}
      </Section>
      <EmailButton href={url}>{ctaLabel}</EmailButton>
      <EmailFallbackLink href={url} />
    </EmailLayout>
  )
}

/** Bản chữ thuần cho mọi email đơn đặt sân. */
function bookingText(p: BookingEmailProps): string {
  const b = p.booking
  return [
    `Chào ${p.name},`,
    "",
    p.heading,
    ...p.paragraphs,
    "",
    `Mã đơn: ${b.code}`,
    `Sân: ${b.court}`,
    `Ngày: ${b.date}`,
    `Giờ: ${b.time}`,
    `Tổng tiền: ${b.total}`,
    "",
    `${p.ctaLabel}: ${p.url}`,
  ].join("\n")
}

type CommonProps = { name: string; booking: BookingEmailBooking; url: string }

export type BookingEmailKind =
  | { kind: "confirmed" }
  | { kind: "payment_failed"; reason?: string }
  | { kind: "expired" }
  | { kind: "cancelled"; by: "customer" | "admin" | "late_payment" }
  | { kind: "refunded" }

/** Dựng nội dung từng loại email đơn đặt sân. */
export function bookingEmailProps(
  input: BookingEmailKind & CommonProps
): BookingEmailProps & { subject: string } {
  const { name, booking, url } = input
  const base = { name, booking, url }
  switch (input.kind) {
    case "confirmed":
      return {
        ...base,
        subject: `Đặt sân thành công ${booking.code}`,
        preview: `${booking.court}, ${booking.time} ${booking.date}`,
        tone: "success",
        status: "Đã xác nhận",
        heading: "Đặt sân thành công!",
        paragraphs: [
          "Thanh toán của bạn đã được ghi nhận và sân đã được giữ cho bạn.",
          "Vui lòng có mặt trước giờ chơi khoảng 10 phút. Bạn có thể hủy đơn miễn phí nếu báo trước ít nhất 24 giờ.",
        ],
        ctaLabel: "Xem đơn đặt sân",
      }
    case "payment_failed":
      return {
        ...base,
        subject: `Thanh toán chưa thành công cho đơn ${booking.code}`,
        preview: "Sân vẫn được giữ trong thời gian giữ chỗ, bạn có thể thanh toán lại.",
        tone: "warning",
        status: "Chưa thanh toán",
        heading: "Thanh toán chưa thành công",
        paragraphs: [
          input.reason
            ? `VNPay báo: ${input.reason}`
            : "Giao dịch qua VNPay không thành công hoặc đã bị hủy.",
          "Sân vẫn được giữ cho bạn đến hết 15 phút giữ chỗ. Bấm nút bên dưới để thanh toán lại.",
        ],
        ctaLabel: "Thanh toán lại",
      }
    case "expired":
      return {
        ...base,
        subject: `Đơn ${booking.code} đã hết hạn giữ chỗ`,
        preview: "Quá 15 phút chưa thanh toán nên sân đã được nhả.",
        tone: "danger",
        status: "Hết hạn giữ chỗ",
        heading: "Đơn đã hết hạn giữ chỗ",
        paragraphs: [
          "Đơn quá 15 phút chưa được thanh toán nên sân đã được nhả cho người khác.",
          "Nếu vẫn muốn chơi, bạn hãy đặt lại; khung giờ có thể vẫn còn trống.",
        ],
        ctaLabel: "Xem đơn và đặt lại",
      }
    case "cancelled":
      return {
        ...base,
        subject: `Đơn ${booking.code} đã hủy`,
        preview: `Sân sẽ hoàn lại ${booking.total} cho bạn.`,
        tone: "info",
        status: "Đã hủy, chờ hoàn tiền",
        heading: "Đơn đặt sân đã hủy",
        paragraphs: [
          input.by === "late_payment"
            ? "Tiền thanh toán về sau khi đơn đã hết hạn giữ chỗ nên sân không còn giữ được cho bạn."
            : input.by === "admin"
              ? "Sân đã hủy đơn đặt của bạn. Xin lỗi vì sự bất tiện này."
              : "Bạn đã hủy đơn đặt sân. Khung giờ đã được nhả cho người khác.",
          `Khoản ${booking.total} sẽ được sân hoàn lại thủ công. Chúng tôi sẽ báo bạn khi hoàn xong.`,
        ],
        ctaLabel: "Xem đơn",
      }
    case "refunded":
      return {
        ...base,
        subject: `Đã hoàn tiền đơn ${booking.code}`,
        preview: `Sân đã hoàn lại ${booking.total} cho bạn.`,
        tone: "success",
        status: "Đã hoàn tiền",
        heading: "Đã hoàn tiền",
        paragraphs: [
          `Sân đã hoàn lại ${booking.total} cho đơn đã hủy của bạn. Tùy ngân hàng, tiền có thể mất vài ngày làm việc để về tài khoản.`,
        ],
        ctaLabel: "Xem đơn",
      }
  }
}

/** Email hoàn chỉnh (React + chữ thuần) để đưa vào sendEmail. */
export function renderBookingEmail(input: BookingEmailKind & CommonProps) {
  const { subject, ...props } = bookingEmailProps(input)
  return { subject, react: <BookingEmail {...props} />, text: bookingText(props) }
}

export default function Preview() {
  return renderBookingEmail({
    kind: "confirmed",
    name: "Nguyễn Văn An",
    url: "http://localhost:3000/tai-khoan/don-dat/SCAB12CD",
    booking: {
      code: "SCAB12CD",
      court: "Sân 2 · Cầu lông",
      date: "Thứ sáu 11/12/2026",
      time: "18:00–19:30",
      total: "180.000 ₫",
    },
  }).react
}
