import type { ReactNode } from "react"

export function AdminPageHeader({
  title,
  description,
  actions,
}: {
  title: string
  description?: ReactNode
  actions?: ReactNode
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="space-y-1">
        <h1 className="text-4xl font-bold uppercase italic">{title}</h1>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

/** Placeholder cho trang admin làm ở bước sau. */
export function AdminComingSoon({ title, step }: { title: string; step: string }) {
  return (
    <>
      <AdminPageHeader title={title} />
      <p className="rounded-3xl border border-dashed p-10 text-center text-muted-foreground">
        Trang này sẽ được làm ở {step}.
      </p>
    </>
  )
}
