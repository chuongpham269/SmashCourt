# SmashCourt: Web đặt sân thể thao

Đồ án môn học: website đặt sân cầu lông, tennis, pickleball cho một cơ sở (30 sân).

- Đặc tả yêu cầu: [docs/SPEC.md](docs/SPEC.md)
- Lộ trình làm từng bước: [docs/PROMPTS.md](docs/PROMPTS.md)

## Công nghệ

Next.js 16 (App Router, TypeScript), Tailwind CSS 4, shadcn/ui, next-themes (dark mode), Vitest.
Các phần sau sẽ thêm dần: PostgreSQL (Supabase) + Prisma, Auth.js, VNPay, Resend.

## Chạy dự án

Yêu cầu Node.js 22 trở lên.

```bash
npm install
cp .env.example .env.local   # rồi điền giá trị (chưa bắt buộc ở bước 1)
npm run dev
```

Mở http://localhost:3000.

## Lệnh thường dùng

| Lệnh                 | Tác dụng                      |
| -------------------- | ----------------------------- |
| `npm run dev`        | Chạy môi trường phát triển    |
| `npm run build`      | Build bản production          |
| `npm run start`      | Chạy bản đã build             |
| `npm run lint`       | Kiểm tra lỗi code bằng ESLint |
| `npm run typecheck`  | Kiểm tra kiểu TypeScript      |
| `npm test`           | Chạy unit test (Vitest)       |
| `npm run test:watch` | Chạy test ở chế độ theo dõi   |
| `npm run format`     | Định dạng code bằng Prettier  |

## Cấu trúc thư mục

```
docs/                  Đặc tả và prompt từng bước
src/
  app/                 Các trang (App Router)
    layout.tsx         Layout gốc: font, theme, header, footer
    page.tsx           Trang chủ
    globals.css        Hệ màu (light/dark), màu từng môn
  components/
    ui/                Component shadcn/ui (sinh tự động, hạn chế sửa)
    site-header.tsx    Header + menu desktop/mobile
    site-footer.tsx    Footer
  lib/
    site.ts            Tên site, thông tin liên hệ, menu
    sports.ts          Thông tin 3 môn (tạm thời hardcode)
    format.ts          Định dạng tiền VND
```

## Lưu ý về Next.js 16

Dự án bật `cacheComponents` (mặc định của Next.js 16). Component nào đọc dữ liệu theo request
(`cookies()`, `headers()`, `searchParams`, `usePathname()` ở route động, gọi database...) phải được bọc trong
`<Suspense>` hoặc dùng `"use cache"`. Tài liệu đúng phiên bản nằm trong `node_modules/next/dist/docs/`.
