import { NextRequest, NextResponse } from "next/server";
import { readUploadedImage } from "@/lib/uploads";

type Params = { params: Promise<{ path: string[] }> };

export async function GET(_req: NextRequest, { params }: Params) {
  const { path: segments } = await params;
  const name = segments.join("/");

  // Only serve valid uploaded image filenames.
  if (!/^[\w.-]+\.(png|jpe?g|gif|webp|avif)$/i.test(name)) {
    return new NextResponse("Not found", { status: 404 });
  }

  const image = await readUploadedImage(name);
  if (!image) {
    return new NextResponse("Not found", { status: 404 });
  }

  return new NextResponse(image.data, {
    headers: {
      "Content-Type": image.contentType,
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
