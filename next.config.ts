import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    // Ảnh sân do admin tải lên Supabase Storage (bucket công khai), xem bước 15.
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
    ],
  },
  // Font Be Vietnam Pro (TTF) cho file PDF báo cáo: đọc bằng đường dẫn lúc chạy nên phải khai báo
  // để Vercel đóng gói kèm route xuất PDF.
  outputFileTracingIncludes: {
    "/admin/bao-cao/xuat/pdf": [
      "./node_modules/@expo-google-fonts/be-vietnam-pro/400Regular/*.ttf",
      "./node_modules/@expo-google-fonts/be-vietnam-pro/700Bold/*.ttf",
    ],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
}

export default nextConfig
