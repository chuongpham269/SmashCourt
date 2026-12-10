import { AlertTriangle, CheckCircle2, Trash2 } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"

import { deletePriceRuleAction } from "@/app/admin/bang-gia/actions"
import { AdminPageHeader } from "@/components/admin/admin-page-header"
import { ConfirmActionButton } from "@/components/admin/confirm-action-button"
import { DAY_TYPE_LABELS, PriceRuleDialog } from "@/components/admin/price-rule-dialog"
import { Button } from "@/components/ui/button"
import { listAdminCourts } from "@/lib/admin-courts"
import { listPriceRules } from "@/lib/admin-prices"
import { formatVnd } from "@/lib/format"
import { analyzeDayRules, formatRange } from "@/lib/price-rule-analysis"
import { requireAdmin } from "@/lib/session"
import { sportBySlug, sports } from "@/lib/sports"
import { formatMinuteOfDay } from "@/lib/time"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "Bảng giá" }

const DAY_TYPES = ["WEEKDAY", "WEEKEND", "HOLIDAY"] as const
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)

export default function AdminPricesPage({ searchParams }: PageProps<"/admin/bang-gia">) {
  return (
    <>
      <AdminPageHeader
        title="Bảng giá"
        description="Giá chung áp dụng cho mọi sân của môn. Giá riêng của sân được ưu tiên trong khung giờ của nó, giờ còn lại dùng giá chung."
      />
      <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-muted" />}>
        <PriceTable searchParams={searchParams} />
      </Suspense>
    </>
  )
}

async function PriceTable({
  searchParams,
}: {
  searchParams: PageProps<"/admin/bang-gia">["searchParams"]
}) {
  await requireAdmin("/admin/bang-gia")
  const params = await searchParams
  const sport = sportBySlug(first(params.mon)) ?? sports[0]
  const [courts, rules] = await Promise.all([
    listAdminCourts().then((all) => all.filter((c) => c.sport === sport.code)),
    listPriceRules(sport.code),
  ])
  const court = courts.find((c) => c.id === first(params.san)) ?? null
  const scopeLabel = court
    ? `Giá riêng của ${court.name} (${sport.name})`
    : `Giá chung của môn ${sport.name}`

  const tabClass = (active: boolean) =>
    cn(
      "rounded-full border px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-colors",
      active ? "border-foreground bg-foreground text-background" : "hover:bg-muted"
    )

  return (
    <div className="space-y-6">
      <nav aria-label="Chọn môn" className="flex flex-wrap gap-2">
        {sports.map((s) => (
          <Link
            key={s.code}
            href={`/admin/bang-gia?mon=${s.slug}`}
            aria-current={s.code === sport.code ? "page" : undefined}
            className={tabClass(s.code === sport.code)}
          >
            {s.name}
          </Link>
        ))}
      </nav>
      <nav aria-label="Chọn phạm vi giá" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        <Link
          href={`/admin/bang-gia?mon=${sport.slug}`}
          aria-current={!court ? "page" : undefined}
          className={tabClass(!court)}
        >
          Giá chung
        </Link>
        {courts.map((c) => {
          const own = rules.filter((r) => r.courtId === c.id).length
          return (
            <Link
              key={c.id}
              href={`/admin/bang-gia?mon=${sport.slug}&san=${c.id}`}
              aria-current={court?.id === c.id ? "page" : undefined}
              className={tabClass(court?.id === c.id)}
            >
              {c.name}
              {own > 0 && <span className="ml-1 opacity-70">({own})</span>}
            </Link>
          )
        })}
      </nav>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">{scopeLabel}</h2>
        <PriceRuleDialog
          ruleId={null}
          sport={sport.code}
          courtId={court?.id ?? null}
          scopeLabel={scopeLabel}
          initial={{ dayType: "WEEKDAY", start: "07:00", end: "22:00", pricePerHour: "" }}
        />
      </div>

      {DAY_TYPES.map((dayType) => {
        const scopeRules = rules.filter(
          (r) => r.dayType === dayType && r.courtId === (court?.id ?? null)
        )
        const general = rules.filter((r) => r.dayType === dayType && r.courtId === null)
        const { overlaps, gaps } = analyzeDayRules({
          scopeRules,
          fallbackRules: court ? general : undefined,
        })
        const overlapIds = new Set(overlaps.flatMap((o) => [o.a, o.b]))
        return (
          <section key={dayType} className="rounded-3xl border bg-card">
            <header className="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-3">
              <h3 className="font-semibold">{DAY_TYPE_LABELS[dayType]}</h3>
              {overlaps.length === 0 && gaps.length === 0 && (
                <span className="flex items-center gap-1 text-xs font-medium text-primary">
                  <CheckCircle2 className="size-4" /> Phủ kín 07:00–22:00
                </span>
              )}
            </header>

            {(overlaps.length > 0 || gaps.length > 0) && (
              <div
                role="status"
                className="space-y-1 border-b bg-amber-500/10 px-5 py-3 text-sm text-amber-800 dark:text-amber-200"
              >
                {overlaps.map((o) => (
                  <p key={`${o.a}-${o.b}`} className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                    Các khung giờ chồng nhau ở {formatRange(o.range)}: không rõ giá nào được áp
                    dụng.
                  </p>
                ))}
                {gaps.length > 0 && (
                  <p className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                    Chưa có giá cho {gaps.map(formatRange).join(", ")}
                    {court ? " (kể cả giá chung)" : ""}: khách không đặt được giờ này.
                  </p>
                )}
              </div>
            )}

            {scopeRules.length === 0 ? (
              <p className="px-5 py-4 text-sm text-muted-foreground">
                {court
                  ? "Chưa có giá riêng, sân dùng giá chung của môn."
                  : "Chưa có khung giá nào."}
              </p>
            ) : (
              <ul className="divide-y">
                {scopeRules.map((rule) => (
                  <li
                    key={rule.id}
                    className={cn(
                      "flex items-center gap-4 px-5 py-3",
                      overlapIds.has(rule.id) && "bg-amber-500/5"
                    )}
                  >
                    <span className="w-32 font-medium tabular-nums">
                      {formatMinuteOfDay(rule.startMinute)}–{formatMinuteOfDay(rule.endMinute)}
                    </span>
                    <span className="flex-1 tabular-nums">{formatVnd(rule.pricePerHour)}/giờ</span>
                    <PriceRuleDialog
                      ruleId={rule.id}
                      sport={sport.code}
                      courtId={rule.courtId}
                      scopeLabel={scopeLabel}
                      initial={{
                        dayType: rule.dayType,
                        start: formatMinuteOfDay(rule.startMinute),
                        end: formatMinuteOfDay(rule.endMinute),
                        pricePerHour: String(rule.pricePerHour),
                      }}
                    />
                    <ConfirmActionButton
                      trigger={
                        <Button
                          size="icon-sm"
                          variant="outline"
                          className="text-destructive"
                          aria-label="Xóa khung giá"
                        >
                          <Trash2 />
                        </Button>
                      }
                      title="Xóa khung giá?"
                      description={
                        <p>
                          {DAY_TYPE_LABELS[rule.dayType]}, {formatMinuteOfDay(rule.startMinute)}–
                          {formatMinuteOfDay(rule.endMinute)}, {formatVnd(rule.pricePerHour)}/giờ.
                          Đơn đã đặt giữ nguyên giá cũ.
                        </p>
                      }
                      confirmLabel="Xóa"
                      action={deletePriceRuleAction.bind(null, rule.id)}
                    />
                  </li>
                ))}
              </ul>
            )}
          </section>
        )
      })}
    </div>
  )
}
