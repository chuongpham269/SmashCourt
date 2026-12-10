export default function CourtDetailLoading() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 md:py-12" aria-busy>
      <span className="sr-only">Đang tải thông tin sân...</span>
      <div className="mb-6 h-4 w-28 animate-pulse rounded bg-muted" />
      <div className="grid gap-8 lg:grid-cols-[1.4fr_1fr]">
        <div className="aspect-[16/9] animate-pulse rounded-3xl bg-muted" />
        <div className="space-y-4">
          <div className="h-7 w-24 animate-pulse rounded-full bg-muted" />
          <div className="h-14 w-2/3 animate-pulse rounded bg-muted" />
          <div className="h-4 w-1/2 animate-pulse rounded bg-muted" />
          <div className="h-20 animate-pulse rounded bg-muted" />
          <div className="h-24 animate-pulse rounded-3xl bg-muted" />
        </div>
      </div>
      <div className="mt-12 grid gap-3 sm:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="h-32 animate-pulse rounded-2xl bg-muted" />
        ))}
      </div>
    </div>
  )
}
