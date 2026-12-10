import { ArrowLeft, Check, House, Layers, Sun } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"

import { CourtGallery } from "@/components/courts/court-gallery"
import { PriceTableView } from "@/components/courts/price-table-view"
import { RatingBadge, Stars } from "@/components/courts/rating"
import { SportIcon } from "@/components/sport-icon"
import { Button } from "@/components/ui/button"
import { getActiveCourtIds, getCourtDetail, getCourtReviews } from "@/lib/courts"
import { formatVnd } from "@/lib/format"
import { sportByCode } from "@/lib/sports"
import { formatVnDate } from "@/lib/time"
import { cn } from "@/lib/utils"

// Dựng sẵn trang của mọi sân lúc build. Sân thêm sau sẽ được dựng ở lần truy cập đầu.
// Cache Components yêu cầu trả về ít nhất một phần tử, nên khi chưa có sân thì dùng id giả (ra 404).
export async function generateStaticParams() {
  const ids = await getActiveCourtIds()
  return ids.length > 0 ? ids.map((id) => ({ id })) : [{ id: "chua-co-san" }]
}

export async function generateMetadata({ params }: PageProps<"/san/[id]">): Promise<Metadata> {
  const { id } = await params
  const court = await getCourtDetail(id)
  if (!court) return { title: "Không tìm thấy sân" }

  const sport = sportByCode(court.sport)
  const price = court.priceFrom !== null ? `, giá từ ${formatVnd(court.priceFrom)}/giờ` : ""
  const description = `${sport.name} ${court.indoor ? "trong nhà" : "ngoài trời"}, ${court.surface}${price}. ${court.description}`
  return {
    title: `${court.name} – ${sport.name}`,
    description,
    openGraph: {
      title: `${court.name} – ${sport.name}`,
      description,
      images: court.images[0] ? [court.images[0]] : undefined,
    },
  }
}

export default async function CourtDetailPage({ params }: PageProps<"/san/[id]">) {
  const { id } = await params
  const [court, reviews] = await Promise.all([getCourtDetail(id), getCourtReviews(id)])
  if (!court) notFound()

  const sport = sportByCode(court.sport)
  const PlaceIcon = court.indoor ? House : Sun

  return (
    <article className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 md:py-12">
      <Link
        href={`/san?mon=${sport.slug}`}
        className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Sân {sport.name.toLowerCase()}
      </Link>

      <div className="grid gap-8 lg:grid-cols-[1.4fr_1fr] lg:items-start">
        <CourtGallery images={court.images} name={court.name} sport={court.sport} />

        <div className="space-y-5 lg:sticky lg:top-24">
          <div className="space-y-2">
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold",
                sport.softBgClass
              )}
            >
              <SportIcon sport={sport.slug} className={cn("size-4", sport.colorClass)} />{" "}
              {sport.name}
            </span>
            <h1 className="text-5xl font-bold uppercase italic sm:text-6xl">{court.name}</h1>
            <RatingBadge rating={court.rating} />
          </div>

          <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
            <li className="flex items-center gap-1.5">
              <PlaceIcon className="size-4" /> {court.indoor ? "Trong nhà" : "Ngoài trời"}
            </li>
            <li className="flex items-center gap-1.5">
              <Layers className="size-4" /> {court.surface}
            </li>
          </ul>

          {court.description && <p className="leading-relaxed">{court.description}</p>}

          <div className="flex items-center justify-between gap-4 rounded-3xl border bg-card p-5">
            <div>
              <p className="text-sm text-muted-foreground">Giá từ</p>
              <p className="font-heading text-3xl font-bold">
                {court.priceFrom !== null ? formatVnd(court.priceFrom) : "Liên hệ"}
                {court.priceFrom !== null && (
                  <span className="text-sm font-medium text-muted-foreground">/giờ</span>
                )}
              </p>
            </div>
            <Button
              asChild
              size="lg"
              className="h-12 bg-highlight px-6 text-base font-semibold text-highlight-foreground hover:bg-highlight/85"
            >
              <Link href={`/dat-san?san=${court.id}`}>Đặt sân này</Link>
            </Button>
          </div>
        </div>
      </div>

      {court.amenities.length > 0 && (
        <section className="mt-12">
          <h2 className="mb-4 text-3xl font-bold uppercase italic">Tiện ích</h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {court.amenities.map((item) => (
              <li key={item} className="flex items-center gap-2 rounded-2xl border bg-card p-4">
                <Check className="size-4 shrink-0 text-primary" /> {item}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-12">
        <h2 className="mb-1 text-3xl font-bold uppercase italic">Bảng giá</h2>
        <p className="mb-4 text-sm text-muted-foreground">
          Giá mỗi giờ, tính theo từng khung giờ bạn chọn. Mở cửa 07:00–22:00.
        </p>
        <PriceTableView table={court.priceTable} />
      </section>

      <section className="mt-12">
        <h2 className="mb-4 text-3xl font-bold uppercase italic">
          Đánh giá{court.rating.count > 0 && ` (${court.rating.count})`}
        </h2>
        {reviews.length === 0 ? (
          <p className="rounded-3xl border border-dashed p-8 text-center text-muted-foreground">
            Sân chưa có đánh giá. Đặt sân và chia sẻ cảm nhận sau khi chơi nhé!
          </p>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2">
            {reviews.map((review) => (
              <li key={review.id} className="space-y-2 rounded-3xl border bg-card p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">{review.authorName}</span>
                  <time className="text-xs text-muted-foreground">
                    {formatVnDate(review.createdAt)}
                  </time>
                </div>
                <Stars value={review.rating} />
                {review.comment && <p className="text-sm leading-relaxed">{review.comment}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </article>
  )
}
