import {
  EmailButton,
  EmailFallbackLink,
  EmailHeading,
  EmailLayout,
  EmailText,
} from "@/emails/email-layout"

type Props = { name: string; url: string }

export function ResetPasswordEmail({ name, url }: Props) {
  return (
    <EmailLayout preview="Đặt lại mật khẩu SmashCourt">
      <EmailHeading>Đặt lại mật khẩu</EmailHeading>
      <EmailText>
        Chào {name}, chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản của bạn. Bấm nút bên
        dưới để đặt mật khẩu mới. Link có hiệu lực trong 1 giờ và chỉ dùng được một lần.
      </EmailText>
      <EmailButton href={url}>Đặt lại mật khẩu</EmailButton>
      <EmailFallbackLink href={url} />
      <EmailText>
        Nếu bạn không yêu cầu, hãy bỏ qua email này; mật khẩu hiện tại vẫn giữ nguyên.
      </EmailText>
    </EmailLayout>
  )
}

export function resetPasswordText({ name, url }: Props): string {
  return `Chào ${name},\n\nBấm link sau để đặt lại mật khẩu SmashCourt (hiệu lực 1 giờ, dùng một lần):\n${url}\n\nNếu bạn không yêu cầu, hãy bỏ qua email này.`
}

export default function Preview() {
  return (
    <ResetPasswordEmail
      name="Nguyễn Văn An"
      url="http://localhost:3000/dat-lai-mat-khau?token=demo"
    />
  )
}
