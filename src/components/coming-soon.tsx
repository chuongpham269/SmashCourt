import { Construction } from "lucide-react"
import Link from "next/link"

import { Button } from "@/components/ui/button"

export function ComingSoon({ title, step }: { title: string; step: string }) {
  return (
    <section className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-4 py-24 text-center">
      <span className="mb-6 grid size-16 place-items-center rounded-2xl bg-accent text-accent-foreground">
        <Construction className="size-8" />
      </span>
      <h1 className="text-4xl font-bold uppercase italic sm:text-5xl">{title}</h1>
      <p className="mt-3 text-muted-foreground">Trang này đang được xây dựng ({step}).</p>
      <Button asChild variant="outline" size="lg" className="mt-8">
        <Link href="/">Về trang chủ</Link>
      </Button>
    </section>
  )
}
