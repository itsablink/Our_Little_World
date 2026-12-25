import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/session";
import {
  isDriveConfigured,
  getCategoryDriveFolderId,
  createDriveFolder
} from "@/lib/driveClient";
import { formatFolderNameWithYear } from "@/lib/yearParser";
import { createEvent } from "@/lib/db/eventService";

// Note: No DELETE handler by design (No Delete Policy).

export async function POST(request) {
  const authError = requireAuth(request);
  if (authError) return authError;

  try {
    const body = await request.json();
    const { name, year, categoryId, parentGroup } = body;

    if (!name || !String(name).trim()) {
      return NextResponse.json({ ok: false, error: "Album/Event name is required" }, { status: 400 });
    }
    if (!year || !/^(19|20)\d{2}$/.test(String(year).trim())) {
      return NextResponse.json({ ok: false, error: "A valid 4-digit year is required" }, { status: 400 });
    }
    if (!categoryId) {
      return NextResponse.json({ ok: false, error: "Category is required" }, { status: 400 });
    }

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

    const numericYear = Number(year);
    const formattedFolderName = formatFolderNameWithYear(name, numericYear);
    const parentFolderId = getCategoryDriveFolderId(categoryId);

    const createdFolder = await createDriveFolder({
      name: formattedFolderName,
      parentFolderId
    });

    const event = await createEvent({
      categoryId,
      parentGroup: parentGroup || null,
      label: String(name).trim(),
      year: numericYear,
      driveUrl: createdFolder.driveUrl,
      driveFolderId: createdFolder.id
    });

    return NextResponse.json({
      ok: true,
      event,
      folder: createdFolder
    });
  } catch (error) {
    console.error("[API /api/drive/folders POST Error]", error);
    return NextResponse.json({ ok: false, error: error.message || "Failed to create Drive folder" }, { status: 500 });
  }
}
