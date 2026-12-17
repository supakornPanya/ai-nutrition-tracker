# Project Specification: AI Food & Body Composition Tracker (PWA)

## 1. ภาพรวมโปรเจกต์และ Tech Stack (Free Tier Architecture)

สร้างเว็บแอปพลิเคชันแบบ Mobile-First PWA ภาษาไทย (รองรับการกด Add to Home Screen บน iPhone Safari, safe-area bottom navigation, ภาพ HEIC/JPEG/WebP, และรองรับ **Light & Dark Mode** ตามระบบเครื่องเป็นค่าเริ่มต้น พร้อมปุ่มสลับธีมใน Settings) สำหรับบันทึกโภชนาการจากรูปถ่าย/ข้อความด้วย AI และติดตามแนวโน้มสัดส่วนร่างกายรายสัปดาห์ โดยออกแบบให้อยู่ภายใต้ Free Tier ทั้งหมด:

* **Frontend & Backend API:** Next.js (App Router), TypeScript, Tailwind CSS (Deploy บน **Vercel**)
* **Auth, Database & Storage:** **Supabase** (Google OAuth, PostgreSQL พร้อม Row Level Security, Private Storage Bucket พร้อม Signed URL)
* **AI Vision & Nutrition Engine:** **Google Gemini API** (`gemini-2.5-flash` ผ่าน `@google/genai` SDK เรียกใช้งานฝั่ง Server API Route เท่านั้น)

---

## 2. ระบบบัญชีผู้ใช้ โควตา และความปลอดภัย (Authentication, Quota & Security)

* **Google Login เท่านั้น:** ใช้ Supabase Auth (`signInWithOAuth` ด้วย provider `google`) เพื่อให้ล็อกอินได้ในคลิกเดียว (ไม่มี Demo Mode — ใช้ภาพ/วิดีโอโชว์ใน README สำหรับ Portfolio)
* **การแยกสิทธิ์ (Roles) และโควตา AI:**
  * **`admin`:** กำหนดอัตโนมัติเมื่ออีเมลตรงกับ `ADMIN_EMAIL` ใน Environment Variables สามารถใช้งาน AI ได้ **ไม่จำกัดจำนวน (Unlimited)**
  * **`user` (ค่าเริ่มต้นสำหรับบัญชีอื่น):** จำกัดโควตาเรียกใช้งาน AI สูงสุด **3 ครั้งต่อคนต่อวัน** โดย **นับรวมทั้ง Photo-to-AI และ Text-to-AI** (รีเซ็ตตามวันที่ปัจจุบันในโซนเวลา `Asia/Bangkok`)
  * **ช่องทางฟรีไม่หักโควตา:** การกรอกเองด้วยมือ (Manual Entry), การกดเพิ่มซ้ำจากเมนูกินบ่อย/ล่าสุด (Quick Add), และมื้อที่ผู้ใช้ติ๊กเลือก **"มื้อบุฟเฟ่ต์ (Buffet)"** เองก่อนส่ง สามารถบันทึกได้ไม่จำกัด
* **การแสดงผลบนหน้าจอ:** แสดงสถานะโควตาที่มุมบนของหน้าหลัก เช่น `Admin (Unlimited)` หรือ `โควตา AI วันนี้: 2/3 ครั้ง`
* **ความปลอดภัยของโควตาและ RLS (Security & Quota Integrity):**
  * ล็อกคอลัมน์ `role`, `daily_scan_count`, และ `last_scan_date` ในตาราง `user_profiles` ไม่ให้ Client แก้ไขตรงผ่าน Supabase RLS (ใช้ Database Trigger / Column-level protection และอัปเดตผ่าน Server API Route ด้วย `SUPABASE_SERVICE_ROLE_KEY` เท่านั้น)
  * อัปเดตตัวนับโควตาแบบ **Atomic Increment** (`UPDATE ... WHERE ... RETURNING`) ฝั่ง Server เพื่อป้องกัน Race Condition จากการกดส่งรัวหลายแท็บ
  * **ไม่หักโควตา** หากรูปซ้ำ (Hard Block), Gemini ระบุว่าไม่ใช่รูปอาหาร (`is_food: false`), หรือ Gemini API เกิดข้อผิดพลาด (เช่น `429` / `500`)

---

## 3. ช่องทางการบันทึกอาหารและ Pipeline การวิเคราะห์ด้วย AI

รองรับการบันทึกอาหาร **4 ช่องทาง**:
1. **ถ่ายรูป / เลือกรูป → AI วิเคราะห์ (`photo_ai`)**
2. **พิมพ์ข้อความ → AI คำนวณ (`text_ai`)** เช่น `"อกไก่เซเว่น 1 ชิ้น"` หรือ `"ชานมไข่มุกหวานน้อย 1 แก้ว"`
3. **กรอกเองด้วยมือ (`manual`)** — ฟรีไม่จำกัด
4. **เมนูกินบ่อย / ล่าสุด (`quick_add`)** — ดึงจากแท็บ **"ปักดาว / กินล่าสุด"** (`is_favorite` ใน `food_logs`) กด 1 ทีเพื่อบันทึกซ้ำเป็นเวลาปัจจุบันพร้อมปรับตัวคูณปริมาณได้ — ฟรีไม่จำกัด

### ขั้นตอน Pipeline สำหรับ Photo-to-AI และ Text-to-AI

1. **อ่าน Metadata (Client-side EXIF):** สำหรับรูปภาพ ใช้ไลบรารี `exifr` ดึงค่า `DateTimeOriginal` (เวลาถ่ายจริง) จากไฟล์รูปก่อนการบีบอัด หากไม่มี EXIF ให้ใช้เวลาปัจจุบันแทน (ผู้ใช้สามารถแก้เวลา `eaten_at` ได้ในหน้า Preview/Edit)
2. **ย่อและแปลงไฟล์ภาพ + สร้าง Hash (Client-side):**
   * ใช้ `browser-image-compression` หรือ HTML5 Canvas ย่อความกว้างภาพไม่เกิน `768px` และแปลงเป็นไฟล์ `.webp` (Quality `0.7`, ขนาดไฟล์เป้าหมาย ~40–60 KB, มี fallback เป็น `.jpg` หากเบราว์เซอร์/Safari รุ่นเก่าไม่รองรับการ encode WebP)
   * คำนวณ **SHA-256 Hash (`image_hash`)** ของภาพบนเครื่องผู้ใช้ก่อนส่งขึ้น Server
3. **ตรวจสอบรูปซ้ำ 2 ระดับ (Deduplication):**
   * **Hard Block:** เช็ก `image_hash` กับรายการใน `food_logs` ของ `user_id` นั้น หากตรงกันเป๊ะ ให้แจ้งเตือนและบล็อกทันที (ไม่เรียก Gemini API และไม่หักโควตา)
   * **Soft Warning:** หากเป็นคนละรูปแต่มีรายการที่เวลา `eaten_at` ห่างกันไม่เกิน **2 นาที** (เช่น ถ่ายจานหลัก + เครื่องดื่ม หรือรูปที่ไม่มี EXIF) ให้แสดงคำเตือนและอนุญาตให้ผู้ใช้กดยืนยัน **"บันทึกเป็นอีกจานในมื้อเดียวกัน"** ได้
4. **โหมดมื้อบุฟเฟ่ต์ (Buffet Mode):**
   * **กรณีผู้ใช้ติ๊ก "มื้อบุฟเฟ่ต์ (Buffet)" เองก่อนส่ง:** ให้ **ข้ามการเรียก Gemini API** ทันที (รวดเร็วและไม่หักโควตา) โดยเติมค่า Preset ทั้ง 4 Macro (`buffet_default_kcal`, `buffet_default_protein`, `buffet_default_carb`, `buffet_default_fat`) ลงในหน้า Preview และให้ผู้ใช้แก้ชื่อเมนู/เวลาได้ก่อนบันทึก
   * **กรณีส่งรูปปกติแล้ว AI ตรวจเจอ Buffet:** หาก Gemini วิเคราะห์ภาพ (เช่น หม้อชาบู, เตาปิ้งย่าง, ไลน์อาหาร) และตั้งค่า `meal_type = "Buffet"` ให้เปิดสวิตช์ Buffet Preset ไว้ในหน้า Preview เพื่อให้ผู้ใช้เลือกสลับได้ระหว่าง **ค่า Preset บุฟเฟ่ต์** กับ **ค่าที่ AI ประเมินจากจาน**
5. **ประเมินสารอาหารด้วย AI (`/api/analyze-food`):**
   * ตรวจสอบ JWT และเช็กสิทธิ์/โควตาของ `user_id` ฝั่ง Server
   * รองรับทั้งภาพ (`.webp` / `.jpg`) และข้อความ (Text-to-AI) โดยส่งข้อความจากช่อง **หมายเหตุ** ของผู้ใช้ให้ Gemini เป็น Prompt Context (เช่น `"ข้าวครึ่งจาน ไม่กินหนัง"`)
   * ใช้ System Prompt ให้ AI แยกส่วนประกอบอาหารก่อนคำนวณ และตรวจสอบว่าเป็นอาหารจริงหรือไม่ รวมถึงตรวจจับลักษณะมื้อ Buffet
   * บังคับ Structured Output ตอบกลับเป็น JSON:
   ```json
   {
     "is_food": true,
     "menu_name": "ชื่อเมนูภาษาไทยที่กระชับ",
     "meal_type": "Normal | Buffet",
     "kcal": 550,
     "protein_g": 35,
     "carb_g": 60,
     "fat_g": 15,
     "breakdown": [
       {
         "item": "ข้าวสวย",
         "portion": "150 กรัม",
         "kcal": 195,
         "protein_g": 4,
         "carb_g": 42,
         "fat_g": 0.5
       }
     ],
     "note": "รายละเอียดเพิ่มเติมหรือข้อสังเกตปริมาณ"
   }
   ```
   * หาก `is_food` เป็น `false` ให้ตอบกลับข้อความแจ้งเตือนผู้ใช้ว่าไม่ใช่รูปอาหาร และ **ไม่บันทึก / ไม่หักโควตา**
6. **หน้า Preview & Confirm ก่อนบันทึก:**
   * แสดงผลลัพธ์จาก AI พร้อมรายการแตกส่วนประกอบ (**Breakdown**), ปุ่มตัวคูณปริมาณเร็ว (**`0.5x` / `1x` / `1.5x`**) ที่ปรับยอดรวมและ Breakdown ตามสัดส่วน, ช่องแก้ไขชื่อเมนู / ตัวเลข Macro / เวลา `eaten_at`, และสวิตช์ Buffet (เมื่อ AI ตรวจพบ)
   * เมื่อผู้ใช้กดยืนยันบันทึก จึงทำการอัปโหลดรูป (ถ้ามี) และบันทึกลงฐานข้อมูล
7. **Private Storage & Cleanup:**
   * อัปโหลดไฟล์ภาพไปยัง **Private Bucket** ชื่อ `food-images` ที่ path `{user_id}/{YYYYMMDD_HHMM}_{shortId}.webp` (ใส่ `shortId` สุ่มต่อท้ายเพื่อป้องกัน 2 จานในนาทีเดียวกันเซฟทับกัน)
   * เก็บ `image_path` ลงในตาราง `food_logs` และสร้าง **Signed URL** แบบมีอายุจำกัดฝั่ง Server/Client ตอนดึงข้อมูลแสดงผล
   * เมื่อผู้ใช้ลบรายการอาหารที่มีรูป ให้ตรวจสอบก่อนว่าไม่มีรายการอื่น (ที่เกิดจาก Quick Add) อ้างอิง `image_path` เดียวกันอยู่ แล้วจึงลบไฟล์ออกจาก Supabase Storage เพื่อประหยัดพื้นที่ Free Tier (1 GB)

---

## 4. โครงสร้างฐานข้อมูล (Supabase PostgreSQL Schema)

เปิดใช้งาน **Row Level Security (RLS)** ทุกตาราง โดยตั้ง Policy ให้แต่ละ `user_id` อ่าน/เพิ่ม/แก้ไข/ลบได้เฉพาะข้อมูลของตัวเอง (ยกเว้นคอลัมน์โควตาและสิทธิ์ใน `user_profiles` ที่ล็อกให้แก้ไขได้เฉพาะฝั่ง Server):

### ตารางที่ 1: `user_profiles`

| Column | Type | รายละเอียด |
| --- | --- | --- |
| `user_id` | `uuid` (PK, FK -> `auth.users`) | รหัสผู้ใช้ |
| `email` | `text` | อีเมลจาก Google |
| `role` | `text` (default `'user'`) | `'admin'` หรือ `'user'` (แก้ได้เฉพาะ Server) |
| `daily_scan_count` | `int` (default `0`) | จำนวนครั้งที่เรียก AI ในวันล่าสุด (แก้ได้เฉพาะ Server) |
| `last_scan_date` | `date` | วันที่เรียก AI ล่าสุดในโซน `Asia/Bangkok` (แก้ได้เฉพาะ Server) |
| `target_kcal` | `int` (default `2200`) | เป้าหมายแคลอรี่ต่อวัน |
| `target_protein_g` | `int` (default `140`) | เป้าหมายโปรตีนต่อวัน (กรัม) |
| `target_carb_g` | `int` (default `220`) | เป้าหมายคาร์โบไฮเดรตต่อวัน (กรัม) |
| `target_fat_g` | `int` (default `70`) | เป้าหมายไขมันต่อวัน (กรัม) |
| `buffet_default_kcal` | `int` (default `2000`) | ค่าแคลอรี่กลางสำหรับมื้อ Buffet |
| `buffet_default_protein` | `int` (default `90`) | ค่าโปรตีนกลางสำหรับมื้อ Buffet (กรัม) |
| `buffet_default_carb` | `int` (default `220`) | ค่าคาร์โบไฮเดรตกลางสำหรับมื้อ Buffet (กรัม) |
| `buffet_default_fat` | `int` (default `85`) | ค่าไขมันกลางสำหรับมื้อ Buffet (กรัม) |
| `theme` | `text` (default `'system'`) | ธีมหน้าจอ `'system' \| 'light' \| 'dark'` |

### ตารางที่ 2: `food_logs`

| Column | Type | รายละเอียด |
| --- | --- | --- |
| `id` | `uuid` (PK) | รหัสรายการ |
| `user_id` | `uuid` (FK -> `user_profiles`) | เจ้าของรายการ |
| `eaten_at` | `timestamptz` | วันและเวลาที่กิน (ดึงจาก EXIF หรือเวลาที่ระบุ) |
| `source` | `text` | ช่องทางบันทึก `'photo_ai' \| 'text_ai' \| 'manual' \| 'quick_add'` |
| `image_hash` | `text` (nullable, indexed คู่กับ `user_id`) | SHA-256 Hash ของรูปภาพสำหรับ Hard Block กันรูปซ้ำ |
| `image_path` | `text` (nullable) | Path ไฟล์ใน Private Bucket `food-images` (ใช้สร้าง Signed URL) |
| `meal_type` | `text` | `'Normal'` หรือ `'Buffet'` |
| `menu_name` | `text` | ชื่อเมนูอาหาร |
| `kcal` | `int` | แคลอรี่ |
| `protein_g` | `numeric` | โปรตีน (กรัม) |
| `carb_g` | `numeric` | คาร์โบไฮเดรต (กรัม) |
| `fat_g` | `numeric` | ไขมัน (กรัม) |
| `breakdown` | `jsonb` (nullable) | รายการแตกส่วนประกอบอาหารจาก AI |
| `is_favorite` | `boolean` (default `false`) | ปักดาวเป็นเมนูกินบ่อยสำหรับ Quick Add |
| `note` | `text` (nullable) | หมายเหตุ |
| `created_at` | `timestamptz` | เวลาที่บันทึกเข้าระบบ |

### ตารางที่ 3: `body_metrics`

| Column | Type | รายละเอียด |
| --- | --- | --- |
| `id` | `uuid` (PK) | รหัสรายการ |
| `user_id` | `uuid` (FK -> `user_profiles`) | เจ้าของรายการ |
| `recorded_date` | `date` | วันที่วัดสัดส่วน (Unique คู่กับ `user_id`) |
| `weight_kg` | `numeric` | น้ำหนักตัว (กก.) — บังคับกรอก |
| `body_fat_pct` | `numeric` (nullable) | เปอร์เซ็นต์ไขมัน (%) — Optional |
| `muscle_mass_kg` | `numeric` (nullable) | มวลกล้ามเนื้อ (กก.) — Optional |
| `lean_mass_kg` | `numeric` (nullable) | คำนวณอัตโนมัติเมื่อมี `body_fat_pct`: `weight_kg * (1 - body_fat_pct / 100)` |
| `note` | `text` (nullable) | หมายเหตุ (เช่น หลังวันบุฟเฟ่ต์) |

---

## 5. หน้าจอหลักและฟีเจอร์ UI/UX (ภาษาไทย)

1. **หน้าเข้าสู่ระบบ (Login Page):** ปุ่ม **เข้าสู่ระบบด้วย Google** พร้อมคำอธิบายสั้นๆ ของแอป (รองรับ Light & Dark Mode)
2. **หน้าบันทึกอาหารรายวัน (Daily Food Log - หน้าหลัก):**
   * **แถบสลับวันที่:** เลือกดูหรือบันทึกย้อนหลังได้ (วันนี้ / เมื่อวาน / ปฏิทินเลือกวัน) และแสดงสถานะโควตา AI ที่มุมบน
   * **ปุ่มเพิ่มอาหาร 4 ช่องทาง (กดง่ายด้วยมือเดียว):**
     * ถ่ายรูป / เลือกรูปอาหาร พร้อมสวิตช์ **"มื้อบุฟเฟ่ต์ (Buffet)"** และช่องใส่หมายเหตุ (ส่งเป็น Context ให้ AI)
     * พิมพ์ข้อความให้ AI คำนวณ (Text-to-AI)
     * กรอกตัวเลขเอง (Manual Entry)
     * แท็บ **Quick Add ("ปักดาว / กินล่าสุด")** กด 1 ทีเพื่อบันทึกซ้ำเป็นเวลาปัจจุบันพร้อมปรับตัวคูณปริมาณได้
   * **หน้า Preview & Confirm:** แสดง Breakdown ส่วนประกอบ, ปุ่มตัวคูณ `0.5x / 1x / 1.5x`, ช่องแก้ชื่อเมนู/Macro/เวลา `eaten_at`, สวิตช์สลับ Buffet Preset (กรณี AI ตรวจเจอ), และการแจ้งเตือน Soft Warning เมื่อเวลาห่างจากรายการเดิมไม่เกิน 2 นาที
   * **การ์ดสรุปยอดรวมของวัน:** แสดง Progress Bar ครบทั้ง 4 ค่า (**แคลอรี่, โปรตีน, คาร์บ, ไขมัน**) เทียบกับเป้าหมาย
   * **รายการอาหารแบบ Timeline:** เรียงตามเวลา `eaten_at` แสดงรูป Thumbnail จาก Signed URL (ถ้ามี), เวลา, ชื่อเมนู, ป้ายกำกับ `Buffet` / ช่องทางบันทึก, ดู Breakdown ได้, พร้อมปุ่ม **ปักดาว (`is_favorite`)**, **แก้ไข**, และ **ลบ**
3. **หน้าบันทึกสัดส่วนร่างกาย (Body Metrics):**
   * ฟอร์มกรอก **น้ำหนัก (kg)** เป็นค่าหลัก และสามารถเว้นว่าง **% ไขมัน** กับ **มวลกล้ามเนื้อ (kg)** ได้ (Optional)
   * ตารางประวัติการวัด พร้อมแสดงค่า `Lean Mass` ที่คำนวณให้อัตโนมัติเมื่อมีข้อมูล `% ไขมัน`
4. **หน้าสรุปรายสัปดาห์ (Weekly Dashboard):**
   * รวมข้อมูลแยกตามสัปดาห์ (จันทร์–อาทิตย์) เพื่อลดความผันผวนรายวัน แสดงตารางและกราฟแนวโน้มเปรียบเทียบ:
     * แคลอรี่เฉลี่ยต่อวัน (`Avg Kcal/Day`) และโปรตีนเฉลี่ยต่อวัน (`Avg Protein/Day`) โดย **หารด้วยจำนวนวันที่บันทึกจริงในสัปดาห์นั้น** พร้อมป้ายกำกับ `บันทึก X/7 วัน`
     * จำนวนมื้อบุฟเฟ่ต์ในสัปดาห์ (`Buffet Count`)
     * น้ำหนักเฉลี่ยรายสัปดาห์ (`Avg Weight`), ส่วนต่างเทียบสัปดาห์ก่อน (`Weight Change`), % ไขมันเฉลี่ย และมวลกล้ามเนื้อเฉลี่ย (เมื่อมีข้อมูล)
5. **หน้าตั้งค่า (Settings):**
   * ปรับแก้เป้าหมายรายวันครบทั้ง 4 Macro (`Kcal`, `Protein`, `Carb`, `Fat`) พร้อม **เครื่องช่วยคำนวณเป้าเริ่มต้น** (จากน้ำหนักตัว/เป้าหมาย)
   * ปรับค่า Preset ของมื้อ Buffet ครบทั้ง 4 Macro
   * ปุ่มสลับธีมหน้าจอ (**ตามระบบ / สว่าง / มืด**)

---

## 6. Environment Variables ที่ต้องเตรียมสำหรับ Deploy

* `NEXT_PUBLIC_SUPABASE_URL`
* `NEXT_PUBLIC_SUPABASE_ANON_KEY`
* `SUPABASE_SERVICE_ROLE_KEY` (ใช้ฝั่ง Server API Route เท่านั้น)
* `GEMINI_API_KEY` (ใช้ฝั่ง Server API Route เท่านั้น)
* `ADMIN_EMAIL` (อีเมล Google ของคุณสำหรับรับสิทธิ์ `admin` อัตโนมัติ)
