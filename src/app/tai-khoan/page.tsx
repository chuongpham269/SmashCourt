import { CalendarDays, Mail, ShieldCheck } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"

import { ProfileForm } from "@/components/account/profile-form"
import { FormSkeleton } from "@/components/auth/auth-heading"
import { Button } from "@/components/ui/button"
import { requireUser } from "@/lib/session"
import { formatVnDate } from "@/lib/time"

export const metadata: Metadata = { title: "Tài khoản" }

export default function AccountPage() {
  return (
    <section className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 md:py-16">
      <h1 className="mb-8 text-4xl font-bold uppercase italic sm:text-5xl">Tài khoản</h1>
      <Suspense fallback={<FormSkeleton fields={3} />}>
        <AccountContent />
      </Suspense>
    </section>
  )
}

async function AccountContent() {
  const user = await requireUser("/tai-khoan")

  return (
    <div className="grid gap-6 md:grid-cols-[1fr_1.4fr]">
      <div className="space-y-4 rounded-3xl border bg-card p-6">
        <p className="text-2xl font-bold">{user.name}</p>
        <ul className="space-y-2 text-sm text-muted-foreground">
          <li className="flex items-center gap-2">
            <Mail className="size-4" /> {user.email}
          </li>
          <li className="flex items-center gap-2">
            <CalendarDays className="size-4" /> Thành viên từ {formatVnDate(user.createdAt)}
          </li>
          {user.role === "ADMIN" && (
            <li className="flex items-center gap-2 text-primary">
              <ShieldCheck className="size-4" /> Quản trị viên
            </li>
          )}
        </ul>
        <Button asChild variant="outline" className="w-full">
          <Link href="/tai-khoan/don-dat">Lịch sử đặt sân</Link>
        </Button>
      </div>
      <div className="rounded-3xl border bg-card p-6">
        <h2 className="mb-1 text-2xl font-bold uppercase italic">Thông tin cá nhân</h2>
        <p className="mb-6 text-sm text-muted-foreground">
          Email dùng để đăng nhập nên không đổi được.
        </p>
        <ProfileForm defaultValues={{ name: user.name, phone: user.phone ?? "" }} />
      </div>
    </div>
  )
}
