import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import path from "path";
import { mkdir, writeFile } from "fs/promises";

const ALLOWED_MIME: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
};

const MAX_LOCAL_BYTES = 5 * 1024 * 1024; // 5 MB local disk upload limit
const MAX_INLINE_BYTES = Math.floor(1.5 * 1024 * 1024); // 1.5 MB base64 fallback limit

function buildInlineDataUrlResponse(
  buffer: Buffer,
  mimeType: string,
  filename: string,
  size: number
) {
  if (size > MAX_INLINE_BYTES) {
    return NextResponse.json(
      {
        error:
          "Image exceeds 1.5 MB limit for inline serverless storage. Please upload a smaller image.",
      },
      { status: 400 }
    );
  }

  const dataUrl = `data:${mimeType};base64,${buffer.toString("base64")}`;
  return NextResponse.json(
    {
      url: dataUrl,
      filename,
      size,
      storage: "inline",
    },
    { status: 201 }
  );
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { error: "No image file provided" },
        { status: 400 }
      );
    }

    const ext = ALLOWED_MIME[file.type];
    if (!ext) {
      return NextResponse.json(
        { error: "Unsupported image type. Upload JPG, PNG, WebP, or GIF." },
        { status: 400 }
      );
    }

    if (file.size > MAX_LOCAL_BYTES) {
      return NextResponse.json(
        { error: "Image exceeds 5 MB limit." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const filename = `defect-${Date.now()}-${crypto.randomBytes(6).toString("hex")}${ext}`;

    // Serverless Vercel deployments have a read-only filesystem: return inline data URL
    if (process.env.VERCEL === "1") {
      return buildInlineDataUrlResponse(buffer, file.type, filename, file.size);
    }

    try {
      const uploadDir = path.join(process.cwd(), "public", "uploads");
      await mkdir(uploadDir, { recursive: true });
      await writeFile(path.join(uploadDir, filename), buffer);

      return NextResponse.json(
        {
          url: `/uploads/${filename}`,
          filename,
          size: file.size,
          storage: "local",
        },
        { status: 201 }
      );
    } catch (fsError: unknown) {
      const errCode =
        typeof fsError === "object" && fsError !== null && "code" in fsError
          ? String((fsError as { code?: unknown }).code)
          : "";
      if (errCode === "EROFS" || errCode === "EACCES" || errCode === "EPERM") {
        return buildInlineDataUrlResponse(buffer, file.type, filename, file.size);
      }
      throw fsError;
    }
  } catch (error) {
    console.error("POST /api/uploads error:", error);
    return NextResponse.json(
      { error: "Failed to upload photo" },
      { status: 500 }
    );
  }
}
