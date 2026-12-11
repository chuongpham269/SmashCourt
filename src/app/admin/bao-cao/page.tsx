import { FileSpreadsheet, FileText } from "lucide-react"
import type { Metadata } from "next"
import { io } from "next/cache"
import { Suspense } from "react"

import { AdminPageHeader } from "@/components/admin/admin-page-header"
import { BarChart } from "@/components/admin/reports/bar-chart"
import { Heatmap } from "@/components/admin/reports/heatmap"
import { OccupancyBars } from "@/components/admin/reports/occupancy-bars"
import { ReportFilters } from "@/components/admin/reports/report-filters"
import { Button } from "@/components/ui/button"
import { formatVnd } from "@/lib/format"
import { parseReportParams, reportPresets, reportQuery } from "@/lib/report-params"
import { formatHours, formatPercent, fullDate, monthLabel, shortDate } from "@/lib/report-format"
import { getReport } from "@/lib/reports"
import { requireAdmin } from "@/lib/session"
import { sportByCode, sports } from "@/lib/sports"
import { toVnDateKey } from "@/lib/time"

export const metadata: Metadata = { title: "Báo cáo" }

export default function AdminReportPage({ searchParams }: PageProps<"/admin/bao-cao">) {
  return (
    <Suspense fallback={<div className="h-[40rem] animate-pulse rounded-3xl bg-muted" />}>
      <ReportContent searchParams={searchParams} />
    </Suspense>
  )
}

function Panel({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children: React.ReactNode
}) {
  return (
    <section className="space-y-4 rounded-3xl border bg-card p-5">
      <div>
        <h2 className="font-semibold">{title}</h2>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      {children}
    </section>
  )
}

async function ReportContent({
  searchParams,
}: {
  searchParams: PageProps<"/admin/bao-cao">["searchParams"]
}) {
  await requireAdmin("/admin/bao-cao")
  const raw = await searchParams
  await io()
  const today = toVnDateKey(new Date())
  const filter = parseReportParams(raw, today)
  const report = await getReport({ from: filter.from, to: filter.to, sport: filter.sport })
  const query = reportQuery(filter)
  const { summary } = report
  const periodText = `${fullDate(filter.from)} – ${fullDate(filter.to)}${filter.sport ? ` · ${sportByCode(filter.sport).name}` : ""}`

  const tiles = [
    { label: "Doanh thu", value: formatVnd(summary.revenue) },
    { label: "Số đơn", value: summary.bookings.toLocaleString("vi-VN") },
    { label: "Giờ đã đặt", value: formatHours(summary.hours) },
    { label: "Tỉ lệ lấp đầy", value: formatPercent(summary.occupancy) },
    { label: "Số khách", value: summary.customers.toLocaleString("vi-VN") },
  ]
  const dayCount = report.byDay.length

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Báo cáo"
        description={`${periodText}. Chỉ tính đơn đã xác nhận, theo ngày chơi.`}
        actions={
          <>
            <Button asChild variant="outline">
              <a href={`/admin/bao-cao/xuat/excel?${query}`} download>
                <FileSpreadsheet data-icon="inline-start" /> Xuất Excel
              </a>
            </Button>
            <Button asChild variant="outline">
              <a href={`/admin/bao-cao/xuat/pdf?${query}`} download>
                <FileText data-icon="inline-start" /> Xuất PDF
              </a>
            </Button>
          </>
        }
      />

      <ReportFilters
        value={{ from: filter.from, to: filter.to, sportSlug: filter.sportSlug }}
        presets={reportPresets(today)}
        sports={sports.map((s) => ({ slug: s.slug, name: s.name }))}
      />

      <ul className="grid gap-3 sm:grid-cols-3 xl:grid-cols-5">
        {tiles.map((t) => (
          <li key={t.label} className="rounded-3xl border bg-card p-4">
            <p className="text-sm text-muted-foreground">{t.label}</p>
            <p className="font-heading text-2xl font-bold tabular-nums">{t.value}</p>
          </li>
        ))}
      </ul>
      {(summary.refunded > 0 || summary.refundPending > 0) && (
        <p className="text-sm text-muted-foreground">
          Không tính vào doanh thu: đã hoàn {formatVnd(summary.refunded)}, đang chờ hoàn{" "}
          {formatVnd(summary.refundPending)}.
        </p>
      )}

      <Panel title="Doanh thu theo ngày" description="Rê chuột vào cột để xem số liệu.">
        <BarChart
          title="Doanh thu theo ngày"
          labelEvery={Math.max(1, Math.ceil(dayCount / 12))}
          bars={report.byDay.map((d) => ({
            key: d.date,
            label: shortDate(d.date),
            value: d.revenue,
            tooltip: `${fullDate(d.date)}: ${formatVnd(d.revenue)} · ${d.bookings} đơn`,
          }))}
        />
        <details className="text-sm">
          <summary className="cursor-pointer font-medium text-primary">Xem bảng số liệu</summary>
          <div className="mt-2 max-h-80 overflow-auto rounded-2xl border">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-card text-left text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 font-medium">Ngày</th>
                  <th className="px-3 py-2 text-right font-medium">Số đơn</th>
                  <th className="px-3 py-2 text-right font-medium">Giờ</th>
                  <th className="px-3 py-2 text-right font-medium">Doanh thu</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {report.byDay.map((d) => (
                  <tr key={d.date}>
                    <td className="px-3 py-1.5">{fullDate(d.date)}</td>
                    <td className="px-3 py-1.5 text-right tabular-nums">{d.bookings}</td>
                    <td className="px-3 py-1.5 text-right tabular-nums">{d.hours}</td>
                    <td className="px-3 py-1.5 text-right tabular-nums">{formatVnd(d.revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </Panel>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Doanh thu theo tháng">
          <BarChart
            title="Doanh thu theo tháng"
            bars={report.byMonth.map((m) => ({
              key: m.month,
              label: monthLabel(m.month),
              value: m.revenue,
              tooltip: `${monthLabel(m.month)}: ${formatVnd(m.revenue)} · ${m.bookings} đơn`,
            }))}
          />
        </Panel>
        <Panel
          title="Tỉ lệ lấp đầy theo môn"
          description="Giờ đã đặt / giờ mở cửa 07:00–22:00, đã trừ giờ khóa sân."
        >
          <OccupancyBars
            rows={report.sports.map((s) => ({
              key: s.sport,
              label: `${sportByCode(s.sport).name} (${s.courts} sân)`,
              ...s,
            }))}
          />
        </Panel>
      </div>

      <Panel title="Tỉ lệ lấp đầy theo sân" description="Rê chuột vào thanh để xem số giờ.">
        <div className="max-w-3xl">
          <OccupancyBars
            rows={report.courts.map((c) => ({
              key: c.courtId,
              label: filter.sport ? c.courtName : `${c.courtName} · ${sportByCode(c.sport).name}`,
              ...c,
            }))}
          />
        </div>
      </Panel>

      <Panel
        title="Giờ cao điểm"
        description="Tổng số giờ đã đặt theo thứ trong tuần và giờ trong ngày. Màu càng đậm càng đông."
      >
        <Heatmap cells={report.heatmap} />
      </Panel>

      <Panel title="Top 10 khách thân thiết" description="Xếp theo số lượt đặt, rồi tổng chi.">
        {report.topCustomers.length === 0 ? (
          <p className="text-sm text-muted-foreground">Chưa có đơn nào trong kỳ.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[36rem] text-sm">
              <thead className="border-b text-left text-muted-foreground">
                <tr>
                  <th className="py-2 pr-3 font-medium">#</th>
                  <th className="py-2 pr-3 font-medium">Khách</th>
                  <th className="py-2 pr-3 font-medium">Liên hệ</th>
                  <th className="py-2 pr-3 text-right font-medium">Lượt</th>
                  <th className="py-2 pr-3 text-right font-medium">Giờ chơi</th>
                  <th className="py-2 text-right font-medium">Tổng chi</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {report.topCustomers.map((c, i) => (
                  <tr key={c.key}>
                    <td className="py-2 pr-3 text-muted-foreground tabular-nums">{i + 1}</td>
                    <td className="py-2 pr-3 font-medium">
                      {c.name}
                      {c.guest && (
                        <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                          Khách lẻ
                        </span>
                      )}
                    </td>
                    <td className="py-2 pr-3 text-muted-foreground">
                      {[c.email, c.phone].filter(Boolean).join(" · ") || "–"}
                    </td>
                    <td className="py-2 pr-3 text-right tabular-nums">{c.bookings}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">{c.hours}</td>
                    <td className="py-2 text-right font-semibold tabular-nums">
                      {formatVnd(c.spent)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  )
}
