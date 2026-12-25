import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireAuth } from "@/lib/session";
import {
  isDriveConfigured,
  getCategoryDriveFolderId,
  getRootFolderId,
  createDriveFolder,
  extractDriveErrorMessage
} from "@/lib/driveClient";
import { formatFolderNameWithYear } from "@/lib/yearParser";
import { createEvent } from "@/lib/db/eventService";
import { ensureYearExists } from "@/lib/db/yearService";

// Note: No DELETE handler by design (No Delete Policy).

export async function POST(request) {
  const authError = requireAuth(request);
  if (authError) return authError;

  try {
    const body = await request.json();
    const { name, year, categoryId, parentGroup, isTopLevelCategory } = body;

    if (!name || !String(name).trim()) {
      return NextResponse.json({ ok: false, error: "Album/Event name is required" }, { status: 400 });
    }
    if (!year || !/^(19|20)\d{2}$/.test(String(year).trim())) {
      return NextResponse.json({ ok: false, error: "A valid 4-digit year is required" }, { status: 400 });
    }
    if (!isTopLevelCategory && !categoryId) {
      return NextResponse.json({ ok: false, error: "Category is required" }, { status: 400 });
    }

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

    // 3-level hierarchy: PHOTOS -> Category -> Event Subfolder
    const parentFolderId = isTopLevelCategory
      ? getRootFolderId()
      : getCategoryDriveFolderId(categoryId);

    if (!parentFolderId) {
      return NextResponse.json(
        { ok: false, error: `Could not resolve a valid Drive parent folder for category "${categoryId}".` },
        { status: 400 }
      );
    }

    const numericYear = Number(year);
    const formattedFolderName = formatFolderNameWithYear(name, numericYear);

    const createdFolder = await createDriveFolder({
      name: formattedFolderName,
      parentFolderId
    });

    await ensureYearExists(numericYear);

    const event = await createEvent({
      categoryId: categoryId || "trips",
      parentGroup: parentGroup || null,
      label: String(name).trim(),
      year: numericYear,
      driveUrl: createdFolder.driveUrl,
      driveFolderId: createdFolder.id
    });

    revalidatePath("/home");
    revalidatePath(`/photos/year/${numericYear}`);
    if (event.categoryId) {
      revalidatePath(`/photos/category/${event.categoryId}`);
    }

    return NextResponse.json({
      ok: true,
      event,
      folder: createdFolder
    });
  } catch (error) {
    console.error("[API /api/drive/folders POST Error]", error);
    return NextResponse.json(
      { ok: false, error: extractDriveErrorMessage(error) },
      { status: 500 }
    );
  }
}
