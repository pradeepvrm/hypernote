import { NextRequest, NextResponse } from "next/server";
import path from "node:path";
import fs from "node:fs";
import { uploadsDir } from "@/lib/paths";

type Params = { params: Promise<{ path: string[] }> };

const TYPES: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  avif: "image/avif",
};

export async function GET(_req: NextRequest, { params }: Params) {
  const { path: segments } = await params;
  const name = segments.join("/");

  // Only serve files that live directly in the uploads folder.
  if (!/^[\w.-]+\.(png|jpe?g|gif|webp|avif)$/i.test(name)) {
    return new NextResponse("Not found", { status: 404 });
  }

  const file = path.join(uploadsDir, name);
  if (!file.startsWith(uploadsDir) || !fs.existsSync(file)) {
    return new NextResponse("Not found", { status: 404 });
  }

  const ext = path.extname(name).slice(1).toLowerCase();
  const body = fs.readFileSync(file);
  return new NextResponse(new Uint8Array(body), {
    headers: {
      "Content-Type": TYPES[ext] ?? "application/octet-stream",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
