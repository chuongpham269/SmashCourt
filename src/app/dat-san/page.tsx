import type { Metadata } from "next"
import { io } from "next/cache"
import { Suspense } from "react"

import { AvailabilityBoard } from "@/components/booking/availability-board"
import { BookingFilters } from "@/components/booking/booking-filters"
import { bookableDateKeys } from "@/lib/availability"
import { getAvailability } from "@/lib/availability-data"
import { parseBookingSearchParams } from "@/lib/booking-search-params"
import { getCourtDetail } from "@/lib/courts"
import { sportByCode, sportBySlug, type SportSlug } from "@/lib/sports"
import { dayOfWeekOfDateKey, toVnDateKey, vnWeekdayName } from "@/lib/time"

export const metadata: Metadata = {
  title: "Đặt sân",
  description:
    "Xem lịch trống theo từng khung 30 phút của 30 sân cầu lông, tennis, pickleball và đặt sân online.",
}

export default function BookingPage({ searchParams }: PageProps<"/dat-san">) {
  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 md:py-12">
      <div className="mb-6 space-y-2">
        <h1 className="text-5xl font-bold uppercase italic sm:text-6xl">Đặt sân</h1>
        <p className="text-muted-foreground">
          Chọn môn và ngày, rồi chọn khung giờ trống trên lưới. Mở cửa 07:00–22:00, đặt trước ít
          nhất 1 giờ.
        </p>
      </div>
      <Suspense fallback={<BoardSkeleton />}>
        <BookingContent searchParams={searchParams} />
      </Suspense>
    </section>
  )
}

async function BookingContent({
  searchParams,
}: {
  searchParams: PageProps<"/dat-san">["searchParams"]
}) {
  const raw = await searchParams
  // Lịch phụ thuộc giờ hiện tại: luôn render lúc có request.
  await io()
  const now = new Date()
  const parsed = parseBookingSearchParams(raw, now)
  const today = toVnDateKey(now)

  // Đến từ nút "Đặt sân này" (?san=...) mà chưa chọn môn: lấy môn theo sân.
  let sport: SportSlug = parsed.sport ?? "cau-long"
  if (!parsed.sport && parsed.courtId) {
    const court = await getCourtDetail(parsed.courtId)
    if (court) sport = sportByCode(court.sport).slug
  }

  const grid = await getAvailability(sportBySlug(sport)!.code, parsed.date, now)
  const [, month, day] = parsed.date.split("-")
  const dateLabel = `${vnWeekdayName(dayOfWeekOfDateKey(parsed.date))} ${day}/${month}`
  const state = { ...parsed, sport }

  return (
    <div className="space-y-6">
      <BookingFilters state={state} dates={bookableDateKeys(now)} today={today} />
      <AvailabilityBoard
        // Đổi môn, ngày hoặc bộ lọc thì dựng lại lưới (bỏ ô đang chọn cũ).
        key={`${sport}|${parsed.date}|${JSON.stringify(parsed.filters)}`}
        grid={grid}
        sport={sport}
        filters={parsed.filters}
        today={today}
        dateLabel={dateLabel}
        initialCourtId={parsed.courtId}
        initialStart={parsed.start}
        initialEnd={parsed.end}
      />
    </div>
  )
}

function BoardSkeleton() {
  return (
    <div className="space-y-6" aria-hidden>
      <div className="flex gap-2">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="h-10 w-32 animate-pulse rounded-full bg-muted" />
        ))}
      </div>
      <div className="flex gap-2">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="h-14 w-[4.5rem] animate-pulse rounded-2xl bg-muted" />
        ))}
      </div>
      <div className="h-[28rem] animate-pulse rounded-3xl bg-muted" />
    </div>
  )
}
