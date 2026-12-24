export const MAX_RAW_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_IMAGE_WIDTH = 1200;
export const IMAGE_QUALITY = 0.75;
export const FREE_STORAGE_QUOTA_BYTES = 25 * 1024 * 1024; // 25 MB
export const PRO_STORAGE_QUOTA_BYTES = 500 * 1024 * 1024; // 500 MB
export const IDB_PROOF_PREFIX = "idb:";

const PROOF_MEDIA_DB_NAME = "eudaimonia_proof_media_v1";
const PROOF_MEDIA_DB_VERSION = 1;
const PROOF_MEDIA_STORE_NAME = "proof_blobs";

interface ProofBlobRecord {
  key: string;
  blob: Blob;
  bytes: number;
  mimeType: string;
  isGuestOnly: boolean;
  createdAt: number;
}

export type CompressProofImageResult =
  | {
      ok: true;
      blob: Blob;
      previewUrl: string;
      mimeType: "image/webp" | "image/jpeg";
      bytes: number;
      width: number;
      height: number;
    }
  | {
      ok: false;
      code: "INVALID_IMAGE" | "FILE_TOO_LARGE" | "COMPRESSION_FAILED";
      message: string;
    };

export function isIdbProofRef(ref?: string | null): boolean {
  return (
    typeof ref === "string" &&
    ref.startsWith(IDB_PROOF_PREFIX) &&
    ref.length > IDB_PROOF_PREFIX.length
  );
}

export function extractIdbProofKey(ref: string): string {
  return ref.startsWith(IDB_PROOF_PREFIX)
    ? ref.slice(IDB_PROOF_PREFIX.length)
    : ref;
}

export function isCloudProofPath(ref?: string | null): boolean {
  if (typeof ref !== "string") return false;
  const trimmed = ref.trim();
  if (!trimmed) return false;
  if (
    trimmed.startsWith(IDB_PROOF_PREFIX) ||
    trimmed.startsWith("data:") ||
    trimmed.startsWith("blob:") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://")
  ) {
    return false;
  }
  return trimmed.includes("/");
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return "0 B";
  }
  if (bytes < 1024) {
    return `${Math.round(bytes)} B`;
  }
  const kb = bytes / 1024;
  if (kb < 1024) {
    return `${Math.round(kb)} KB`;
  }
  const mb = kb / 1024;
  if (mb < 1024) {
    return `${mb >= 100 ? Math.round(mb) : Number(mb.toFixed(1))} MB`;
  }
  const gb = mb / 1024;
  return `${Number(gb.toFixed(2))} GB`;
}

export function getQuotaBytesForTier(tier?: "free" | "pro"): number {
  return tier === "pro" ? PRO_STORAGE_QUOTA_BYTES : FREE_STORAGE_QUOTA_BYTES;
}

export function computeTargetDimensions(
  width: number,
  height: number,
  maxWidth: number = MAX_IMAGE_WIDTH
): { width: number; height: number } {
  const safeWidth = Math.max(1, Math.round(width));
  const safeHeight = Math.max(1, Math.round(height));
  const safeMaxWidth = Math.max(1, Math.round(maxWidth));

  if (safeWidth <= safeMaxWidth) {
    return { width: safeWidth, height: safeHeight };
  }

  const scale = safeMaxWidth / safeWidth;
  return {
    width: safeMaxWidth,
    height: Math.max(1, Math.round(safeHeight * scale)),
  };
}

function loadImageElement(objectUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to decode image."));
    img.src = objectUrl;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: "image/webp" | "image/jpeg",
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

export async function compressProofImage(
  file: File
): Promise<CompressProofImageResult> {
  if (!file || !file.type || !file.type.startsWith("image/")) {
    return {
      ok: false,
      code: "INVALID_IMAGE",
      message: "Please select a valid image file.",
    };
  }

  if (file.size > MAX_RAW_IMAGE_BYTES) {
    return {
      ok: false,
      code: "FILE_TOO_LARGE",
      message: `Image exceeds the ${formatBytes(MAX_RAW_IMAGE_BYTES)} upload limit.`,
    };
  }

  if (
    typeof document === "undefined" ||
    typeof URL === "undefined" ||
    typeof URL.createObjectURL !== "function"
  ) {
    return {
      ok: false,
      code: "COMPRESSION_FAILED",
      message: "Image compression is only available in the browser.",
    };
  }

  const sourceUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(sourceUrl);
    const naturalWidth = img.naturalWidth || img.width;
    const naturalHeight = img.naturalHeight || img.height;

    if (!naturalWidth || !naturalHeight) {
      return {
        ok: false,
        code: "COMPRESSION_FAILED",
        message: "Could not read image dimensions.",
      };
    }

    const { width, height } = computeTargetDimensions(
      naturalWidth,
      naturalHeight,
      MAX_IMAGE_WIDTH
    );

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return {
        ok: false,
        code: "COMPRESSION_FAILED",
        message: "Canvas 2D context is unavailable.",
      };
    }

    ctx.drawImage(img, 0, 0, width, height);

    let finalBlob: Blob | null = await canvasToBlob(
      canvas,
      "image/webp",
      IMAGE_QUALITY
    );
    let finalMime: "image/webp" | "image/jpeg" = "image/webp";

    if (!finalBlob || finalBlob.type !== "image/webp") {
      // Fill white background before JPEG fallback so transparent PNGs don't render black
      ctx.save();
      ctx.globalCompositeOperation = "destination-over";
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, width, height);
      ctx.restore();

      finalBlob = await canvasToBlob(canvas, "image/jpeg", IMAGE_QUALITY);
      finalMime = "image/jpeg";
    }

    if (!finalBlob) {
      return {
        ok: false,
        code: "COMPRESSION_FAILED",
        message: "Failed to compress image.",
      };
    }

    const previewUrl = URL.createObjectURL(finalBlob);
    return {
      ok: true,
      blob: finalBlob,
      previewUrl,
      mimeType: finalMime,
      bytes: finalBlob.size,
      width,
      height,
    };
  } catch (err) {
    return {
      ok: false,
      code: "COMPRESSION_FAILED",
      message:
        err instanceof Error ? err.message : "Failed to compress image.",
    };
  } finally {
    URL.revokeObjectURL(sourceUrl);
  }
}

function openProofMediaDb(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || typeof indexedDB === "undefined") {
    return Promise.resolve(null);
  }

  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(
        PROOF_MEDIA_DB_NAME,
        PROOF_MEDIA_DB_VERSION
      );
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(PROOF_MEDIA_STORE_NAME)) {
          db.createObjectStore(PROOF_MEDIA_STORE_NAME, { keyPath: "key" });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function generateProofKey(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  return `proof_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export async function saveLocalProofBlob(
  blob: Blob,
  options?: { key?: string; isGuestOnly?: boolean }
): Promise<string> {
  const db = await openProofMediaDb();
  if (!db) {
    throw new Error("IndexedDB is not available in this environment.");
  }

  const key = options?.key?.trim() || generateProofKey();
  const record: ProofBlobRecord = {
    key,
    blob,
    bytes: blob.size,
    mimeType: blob.type || "image/webp",
    isGuestOnly: Boolean(options?.isGuestOnly),
    createdAt: Date.now(),
  };

  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(PROOF_MEDIA_STORE_NAME, "readwrite");
      const store = tx.objectStore(PROOF_MEDIA_STORE_NAME);
      store.put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () =>
        reject(tx.error ?? new Error("Failed to save proof image locally."));
      tx.onabort = () =>
        reject(tx.error ?? new Error("Local proof save transaction aborted."));
    });
    return `${IDB_PROOF_PREFIX}${key}`;
  } finally {
    db.close();
  }
}

export async function getLocalProofBlob(ref: string): Promise<Blob | null> {
  const db = await openProofMediaDb();
  if (!db) return null;

  const key = extractIdbProofKey(ref);
  if (!key) {
    db.close();
    return null;
  }

  try {
    return await new Promise<Blob | null>((resolve) => {
      const tx = db.transaction(PROOF_MEDIA_STORE_NAME, "readonly");
      const store = tx.objectStore(PROOF_MEDIA_STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => {
        const record = req.result as ProofBlobRecord | undefined;
        resolve(record?.blob ?? null);
      };
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  } finally {
    db.close();
  }
}

export async function getLocalProofObjectUrl(
  ref: string
): Promise<string | null> {
  if (typeof URL === "undefined" || typeof URL.createObjectURL !== "function") {
    return null;
  }
  const blob = await getLocalProofBlob(ref);
  if (!blob) return null;
  return URL.createObjectURL(blob);
}

export async function deleteLocalProofBlob(ref: string): Promise<void> {
  const db = await openProofMediaDb();
  if (!db) return;

  const key = extractIdbProofKey(ref);
  if (!key) {
    db.close();
    return;
  }

  try {
    await new Promise<void>((resolve) => {
      const tx = db.transaction(PROOF_MEDIA_STORE_NAME, "readwrite");
      const store = tx.objectStore(PROOF_MEDIA_STORE_NAME);
      store.delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    });
  } catch {
    // safe no-op
  } finally {
    db.close();
  }
}

export async function getLocalProofCacheStats(): Promise<{
  count: number;
  totalBytes: number;
  guestOnlyCount: number;
}> {
  const db = await openProofMediaDb();
  if (!db) {
    return { count: 0, totalBytes: 0, guestOnlyCount: 0 };
  }

  try {
    return await new Promise<{
      count: number;
      totalBytes: number;
      guestOnlyCount: number;
    }>((resolve) => {
      const tx = db.transaction(PROOF_MEDIA_STORE_NAME, "readonly");
      const store = tx.objectStore(PROOF_MEDIA_STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const records = (req.result as ProofBlobRecord[] | undefined) ?? [];
        let totalBytes = 0;
        let guestOnlyCount = 0;
        for (const rec of records) {
          totalBytes +=
            typeof rec.bytes === "number" ? rec.bytes : rec.blob?.size ?? 0;
          if (rec.isGuestOnly) {
            guestOnlyCount += 1;
          }
        }
        resolve({
          count: records.length,
          totalBytes,
          guestOnlyCount,
        });
      };
      req.onerror = () =>
        resolve({ count: 0, totalBytes: 0, guestOnlyCount: 0 });
    });
  } catch {
    return { count: 0, totalBytes: 0, guestOnlyCount: 0 };
  } finally {
    db.close();
  }
}

export async function clearLocalProofCache(): Promise<{
  clearedCount: number;
  clearedBytes: number;
}> {
  const stats = await getLocalProofCacheStats();
  const db = await openProofMediaDb();

  if (db) {
    try {
      await new Promise<void>((resolve) => {
        const tx = db.transaction(PROOF_MEDIA_STORE_NAME, "readwrite");
        const store = tx.objectStore(PROOF_MEDIA_STORE_NAME);
        store.clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
        tx.onabort = () => resolve();
      });
    } catch {
      // safe no-op
    } finally {
      db.close();
    }
  }

  if (typeof window !== "undefined" && "caches" in window && window.caches) {
    try {
      const cacheNames = await window.caches.keys();
      await Promise.all(
        cacheNames
          .filter((name) => /eudaimonia/i.test(name))
          .map((name) => window.caches.delete(name))
      );
    } catch {
      // safe no-op
    }
  }

  return {
    clearedCount: stats.count,
    clearedBytes: stats.totalBytes,
  };
}
