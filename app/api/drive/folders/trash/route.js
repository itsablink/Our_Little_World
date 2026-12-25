import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireAuth } from "@/lib/session";
import { isDriveConfigured, trashDriveFolder, extractDriveErrorMessage } from "@/lib/driveClient";
import { archiveEvent, getEventById } from "@/lib/db/eventService";

// Safe Delete: moves Drive folder to Trash (recoverable for 30 days) and archives DB row.
// Never permanently deletes files (drive.files.delete is never called).

export async function POST(request) {
  const authError = requireAuth(request);
  if (authError) return authError;

  try {
    const body = await request.json();
    const { eventId, driveFolderId } = body;

    if (!eventId) {
      return NextResponse.json({ ok: false, error: "eventId is required" }, { status: 400 });
    }

    const existing = await getEventById(eventId);
    if (!existing) {
      return NextResponse.json({ ok: false, error: `Event ${eventId} not found.` }, { status: 404 });
    }

    const folderIdToTrash = driveFolderId || existing.driveFolderId;
    let driveResult = { trashed: false, notFound: true };

    if (folderIdToTrash && isDriveConfigured()) {
      driveResult = await trashDriveFolder(folderIdToTrash);
    }

    const archived = await archiveEvent(eventId);

    revalidatePath("/home");
    if (archived.year) revalidatePath(`/photos/year/${archived.year}`);
    if (archived.categoryId) revalidatePath(`/photos/category/${archived.categoryId}`);

    return NextResponse.json({
      ok: true,
      archived,
      drive: driveResult
    });
  } catch (error) {
    console.error("[API /api/drive/folders/trash POST Error]", error);
    return NextResponse.json(
      { ok: false, error: extractDriveErrorMessage(error) },
      { status: 500 }
    );
  }
}
