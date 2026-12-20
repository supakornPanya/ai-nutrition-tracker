import type { EatenAtSource } from "@/types/database";

export interface DateSourceMeta {
  shortLabel: string;
  label: string;
  description: string;
  badgeClass: string;
}

const DATE_SOURCE_META: Record<EatenAtSource, DateSourceMeta> = {
  image_exif: {
    shortLabel: "จากรูป EXIF",
    label: "จากวัน-เวลาในรูป (EXIF)",
    description: "ดึงจากวัน-เวลาที่ถ่ายภาพจริงในข้อมูล EXIF",
    badgeClass: "bg-teal-soft text-teal",
  },
  upload_now: {
    shortLabel: "เวลาอัปโหลด",
    label: "เวลาอัปโหลด (รูปไม่มีวันที่)",
    description: "รูปนี้ไม่มีข้อมูลวันที่ จึงใช้เวลาปัจจุบันตอนอัปโหลดให้แทน",
    badgeClass: "bg-surface-elevated text-ink-secondary",
  },
  manual: {
    shortLabel: "กำหนดเอง",
    label: "กำหนดเวลาเอง",
    description: "ตั้งค่าวัน-เวลาด้วยตนเอง",
    badgeClass: "bg-amber-soft text-amber",
  },
};

export function getDateSourceMeta(
  source: EatenAtSource | undefined | null
): DateSourceMeta {
  if (source === "image_exif" || source === "manual" || source === "upload_now") {
    return DATE_SOURCE_META[source];
  }
  return DATE_SOURCE_META.upload_now;
}
