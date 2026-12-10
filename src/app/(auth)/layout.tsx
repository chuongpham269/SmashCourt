import { CalendarCheck, ShieldCheck, Zap } from "lucide-react"

const perks = [
  { icon: Zap, text: "Xem lịch trống theo thời gian thực" },
  { icon: CalendarCheck, text: "Đặt trước tối đa 7 ngày, chọn giờ theo bước 30 phút" },
  { icon: ShieldCheck, text: "Thanh toán an toàn qua VNPay" },
]

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto grid w-full max-w-6xl flex-1 gap-10 px-4 py-10 sm:px-6 md:py-16 lg:grid-cols-[1fr_1.05fr] lg:items-center">
      <aside className="relative hidden overflow-hidden rounded-3xl bg-[oklch(0.17_0.03_255)] p-10 text-white lg:block">
        <div className="absolute inset-0 court-lines opacity-60" aria-hidden />
        <div
          className="absolute -right-24 -bottom-24 size-80 rounded-full bg-primary/40 blur-3xl"
          aria-hidden
        />
        <div className="relative space-y-6">
          <p className="font-heading text-5xl leading-[0.95] font-extrabold uppercase italic">
            Sẵn sàng
            <br />
            <span className="text-highlight">ra sân?</span>
          </p>
          <ul className="space-y-4">
            {perks.map((perk) => (
              <li key={perk.text} className="flex items-center gap-3 text-white/85">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white/10">
                  <perk.icon className="size-5 text-highlight" />
                </span>
                {perk.text}
              </li>
            ))}
          </ul>
        </div>
      </aside>
      <div className="mx-auto w-full max-w-md">{children}</div>
    </div>
  )
}
