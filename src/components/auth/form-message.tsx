import { CircleAlert, CircleCheck } from "lucide-react"
import type { ReactNode } from "react"

import { cn } from "@/lib/utils"

/** Hộp thông báo thành công / lỗi phía trên form. */
export function FormMessage({
  type,
  children,
  className,
}: {
  type: "success" | "error"
  children: ReactNode
  className?: string
}) {
  const Icon = type === "success" ? CircleCheck : CircleAlert
  return (
    <div
      role={type === "error" ? "alert" : "status"}
      className={cn(
        "flex gap-3 rounded-xl border p-3.5 text-sm",
        type === "success"
          ? "border-primary/30 bg-primary/8 text-foreground"
          : "border-destructive/30 bg-destructive/8 text-foreground",
        className
      )}
    >
      <Icon
        className={cn(
          "mt-0.5 size-4 shrink-0",
          type === "success" ? "text-primary" : "text-destructive"
        )}
      />
      <div className="space-y-2">{children}</div>
    </div>
  )
}
