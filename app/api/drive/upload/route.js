import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/session";
import {
  isDriveConfigured,
  getLettersFolderId,
  getRootFolderId,
  validateAllowedFolder,
  uploadFileToDrive,
  extractDriveErrorMessage
} from "@/lib/driveClient";
import { createLetter } from "@/lib/db/letterService";

// Note: No DELETE handler by design (No Delete Policy).

function resolveMimeType(file) {
  if (file.type && file.type !== "application/octet-stream") return file.type;
  const lower = String(file.name || "").toLowerCase();
  if (lower.endsWith(".mov")) return "video/quicktime";
  if (lower.endsWith(".mp4")) return "video/mp4";
  if (lower.endsWith(".m4v")) return "video/x-m4v";
  if (lower.endsWith(".webm")) return "video/webm";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".pdf")) return "application/pdf";
  return file.type || "application/octet-stream";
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

    const formData = await request.formData();
    const file = formData.get("file");
    const uploadType = String(formData.get("type") || "media"); // media | letter | cover
    const rawTargetFolderId = formData.get("targetFolderId") ? String(formData.get("targetFolderId")).trim() : "";

    if (!file || typeof file === "string") {
      return NextResponse.json({ ok: false, error: "A file is required" }, { status: 400 });
    }

    let targetFolderId = rawTargetFolderId;
    if (!targetFolderId) {
      targetFolderId = uploadType === "letter" ? getLettersFolderId() : getRootFolderId();
    }

    if (!targetFolderId) {
      return NextResponse.json({ ok: false, error: "No target Drive folder configured" }, { status: 400 });
    }

    const allowed = await validateAllowedFolder(targetFolderId);
    if (!allowed) {
      return NextResponse.json({ ok: false, error: "Target folder is outside allowed Drive root" }, { status: 403 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const uploaded = await uploadFileToDrive({
      buffer,
      fileName: file.name || `upload-${Date.now()}`,
      mimeType: resolveMimeType(file),
      targetFolderId
    });

    let letter = null;
    if (uploadType === "letter") {
      const title = String(formData.get("title") || file.name || "Handwritten Letter").trim();
      const date = String(formData.get("date") || "").trim();
      const description = String(formData.get("description") || "").trim();
      letter = await createLetter({
        title,
        date,
        description,
        imageUrl: uploaded.viewUrl,
        driveFileId: uploaded.id
      });
    }

    return NextResponse.json({
      ok: true,
      ...uploaded,
      letter
    });
  } catch (error) {
    console.error("[API /api/drive/upload POST Error]", error);
    return NextResponse.json({ ok: false, error: extractDriveErrorMessage(error) }, { status: 500 });
  }
}
