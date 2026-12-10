import type { SVGProps } from "react"

import type { SportSlug } from "@/lib/sports"

type IconProps = SVGProps<SVGSVGElement>

const base: IconProps = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
}

function ShuttlecockIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M9.5 14.5 4 9l5-5 5.5 5.5" />
      <path d="M6.5 6.5 12 12M4 9l3 3M9 4l3 3" />
      <circle cx="16.5" cy="16.5" r="3.5" />
    </svg>
  )
}

function TennisBallIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M5.6 5.6a9 9 0 0 1 0 12.8M18.4 5.6a9 9 0 0 0 0 12.8" />
    </svg>
  )
}

function PickleballIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="4" y="2.5" width="10" height="12" rx="5" />
      <path d="M9 14.5v4.5" strokeWidth={2.6} />
      <circle cx="18" cy="18" r="3" />
      <circle cx="17.2" cy="17.4" r="0.4" fill="currentColor" />
      <circle cx="18.8" cy="18.6" r="0.4" fill="currentColor" />
    </svg>
  )
}

const icons: Record<SportSlug, (props: IconProps) => React.JSX.Element> = {
  "cau-long": ShuttlecockIcon,
  tennis: TennisBallIcon,
  pickleball: PickleballIcon,
}

export function SportIcon({ sport, ...props }: IconProps & { sport: SportSlug }) {
  const Icon = icons[sport]
  return <Icon {...props} />
}
