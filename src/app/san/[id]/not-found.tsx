import Link from "next/link"

import { Button } from "@/components/ui/button"

export default function CourtNotFound() {
  return (
    <section className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-4 px-4 py-20 text-center">
      <p className="font-heading text-7xl font-extrabold text-primary italic">404</p>
      <h1 className="text-4xl font-bold uppercase italic">Không tìm thấy sân</h1>
      <p className="text-muted-foreground">
        Sân này không tồn tại hoặc đang tạm ngừng hoạt động. Hãy chọn sân khác nhé.
      </p>
      <Button asChild size="lg">
        <Link href="/san">Xem danh sách sân</Link>
      </Button>
    </section>
  )
}
