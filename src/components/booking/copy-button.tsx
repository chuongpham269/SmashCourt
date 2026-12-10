"use client"

import { Check, Copy } from "lucide-react"
import { useState } from "react"

import { Button } from "@/components/ui/button"

export function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <Button
      type="button"
      size="icon-sm"
      variant="outline"
      aria-label={copied ? `Đã sao chép ${label}` : `Sao chép ${label}`}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value)
          setCopied(true)
          setTimeout(() => setCopied(false), 1500)
        } catch {
          // Trình duyệt chặn clipboard: khách tự chép tay.
        }
      }}
    >
      {copied ? <Check /> : <Copy />}
    </Button>
  )
}
