"use client";

import { useState } from "react";
import { AppShell } from "@/components/app-shell";
import { ThemeToggle } from "@/components/theme-toggle";
import {
  calculateInitialMacroTargets,
  type NutritionGoal,
} from "@/lib/nutrition";
import { getQuotaDisplay } from "@/lib/ui-format";
import type { UserProfile } from "@/types/database";

interface SettingsViewProps {
  email: string;
  initialProfile: UserProfile | null;
}

export function SettingsView({ email, initialProfile }: SettingsViewProps) {
  const [targetKcal, setTargetKcal] = useState(
    String(initialProfile?.target_kcal ?? 2200)
  );
  const [targetProtein, setTargetProtein] = useState(
    String(initialProfile?.target_protein_g ?? 140)
  );
  const [targetCarb, setTargetCarb] = useState(
    String(initialProfile?.target_carb_g ?? 220)
  );
  const [targetFat, setTargetFat] = useState(
    String(initialProfile?.target_fat_g ?? 70)
  );

  const [buffetKcal, setBuffetKcal] = useState(
    String(initialProfile?.buffet_default_kcal ?? 2000)
  );
  const [buffetProtein, setBuffetProtein] = useState(
    String(initialProfile?.buffet_default_protein ?? 90)
  );
  const [buffetCarb, setBuffetCarb] = useState(
    String(initialProfile?.buffet_default_carb ?? 220)
  );
  const [buffetFat, setBuffetFat] = useState(
    String(initialProfile?.buffet_default_fat ?? 85)
  );

  const [showCalc, setShowCalc] = useState(false);
  const [calcWeight, setCalcWeight] = useState("70");
  const [calcGoal, setCalcGoal] = useState<NutritionGoal>("cut");

  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const quota = getQuotaDisplay(initialProfile);

  function applyCalculator() {
    const w = Number(calcWeight);
    if (!Number.isFinite(w) || w <= 0) return;
    const res = calculateInitialMacroTargets({ weightKg: w, goal: calcGoal });
    setTargetKcal(String(res.target_kcal));
    setTargetProtein(String(res.target_protein_g));
    setTargetCarb(String(res.target_carb_g));
    setTargetFat(String(res.target_fat_g));
    setShowCalc(false);
    setSavedMsg("คำนวณค่าเริ่มต้นแล้ว — กดบันทึกการตั้งค่าเพื่อยืนยัน");
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setSavedMsg(null);

    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          target_kcal: Math.max(500, Math.round(Number(targetKcal) || 2200)),
          target_protein_g: Math.max(0, Math.round(Number(targetProtein) || 0)),
          target_carb_g: Math.max(0, Math.round(Number(targetCarb) || 0)),
          target_fat_g: Math.max(0, Math.round(Number(targetFat) || 0)),
          buffet_default_kcal: Math.max(0, Math.round(Number(buffetKcal) || 0)),
          buffet_default_protein: Math.max(
            0,
            Math.round(Number(buffetProtein) || 0)
          ),
          buffet_default_carb: Math.max(0, Math.round(Number(buffetCarb) || 0)),
          buffet_default_fat: Math.max(0, Math.round(Number(buffetFat) || 0)),
        }),
      });
      const data = await res.json();
      setSavedMsg(
        data.ok ? "บันทึกการตั้งค่าเรียบร้อย" : "บันทึกไม่สำเร็จ กรุณาลองใหม่"
      );
    } catch {
      setSavedMsg("เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ");
    } finally {
      setSaving(false);
    }
  }

  const initialLetter = (email[0] ?? "M").toUpperCase();

  return (
    <AppShell>
      {/* Header */}
      <header className="flex h-9 items-center justify-between">
        <h1 className="text-lg font-bold text-ink-primary">ตั้งค่า</h1>
        <span className="tnum text-xs font-semibold text-ink-secondary">
          {quota.isAdmin ? "Admin · Unlimited" : `User · ${quota.label}`}
        </span>
      </header>

      {/* Borderless Account Row */}
      <section className="flex items-center gap-3 border-b border-border-subtle pb-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border-subtle bg-surface-elevated text-sm font-bold text-ink-primary">
          {initialLetter}
        </div>
        <div className="min-w-0">
          <p className="truncate text-[13px] font-semibold text-ink-primary">
            {email}
          </p>
          <p className="text-[11px] text-ink-muted">
            {quota.isAdmin
              ? "สิทธิ์ Admin • วิเคราะห์ AI ไม่จำกัด"
              : "สิทธิ์ User • โควตา AI 3 ครั้ง/วัน"}
          </p>
        </div>
      </section>

      <form onSubmit={handleSave} className="space-y-4">
        {/* Daily 4 Macro Targets (1 flat card, 4 columns) */}
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-[13px] font-bold text-ink-primary">
              เป้าหมายรายวัน (4 Macro)
            </h2>
            <button
              type="button"
              onClick={() => setShowCalc((v) => !v)}
              className="text-[11px] font-semibold text-ink-secondary underline-offset-2 hover:text-ink-primary hover:underline"
            >
              {showCalc ? "ปิดตัวคำนวณ" : "คำนวณเป้าเริ่มต้น"}
            </button>
          </div>

          {showCalc && (
            <div className="space-y-2.5 rounded-[14px] border border-border-accent bg-surface-elevated p-3.5">
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="mb-1 block text-[10px] text-ink-muted">
                    น้ำหนักตัว (kg)
                  </span>
                  <input
                    type="number"
                    step="0.5"
                    min={20}
                    value={calcWeight}
                    onChange={(e) => setCalcWeight(e.target.value)}
                    className="tnum h-9 w-full rounded-lg border border-border-subtle bg-surface px-2.5 text-xs font-bold text-ink-primary outline-none"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-[10px] text-ink-muted">
                    เป้าหมาย
                  </span>
                  <select
                    value={calcGoal}
                    onChange={(e) =>
                      setCalcGoal(e.target.value as NutritionGoal)
                    }
                    className="h-9 w-full rounded-lg border border-border-subtle bg-surface px-2 text-xs font-semibold text-ink-primary outline-none"
                  >
                    <option value="cut">ลดไขมัน (Cut)</option>
                    <option value="maintain">รักษาน้ำหนัก</option>
                    <option value="bulk">เพิ่มกล้าม (Bulk)</option>
                  </select>
                </label>
              </div>
              <button
                type="button"
                onClick={applyCalculator}
                className="h-8 w-full rounded-lg bg-accent text-xs font-semibold text-on-accent"
              >
                นำค่าไปเติมในเป้าหมาย
              </button>
            </div>
          )}

          <div className="grid grid-cols-4 gap-2.5 rounded-[14px] border border-border-subtle bg-surface p-3.5">
            <label className="block">
              <span className="block text-[10px] text-ink-muted">Kcal</span>
              <input
                type="number"
                value={targetKcal}
                onChange={(e) => setTargetKcal(e.target.value)}
                className="tnum mt-0.5 w-full bg-transparent text-[15px] font-bold text-ink-primary outline-none"
              />
            </label>
            <label className="block">
              <span className="block text-[10px] text-ink-muted">โปรตีน(g)</span>
              <input
                type="number"
                value={targetProtein}
                onChange={(e) => setTargetProtein(e.target.value)}
                className="tnum mt-0.5 w-full bg-transparent text-[15px] font-bold text-teal outline-none"
              />
            </label>
            <label className="block">
              <span className="block text-[10px] text-ink-muted">คาร์บ(g)</span>
              <input
                type="number"
                value={targetCarb}
                onChange={(e) => setTargetCarb(e.target.value)}
                className="tnum mt-0.5 w-full bg-transparent text-[15px] font-bold text-amber outline-none"
              />
            </label>
            <label className="block">
              <span className="block text-[10px] text-ink-muted">ไขมัน(g)</span>
              <input
                type="number"
                value={targetFat}
                onChange={(e) => setTargetFat(e.target.value)}
                className="tnum mt-0.5 w-full bg-transparent text-[15px] font-bold text-rose outline-none"
              />
            </label>
          </div>
        </section>

        {/* Buffet Preset (1 flat card, 4 columns) */}
        <section className="space-y-2">
          <h2 className="text-[13px] font-bold text-ink-primary">
            ค่ากลางมื้อ Buffet (4 Macro)
          </h2>
          <div className="grid grid-cols-4 gap-2.5 rounded-[14px] border border-border-subtle bg-surface p-3.5">
            <label className="block">
              <span className="block text-[10px] text-ink-muted">Kcal</span>
              <input
                type="number"
                value={buffetKcal}
                onChange={(e) => setBuffetKcal(e.target.value)}
                className="tnum mt-0.5 w-full bg-transparent text-[15px] font-bold text-amber outline-none"
              />
            </label>
            <label className="block">
              <span className="block text-[10px] text-ink-muted">โปรตีน(g)</span>
              <input
                type="number"
                value={buffetProtein}
                onChange={(e) => setBuffetProtein(e.target.value)}
                className="tnum mt-0.5 w-full bg-transparent text-[15px] font-bold text-ink-primary outline-none"
              />
            </label>
            <label className="block">
              <span className="block text-[10px] text-ink-muted">คาร์บ(g)</span>
              <input
                type="number"
                value={buffetCarb}
                onChange={(e) => setBuffetCarb(e.target.value)}
                className="tnum mt-0.5 w-full bg-transparent text-[15px] font-bold text-ink-primary outline-none"
              />
            </label>
            <label className="block">
              <span className="block text-[10px] text-ink-muted">ไขมัน(g)</span>
              <input
                type="number"
                value={buffetFat}
                onChange={(e) => setBuffetFat(e.target.value)}
                className="tnum mt-0.5 w-full bg-transparent text-[15px] font-bold text-ink-primary outline-none"
              />
            </label>
          </div>
        </section>

        {savedMsg && (
          <p className="text-xs font-medium text-teal">{savedMsg}</p>
        )}

        <button
          type="submit"
          disabled={saving}
          className="h-11 w-full rounded-xl bg-accent text-xs font-semibold text-on-accent transition-opacity hover:opacity-90 disabled:opacity-45"
        >
          {saving ? "กำลังบันทึก..." : "บันทึกการตั้งค่า"}
        </button>
      </form>

      {/* Theme Switcher */}
      <section className="space-y-2 pt-1">
        <h2 className="text-[13px] font-bold text-ink-primary">
          ธีมหน้าจอ (Light / Dark Mode)
        </h2>
        <ThemeToggle />
      </section>

      <form action="/auth/signout" method="post" className="pt-2">
        <button
          type="submit"
          className="h-11 w-full rounded-xl border border-border-subtle bg-surface text-xs font-semibold text-ink-secondary transition-colors hover:border-border-accent hover:text-ink-primary"
        >
          ออกจากระบบ
        </button>
      </form>
    </AppShell>
  );
}
