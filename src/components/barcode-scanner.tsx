"use client";

import { BrowserMultiFormatReader, type IScannerControls } from "@zxing/browser";
import { BarcodeFormat, DecodeHintType } from "@zxing/library";
import { useEffect, useRef, useState } from "react";

interface BarcodeScannerProps {
  onDetected: (code: string) => void;
}

export function BarcodeScanner({ onDetected }: BarcodeScannerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const onDetectedRef = useRef(onDetected);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    onDetectedRef.current = onDetected;
  }, [onDetected]);

  useEffect(() => {
    let controls: IScannerControls | null = null;
    let active = true;

    const hints = new Map<DecodeHintType, unknown>();
    hints.set(DecodeHintType.POSSIBLE_FORMATS, [
      BarcodeFormat.EAN_13,
      BarcodeFormat.EAN_8,
      BarcodeFormat.UPC_A,
      BarcodeFormat.UPC_E,
      BarcodeFormat.CODE_128,
    ]);
    const reader = new BrowserMultiFormatReader(hints);

    async function start() {
      if (!videoRef.current) return;
      try {
        controls = await reader.decodeFromConstraints(
          {
            video: {
              facingMode: "environment",
              width: { ideal: 1280 },
              height: { ideal: 720 },
            },
          },
          videoRef.current,
          (result) => {
            if (!active || !result) return;
            const text = result.getText().trim();
            if (text) {
              active = false;
              controls?.stop();
              onDetectedRef.current(text);
            }
          }
        );
      } catch {
        if (active) {
          setError(
            "ไม่สามารถเปิดกล้องได้ กรุณาอนุญาตสิทธิ์กล้องหรือพิมพ์เลขบาร์โค้ดด้านล่าง"
          );
        }
      }
    }

    void start();

    return () => {
      active = false;
      controls?.stop();
    };
  }, []);

  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-border-subtle bg-black">
      <video
        ref={videoRef}
        muted
        playsInline
        className="h-full w-full object-cover"
      />
      {error ? (
        <div className="absolute inset-0 flex items-center justify-center bg-black/80 p-4 text-center text-xs text-rose">
          {error}
        </div>
      ) : (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="h-24 w-64 rounded-xl border-2 border-dashed border-white/60 bg-black/15" />
        </div>
      )}
    </div>
  );
}
