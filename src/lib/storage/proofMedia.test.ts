import { describe, expect, it } from "vitest";
import {
  clearLocalProofCache,
  compressProofImage,
  computeTargetDimensions,
  deleteLocalProofBlob,
  extractIdbProofKey,
  formatBytes,
  FREE_STORAGE_QUOTA_BYTES,
  getLocalProofBlob,
  getLocalProofCacheStats,
  getLocalProofObjectUrl,
  getQuotaBytesForTier,
  IDB_PROOF_PREFIX,
  IMAGE_QUALITY,
  isCloudProofPath,
  isIdbProofRef,
  MAX_IMAGE_WIDTH,
  MAX_RAW_IMAGE_BYTES,
  PRO_STORAGE_QUOTA_BYTES,
  saveLocalProofBlob,
} from "./proofMedia";

describe("proofMedia constants", () => {
  it("exports expected storage and image compression constants", () => {
    expect(MAX_RAW_IMAGE_BYTES).toBe(5 * 1024 * 1024);
    expect(MAX_IMAGE_WIDTH).toBe(1200);
    expect(IMAGE_QUALITY).toBe(0.75);
    expect(FREE_STORAGE_QUOTA_BYTES).toBe(25 * 1024 * 1024);
    expect(PRO_STORAGE_QUOTA_BYTES).toBe(500 * 1024 * 1024);
    expect(IDB_PROOF_PREFIX).toBe("idb:");
  });
});

describe("computeTargetDimensions", () => {
  it("downscales images wider than 1200px while preserving aspect ratio", () => {
    expect(computeTargetDimensions(2400, 1600)).toEqual({
      width: 1200,
      height: 800,
    });
    expect(computeTargetDimensions(3000, 2000)).toEqual({
      width: 1200,
      height: 800,
    });
    expect(computeTargetDimensions(1920, 1080)).toEqual({
      width: 1200,
      height: 675,
    });
  });

  it("never upscales images at or below max width", () => {
    expect(computeTargetDimensions(1200, 900)).toEqual({
      width: 1200,
      height: 900,
    });
    expect(computeTargetDimensions(800, 600)).toEqual({
      width: 800,
      height: 600,
    });
    expect(computeTargetDimensions(320, 1200)).toEqual({
      width: 320,
      height: 1200,
    });
  });

  it("respects a custom maxWidth parameter", () => {
    expect(computeTargetDimensions(1000, 500, 500)).toEqual({
      width: 500,
      height: 250,
    });
    expect(computeTargetDimensions(400, 200, 500)).toEqual({
      width: 400,
      height: 200,
    });
  });
});

describe("formatBytes", () => {
  it("formats zero, invalid, byte, kilobyte, and megabyte values accurately", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(-50)).toBe("0 B");
    expect(formatBytes(Number.NaN)).toBe("0 B");
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(1024)).toBe("1 KB");
    expect(formatBytes(320 * 1024)).toBe("320 KB");
    expect(formatBytes(1024 * 1024)).toBe("1 MB");
    expect(formatBytes(4.2 * 1024 * 1024)).toBe("4.2 MB");
    expect(formatBytes(FREE_STORAGE_QUOTA_BYTES)).toBe("25 MB");
    expect(formatBytes(PRO_STORAGE_QUOTA_BYTES)).toBe("500 MB");
  });
});

describe("getQuotaBytesForTier", () => {
  it("returns 25MB for free/undefined and 500MB for pro", () => {
    expect(getQuotaBytesForTier("free")).toBe(FREE_STORAGE_QUOTA_BYTES);
    expect(getQuotaBytesForTier(undefined)).toBe(FREE_STORAGE_QUOTA_BYTES);
    expect(getQuotaBytesForTier()).toBe(FREE_STORAGE_QUOTA_BYTES);
    expect(getQuotaBytesForTier("pro")).toBe(PRO_STORAGE_QUOTA_BYTES);
  });
});

describe("proof reference classifiers", () => {
  it("identifies IndexedDB proof references and extracts keys", () => {
    expect(isIdbProofRef("idb:proof-123")).toBe(true);
    expect(isIdbProofRef("idb:")).toBe(false);
    expect(isIdbProofRef("user-1/quest-1.webp")).toBe(false);
    expect(isIdbProofRef("data:image/webp;base64,AAA")).toBe(false);
    expect(isIdbProofRef("https://example.com/proof.webp")).toBe(false);
    expect(isIdbProofRef(null)).toBe(false);
    expect(isIdbProofRef(undefined)).toBe(false);

    expect(extractIdbProofKey("idb:proof-123")).toBe("proof-123");
    expect(extractIdbProofKey("proof-123")).toBe("proof-123");
  });

  it("classifies cloud proof paths separately from idb, data URLs, and http(s) URLs", () => {
    expect(isCloudProofPath("user-123/quest-1-1700000000.webp")).toBe(true);
    expect(isCloudProofPath("idb:proof-123")).toBe(false);
    expect(isCloudProofPath("data:image/png;base64,iVBORw0KGgo=")).toBe(false);
    expect(isCloudProofPath("https://example.com/boss-proofs/a.webp")).toBe(false);
    expect(isCloudProofPath("http://localhost:3000/a.webp")).toBe(false);
    expect(isCloudProofPath("blob:http://localhost:3000/abc")).toBe(false);
    expect(isCloudProofPath("plain-filename.webp")).toBe(false);
    expect(isCloudProofPath("")).toBe(false);
    expect(isCloudProofPath(null)).toBe(false);
    expect(isCloudProofPath(undefined)).toBe(false);
  });
});

describe("compressProofImage", () => {
  it("rejects non-image files with INVALID_IMAGE", async () => {
    const textFile = new File(["plain text"], "notes.txt", {
      type: "text/plain",
    });
    const result = await compressProofImage(textFile);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("INVALID_IMAGE");
    }

    const noMimeFile = new File(["bytes"], "unknown.bin", { type: "" });
    const noMimeResult = await compressProofImage(noMimeFile);
    expect(noMimeResult.ok).toBe(false);
    if (!noMimeResult.ok) {
      expect(noMimeResult.code).toBe("INVALID_IMAGE");
    }
  });

  it("rejects raw image files larger than 5MB with FILE_TOO_LARGE", async () => {
    const oversizedBytes = new Uint8Array(MAX_RAW_IMAGE_BYTES + 1);
    const largeImage = new File([oversizedBytes], "huge.png", {
      type: "image/png",
    });

    const result = await compressProofImage(largeImage);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("FILE_TOO_LARGE");
    }
  });
});

describe("IndexedDB helpers in non-browser environment", () => {
  it("safely no-op and return empty defaults when indexedDB is unavailable", async () => {
    expect(typeof indexedDB).toBe("undefined");

    await expect(getLocalProofBlob("idb:missing-key")).resolves.toBeNull();
    await expect(getLocalProofObjectUrl("idb:missing-key")).resolves.toBeNull();
    await expect(deleteLocalProofBlob("idb:missing-key")).resolves.toBeUndefined();
    await expect(getLocalProofCacheStats()).resolves.toEqual({
      count: 0,
      totalBytes: 0,
      guestOnlyCount: 0,
    });
    await expect(clearLocalProofCache()).resolves.toEqual({
      clearedCount: 0,
      clearedBytes: 0,
    });
    await expect(
      saveLocalProofBlob(new Blob(["img"], { type: "image/webp" }))
    ).rejects.toThrow(/IndexedDB is not available/i);
  });
});
