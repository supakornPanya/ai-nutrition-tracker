# MacroLens — AI Nutrition & Body Composition Tracker

A full-stack Progressive Web App (PWA) and desktop telemetry workspace for tracking meals, macronutrients, and body composition—powered by multi-provider AI vision (**Gemini**, **OpenAI**, **Anthropic**), live camera barcode scanning, and a defense-in-depth **Supabase / PostgreSQL** backend.

Built with **Next.js 16 (App Router)**, **React 19**, **TypeScript**, and **Tailwind CSS v4** in a **True Graphite Monochrome** design system with full Light & Dark mode support.

---

## Previews

### Desktop Screens (Dark Mode — 1440×900)
![MacroLens Desktop Dark Mode Overview](design/previews/overview-04-desktop-screens.png)

### Desktop Light Showcase (1440×900)
![MacroLens Desktop Light Mode Overview](design/previews/overview-05-desktop-light.png)

### Mobile PWA Screens (Dark Mode — 390×844)
![MacroLens Mobile Dark Mode Overview](design/previews/overview-02-dark-screens.png)

---

## Core Features

### 1. Five Food Logging Channels
- **Photo AI Vision (`photo_ai`):** Client-side image pipeline (`src/lib/image-pipeline.ts`) computes a **SHA-256 hash**, extracts **EXIF `DateTimeOriginal`** metadata *before* compression, and resizes/encodes images to **WebP (≤ 768px)** via HTML Canvas. Includes 2-tier deduplication (hard block on exact hash match + soft warning within 2 minutes).
- **Live Barcode Scanner & Label Fallback (`barcode` / `label_ai`):** Real-time camera scanning with `@zxing/browser` backed by the **OpenFoodFacts v2 API**, with a 1-click fallback to photograph nutrition labels using AI Vision.
- **Natural-Language Text AI (`text_ai`):** Describe Thai or English meals to break down ingredients and estimate macros automatically.
- **Manual Entry (`manual`):** Unlimited free manual logging without consuming AI quota.
- **Quick Add (`quick_add`):** Reuse favorited and recent meals with `0.5x` / `1x` / `1.5x` portion multipliers.

### 2. Hybrid Multi-AI Layer & BYOK (`/settings`)
- Supports **Google Gemini** (default server key: `gemini-3.5-flash-lite`), **OpenAI**, and **Anthropic (Claude)** behind a unified adapter (`src/lib/ai-providers.ts`).
- Strict structured output validation using **Zod** across every provider.
- Choose curated preset models or enter a **Custom Model ID**, with a built-in **Test Connection** endpoint (`/api/ai-settings/test`).
- **Bring Your Own Key (BYOK):** User API keys are encrypted at rest with **AES-256-GCM** (`v1:iv:tag:ciphertext`) and stored in a `service_role`-only table (`user_ai_keys`).

### 3. Fix with AI & Free-Form Ingredient Editor
- **Fix with AI (`/api/fix-food`):** Grants **1 free AI refinement per scan** using a single-use **HMAC-SHA256** token (`freeFixToken`), persisted in PostgreSQL (`consumed_fix_tokens`) to prevent cross-instance replay attacks.
- **Auto-Sum Ingredient Editor:** Edit, add, or remove individual meal components with live macro deltas and undo—available both during AI preview and when editing historical entries.

### 4. Telemetry UI, Body Metrics & Sharing
- **Daily Log (`/`) & History (`/history`):** 7-day strip, compact date picker, monthly **Calendar Heatmap**, weekly food summary, and **server-side paginated** meal list (20/page) with multi-select source/buffet/favorite filters.
- **Body Composition (`/body`):** Track weight, body fat %, and muscle mass. `lean_mass_kg` is computed automatically by PostgreSQL via a `GENERATED ALWAYS AS (...) STORED` column, paired with a 4-week trend sparkline.
- **Shareable PNG Meal Cards:** Generate 1080×1350 PNG cards (`Photo Overlay` or `Stat Card`) via a same-origin image proxy (`/api/food-logs/[id]/image`).
- **Export Backup (`/api/export`):** Download food logs and body metrics as **CSV (UTF-8 BOM)** or **JSON**.
- **Desktop Ergonomics:** Fixed sidebar, 2-column telemetry layout on `lg:` viewports, drag-and-drop / clipboard paste (`Ctrl+V`) image uploads, and keyboard shortcuts (`N`, `←/→`, `?`, `Esc`) that automatically pause while typing or using Thai IME.

### 5. Admin Dashboard (`/admin`)
- **RBAC Enforcement:** Page returns **404 (`notFound()`)** and `/api/admin/*` routes return **403 (`FORBIDDEN`)** for non-admin users.
- **Access Points:** Dedicated **Admin** link in the desktop sidebar and an **Admin Dashboard** entry card in `/settings` on mobile (keeping bottom nav at 5 buttons).
- **3 Tabs:**
  - **Overview & AI:** Total users, 7-day active users, today's Server AI usage vs. Global Daily Cap, 14-day AI usage bar chart, 6-channel food source breakdown, and `food-images` Storage usage.
  - **Users:** Search by email, role filter chips, pagination, quota reset, role management (protected against self-demotion and demoting the primary `ADMIN_EMAIL`), and a **User Drill-down Drawer** with on-demand private image loading.
  - **System & Audit Log:** Expired `consumed_fix_tokens` cleanup, server AI provider readiness status (booleans only), and immutable **Audit Log** (`admin_audit_logs`).

---

## Architecture & Security Highlights

```text
Browser / User
  └─► src/proxy.ts                 # Next.js 16 session refresh & auth gate
        ├─► src/app/**/page.tsx    # Server Components (initial DB fetch + SSR)
        └─► src/app/api/**/route.ts# Thin API Route Handlers (Auth → Zod → Service)
              ├─► src/components/  # Client UI ("use client"), Canvas, Barcode, Shortcuts
              └─► src/lib/         # Pure domain logic, Multi-AI adapters, Crypto, DB clients
                    └─► supabase/migrations/  # PostgreSQL Schema, RLS, Triggers, Atomic RPCs
```

- **Least-Privilege Supabase Clients:** `src/lib/supabase/server.ts` enforces per-user **Row Level Security (RLS)** for standard CRUD, while `src/lib/supabase/admin.ts` (`service_role`) is restricted strictly to sensitive server operations (BYOK decryption, atomic quotas, token nonces, and admin routes).
- **Atomic Quota Protection:** `reserve_ai_quota()` uses PostgreSQL `SELECT ... FOR UPDATE` row locks on both per-user (`3/day`) and global daily usage (`SERVER_AI_GLOBAL_DAILY_CAP`), resetting at midnight `Asia/Bangkok`. Automatically calls `refund_ai_quota()` on AI errors or non-food images.
- **Defense-in-Depth Hardening:**
  - `protect_user_profile_privileged_columns` DB trigger blocks client-side tampering with `role` or `daily_scan_count`.
  - `AES-256-GCM` encryption with random 12-byte IV per key for BYOK storage.
  - `HMAC-SHA256` + `crypto.timingSafeEqual` + DB nonce uniqueness (`23505`) for single-use Fix tokens.
  - Input & path guards in `src/lib/security.ts` (storage path ownership/traversal check, same-origin OAuth redirect sanitizer, PostgREST search sanitizer, sliding-window rate limiter).

---

## Tech Stack

- **Framework:** Next.js 16 (App Router, `proxy.ts`), React 19, TypeScript
- **Styling & Theme:** Tailwind CSS v4 (`@theme inline`), `next-themes`, `lucide-react`
- **Database / Auth / Storage:** Supabase (PostgreSQL, Google OAuth, RLS, Private Storage Bucket)
- **AI & Validation:** `@google/genai`, OpenAI REST API, Anthropic REST API, `zod`
- **Media & Scanning:** `exifr`, HTML Canvas WebP compression, `@zxing/browser`, `@zxing/library`, OpenFoodFacts API v2
- **Testing & Design:** Vitest (`npm test`), FigCraft CLI (`npm run design:build`)

---

## Project Structure

```text
├── design/
│   ├── macrolens-demo.figcraft       # Design source synced with globals.css tokens
│   └── previews/                     # Rendered Dark/Light overview & screen PNGs
├── scripts/
│   └── build-figcraft-demo.mjs       # Reproducible FigCraft build & export script
├── src/
│   ├── proxy.ts                      # Next.js 16 auth middleware gate
│   ├── app/
│   │   ├── page.tsx                  # Daily Food Log (/)
│   │   ├── history/                  # Calendar Heatmap & Paginated List (/history)
│   │   ├── body/                     # Body Composition & 4-week trend (/body)
│   │   ├── settings/                 # Targets, Multi-AI BYOK, Export (/settings)
│   │   ├── admin/                    # Admin Dashboard (/admin — 404 for non-admins)
│   │   ├── login/                    # Google OAuth split-screen login (/login)
│   │   ├── auth/                     # OAuth callback & signout handlers
│   │   └── api/                      # REST endpoints (/api/food-logs, /api/analyze-food, /api/admin/*, ...)
│   ├── components/                   # Client UI components & admin views
│   ├── lib/
│   │   ├── __tests__/                # 17 Vitest unit test files (61 tests)
│   │   ├── supabase/                 # client.ts, server.ts, admin.ts
│   │   ├── ai-*.ts / gemini*.ts      # Multi-AI adapters, catalog, schema, AES-256-GCM crypto
│   │   ├── admin-*.ts                # Admin policy, pure stats, auth guard, data loader
│   │   └── ...                       # image-pipeline, dedup, fix-token, nutrition, security, date-bkk
│   └── types/database.ts             # Shared TypeScript database contracts
├── supabase/migrations/              # 001_init.sql through 006_admin_audit_logs.sql
├── design.md                         # Detailed architecture & design token spec
└── SUPABASE_SETUP.md                 # Step-by-step Supabase setup guide
```

---

## Getting Started

### Prerequisites
- Node.js 20+
- A [Supabase](https://supabase.com) project with Google OAuth configured
- A Google Gemini API key (and optional OpenAI / Anthropic keys)

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env.local` and fill in your values:

| Variable | Required | Description |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Supabase anon / publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Supabase service role key (server-only) |
| `GEMINI_API_KEY` | Yes | Default server Gemini API key |
| `GEMINI_MODEL` | No | Default model (`gemini-3.5-flash-lite`) |
| `OPENAI_API_KEY` | No | Optional server fallback key for OpenAI |
| `ANTHROPIC_API_KEY` | No | Optional server fallback key for Anthropic |
| `AI_KEY_ENCRYPTION_SECRET` | Yes | Secret (16+ chars, 32+ recommended) for AES-256-GCM BYOK encryption |
| `SERVER_AI_GLOBAL_DAILY_CAP` | No | Global daily cap for server AI keys (default: `100`) |
| `ADMIN_EMAIL` | No | Primary Google account email granted `admin` role automatically |

### 3. Run Database Migrations
Execute the SQL files inside `supabase/migrations/` in order in the Supabase SQL Editor (see [SUPABASE_SETUP.md](SUPABASE_SETUP.md) for full details):
1. `001_init.sql` — Core tables, RLS, privileged-column trigger, `food-images` bucket
2. `002_multi_ai_and_food_details.sql` — Multi-AI columns, `user_ai_keys`, `system_ai_daily_usage`, atomic quota RPCs
3. `003_table_grants.sql` — Explicit PostgreSQL `GRANT`/`REVOKE` permissions
4. `004_barcode_and_label_source.sql` — Adds `barcode` and `label_ai` source values
5. `005_consumed_fix_tokens.sql` — Single-use `freeFixToken` nonce table
6. `006_admin_audit_logs.sql` — Admin audit trail table

### 4. Start Development Server
```bash
npm run dev
```
Open `http://localhost:3000`.

---

## Available Scripts

```bash
npm run dev           # Start Next.js development server
npm run build         # Build production bundle
npm run start         # Run production server
npm test              # Run Vitest unit tests (17 test files, 61 tests)
npm run typecheck     # Run TypeScript type check (tsc --noEmit)
npm run lint          # Run ESLint
npm run design:build  # Rebuild FigCraft design file and preview PNGs
```

---

## Documentation
- [design.md](design.md) — Architecture overview, design tokens, and feature breakdown
- [SUPABASE_SETUP.md](SUPABASE_SETUP.md) — Supabase Auth, Storage, and Migration setup instructions
