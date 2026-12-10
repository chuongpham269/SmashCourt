import Link from "next/link"

import { Button } from "@/components/ui/button"

export default function NotFound() {
  return (
    <section className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-4 py-24 text-center">
      <p className="font-heading text-8xl font-extrabold text-primary italic">404</p>
      <h1 className="mt-2 text-4xl font-bold uppercase italic">Bóng ra ngoài sân rồi!</h1>
      <p className="mt-3 text-muted-foreground">
        Trang bạn tìm không tồn tại hoặc đã bị di chuyển.
      </p>
      <Button asChild size="lg" className="mt-8">
        <Link href="/">Về trang chủ</Link>
      </Button>
    </section>
  )
}
