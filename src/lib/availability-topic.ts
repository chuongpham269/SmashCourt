import type { SportCode } from "@/lib/sports"

/**
 * Kênh Realtime của lịch trống một môn trong một ngày, ví dụ "availability:BADMINTON:2026-12-20".
 * Phải khớp với hàm notify_availability_changed() trong
 * prisma/migrations/20261211100000_availability_realtime/migration.sql.
 */
export function availabilityTopic(sport: SportCode, date: string): string {
  return `availability:${sport}:${date}`
}

export const AVAILABILITY_EVENT = "changed"
