import path from "node:path";
import fs from "node:fs";

export const dataDir = process.env.DATA_DIR?.trim()
  ? path.resolve(process.env.DATA_DIR.trim())
  : path.join(process.cwd(), "data");

export const uploadsDir = path.join(dataDir, "uploads");

export function ensureUploadsDir() {
  fs.mkdirSync(uploadsDir, { recursive: true });
}
