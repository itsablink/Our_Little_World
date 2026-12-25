import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireAuth } from "@/lib/session";
import {
  isDriveConfigured,
  getCategoryDriveFolderId,
  getRootFolderId,
  createDriveFolder,
  renameDriveFolder,
  extractDriveErrorMessage
} from "@/lib/driveClient";
import { formatFolderNameWithYear } from "@/lib/yearParser";
import { createEvent, getEventById, updateEventMetadata } from "@/lib/db/eventService";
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

export async function PATCH(request) {
  const authError = requireAuth(request);
  if (authError) return authError;

  try {
    const body = await request.json();
    const { eventId, driveFolderId, newName, year } = body;

    if (!eventId) {
      return NextResponse.json({ ok: false, error: "eventId is required" }, { status: 400 });
    }
    if (!newName || !String(newName).trim()) {
      return NextResponse.json({ ok: false, error: "newName is required" }, { status: 400 });
    }
    if (year !== undefined && year !== null && year !== "" && !/^(19|20)\d{2}$/.test(String(year).trim())) {
      return NextResponse.json({ ok: false, error: "Year must be a valid 4-digit year" }, { status: 400 });
    }

    const existing = await getEventById(eventId);
    if (!existing) {
      return NextResponse.json({ ok: false, error: `Event ${eventId} not found.` }, { status: 404 });
    }

    const nextYear = year !== undefined && year !== null && year !== "" ? Number(year) : existing.year;
    const formattedName = formatFolderNameWithYear(newName, nextYear);
    const targetFolderId = driveFolderId || existing.driveFolderId;

    let renamedFolder = null;
    if (targetFolderId && isDriveConfigured()) {
      renamedFolder = await renameDriveFolder({
        driveFolderId: targetFolderId,
        name: formattedName
      });
    }

    if (nextYear) {
      await ensureYearExists(nextYear);
    }

    const updatedEvent = await updateEventMetadata(eventId, {
      label: String(newName).trim(),
      year: nextYear
    });

    revalidatePath("/home");
    if (existing.year) revalidatePath(`/photos/year/${existing.year}`);
    if (nextYear) revalidatePath(`/photos/year/${nextYear}`);
    if (updatedEvent.categoryId) revalidatePath(`/photos/category/${updatedEvent.categoryId}`);

    return NextResponse.json({
      ok: true,
      event: updatedEvent,
      folder: renamedFolder
    });
  } catch (error) {
    console.error("[API /api/drive/folders PATCH Error]", error);
    return NextResponse.json(
      { ok: false, error: extractDriveErrorMessage(error) },
      { status: 500 }
    );
  }
}
