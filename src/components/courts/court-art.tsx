import type { SportCode } from "@/lib/sports"
import { cn } from "@/lib/utils"

// Hình minh họa mặt sân nhìn từ trên xuống, theo đúng kiểu kẻ vạch của từng môn.
// Dùng làm ảnh đại diện khi sân chưa có ảnh thật (admin tải ảnh trong Quản trị → Sân).

const palette: Record<SportCode, { surface: string; outer: string }> = {
  BADMINTON: { surface: "oklch(0.5 0.13 250)", outer: "oklch(0.38 0.1 250)" },
  TENNIS: { surface: "oklch(0.52 0.12 160)", outer: "oklch(0.4 0.1 30)" },
  PICKLEBALL: { surface: "oklch(0.55 0.14 230)", outer: "oklch(0.62 0.14 50)" },
}

function Lines({ sport }: { sport: SportCode }) {
  // Toạ độ trong khung 400 x 220, lưới ở giữa (x = 200).
  switch (sport) {
    case "BADMINTON":
      return (
        <>
          <rect x="40" y="30" width="320" height="160" />
          <line x1="40" y1="42" x2="360" y2="42" />
          <line x1="40" y1="178" x2="360" y2="178" />
          <line x1="58" y1="30" x2="58" y2="190" />
          <line x1="342" y1="30" x2="342" y2="190" />
          <line x1="160" y1="30" x2="160" y2="190" />
          <line x1="240" y1="30" x2="240" y2="190" />
          <line x1="40" y1="110" x2="160" y2="110" />
          <line x1="240" y1="110" x2="360" y2="110" />
        </>
      )
    case "TENNIS":
      return (
        <>
          <rect x="30" y="25" width="340" height="170" />
          <line x1="30" y1="46" x2="370" y2="46" />
          <line x1="30" y1="174" x2="370" y2="174" />
          <line x1="110" y1="46" x2="110" y2="174" />
          <line x1="290" y1="46" x2="290" y2="174" />
          <line x1="110" y1="110" x2="290" y2="110" />
          <line x1="30" y1="110" x2="38" y2="110" />
          <line x1="362" y1="110" x2="370" y2="110" />
        </>
      )
    case "PICKLEBALL":
      return (
        <>
          <rect x="70" y="35" width="260" height="150" />
          <line x1="160" y1="35" x2="160" y2="185" />
          <line x1="240" y1="35" x2="240" y2="185" />
          <line x1="70" y1="110" x2="160" y2="110" />
          <line x1="240" y1="110" x2="330" y2="110" />
        </>
      )
  }
}

export function CourtArt({ sport, className }: { sport: SportCode; className?: string }) {
  const colors = palette[sport]
  return (
    <svg
      viewBox="0 0 400 220"
      preserveAspectRatio="xMidYMid slice"
      className={cn("block size-full", className)}
      aria-hidden
    >
      <rect width="400" height="220" fill={colors.outer} />
      <rect x="20" y="15" width="360" height="190" rx="4" fill={colors.surface} />
      <g fill="none" stroke="white" strokeOpacity="0.85" strokeWidth="2.5">
        <Lines sport={sport} />
      </g>
      {/* Lưới */}
      <line
        x1="200"
        y1="8"
        x2="200"
        y2="212"
        stroke="white"
        strokeWidth="4"
        strokeDasharray="2 3"
      />
    </svg>
  )
}
