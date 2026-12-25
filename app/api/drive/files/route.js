import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/session";
import { isDriveConfigured, listDriveFiles, validateAllowedFolder } from "@/lib/driveClient";

// Note: No DELETE handler by design (No Delete Policy).

export async function GET(request) {
  const authError = requireAuth(request);
  if (authError) return authError;

  try {
    const { searchParams } = new URL(request.url);
    const folderId = searchParams.get("folderId");

    if (!folderId) {
      return NextResponse.json({ ok: false, error: "folderId is required" }, { status: 400 });
    }
    if (!isDriveConfigured()) {
      return NextResponse.json({ ok: false, error: "Google Drive is not configured on the server" }, { status: 503 });
    }

    const allowed = await validateAllowedFolder(folderId);
    if (!allowed) {
      return NextResponse.json({ ok: false, error: "Folder is outside allowed Drive root" }, { status: 403 });
    }

    const files = await listDriveFiles(folderId);
    return NextResponse.json({ ok: true, files });
  } catch (error) {
    console.error("[API /api/drive/files GET Error]", error);
    return NextResponse.json({ ok: false, error: error.message || "Failed to list Drive files" }, { status: 500 });
  }
}
