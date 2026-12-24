"use client";

import {
  ArrowRight,
  CheckCircle2,
  Download,
  KeyRound,
  PlugZap,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { AppShell } from "@/components/app-shell";
import { ThemeToggle } from "@/components/theme-toggle";
import {
  AI_PROVIDER_CATALOG,
  AI_PROVIDER_LIST,
  getDefaultModelForProvider,
  isPresetModel,
} from "@/lib/ai-catalog";
import type { AiSettingsSummary } from "@/lib/ai-settings-server";
import {
  calculateInitialMacroTargets,
  type NutritionGoal,
} from "@/lib/nutrition";
import { getQuotaDisplay } from "@/lib/ui-format";
import type { AiProvider, UserProfile } from "@/types/database";

interface SettingsViewProps {
  email: string;
  initialProfile: UserProfile | null;
  initialAiSettings: AiSettingsSummary;
}

const CUSTOM_MODEL_SENTINEL = "__custom__";

export function SettingsView({
  email,
  initialProfile,
  initialAiSettings,
}: SettingsViewProps) {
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

  // AI Provider & Model Settings state
  const [aiSettings, setAiSettings] =
    useState<AiSettingsSummary>(initialAiSettings);
  const [aiProvider, setAiProvider] = useState<AiProvider>(
    initialAiSettings.ai_provider
  );
  const [aiModel, setAiModel] = useState<string>(initialAiSettings.ai_model);
  const [useCustomModel, setUseCustomModel] = useState<boolean>(
    !isPresetModel(initialAiSettings.ai_provider, initialAiSettings.ai_model)
  );
  const [byokInput, setByokInput] = useState("");
  const [aiBusy, setAiBusy] = useState<"save" | "test" | "delete" | null>(
    null
  );
  const [aiFeedback, setAiFeedback] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);
  const [exportFrom, setExportFrom] = useState("");
  const [exportTo, setExportTo] = useState("");

  const buildExportUrl = (format: "csv" | "json", scope: "all" | "food" | "body") => {
    const params = new URLSearchParams({ format, scope });
    if (exportFrom) params.set("from", exportFrom);
    if (exportTo) params.set("to", exportTo);
    return `/api/export?${params.toString()}`;
  };

  const quota = getQuotaDisplay(initialProfile);
  const currentProviderInfo = AI_PROVIDER_CATALOG[aiProvider];
  const currentByokHint = aiSettings.byokHints[aiProvider];
  const hasServerKey = aiSettings.serverProviders[aiProvider];
  const canUseServerKey =
    hasServerKey && (aiSettings.role === "admin" || aiProvider === "gemini");

  function handleSelectProvider(nextProvider: AiProvider) {
    setAiProvider(nextProvider);
    setByokInput("");
    setAiFeedback(null);
    const nextDefault = getDefaultModelForProvider(nextProvider);
    setAiModel(nextDefault);
    setUseCustomModel(false);
  }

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

  async function handleSaveAiSettings() {
    if (aiBusy) return;
    const trimmedModel = aiModel.trim();
    if (!trimmedModel) {
      setAiFeedback({ ok: false, text: "กรุณาระบุชื่อ Model" });
      return;
    }

    setAiBusy("save");
    setAiFeedback(null);
    try {
      const res = await fetch("/api/ai-settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ai_provider: aiProvider,
          ai_model: trimmedModel,
          apiKey: byokInput.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        if (data?.code === "ENCRYPTION_NOT_CONFIGURED") {
          setAiFeedback({
            ok: false,
            text: "ยังไม่ได้ตั้งค่า AI_KEY_ENCRYPTION_SECRET บนเซิร์ฟเวอร์ จึงยังไม่สามารถบันทึก BYOK Key ได้",
          });
        } else {
          setAiFeedback({
            ok: false,
            text: "บันทึกการตั้งค่า AI ไม่สำเร็จ กรุณาตรวจสอบชื่อ Model หรือลองใหม่",
          });
        }
        return;
      }

      setAiSettings(data as AiSettingsSummary);
      setByokInput("");
      setAiFeedback({
        ok: true,
        text: `บันทึก AI (${currentProviderInfo.shortLabel} · ${trimmedModel}) เรียบร้อยแล้ว`,
      });
    } catch {
      setAiFeedback({ ok: false, text: "เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ" });
    } finally {
      setAiBusy(null);
    }
  }

  async function handleRemoveByokKey() {
    if (aiBusy) return;
    setAiBusy("delete");
    setAiFeedback(null);
    try {
      const res = await fetch("/api/ai-settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ai_provider: aiProvider,
          ai_model: aiModel.trim() || currentProviderInfo.defaultModel,
          removeApiKey: true,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setAiFeedback({ ok: false, text: "ลบคีย์ไม่สำเร็จ กรุณาลองใหม่" });
        return;
      }
      setAiSettings(data as AiSettingsSummary);
      setAiFeedback({
        ok: true,
        text: `ลบ BYOK Key ของ ${currentProviderInfo.shortLabel} แล้ว`,
      });
    } catch {
      setAiFeedback({ ok: false, text: "เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ" });
    } finally {
      setAiBusy(null);
    }
  }

  async function handleTestAiConnection() {
    if (aiBusy) return;
    const trimmedModel = aiModel.trim();
    if (!trimmedModel) {
      setAiFeedback({ ok: false, text: "กรุณาระบุชื่อ Model ก่อนทดสอบ" });
      return;
    }

    setAiBusy("test");
    setAiFeedback(null);
    try {
      const res = await fetch("/api/ai-settings/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: aiProvider,
          model: trimmedModel,
          apiKey: byokInput.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.ok) {
        const srcText =
          data.keySource === "input"
            ? "คีย์ที่กรอก"
            : data.keySource === "byok"
              ? "BYOK ส่วนตัว"
              : "คีย์เซิร์ฟเวอร์";
        setAiFeedback({
          ok: true,
          text: `เชื่อมต่อสำเร็จ (${srcText} · ${data.latencyMs} ms)`,
        });
        return;
      }

      if (data?.code === "BYOK_REQUIRED") {
        setAiFeedback({
          ok: false,
          text: `การใช้งาน ${currentProviderInfo.shortLabel} ต้องใส่ BYOK API Key ของคุณเอง`,
        });
      } else if (data?.code === "PROVIDER_NOT_CONFIGURED") {
        setAiFeedback({
          ok: false,
          text: `ยังไม่มีคีย์สำหรับ ${currentProviderInfo.shortLabel} กรุณาใส่ BYOK API Key`,
        });
      } else if (data?.reason === "MODEL_UNAVAILABLE") {
        setAiFeedback({
          ok: false,
          text: "ไม่พบ Model นี้หรือถูกปิดใช้งานแล้ว กรุณาเลือก Model อื่น",
        });
      } else if (data?.reason === "AUTH_ERROR") {
        setAiFeedback({
          ok: false,
          text: "API Key ไม่ถูกต้องหรือไม่มีสิทธิ์เข้าถึง Model นี้",
        });
      } else if (data?.reason === "RATE_LIMITED") {
        setAiFeedback({
          ok: false,
          text: "คีย์นี้ติด Rate Limit ชั่วคราว กรุณารอสักครู่",
        });
      } else {
        setAiFeedback({
          ok: false,
          text: "ทดสอบเชื่อมต่อไม่สำเร็จ กรุณาตรวจสอบคีย์และชื่อ Model",
        });
      }
    } catch {
      setAiFeedback({ ok: false, text: "เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ" });
    } finally {
      setAiBusy(null);
    }
  }

  const initialLetter = (email[0] ?? "M").toUpperCase();

  return (
    <AppShell isAdmin={initialProfile?.role === "admin"}>
      {/* Header */}
      <header className="flex h-9 items-center justify-between">
        <h1 className="text-lg font-bold text-ink-primary lg:text-[22px]">
          ตั้งค่า
        </h1>
        <span className="tnum text-xs font-semibold text-ink-secondary">
          {quota.isAdmin ? "Admin · Unlimited" : `User · ${quota.label}`}
        </span>
      </header>

      {/* Account Banner */}
      <section className="flex items-center justify-between gap-3 border-b border-border-subtle pb-4 lg:rounded-2xl lg:border lg:bg-surface lg:px-5 lg:py-4">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border-subtle bg-surface-elevated text-sm font-bold text-ink-primary">
            {initialLetter}
          </div>
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold text-ink-primary lg:text-sm">
              {email}
            </p>
            <p className="text-[11px] text-ink-muted">
              {quota.isAdmin
                ? "สิทธิ์ Admin • วิเคราะห์ AI ไม่จำกัด"
                : "สิทธิ์ User • โควตาคีย์เซิร์ฟเวอร์ 3 ครั้ง/วัน (หรือใส่ BYOK ไม่จำกัด)"}
            </p>
          </div>
        </div>
        <form action="/auth/signout" method="post" className="hidden lg:block">
          <button
            type="submit"
            className="h-9 rounded-[10px] border border-border-subtle bg-surface-elevated px-4 text-xs font-semibold text-ink-secondary transition-colors hover:border-border-accent hover:text-ink-primary"
          >
            ออกจากระบบ
          </button>
        </form>
      </section>

      {initialProfile?.role === "admin" && (
        <Link
          href="/admin"
          className="flex items-center justify-between gap-3 rounded-2xl border border-border-subtle bg-surface px-4 py-3.5 transition-colors hover:border-border-accent lg:px-5"
        >
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-ink-primary">
              <ShieldCheck aria-hidden="true" className="h-[18px] w-[18px]" />
            </div>
            <div className="min-w-0">
              <p className="text-[13px] font-bold text-ink-primary">
                Admin Dashboard
              </p>
              <p className="text-[11px] text-ink-muted">
                ดูภาพรวมระบบ โควตา AI จัดการผู้ใช้ และ Audit Log
              </p>
            </div>
          </div>
          <ArrowRight
            aria-hidden="true"
            className="h-4 w-4 shrink-0 text-ink-muted"
          />
        </Link>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-start lg:gap-8">
        {/* Left Column on Desktop: Macro Targets + Buffet + Theme */}
        <div className="space-y-5 lg:order-1">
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

              <div className="grid grid-cols-4 gap-2.5 rounded-[14px] border border-border-subtle bg-surface p-3.5 lg:p-4">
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
              <div className="grid grid-cols-4 gap-2.5 rounded-[14px] border border-border-subtle bg-surface p-3.5 lg:p-4">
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
              {saving ? "กำลังบันทึก..." : "บันทึกการตั้งค่าเป้าหมาย"}
            </button>
          </form>

          {/* Theme Switcher */}
          <section className="space-y-2 pt-1">
            <h2 className="text-[13px] font-bold text-ink-primary">
              ธีมหน้าจอ (Light / Dark Mode)
            </h2>
            <ThemeToggle />
          </section>
        </div>

        {/* Right Column on Desktop: Multi-AI Settings & Export Backup */}
        <div className="space-y-5 lg:order-2">
          {/* AI Provider & Model Settings (Hybrid + BYOK) */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-[13px] font-bold text-ink-primary">
                ตั้งค่า AI (Provider &amp; Model)
              </h2>
              <span className="rounded-full bg-teal-soft px-2 py-0.5 text-[10px] font-semibold text-teal">
                Hybrid
              </span>
            </div>

            <div className="space-y-3 rounded-[14px] border border-border-subtle bg-surface p-3.5 lg:p-4">
              {/* Provider Tabs */}
              <div className="grid grid-cols-3 gap-1 rounded-xl bg-surface-elevated p-1">
                {AI_PROVIDER_LIST.map((p) => {
                  const active = aiProvider === p.id;
                  const hasOwnKey = Boolean(aiSettings.byokHints[p.id]);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleSelectProvider(p.id)}
                      className={`rounded-[9px] py-2 text-[11px] transition-colors ${
                        active
                          ? "bg-accent font-bold text-on-accent"
                          : "font-semibold text-ink-secondary hover:text-ink-primary"
                      }`}
                    >
                      {p.shortLabel}
                      {hasOwnKey ? " ✓" : ""}
                    </button>
                  );
                })}
              </div>

              {/* Model Selector + Custom ID */}
              <div className="space-y-2">
                <label className="block">
                  <span className="mb-1 block text-[11px] font-semibold text-ink-secondary">
                    เลือก Model ({currentProviderInfo.label})
                  </span>
                  <select
                    value={useCustomModel ? CUSTOM_MODEL_SENTINEL : aiModel}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === CUSTOM_MODEL_SENTINEL) {
                        setUseCustomModel(true);
                      } else {
                        setUseCustomModel(false);
                        setAiModel(val);
                      }
                    }}
                    className="h-10 w-full rounded-[10px] border border-border-subtle bg-surface-elevated px-2.5 text-xs font-semibold text-ink-primary outline-none focus:border-border-accent"
                  >
                    {currentProviderInfo.models.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                        {m.badge ? ` (${m.badge})` : ""}
                      </option>
                    ))}
                    <option value={CUSTOM_MODEL_SENTINEL}>
                      กำหนดชื่อ Model เอง (Custom ID)
                    </option>
                  </select>
                </label>

                {useCustomModel && (
                  <input
                    type="text"
                    value={aiModel}
                    onChange={(e) => setAiModel(e.target.value)}
                    placeholder="เช่น gemini-3.5-flash-lite หรือ gpt-4.1"
                    className="tnum h-9 w-full rounded-[10px] border border-border-subtle bg-surface-elevated px-3 text-xs font-medium text-ink-primary placeholder:text-ink-muted outline-none focus:border-border-accent"
                  />
                )}
              </div>

              {/* BYOK API Key & Hybrid Policy */}
              <div className="space-y-2 border-t border-border-subtle pt-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-[11px] font-semibold text-ink-secondary">
                    <KeyRound className="h-3.5 w-3.5" />
                    <span>API Key ส่วนตัว (BYOK)</span>
                  </span>
                  {currentByokHint ? (
                    <span className="tnum rounded-full bg-teal-soft px-2 py-0.5 text-[10px] font-semibold text-teal">
                      ตั้งค่าแล้ว {currentByokHint}
                    </span>
                  ) : canUseServerKey ? (
                    <span className="rounded-full bg-surface-elevated px-2 py-0.5 text-[10px] font-semibold text-ink-secondary">
                      ใช้คีย์เซิร์ฟเวอร์
                    </span>
                  ) : (
                    <span className="rounded-full bg-amber-soft px-2 py-0.5 text-[10px] font-semibold text-amber">
                      ต้องใส่ BYOK Key
                    </span>
                  )}
                </div>

                <div className="flex gap-2">
                  <input
                    type="password"
                    autoComplete="off"
                    value={byokInput}
                    onChange={(e) => setByokInput(e.target.value)}
                    placeholder={
                      currentByokHint
                        ? `ใส่คีย์ใหม่เพื่อเปลี่ยน (${currentByokHint})`
                        : `วาง API Key (${currentProviderInfo.keyPlaceholder})`
                    }
                    className="h-9 min-w-0 flex-1 rounded-[10px] border border-border-subtle bg-surface-elevated px-3 text-xs text-ink-primary placeholder:text-ink-muted outline-none focus:border-border-accent"
                  />
                  {currentByokHint && (
                    <button
                      type="button"
                      disabled={aiBusy !== null}
                      onClick={handleRemoveByokKey}
                      aria-label="ลบ BYOK Key"
                      className="flex h-9 shrink-0 items-center gap-1 rounded-[10px] border border-rose/40 bg-rose-soft px-2.5 text-[11px] font-semibold text-rose disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>ลบ</span>
                    </button>
                  )}
                </div>

                <p className="text-[10px] leading-relaxed text-ink-muted">
                  {currentByokHint
                    ? "กำลังใช้ BYOK Key ของคุณ (เข้ารหัส AES-256-GCM) — ไม่ติดโควตา 3 ครั้ง/วัน"
                    : aiProvider === "gemini"
                      ? `หากไม่ใส่คีย์ ระบบจะใช้คีย์เซิร์ฟเวอร์ให้ฟรี 3 ครั้ง/วัน (เพดานรวม ${aiSettings.globalDailyCap} ครั้ง/วัน)`
                      : `สำหรับ ${currentProviderInfo.shortLabel} ผู้ใช้ทั่วไปต้องใส่ BYOK Key ของตัวเอง (Admin ใช้คีย์เซิร์ฟเวอร์ได้)`}
                </p>
              </div>

              {aiFeedback && (
                <p
                  className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-[11px] font-medium ${
                    aiFeedback.ok
                      ? "border border-teal/40 bg-teal-soft/50 text-teal"
                      : "border border-rose/40 bg-rose-soft/50 text-rose"
                  }`}
                >
                  {aiFeedback.ok && <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />}
                  <span>{aiFeedback.text}</span>
                </p>
              )}

              <div className="grid grid-cols-2 gap-2 pt-0.5">
                <button
                  type="button"
                  disabled={aiBusy !== null}
                  onClick={handleTestAiConnection}
                  className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-border-subtle bg-surface-elevated text-xs font-semibold text-ink-primary transition-colors hover:border-border-accent disabled:opacity-50"
                >
                  <PlugZap className="h-3.5 w-3.5" />
                  <span>{aiBusy === "test" ? "กำลังทดสอบ..." : "ทดสอบการเชื่อมต่อ"}</span>
                </button>
                <button
                  type="button"
                  disabled={aiBusy !== null}
                  onClick={handleSaveAiSettings}
                  className="h-10 rounded-xl bg-accent text-xs font-semibold text-on-accent transition-opacity hover:opacity-90 disabled:opacity-50"
                >
                  {aiBusy === "save" ? "กำลังบันทึก..." : "บันทึกการตั้งค่า AI"}
                </button>
              </div>
            </div>
          </section>

          {/* Export Backup (CSV / JSON) */}
          <section className="space-y-2 pt-1">
            <h2 className="text-[13px] font-bold text-ink-primary">
              สำรองและส่งออกข้อมูล (Export)
            </h2>
            <div className="space-y-3 rounded-[14px] border border-border-subtle bg-surface p-3.5 lg:p-4">
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="mb-1 block text-[10px] text-ink-muted">
                    จากวันที่ (ไม่บังคับ)
                  </span>
                  <input
                    type="date"
                    value={exportFrom}
                    onChange={(e) => setExportFrom(e.target.value)}
                    className="tnum h-9 w-full rounded-[10px] border border-border-subtle bg-surface-elevated px-2.5 text-xs text-ink-primary outline-none"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-[10px] text-ink-muted">
                    ถึงวันที่ (ไม่บังคับ)
                  </span>
                  <input
                    type="date"
                    value={exportTo}
                    onChange={(e) => setExportTo(e.target.value)}
                    className="tnum h-9 w-full rounded-[10px] border border-border-subtle bg-surface-elevated px-2.5 text-xs text-ink-primary outline-none"
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <a
                  href={buildExportUrl("csv", "food")}
                  className="flex h-9 items-center justify-center gap-1.5 rounded-xl border border-border-subtle bg-surface-elevated text-[11px] font-semibold text-ink-primary hover:border-border-accent"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>CSV อาหาร (Excel)</span>
                </a>
                <a
                  href={buildExportUrl("csv", "body")}
                  className="flex h-9 items-center justify-center gap-1.5 rounded-xl border border-border-subtle bg-surface-elevated text-[11px] font-semibold text-ink-primary hover:border-border-accent"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>CSV สัดส่วน (Excel)</span>
                </a>
              </div>
              <a
                href={buildExportUrl("json", "all")}
                className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-accent text-xs font-semibold text-on-accent transition-opacity hover:opacity-90"
              >
                <Download className="h-3.5 w-3.5" />
                <span>ดาวน์โหลด JSON สำรองข้อมูลทั้งหมด</span>
              </a>
            </div>
          </section>
        </div>
      </div>

      {/* Mobile/Tablet Sign Out */}
      <form action="/auth/signout" method="post" className="pt-2 lg:hidden">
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
