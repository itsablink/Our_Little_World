import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/session";
import {
  isDriveConfigured,
  getLettersFolderId,
  getRootFolderId,
  validateAllowedFolder,
  uploadFileToDrive
} from "@/lib/driveClient";
import { createLetter } from "@/lib/db/letterService";

// Note: No DELETE handler by design (No Delete Policy).

export async function POST(request) {
  const authError = requireAuth(request);
  if (authError) return authError;

  try {
    if (!isDriveConfigured()) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Google Drive Service Account is not configured yet (missing GOOGLE_SERVICE_ACCOUNT_EMAIL / GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY)."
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
      mimeType: file.type || "application/octet-stream",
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
    return NextResponse.json({ ok: false, error: error.message || "Failed to upload file to Drive" }, { status: 500 });
  }
}
