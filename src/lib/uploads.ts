import fs from "node:fs";
import path from "node:path";
import { getStore } from "@netlify/blobs";
import { uploadsDir } from "@/lib/paths";

const STORE_NAME = "uploads";

export const ALLOWED_IMAGE_TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/gif": "gif",
  "image/webp": "webp",
  "image/avif": "avif",
};

export const EXT_TO_CONTENT_TYPE: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  avif: "image/avif",
};

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB (under Netlify's 6 MB payload limit)

function isMissingBlobsEnv(err: unknown): boolean {
  return (
    err instanceof Error &&
    (err.name === "MissingBlobsEnvironmentError" ||
      err.message.includes("MissingBlobsEnvironmentError") ||
      err.message.includes("not configured to use Netlify Blobs"))
  );
}

/** Persist an uploaded image in Netlify Blobs, falling back to local disk in non-Netlify dev. */
export async function saveUploadedImage(
  filename: string,
  data: ArrayBuffer,
  contentType: string,
): Promise<void> {
  try {
    const store = getStore(STORE_NAME);
    await store.set(filename, data, { metadata: { contentType } });
  } catch (err) {
    if (!isMissingBlobsEnv(err) || process.env.NETLIFY === "true") {
      throw err;
    }
    fs.mkdirSync(uploadsDir, { recursive: true });
    fs.writeFileSync(path.join(uploadsDir, filename), Buffer.from(data));
  }
}

/** Read an uploaded image from Netlify Blobs, falling back to local disk in non-Netlify dev. */
export async function readUploadedImage(
  filename: string,
): Promise<{ data: ArrayBuffer; contentType: string } | null> {
  const ext = path.extname(filename).slice(1).toLowerCase();
  const fallbackType = EXT_TO_CONTENT_TYPE[ext] ?? "application/octet-stream";

  try {
    const store = getStore(STORE_NAME);
    const result = await store.getWithMetadata(filename, { type: "arrayBuffer" });
    if (!result) return null;
    const metaType =
      typeof result.metadata?.contentType === "string"
        ? result.metadata.contentType
        : fallbackType;
    return { data: result.data, contentType: metaType };
  } catch (err) {
    if (!isMissingBlobsEnv(err) || process.env.NETLIFY === "true") {
      throw err;
    }
    const file = path.join(uploadsDir, filename);
    if (!file.startsWith(uploadsDir) || !fs.existsSync(file)) {
      return null;
    }
    const buf = fs.readFileSync(file);
    return {
      data: buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength),
      contentType: fallbackType,
    };
  }
}
