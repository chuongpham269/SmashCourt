"use client"

// Supabase client cho trình duyệt, CHỈ dùng anon key (công khai) để nghe Realtime Broadcast.
// Mọi bảng đều bật RLS không có policy, nên anon key không đọc/ghi được dữ liệu nào.
// Khóa service role tuyệt đối không được dùng ở đây.
import { createClient, type SupabaseClient } from "@supabase/supabase-js"

let client: SupabaseClient | null | undefined

/** Null khi chưa cấu hình NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY. */
export function getBrowserSupabase(): SupabaseClient | null {
  if (client !== undefined) return client
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  client =
    url && anonKey
      ? createClient(url, anonKey, {
          auth: { persistSession: false, autoRefreshToken: false },
          realtime: { params: { eventsPerSecond: 5 } },
        })
      : null
  return client
}
