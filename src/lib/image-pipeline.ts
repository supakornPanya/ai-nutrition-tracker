import exifr from "exifr";

export interface CompressedFoodImage {
  blob: Blob;
  base64: string;
  mimeType: "image/webp" | "image/jpeg";
  ext: "webp" | "jpg";
  imageHash: string;
  eatenAt: Date;
  fromExif: boolean;
  width: number;
  height: number;
}

/**
 * Computes a lowercase hex SHA-256 digest using Web Crypto (`crypto.subtle`).
 */
export async function sha256Hex(
  data: ArrayBuffer | Uint8Array
): Promise<string> {
  const bytes =
    data instanceof Uint8Array ? data : new Uint8Array(data);
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const hashBuffer = await globalThis.crypto.subtle.digest("SHA-256", copy.buffer);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Extracts `DateTimeOriginal` / `CreateDate` from EXIF metadata, falling back to `new Date()`.
 */
export async function extractExifEatenAt(
  file: Blob
): Promise<{ eatenAt: Date; fromExif: boolean }> {
  try {
    const parsed = await exifr.parse(file, {
      pick: ["DateTimeOriginal", "CreateDate"],
    });
    const rawDate = parsed?.DateTimeOriginal ?? parsed?.CreateDate;
    if (rawDate instanceof Date && !Number.isNaN(rawDate.getTime())) {
      return { eatenAt: rawDate, fromExif: true };
    }
    if (typeof rawDate === "string") {
      const d = new Date(rawDate);
      if (!Number.isNaN(d.getTime())) {
        return { eatenAt: d, fromExif: true };
      }
    }
  } catch {
    // Missing or unreadable EXIF falls back to current time
  }
  return { eatenAt: new Date(), fromExif: false };
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result;
      if (typeof result !== "string") {
        reject(new Error("Failed to encode image as base64"));
        return;
      }
      const commaIdx = result.indexOf(",");
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(reader.error ?? new Error("FileReader error"));
    reader.readAsDataURL(blob);
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

/**
 * Client-side pipeline:
 * 1. Computes SHA-256 hash of the original file for exact-duplicate Hard Block.
 * 2. Reads EXIF `DateTimeOriginal` before compression.
 * 3. Resizes width <= 768px and encodes to WebP (quality 0.7), falling back to JPEG if needed.
 */
export async function compressFoodImage(
  file: File,
  opts?: { maxWidth?: number; quality?: number }
): Promise<CompressedFoodImage> {
  const maxWidth = opts?.maxWidth ?? 768;
  const quality = opts?.quality ?? 0.7;

  const [rawBuffer, exif] = await Promise.all([
    file.arrayBuffer(),
    extractExifEatenAt(file),
  ]);
  const imageHash = await sha256Hex(rawBuffer);

  const bitmap = await createImageBitmap(file);
  const scale = bitmap.width > maxWidth ? maxWidth / bitmap.width : 1;
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    throw new Error("Canvas 2D context unavailable");
  }
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  let blob = await canvasToBlob(canvas, "image/webp", quality);
  let mimeType: "image/webp" | "image/jpeg" = "image/webp";
  let ext: "webp" | "jpg" = "webp";

  if (!blob || blob.type !== "image/webp") {
    blob = await canvasToBlob(canvas, "image/jpeg", quality);
    mimeType = "image/jpeg";
    ext = "jpg";
  }

  if (!blob) {
    throw new Error("Failed to compress food image");
  }

  const base64 = await blobToBase64(blob);

  return {
    blob,
    base64,
    mimeType,
    ext,
    imageHash,
    eatenAt: exif.eatenAt,
    fromExif: exif.fromExif,
    width,
    height,
  };
}
