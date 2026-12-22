# MacroLens — AI Food & Body Composition Tracker

> เอกสารสรุปสถาปัตยกรรม ระบบดีไซน์ และฟีเจอร์ทั้งหมดที่พัฒนาแล้ว (ซิงก์ตรงกับโค้ดปัจจุบันและไฟล์ FigCraft `design/macrolens-demo.figcraft`)

---

## 1. ภาพรวมเทคโนโลยี (Tech Stack)

- **Framework:** Next.js 16 (App Router, `proxy.ts`), React 19, TypeScript
- **Styling & Theme:** Tailwind CSS v4 (`@theme inline`), `next-themes` (Light / Dark Mode), 17 True Graphite Monochrome Design Tokens
- **UI & Media:** `lucide-react`, `exifr` (อ่าน EXIF วันที่ถ่ายภาพ), Canvas WebP Compression (≤ 768px)
- **Barcode Scanner:** `@zxing/browser`, `@zxing/library` + OpenFoodFacts API v2
- **Database / Auth / Storage:** Supabase (PostgreSQL + RLS + Explicit Grants + Storage Bucket `food-images` + Google OAuth)
- **Multi-AI Layer:** Hybrid Server Key + User BYOK (`@google/genai` Default `gemini-3.5-flash-lite`, OpenAI REST, Anthropic REST) + `zod` schema validation
- **Security:** AES-256-GCM encryption สำหรับ BYOK API keys, HMAC-SHA256 single-use Fix-with-AI token, Server-side Global Daily Cap
- **Testing & Design Source:** Vitest (`npm test`), FigCraft (`npm run design:build` → `design/macrolens-demo.figcraft` + `design/previews/`)

---

## 2. ระบบดีไซน์ (Design System — True Graphite Monochrome)

ซิงก์ 1:1 ระหว่าง `src/app/globals.css` และ `design/macrolens-demo.figcraft`:

- **Base Surfaces:**
  - Light: Canvas `#F6F6F7` · Surface `#FFFFFF` · Elevated `#ECECEF` · Border `#E2E2E6` · Primary Ink `#111113`
  - Dark: Canvas `#09090B` · Surface `#121215` · Elevated `#1C1C20` · Border `#26262B` · Primary Ink `#F5F5F7`
- **Semantic Macro Colors (Strava-inspired Telemetry):**
  - **Protein (โปรตีน):** Teal (`#2D6A4F` light / `#52B788` dark) + ไอคอน `Drumstick`
  - **Carbs (คาร์บ):** Amber (`#B07818` light / `#D49A3A` dark) + ไอคอน `Wheat`
  - **Fat (ไขมัน):** Rose (`#B83B3B` light / `#D96B6B` dark) + ไอคอน `Droplet`
- **Typography:** `Noto Sans Thai` + `Inter` (`font-variant-numeric: tabular-nums` ผ่านคลาส `.tnum`)
- **Accessibility:** `color-scheme: light/dark`, `touch-action: manipulation`, `prefers-reduced-motion`, `focus-visible` ring, `overscroll-contain`, `aria-live` / `role="alert"`, และ `Escape` dismissal สำหรับ modal/drawer/lightbox ทุกตัว

---

## 3. ฟีเจอร์หลักที่พัฒนาแล้ว (Core Features)

### 3.1 ช่องทางเพิ่มอาหาร 5 ช่องทาง (`AddFoodSheet`)
1. **รูปภาพ AI (`photo_ai`):** อัปโหลดหรือถ่ายรูป → ย่อภาพเป็น WebP (≤ 768px) → คำนวณ SHA-256 hash กันรูปซ้ำ 2 ระดับ (Duplicate Image Block + Soft Warning ภายใน 2 นาที) → อ่าน EXIF วัน-เวลาอัตโนมัติ (3-state `eaten_at_source`: `image_exif` / `upload_now` / `manual`) → แสดงรูปที่ Encode แล้ว + Lightbox และคำอธิบายสิ่งที่ AI เห็น (`ai_explanation`)
2. **สแกนบาร์โค้ด & ฉลาก (`barcode` / `label_ai`):** สแกนสดผ่านกล้องมือถือ (`@zxing/browser`, `ssr: false`) หรือกรอกเลข 8–14 หลัก → ดึงข้อมูลฟรีจาก OpenFoodFacts v2 (`/api/barcode/[code]`) หากไม่พบมีปุ่มสลับไปถ่ายรูปฉลากโภชนาการด้วย AI Vision 1 คลิก (`mode: "label"`)
3. **พิมพ์ข้อความให้ AI วิเคราะห์ (`text_ai`):** พิมพ์เมนูภาษาไทย/อังกฤษให้ AI แยกวัตถุดิบและคำนวณมาโคร
4. **กรอกเองด้วยมือ (`manual`):** บันทึกได้ไม่จำกัด ฟรี ไม่หักโควตา AI
5. **เมนูกินบ่อย / กินซ้ำ (`quick_add`):** ดึงจากเมนูปักดาวและรายการล่าสุด พร้อมตัวคูณ `0.5x` / `1x` / `1.5x`

### 3.2 Hybrid Multi-AI, Model Selection & BYOK (`/settings`)
- รองรับ 3 Providers: **Google Gemini**, **OpenAI**, **Anthropic (Claude)**
- เลือก Curated Preset Model หรือพิมพ์ **Custom Model ID** ได้เอง พร้อมปุ่ม **Test Connection** (`/api/ai-settings/test`)
- **โหมดเริ่มต้น (Server Default):** ใช้ `GEMINI_API_KEY` (`gemini-3.5-flash-lite`) จากฝั่งเซิร์ฟเวอร์ภายใต้โควตาผู้ใช้รายวัน (3/3) และ Global Daily Cap (`SERVER_AI_GLOBAL_DAILY_CAP` เก็บใน `system_ai_daily_usage`)
- **โหมด BYOK:** ผู้ใช้ทั่วไปใส่ API Key ส่วนตัวได้ เข้ารหัส **AES-256-GCM** ก่อนบันทึกในตาราง `user_ai_keys`
- **Admin Role:** บัญชีที่อีเมลตรงกับ `ADMIN_EMAIL` bypass daily & global cap อัตโนมัติ

### 3.3 Fix with AI & Free-Form Ingredient Editor (`AIPreviewSheet` & `FoodLogDetailModal`)
- **Fix with AI (`/api/fix-food`):** สิทธิ์ปรับปรุงผลวิเคราะห์ฟรี **1 ครั้งต่อการสแกน** ผ่าน single-use HMAC-SHA256 token พร้อมปุ่มย้อนกลับ (Undo)
- **Free-Form Ingredient Editor (`ingredient-form-card.tsx`):** ฟอร์ม 2×2 พร้อมสีและหน่วยแยกตาม Macro, live delta preview, Auto-Sum คำนวณยอดรวมอัตโนมัติ, แสดงป้ายสถานะ `"เพิ่มใหม่"` / `"แก้ไขแล้ว"` และ Undo — ใช้ได้ทั้งตอน **Preview ก่อนบันทึก** และ **แก้ไขย้อนหลังในการ์ดประวัติ**

### 3.4 Strava-Inspired UX, Calendar Heatmap & Sharing
- **Macro Badges + 3-Color Split Bar (`macro-badges.tsx`):** แสดงไอคอน `Drumstick`/`Wheat`/`Droplet` พร้อมแถบสัดส่วนแคลอรี่ 3 สีในทุกการ์ดมื้ออาหาร
- **Monthly Calendar Heatmap Drawer (`monthly-calendar-drawer.tsx`, `/api/food-logs/calendar`):** แสดงสีตามเป้าหมายแคลอรี่รายวัน (ตรงเป้า 85–110% Teal / ต่ำกว่าเป้า Amber / เกินเป้า Rose / ว่าง), 3 KPI tiles (ตรงเป้า / บันทึกแล้ว / Streak) และกดกระโดดไปยังวันใดก็ได้
- **Multi-Select Search History (`/history`, `/api/food-logs/search`):** ค้นหาคำสำคัญ + ช่วงวันที่ + กรองหลายประเภทพร้อมกัน (`sources=photo_ai,barcode,...`), `Buffet`, `ปักดาว`, สรุปยอดรวม, กินซ้ำทันที, แก้ไขวัตถุดิบ, และแชร์
- **Strava-Style Share Card PNG (`meal-share-card-modal.tsx`):** สร้างการ์ด 1080×1350 PNG 2 แบบ (`Photo Overlay` และ `Stat Card`) ผ่าน same-origin image proxy (`/api/food-logs/[id]/image`) รองรับ Web Share API, Save PNG, และ Copy Text
- **Weekly Analytics (`/weekly`), Body Composition (`/body`), & Export Backup (`/api/export`):** กราฟสรุปรายสัปดาห์, บันทึกน้ำหนัก/%ไขมัน/Lean Mass, และดาวน์โหลดข้อมูลย้อนหลังเป็น CSV (UTF-8 BOM) หรือ JSON

---

## 4. โครงสร้างฐานข้อมูล & Migrations (`supabase/migrations/`)

| Migration | รายละเอียด |
| --- | --- |
| `001_init.sql` | ตารางหลัก `user_profiles`, `food_logs`, `body_metrics`, RLS Policies และ Storage bucket `food-images` |
| `002_multi_ai_and_food_details.sql` | เพิ่ม `eaten_at_source`, `ai_explanation` ใน `food_logs`, เพิ่มคอลัมน์ตั้งค่า AI ใน `user_profiles`, สร้างตาราง `user_ai_keys` (BYOK เข้ารหัส) และ `system_ai_daily_usage` (Global Cap) |
| `003_table_grants.sql` | Explicit PostgreSQL `GRANT`s ให้ `authenticated` / `service_role` และ revoke สิทธิ์ตาราง sensitive (`user_ai_keys`, `system_ai_daily_usage`) |
| `004_barcode_and_label_source.sql` | เพิ่มค่า `'barcode'` และ `'label_ai'` ใน constraint `food_logs.source` |

---

## 5. หน้าและ API Routes

### Pages (`src/app/`)
- `/` — บันทึกมื้ออาหารรายวัน (Week Strip + Calendar Heatmap + Hero Calorie/Macro + Timeline)
- `/login` — เข้าสู่ระบบด้วย Google OAuth
- `/history` — ค้นหาประวัติย้อนหลังแบบ Multi-Select
- `/weekly` — สรุปแนวโน้มแคลอรี่และ Macro รายสัปดาห์
- `/body` — บันทึกน้ำหนัก / % ไขมัน / Lean Mass
- `/settings` — ตั้งค่าเป้าหมาย, Multi-AI Provider/Model/BYOK, Test Connection, Theme, Export CSV/JSON

### API Routes (`src/app/api/`)
- `GET/POST /api/food-logs` · `PATCH/DELETE /api/food-logs/[id]` · `GET /api/food-logs/[id]/image`
- `GET /api/food-logs/calendar` · `GET /api/food-logs/search`
- `POST /api/analyze-food` · `POST /api/fix-food`
- `GET /api/barcode/[code]`
- `GET/POST /api/body-metrics` · `PATCH/DELETE /api/body-metrics/[id]`
- `GET/PATCH /api/profile`
- `GET/PUT/DELETE /api/ai-settings` · `POST /api/ai-settings/test`
- `GET /api/export`

---

## 6. Environment Variables (`.env.example`)

| ตัวแปร | จำเป็น | คำอธิบาย |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | ใช่ | Project URL จาก Supabase (`Settings -> API`) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | ใช่ | Supabase Anon / Publishable Key |
| `SUPABASE_SERVICE_ROLE_KEY` | ใช่ | Supabase Service Role / Secret Key (ใช้ฝั่ง server เท่านั้น) |
| `GEMINI_API_KEY` | ใช่ | Google Gemini API Key เริ่มต้นสำหรับ server default |
| `GEMINI_MODEL` | ไม่บังคับ | ค่าเริ่มต้น `gemini-3.5-flash-lite` |
| `OPENAI_API_KEY` | ไม่บังคับ | Server fallback Key สำหรับ OpenAI |
| `ANTHROPIC_API_KEY` | ไม่บังคับ | Server fallback Key สำหรับ Anthropic |
| `AI_KEY_ENCRYPTION_SECRET` | ใช่ | Secret 32+ ตัวอักษรสำหรับเข้ารหัส AES-256-GCM ของ BYOK keys |
| `SERVER_AI_GLOBAL_DAILY_CAP` | ไม่บังคับ | โควตารวมต่อวันของ server AI keys (ค่าเริ่มต้น `100`) |
| `ADMIN_EMAIL` | ไม่บังคับ | อีเมล Google ที่ได้รับสิทธิ์ `admin` (bypass daily & global cap) |

---

## 7. คำสั่งสำคัญ

```bash
npm run dev           # รัน dev server
npm test              # รัน Vitest unit tests
npm run typecheck     # ตรวจสอบ TypeScript (tsc --noEmit)
npm run lint          # ตรวจสอบ ESLint
npm run build         # Build production bundle
npm run design:build  # สร้าง/อัปเดตไฟล์ FigCraft และ PNG previews
```
