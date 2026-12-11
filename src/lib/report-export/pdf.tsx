// Xuất báo cáo ra PDF bằng @react-pdf/renderer. Font Be Vietnam Pro (TTF, có đủ dấu tiếng Việt),
// cùng font với website. Biểu đồ vẽ bằng View (cột ngang), kèm số liệu dạng bảng.
import "server-only"

import path from "node:path"

import { Document, Font, Page, renderToBuffer, StyleSheet, Text, View } from "@react-pdf/renderer"

import { formatVnd } from "@/lib/format"
import type { Report } from "@/lib/reports"
import {
  DOW_LABELS,
  DOW_ORDER,
  formatHours,
  formatPercent,
  fullDate,
  HOURS,
  monthLabel,
} from "@/lib/report-format"
import { sportByCode } from "@/lib/sports"

const FONT_DIR = path.join(process.cwd(), "node_modules/@expo-google-fonts/be-vietnam-pro")
let fontRegistered = false
function registerFont() {
  if (fontRegistered) return
  Font.register({
    family: "BeVietnamPro",
    fonts: [
      { src: path.join(FONT_DIR, "400Regular/BeVietnamPro_400Regular.ttf"), fontWeight: 400 },
      { src: path.join(FONT_DIR, "700Bold/BeVietnamPro_700Bold.ttf"), fontWeight: 700 },
    ],
  })
  // Không ngắt từ tiếng Việt bằng dấu gạch nối.
  Font.registerHyphenationCallback((word) => [word])
  fontRegistered = true
}

const GREEN = "#15803d"
const MUTED = "#6b7280"
const BORDER = "#e5e7eb"

const s = StyleSheet.create({
  page: { fontFamily: "BeVietnamPro", fontSize: 9, padding: 32, color: "#111827" },
  title: { fontSize: 18, fontWeight: 700 },
  subtitle: { color: MUTED, marginTop: 2, marginBottom: 12 },
  h2: { fontSize: 12, fontWeight: 700, marginTop: 14, marginBottom: 6 },
  note: { color: MUTED, fontSize: 8, marginBottom: 4 },
  tiles: { flexDirection: "row", gap: 6 },
  tile: { flex: 1, border: `1 solid ${BORDER}`, borderRadius: 6, padding: 6 },
  tileLabel: { color: MUTED, fontSize: 8 },
  tileValue: { fontSize: 11, fontWeight: 700, marginTop: 2 },
  row: { flexDirection: "row", borderBottom: `0.5 solid ${BORDER}`, paddingVertical: 3 },
  head: { fontWeight: 700, color: MUTED },
  barTrack: { height: 7, backgroundColor: "#f3f4f6", borderRadius: 3, flex: 1 },
  bar: { height: 7, backgroundColor: GREEN, borderRadius: 3 },
  footer: {
    position: "absolute",
    bottom: 16,
    left: 32,
    right: 32,
    color: MUTED,
    fontSize: 7,
    flexDirection: "row",
    justifyContent: "space-between",
  },
})

function Table({
  columns,
  rows,
}: {
  columns: { header: string; width: number | string; align?: "right" }[]
  rows: (string | number)[][]
}) {
  return (
    <View>
      <View style={s.row} fixed>
        {columns.map((c) => (
          <Text key={c.header} style={[s.head, { width: c.width, textAlign: c.align ?? "left" }]}>
            {c.header}
          </Text>
        ))}
      </View>
      {rows.map((r, i) => (
        <View key={i} style={s.row} wrap={false}>
          {r.map((cell, j) => (
            <Text
              key={j}
              style={{ width: columns[j].width, textAlign: columns[j].align ?? "left" }}
            >
              {String(cell)}
            </Text>
          ))}
        </View>
      ))}
    </View>
  )
}

/** Cột ngang: nhãn | thanh | giá trị. Một màu, độ dài theo giá trị. */
function HBars({ items }: { items: { label: string; ratio: number; value: string }[] }) {
  return (
    <View>
      {items.map((it) => (
        <View
          key={it.label}
          style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 3 }}
          wrap={false}
        >
          <Text style={{ width: 90 }}>{it.label}</Text>
          <View style={s.barTrack}>
            <View style={[s.bar, { width: `${Math.max(0, Math.min(1, it.ratio)) * 100}%` }]} />
          </View>
          <Text style={{ width: 80, textAlign: "right" }}>{it.value}</Text>
        </View>
      ))}
    </View>
  )
}

function ReportDocument({ report, generatedAt }: { report: Report; generatedAt: string }) {
  const { scope, summary } = report
  const sportName = scope.sport ? sportByCode(scope.sport).name : "Tất cả môn"
  const maxMonth = Math.max(1, ...report.byMonth.map((m) => m.revenue))
  const heatMax = Math.max(0, ...report.heatmap.map((c) => c.hours))
  const heat = (dow: number, h: number) =>
    report.heatmap.find((c) => c.dow === dow && c.hour === h)?.hours ?? 0

  return (
    <Document title={`Báo cáo SmashCourt ${scope.from} – ${scope.to}`} author="SmashCourt">
      <Page size="A4" style={s.page}>
        <Text style={s.title}>Báo cáo SmashCourt</Text>
        <Text style={s.subtitle}>
          {fullDate(scope.from)} – {fullDate(scope.to)} · {sportName}. Chỉ tính đơn đã xác nhận,
          theo ngày chơi.
        </Text>

        <View style={s.tiles}>
          {[
            ["Doanh thu", formatVnd(summary.revenue)],
            ["Số đơn", String(summary.bookings)],
            ["Giờ đã đặt", formatHours(summary.hours)],
            ["Tỉ lệ lấp đầy", formatPercent(summary.occupancy)],
            ["Số khách", String(summary.customers)],
          ].map(([label, value]) => (
            <View key={label} style={s.tile}>
              <Text style={s.tileLabel}>{label}</Text>
              <Text style={s.tileValue}>{value}</Text>
            </View>
          ))}
        </View>
        {(summary.refunded > 0 || summary.refundPending > 0) && (
          <Text style={[s.note, { marginTop: 4 }]}>
            Không tính vào doanh thu: đã hoàn {formatVnd(summary.refunded)}, đang chờ hoàn{" "}
            {formatVnd(summary.refundPending)}.
          </Text>
        )}

        <Text style={s.h2}>Doanh thu theo tháng</Text>
        <HBars
          items={report.byMonth.map((m) => ({
            label: monthLabel(m.month),
            ratio: m.revenue / maxMonth,
            value: formatVnd(m.revenue),
          }))}
        />

        <Text style={s.h2}>Tỉ lệ lấp đầy theo môn</Text>
        <Text style={s.note}>Giờ đã đặt / giờ mở cửa 07:00–22:00, đã trừ giờ khóa sân.</Text>
        <HBars
          items={report.sports.map((x) => ({
            label: `${sportByCode(x.sport).name} (${x.courts} sân)`,
            ratio: x.rate ?? 0,
            value: formatPercent(x.rate),
          }))}
        />

        <Text style={s.h2}>Tỉ lệ lấp đầy theo sân</Text>
        <Table
          columns={[
            { header: "Sân", width: "30%" },
            { header: "Môn", width: "18%" },
            { header: "Đã đặt", width: "13%", align: "right" },
            { header: "Có thể đặt", width: "14%", align: "right" },
            { header: "Khóa", width: "11%", align: "right" },
            { header: "Lấp đầy", width: "14%", align: "right" },
          ]}
          rows={report.courts.map((c) => [
            c.courtName,
            sportByCode(c.sport).name,
            `${c.bookedHours}h`,
            `${c.availableHours}h`,
            `${c.blockedHours}h`,
            formatPercent(c.rate),
          ])}
        />

        <Text style={s.h2} break>
          Giờ cao điểm (số giờ đã đặt)
        </Text>
        <View>
          <View style={{ flexDirection: "row" }}>
            <Text style={{ width: 24 }} />
            {HOURS.map((h) => (
              <Text key={h} style={{ flex: 1, textAlign: "center", color: MUTED, fontSize: 7 }}>
                {h}h
              </Text>
            ))}
          </View>
          {DOW_ORDER.map((dow) => (
            <View key={dow} style={{ flexDirection: "row", marginTop: 2 }}>
              <Text style={{ width: 24, color: MUTED }}>{DOW_LABELS[dow]}</Text>
              {HOURS.map((h) => {
                const v = heat(dow, h)
                const t = heatMax > 0 ? v / heatMax : 0
                return (
                  <View
                    key={h}
                    style={{
                      flex: 1,
                      height: 16,
                      marginHorizontal: 1,
                      borderRadius: 2,
                      backgroundColor: v > 0 ? GREEN : "#f3f4f6",
                      opacity: v > 0 ? 0.2 + 0.8 * t : 1,
                      justifyContent: "center",
                    }}
                  >
                    {v > 0 && (
                      <Text
                        style={{
                          fontSize: 6,
                          textAlign: "center",
                          color: t > 0.5 ? "#fff" : "#111827",
                        }}
                      >
                        {v}
                      </Text>
                    )}
                  </View>
                )
              })}
            </View>
          ))}
        </View>

        <Text style={s.h2}>Top 10 khách thân thiết</Text>
        <Table
          columns={[
            { header: "#", width: "5%" },
            { header: "Khách", width: "27%" },
            { header: "Liên hệ", width: "33%" },
            { header: "Lượt", width: "8%", align: "right" },
            { header: "Giờ", width: "9%", align: "right" },
            { header: "Tổng chi", width: "18%", align: "right" },
          ]}
          rows={report.topCustomers.map((c, i) => [
            i + 1,
            c.guest ? `${c.name} (khách lẻ)` : c.name,
            [c.email, c.phone].filter(Boolean).join(" · ") || "–",
            c.bookings,
            c.hours,
            formatVnd(c.spent),
          ])}
        />

        <Text style={s.h2}>Doanh thu theo ngày</Text>
        <Table
          columns={[
            { header: "Ngày", width: "30%" },
            { header: "Số đơn", width: "20%", align: "right" },
            { header: "Giờ đã đặt", width: "20%", align: "right" },
            { header: "Doanh thu", width: "30%", align: "right" },
          ]}
          rows={report.byDay.map((d) => [
            fullDate(d.date),
            d.bookings,
            d.hours,
            formatVnd(d.revenue),
          ])}
        />

        <View style={s.footer} fixed>
          <Text>SmashCourt · Xuất lúc {generatedAt}</Text>
          <Text render={({ pageNumber, totalPages }) => `Trang ${pageNumber}/${totalPages}`} />
        </View>
      </Page>
    </Document>
  )
}

export async function reportToPdf(report: Report, generatedAt: string): Promise<Buffer> {
  registerFont()
  return renderToBuffer(<ReportDocument report={report} generatedAt={generatedAt} />)
}
