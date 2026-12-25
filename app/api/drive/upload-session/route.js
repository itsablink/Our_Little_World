import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/session";
import {
  isDriveConfigured,
  getRootFolderId,
  getLettersFolderId,
  validateAllowedFolder,
  createResumableUploadSession,
  extractDriveErrorMessage
} from "@/lib/driveClient";

// Note: No DELETE handler by design (No Delete Policy).

function resolveMimeType(fileName, rawType) {
  if (rawType && rawType !== "application/octet-stream") return rawType;
  const lower = String(fileName || "").toLowerCase();
  if (lower.endsWith(".mov")) return "video/quicktime";
  if (lower.endsWith(".mp4")) return "video/mp4";
  if (lower.endsWith(".m4v")) return "video/x-m4v";
  if (lower.endsWith(".webm")) return "video/webm";
  if (lower.endsWith(".avi")) return "video/x-msvideo";
  if (lower.endsWith(".mkv")) return "video/x-matroska";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".heic")) return "image/heic";
  if (lower.endsWith(".gif")) return "image/gif";
  return rawType || "application/octet-stream";
}

export async function POST(request) {
  const authError = requireAuth(request);
  if (authError) return authError;

  try {
    if (!isDriveConfigured()) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Google Drive OAuth 2.0 is not configured yet (missing GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, or GOOGLE_REFRESH_TOKEN)."
        },
        { status: 503 }
      );
    }

    const body = await request.json();
    const { fileName, mimeType, fileSize, targetFolderId: rawTarget, type = "media" } = body;

    if (!fileName || !String(fileName).trim()) {
      return NextResponse.json({ ok: false, error: "fileName is required" }, { status: 400 });
    }

    let targetFolderId = rawTarget ? String(rawTarget).trim() : "";
    if (!targetFolderId) {
      targetFolderId = type === "letter" ? getLettersFolderId() : getRootFolderId();
    }

    if (!targetFolderId) {
      return NextResponse.json({ ok: false, error: "No target Drive folder configured" }, { status: 400 });
    }

    const allowed = await validateAllowedFolder(targetFolderId);
    if (!allowed) {
      return NextResponse.json({ ok: false, error: "Target folder is outside allowed Drive root" }, { status: 403 });
    }

    const resolvedMime = resolveMimeType(fileName, mimeType);
    const origin = request.headers.get("origin") || undefined;

    const session = await createResumableUploadSession({
      fileName: String(fileName).trim(),
      mimeType: resolvedMime,
      fileSize,
      targetFolderId,
      origin
    });

    return NextResponse.json({
      ok: true,
      sessionUrl: session.sessionUrl,
      targetFolderId: session.targetFolderId,
      mimeType: resolvedMime
    });
  } catch (error) {
    console.error("[API /api/drive/upload-session POST Error]", error);
    return NextResponse.json(
      { ok: false, error: extractDriveErrorMessage(error) },
      { status: 500 }
    );
  }
}
