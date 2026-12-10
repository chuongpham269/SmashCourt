import { QrCode } from "lucide-react"
import Link from "next/link"

import { PayButton } from "@/components/booking/pay-button"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

/**
 * Các nút thanh toán theo cách đang bật (tính ở server bằng paymentMethods()).
 * Chưa bật cách nào thì vẫn hiện nút VNPay (bấm sẽ báo cổng đang bảo trì).
 */
export function PaymentOptions({
  bookingCode,
  methods,
  size = "lg",
}: {
  bookingCode: string
  methods: { vnpay: boolean; bankTransfer: boolean }
  size?: "lg" | "default"
}) {
  const showVnpay = methods.vnpay || !methods.bankTransfer
  return (
    <div className={cn("gap-2", size === "lg" ? "grid" : "flex flex-wrap items-start")}>
      {methods.bankTransfer && (
        <Button
          asChild
          size={size}
          className={cn(
            "bg-highlight font-semibold text-highlight-foreground hover:bg-highlight/85",
            size === "lg" && "h-12 w-full text-base"
          )}
        >
          <Link href={`/thanh-toan/chuyen-khoan/${bookingCode}`}>
            <QrCode data-icon="inline-start" />
            Chuyển khoản qua mã QR
          </Link>
        </Button>
      )}
      {showVnpay && (
        <PayButton
          bookingCode={bookingCode}
          size={size}
          label="Thanh toán qua VNPay"
          variant={methods.bankTransfer ? "outline" : "highlight"}
        />
      )}
    </div>
  )
}
