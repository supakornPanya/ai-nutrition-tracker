# คู่มือการตั้งค่า Supabase & Google OAuth (MacroLens)

ทำตาม 4 ขั้นตอนนี้เพื่อเปิดใช้งานฐานข้อมูล, Storage, โควตา AI และ Google Login ครับ

---

## 1. สร้างโปรเจกต์บน Supabase
1. ไปที่ [supabase.com](https://supabase.com) → **New Project**
2. ตั้งชื่อโปรเจกต์ (เช่น `macrolens`) และเลือก Region เป็น **Southeast Asia (Singapore)** เพื่อความเร็วสูงสุดในไทย

---

## 2. รัน SQL Migration (`001_init.sql` ถึง `004_barcode_and_label_source.sql`)
1. เปิดเมนู **SQL Editor** ใน Supabase Dashboard
2. คัดลอกเนื้อหาทั้งหมดจากไฟล์ `supabase/migrations/001_init.sql` มาวางแล้วกด **Run**
3. คัดลอกเนื้อหาทั้งหมดจากไฟล์ `supabase/migrations/002_multi_ai_and_food_details.sql` มาวางแล้วกด **Run**
4. คัดลอกเนื้อหาทั้งหมดจากไฟล์ `supabase/migrations/003_table_grants.sql` มาวางแล้วกด **Run** (กำหนดสิทธิ์ `GRANT` ให้ `authenticated` และ `service_role` บนตารางทั้งหมด)
5. คัดลอกเนื้อหาทั้งหมดจากไฟล์ `supabase/migrations/004_barcode_and_label_source.sql` มาวางแล้วกด **Run** (รองรับ `barcode` และ `label_ai` ใน `food_logs.source`)
6. ระบบจะสร้าง:
   * ตาราง `user_profiles`, `food_logs`, `body_metrics`, `user_ai_keys`, `system_ai_daily_usage` พร้อม **Row Level Security (RLS)**
   * Trigger `handle_new_user()` (สร้าง profile อัตโนมัติเมื่อผู้ใช้ล็อกอินครั้งแรก)
   * Trigger `protect_user_profile_privileged_columns()` (กันไม่ให้ Client แก้ `role` หรือรีเซ็ตโควตาเอง)
   * RPC `reserve_ai_quota` และ `refund_ai_quota` แบบ Atomic (คุมทั้งโควตา User 3/วัน และ Global Daily Cap, รีเซ็ตเที่ยงคืนเวลา `Asia/Bangkok`)
   * Private Storage Bucket ชื่อ `food-images` พร้อม Policy แยกโฟลเดอร์ตาม `user_id`

---

## 3. เปิดใช้งาน Google OAuth
1. ใน Google Cloud Console → **APIs & Services → Credentials → Create OAuth client ID (Web application)**
   * **Authorized redirect URIs:** ใส่ Callback URL ของ Supabase (ดูได้จาก Supabase Dashboard → Authentication → Sign In / Providers → Google) รูปแบบ `https://<project-ref>.supabase.co/auth/v1/callback`
2. ใน Supabase Dashboard → **Authentication → Sign In / Providers → Google**:
   * เปิด **Enable Sign in with Google** แล้วใส่ **Client ID** และ **Client Secret**
3. ใน Supabase Dashboard → **Authentication → URL Configuration**:
   * **Site URL:** `http://localhost:3000` (หรือ URL ของ Vercel ตอน Deploy)
   * **Redirect URLs:** เพิ่ม `http://localhost:3000/auth/callback` และ `https://<your-app>.vercel.app/auth/callback`

---

## 4. สร้างไฟล์ `.env.local`
คัดลอก `.env.example` เป็น `.env.local` แล้วเติมค่าให้ครบ:
* `NEXT_PUBLIC_SUPABASE_URL` และ `NEXT_PUBLIC_SUPABASE_ANON_KEY` (จาก **Project Settings → API**)
* `SUPABASE_SERVICE_ROLE_KEY` (ใช้ฝั่ง Server เท่านั้น ห้ามใส่ `NEXT_PUBLIC_`)
* `GEMINI_API_KEY` (จาก Google AI Studio)
* `AI_KEY_ENCRYPTION_SECRET` (รหัสสุ่ม 32+ ตัวอักษรสำหรับเข้ารหัส BYOK API Key ด้วย AES-256-GCM)
* `SERVER_AI_GLOBAL_DAILY_CAP` (เพดานรวมทั้งระบบสำหรับคีย์เซิร์ฟเวอร์ ค่าเริ่มต้น `100`)
* `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` (ไม่บังคับ — เผื่อ Admin ใช้คีย์เซิร์ฟเวอร์ของ OpenAI/Claude)
* `ADMIN_EMAIL` (อีเมล Google ของคุณสำหรับรับสิทธิ์ `admin` Unlimited อัตโนมัติเมื่อล็อกอิน)
