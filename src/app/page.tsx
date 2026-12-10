import { ArrowRight, CalendarCheck, Clock, CreditCard, Radio, Trophy } from "lucide-react"
import Link from "next/link"

import { SportIcon } from "@/components/sport-icon"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { formatVnd } from "@/lib/format"
import { getSportSummaries } from "@/lib/courts"
import { siteConfig } from "@/lib/site"
import { sportByCode } from "@/lib/sports"
import { cn } from "@/lib/utils"

export default function HomePage() {
  return (
    <>
      <Hero />
      <SportsSection />
      <HowItWorks />
      <CtaBand />
    </>
  )
}

function Hero() {
  return (
    <section className="relative overflow-hidden bg-[oklch(0.17_0.03_255)] text-white">
      <div className="absolute inset-0 court-lines opacity-60" aria-hidden />
      <div
        className="absolute -top-40 -right-40 size-[520px] rounded-full bg-primary/30 blur-3xl"
        aria-hidden
      />
      <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 md:py-24 lg:grid-cols-[1.1fr_1fr]">
        <div className="space-y-6">
          <Badge className="bg-highlight/15 text-highlight">
            <Radio className="size-3.5" /> Lịch trống cập nhật theo thời gian thực
          </Badge>
          <h1 className="text-5xl leading-[0.95] font-extrabold uppercase italic sm:text-6xl lg:text-7xl">
            Đặt sân.
            <br />
            Ra sân.
            <br />
            <span className="text-highlight">Chơi hết mình.</span>
          </h1>
          <p className="max-w-md text-lg text-white/75">{siteConfig.description}</p>
          <div className="flex flex-wrap gap-3">
            <Button
              asChild
              size="lg"
              className="h-12 bg-highlight px-6 text-base font-semibold text-highlight-foreground hover:bg-highlight/85"
            >
              <Link href="/dat-san">
                Đặt sân ngay <ArrowRight data-icon="inline-end" />
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="h-12 border-white/25 bg-white/5 px-6 text-base text-white hover:bg-white/15 hover:text-white dark:border-white/25 dark:bg-white/5"
            >
              <Link href="/san">Xem các sân</Link>
            </Button>
          </div>
          <HeroStats />
        </div>
        <AvailabilityPreview />
      </div>
    </section>
  )
}

async function HeroStats() {
  const summaries = await getSportSummaries()
  const totalCourts = summaries.reduce((sum, s) => sum + s.courtCount, 0)
  const sportCount = summaries.filter((s) => s.courtCount > 0).length
  return (
    <dl className="grid max-w-md grid-cols-3 gap-4 pt-4">
      <HeroStat value={String(totalCourts)} label="Sân thi đấu" />
      <HeroStat value={String(sportCount)} label="Môn thể thao" />
      <HeroStat value="15h" label="Mở cửa mỗi ngày" />
    </dl>
  )
}

function HeroStat({ value, label }: { value: string; label: string }) {
  return (
    <div className="border-l-2 border-highlight pl-3">
      <dt className="sr-only">{label}</dt>
      <dd className="font-heading text-3xl font-bold">{value}</dd>
      <dd className="text-xs text-white/60">{label}</dd>
    </div>
  )
}

// Minh họa lưới lịch trống (tĩnh), gợi ý cho tính năng ở bước 7.
const previewSlots = ["17:00", "17:30", "18:00", "18:30", "19:00", "19:30"]
const previewCourts: { name: string; slots: ("free" | "booked" | "selected")[] }[] = [
  { name: "Sân 1", slots: ["booked", "booked", "free", "free", "booked", "booked"] },
  { name: "Sân 2", slots: ["free", "free", "selected", "selected", "free", "booked"] },
  { name: "Sân 3", slots: ["booked", "free", "free", "booked", "booked", "free"] },
  { name: "Sân 4", slots: ["free", "booked", "booked", "free", "free", "free"] },
]

function AvailabilityPreview() {
  return (
    <div
      className="rounded-3xl border border-white/10 bg-white/5 p-5 shadow-2xl backdrop-blur-sm sm:p-6"
      aria-hidden
    >
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <SportIcon sport="cau-long" className="size-5 text-highlight" />
          <span className="font-heading text-xl font-bold uppercase">Cầu lông · Hôm nay</span>
        </div>
        <span className="flex items-center gap-1.5 text-xs text-white/60">
          <span className="size-2 animate-pulse rounded-full bg-highlight" /> Trực tiếp
        </span>
      </div>
      <div className="grid grid-cols-[3.5rem_repeat(6,1fr)] gap-1.5 text-[11px]">
        <span />
        {previewSlots.map((slot) => (
          <span key={slot} className="text-center text-white/50">
            {slot}
          </span>
        ))}
        {previewCourts.map((court) => (
          <div key={court.name} className="contents">
            <span className="self-center font-medium text-white/80">{court.name}</span>
            {court.slots.map((state, i) => (
              <span
                key={i}
                className={cn(
                  "h-9 rounded-md",
                  state === "free" && "border border-white/15 bg-white/5",
                  state === "booked" &&
                    "bg-white/20 bg-[repeating-linear-gradient(135deg,transparent_0_4px,rgb(255_255_255/0.08)_4px_8px)]",
                  state === "selected" && "bg-highlight shadow-[0_0_20px] shadow-highlight/40"
                )}
              />
            ))}
          </div>
        ))}
      </div>
      <div className="mt-5 flex items-center justify-between rounded-2xl bg-white/10 p-4">
        <div>
          <p className="text-xs text-white/60">Sân 2 · 18:00–19:00</p>
          <p className="font-heading text-2xl font-bold">{formatVnd(120000)}</p>
        </div>
        <span className="rounded-lg bg-highlight px-4 py-2 text-sm font-semibold text-highlight-foreground">
          Tiếp tục
        </span>
      </div>
    </div>
  )
}

function SectionHeading({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string
  title: string
  description: string
}) {
  return (
    <div className="mx-auto mb-10 max-w-2xl text-center">
      <p className="mb-2 text-sm font-semibold tracking-widest text-primary uppercase">{eyebrow}</p>
      <h2 className="text-4xl font-bold uppercase italic sm:text-5xl">{title}</h2>
      <p className="mt-3 text-muted-foreground">{description}</p>
    </div>
  )
}

async function SportsSection() {
  const summaries = await getSportSummaries()
  const totalCourts = summaries.reduce((sum, s) => sum + s.courtCount, 0)
  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 md:py-24">
      <SectionHeading
        eyebrow="Chọn môn của bạn"
        title={`${summaries.length} môn, ${totalCourts} sân`}
        description="Giá thay đổi theo khung giờ và ngày trong tuần. Bấm vào môn để xem từng sân."
      />
      <div className="grid gap-5 md:grid-cols-3">
        {summaries.map(({ code, courtCount, priceFrom }) => {
          const sport = sportByCode(code)
          return (
            <Link
              key={sport.slug}
              href={`/san?mon=${sport.slug}`}
              className="group relative flex flex-col overflow-hidden rounded-3xl border bg-card p-6 transition-all hover:-translate-y-1 hover:border-primary/40 hover:shadow-xl"
            >
              <div
                className={cn(
                  "mb-6 grid size-14 place-items-center rounded-2xl",
                  sport.softBgClass,
                  sport.colorClass
                )}
              >
                <SportIcon sport={sport.slug} className="size-8" />
              </div>
              <h3 className="text-3xl font-bold uppercase italic">{sport.name}</h3>
              <p className="mt-2 flex-1 text-sm text-muted-foreground">{sport.description}</p>
              <div className="mt-6 flex items-end justify-between border-t pt-4">
                <div>
                  <p className="text-xs text-muted-foreground">
                    {courtCount} sân{priceFrom !== null && " · từ"}
                  </p>
                  {priceFrom !== null && (
                    <p className="font-heading text-2xl font-bold">
                      {formatVnd(priceFrom)}
                      <span className="text-sm font-medium text-muted-foreground">/giờ</span>
                    </p>
                  )}
                </div>
                <span className="grid size-10 place-items-center rounded-full bg-muted transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                  <ArrowRight className="size-5" />
                </span>
              </div>
            </Link>
          )
        })}
      </div>
    </section>
  )
}

const steps = [
  {
    icon: CalendarCheck,
    title: "Chọn sân và giờ",
    description: "Xem lịch trống trực tiếp, chọn giờ bắt đầu và thời lượng từ 30 phút đến 2 giờ.",
  },
  {
    icon: CreditCard,
    title: "Thanh toán online",
    description: "Thanh toán qua VNPay trong 15 phút để giữ sân. Nhận xác nhận qua email ngay.",
  },
  {
    icon: Trophy,
    title: "Ra sân và chơi",
    description: "Đến đúng giờ và vào sân. Hủy miễn phí nếu báo trước 24 giờ.",
  },
]

function HowItWorks() {
  return (
    <section className="border-y bg-muted/40">
      <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 md:py-24">
        <SectionHeading
          eyebrow="Đơn giản, nhanh gọn"
          title="Cách đặt sân"
          description="Không cần gọi điện, không cần chờ xác nhận."
        />
        <ol className="grid gap-5 md:grid-cols-3">
          {steps.map((step, index) => (
            <li key={step.title} className="relative rounded-3xl border bg-card p-6">
              <span className="absolute top-4 right-6 font-heading text-6xl font-extrabold text-muted italic">
                {index + 1}
              </span>
              <step.icon className="relative size-8 text-primary" />
              <h3 className="relative mt-5 text-2xl font-bold uppercase italic">{step.title}</h3>
              <p className="relative mt-2 text-sm text-muted-foreground">{step.description}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

function CtaBand() {
  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 md:py-24">
      <div className="relative overflow-hidden rounded-3xl bg-primary px-6 py-12 text-primary-foreground sm:px-12">
        <div className="absolute inset-0 court-lines" aria-hidden />
        <div className="relative flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
          <div>
            <h2 className="text-4xl font-bold uppercase italic sm:text-5xl">Sân đang chờ bạn</h2>
            <p className="mt-2 flex items-center gap-2 opacity-85">
              <Clock className="size-4" /> Mở cửa {siteConfig.openingHours} mỗi ngày, đặt trước tối
              đa 7 ngày.
            </p>
          </div>
          <Button
            asChild
            size="lg"
            className="h-12 bg-highlight px-6 text-base font-semibold text-highlight-foreground hover:bg-highlight/85"
          >
            <Link href="/dat-san">
              Xem lịch trống <ArrowRight data-icon="inline-end" />
            </Link>
          </Button>
        </div>
      </div>
    </section>
  )
}
