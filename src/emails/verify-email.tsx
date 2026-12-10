import {
  EmailButton,
  EmailFallbackLink,
  EmailHeading,
  EmailLayout,
  EmailText,
} from "@/emails/email-layout"

type Props = { name: string; url: string }

export function VerifyEmail({ name, url }: Props) {
  return (
    <EmailLayout preview="Xác nhận email để bắt đầu đặt sân">
      <EmailHeading>Chào {name}, xác nhận email của bạn</EmailHeading>
      <EmailText>
        Cảm ơn bạn đã đăng ký SmashCourt. Bấm nút bên dưới để xác nhận email và kích hoạt tài khoản.
        Link có hiệu lực trong 24 giờ.
      </EmailText>
      <EmailButton href={url}>Xác nhận email</EmailButton>
      <EmailFallbackLink href={url} />
    </EmailLayout>
  )
}

export function verifyEmailText({ name, url }: Props): string {
  return `Chào ${name},\n\nBấm link sau để xác nhận email và kích hoạt tài khoản SmashCourt (hiệu lực 24 giờ):\n${url}\n\nNếu bạn không đăng ký, hãy bỏ qua email này.`
}

export default function Preview() {
  return <VerifyEmail name="Nguyễn Văn An" url="http://localhost:3000/xac-nhan-email?token=demo" />
}
