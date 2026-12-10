import { fireEvent, render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { buildAvailabilityGrid, DEFAULT_FILTERS } from "@/lib/availability"
import { vnDateTime } from "@/lib/time"

const toastWarning = vi.fn()
vi.mock("sonner", () => ({ toast: { warning: (...args: unknown[]) => toastWarning(...args) } }))
// Không kết nối Realtime trong test; trạng thái kết nối giả lập là "live".
vi.mock("@/components/booking/use-availability-live", () => ({
  useAvailabilityLive: () => "live",
}))

const { AvailabilityBoard } = await import("./availability-board")

const DATE = "2027-01-05"
const NOW = vnDateTime("2027-01-04", 8 * 60)
const COURT = "01a25fb6-0000-7000-8000-000000000001"

function grid(bookedAt: number[] = []) {
  return buildAvailabilityGrid({
    date: DATE,
    now: NOW,
    courts: [{ id: COURT, name: "Sân 1", sport: "BADMINTON" }],
    bookings: bookedAt.map((minute) => ({
      courtId: COURT,
      startAt: vnDateTime(DATE, minute),
      endAt: vnDateTime(DATE, minute + 30),
      status: "CONFIRMED",
      expiresAt: null,
    })),
    blocks: [],
    rules: [
      {
        sport: "BADMINTON",
        courtId: null,
        dayType: "WEEKDAY",
        startMinute: 420,
        endMinute: 1320,
        pricePerHour: 100_000,
      },
    ],
    holidayDateKeys: [],
  })
}

const props = {
  sport: "cau-long" as const,
  filters: DEFAULT_FILTERS,
  today: "2027-01-04",
  dateLabel: "Thứ ba 05/01",
  initialCourtId: COURT,
  initialStart: 18 * 60,
  initialEnd: 19 * 60,
}

describe("AvailabilityBoard: cập nhật thời gian thực", () => {
  beforeEach(() => {
    toastWarning.mockReset()
  })

  it("hiện trạng thái cập nhật trực tiếp", () => {
    render(<AvailabilityBoard grid={grid()} {...props} />)
    expect(screen.getByText("Cập nhật trực tiếp")).toBeInTheDocument()
  })

  it("ô đang chọn vừa bị người khác đặt: bỏ chọn và báo khách", () => {
    const { rerender } = render(<AvailabilityBoard grid={grid()} {...props} />)
    expect(screen.getByText(/18:00–19:00/)).toBeInTheDocument()
    expect(screen.getAllByRole("button", { pressed: true })).toHaveLength(2)

    // Dữ liệu mới từ server: 18:30 đã có người đặt.
    rerender(<AvailabilityBoard grid={grid([18 * 60 + 30])} {...props} />)
    expect(screen.queryAllByRole("button", { pressed: true })).toHaveLength(0)
    expect(screen.getByText(/Chưa chọn giờ/)).toBeInTheDocument()
    expect(toastWarning).toHaveBeenCalledTimes(1)
    expect(toastWarning.mock.calls[0][0]).toMatch(/vừa có người đặt/)
  })

  it("người khác đặt ô khác: giữ nguyên lựa chọn, không báo", () => {
    const { rerender } = render(<AvailabilityBoard grid={grid()} {...props} />)
    rerender(<AvailabilityBoard grid={grid([10 * 60])} {...props} />)
    expect(screen.getAllByRole("button", { pressed: true })).toHaveLength(2)
    expect(screen.getByRole("button", { name: /Sân 1, 10:00–10:30, đã đặt/ })).toBeDisabled()
    expect(toastWarning).not.toHaveBeenCalled()
  })

  it("bỏ chọn bằng tay rồi có cập nhật: không báo", () => {
    const { rerender } = render(<AvailabilityBoard grid={grid()} {...props} />)
    fireEvent.click(screen.getByRole("button", { name: "Bỏ chọn" }))
    rerender(<AvailabilityBoard grid={grid([18 * 60])} {...props} />)
    expect(toastWarning).not.toHaveBeenCalled()
  })
})
