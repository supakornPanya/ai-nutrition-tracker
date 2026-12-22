import type { SupabaseClient } from "@supabase/supabase-js";
import { buildStorageImagePath } from "@/lib/dedup";
import { isOwnedStoragePath } from "@/lib/security";

const FOOD_IMAGES_BUCKET = "food-images";
const MAX_FOOD_IMAGE_BYTES = 524_288;

export async function uploadFoodImage(
  supabase: SupabaseClient,
  adminClient: SupabaseClient | null,
  input: {
    userId: string;
    eatenAtIso: string;
    base64: string;
    ext: "webp" | "jpg";
  }
): Promise<{ path: string }> {
  const storagePath = buildStorageImagePath(
    input.userId,
    input.eatenAtIso,
    input.ext
  );
  const buffer = Buffer.from(input.base64, "base64");
  if (buffer.byteLength > MAX_FOOD_IMAGE_BYTES) {
    throw new Error("Image exceeds 512KB limit");
  }
  const contentType = input.ext === "webp" ? "image/webp" : "image/jpeg";

  const { error: uploadError } = await supabase.storage
    .from(FOOD_IMAGES_BUCKET)
    .upload(storagePath, buffer, {
      contentType,
      upsert: false,
    });

  if (!uploadError) {
    return { path: storagePath };
  }

  if (!adminClient) {
    console.error("[food-storage] upload failed:", uploadError);
    throw new Error(uploadError.message);
  }

  console.warn(
    "[food-storage] user-scoped upload failed, attempting admin fallback:",
    uploadError.message
  );

  if (/bucket not found|not found|404/i.test(uploadError.message)) {
    const { error: bucketErr } = await adminClient.storage.createBucket(
      FOOD_IMAGES_BUCKET,
      {
        public: false,
        fileSizeLimit: MAX_FOOD_IMAGE_BYTES,
        allowedMimeTypes: ["image/webp", "image/jpeg"],
      }
    );
    if (bucketErr && !/already exists/i.test(bucketErr.message)) {
      console.warn("[food-storage] createBucket warning:", bucketErr.message);
    }
  }

  const { error: adminUploadError } = await adminClient.storage
    .from(FOOD_IMAGES_BUCKET)
    .upload(storagePath, buffer, {
      contentType,
      upsert: false,
    });

  if (adminUploadError) {
    console.error("[food-storage] admin upload failed:", adminUploadError);
    throw new Error(adminUploadError.message);
  }

  return { path: storagePath };
}

export async function createFoodImageSignedUrlMap(
  supabase: SupabaseClient,
  adminClient: SupabaseClient | null,
  userId: string,
  paths: string[]
): Promise<Map<string, string>> {
  const safePaths = Array.from(
    new Set(paths.filter((p) => isOwnedStoragePath(p, userId)))
  );
  const urlMap = new Map<string, string>();
  if (safePaths.length === 0) {
    return urlMap;
  }

  const { data: userSigned, error: userErr } = await supabase.storage
    .from(FOOD_IMAGES_BUCKET)
    .createSignedUrls(safePaths, 3600);

  if (!userErr && userSigned && userSigned.length > 0) {
    for (const item of userSigned) {
      if (item.path && item.signedUrl) {
        urlMap.set(item.path, item.signedUrl);
      }
    }
    if (urlMap.size > 0) {
      return urlMap;
    }
  }

  if (adminClient) {
    const { data: adminSigned } = await adminClient.storage
      .from(FOOD_IMAGES_BUCKET)
      .createSignedUrls(safePaths, 3600);

    for (const item of adminSigned ?? []) {
      if (item.path && item.signedUrl) {
        urlMap.set(item.path, item.signedUrl);
      }
    }
  }

  return urlMap;
}
