import { CircleCheck, CircleX, Clock } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"

import { Button } from "@/components/ui/button"
import { type VerifyEmailState, verifyEmailToken } from "@/lib/verify-email"

export const metadata: Metadata = { title: "Xác nhận email" }

export default function VerifyEmailPage({ searchParams }: PageProps<"/xac-nhan-email">) {
  return (
    <Suspense
      fallback={<p className="text-center text-muted-foreground">Đang xác nhận email...</p>}
    >
      <VerifyResult searchParams={searchParams} />
    </Suspense>
  )
}

const content: Record<
  VerifyEmailState,
  { icon: typeof CircleCheck; title: string; text: string; ok: boolean }
> = {
  verified: {
    icon: CircleCheck,
    title: "Xác nhận thành công",
    text: "Tài khoản của bạn đã được kích hoạt. Đăng nhập để bắt đầu đặt sân.",
    ok: true,
  },
  already_verified: {
    icon: CircleCheck,
    title: "Email đã được xác nhận",
    text: "Email này đã được xác nhận trước đó. Bạn có thể đăng nhập ngay.",
    ok: true,
  },
  expired: {
    icon: Clock,
    title: "Link đã hết hạn",
    text: "Link xác nhận chỉ có hiệu lực 24 giờ. Hãy đăng nhập, hệ thống sẽ cho phép gửi lại email xác nhận.",
    ok: false,
  },
  invalid: {
    icon: CircleX,
    title: "Link không hợp lệ",
    text: "Link xác nhận không đúng hoặc đã được thay bằng link mới hơn. Hãy dùng link trong email gần nhất.",
    ok: false,
  },
}

async function VerifyResult({
  searchParams,
}: {
  searchParams: PageProps<"/xac-nhan-email">["searchParams"]
}) {
  const { token } = await searchParams
  const state: VerifyEmailState =
    typeof token === "string" && token ? await verifyEmailToken(token) : "invalid"
  const { icon: Icon, title, text, ok } = content[state]

  return (
    <div className="space-y-6 text-center">
      <span
        className={
          ok
            ? "mx-auto grid size-16 place-items-center rounded-2xl bg-accent text-accent-foreground"
            : "mx-auto grid size-16 place-items-center rounded-2xl bg-destructive/10 text-destructive"
        }
      >
        <Icon className="size-8" />
      </span>
      <h1 className="text-4xl font-bold uppercase italic">{title}</h1>
      <p className="text-muted-foreground">{text}</p>
      <Button asChild size="lg" className="h-11 w-full text-base">
        <Link href="/dang-nhap">Đăng nhập</Link>
      </Button>
    </div>
  )
}
