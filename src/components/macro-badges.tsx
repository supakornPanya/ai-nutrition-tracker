"use client";

import { Droplet, Drumstick, Wheat } from "lucide-react";

interface MacroBadgesProps {
  protein: number;
  carb: number;
  fat: number;
  showBar?: boolean;
}

function roundMacro(n: number): string {
  const num = Number(n) || 0;
  return Number.isInteger(num) ? String(num) : (Math.round(num * 10) / 10).toString();
}

export function MacroBadges({
  protein,
  carb,
  fat,
  showBar = false,
}: MacroBadgesProps) {
  const pKcal = Math.max(0, (Number(protein) || 0) * 4);
  const cKcal = Math.max(0, (Number(carb) || 0) * 4);
  const fKcal = Math.max(0, (Number(fat) || 0) * 9);
  const totalKcal = pKcal + cKcal + fKcal;

  const pPct = totalKcal > 0 ? (pKcal / totalKcal) * 100 : 0;
  const cPct = totalKcal > 0 ? (cKcal / totalKcal) * 100 : 0;
  const fPct = totalKcal > 0 ? (fKcal / totalKcal) * 100 : 0;

  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] font-semibold">
        <span
          className="tnum inline-flex items-center gap-1 text-teal"
          title="โปรตีน"
          aria-label={`โปรตีน ${roundMacro(protein)} กรัม`}
        >
          <Drumstick aria-hidden="true" className="h-3 w-3 shrink-0" strokeWidth={2.1} />
          <span>{roundMacro(protein)}g</span>
        </span>
        <span
          className="tnum inline-flex items-center gap-1 text-amber"
          title="คาร์โบไฮเดรต"
          aria-label={`คาร์โบไฮเดรต ${roundMacro(carb)} กรัม`}
        >
          <Wheat aria-hidden="true" className="h-3 w-3 shrink-0" strokeWidth={2.1} />
          <span>{roundMacro(carb)}g</span>
        </span>
        <span
          className="tnum inline-flex items-center gap-1 text-rose"
          title="ไขมัน"
          aria-label={`ไขมัน ${roundMacro(fat)} กรัม`}
        >
          <Droplet aria-hidden="true" className="h-3 w-3 shrink-0" strokeWidth={2.1} />
          <span>{roundMacro(fat)}g</span>
        </span>
      </div>

      {showBar && (
        <div
          aria-hidden="true"
          className="flex h-[3px] w-full gap-[2px] overflow-hidden rounded-full bg-surface-elevated"
        >
          {totalKcal > 0 && (
            <>
              {pPct > 0 && (
                <div className="h-full bg-teal" style={{ width: `${pPct}%` }} />
              )}
              {cPct > 0 && (
                <div className="h-full bg-amber" style={{ width: `${cPct}%` }} />
              )}
              {fPct > 0 && (
                <div className="h-full bg-rose" style={{ width: `${fPct}%` }} />
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
