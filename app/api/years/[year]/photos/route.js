import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/session";
import { isDriveConfigured, listDriveFiles } from "@/lib/driveClient";
import { listEvents } from "@/lib/db/eventService";
import { buildCategoriesFromEvents, buildYearIndex } from "@/lib/photoIndex";
import seedEvents from "@/data/events.json";

export const dynamic = "force-dynamic";
export const revalidate = 0;

// Note: No DELETE handler by design (No Delete Policy).

export async function GET(request, { params }) {
  const authError = requireAuth(request);
  if (authError) return authError;

  const year = Number(params.year);
  if (!Number.isInteger(year) || year < 1900 || year > 2099) {
    return NextResponse.json({ ok: false, error: "Invalid year" }, { status: 400 });
  }

  try {
    let categories = seedEvents;
    try {
      const dbEvents = await listEvents();
      categories = buildCategoriesFromEvents(dbEvents);
    } catch {
      categories = seedEvents;
    }

    const index = buildYearIndex(categories);
    const yearEvents = index[year] || [];

    if (!isDriveConfigured()) {
      return NextResponse.json({
        ok: true,
        configured: false,
        photos: [],
        message:
          "Google Drive OAuth 2.0 is not configured yet (missing GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, or GOOGLE_REFRESH_TOKEN)."
      });
    }

    const folderEntries = [];
    const seenFolders = new Set();
    for (const ev of yearEvents) {
      if (ev.driveFolderId && !seenFolders.has(ev.driveFolderId)) {
        seenFolders.add(ev.driveFolderId);
        folderEntries.push({ folderId: ev.driveFolderId, eventLabel: ev.label });
      }
    }

    if (folderEntries.length === 0) {
      return NextResponse.json({ ok: true, configured: true, photos: [] });
    }

    const results = await Promise.allSettled(
      folderEntries.map(async ({ folderId, eventLabel }) => {
        const files = await listDriveFiles(folderId);
        return files
          .filter((f) => f.mimeType && f.mimeType.startsWith("image/"))
          .map((f) => ({ ...f, eventLabel }));
      })
    );

    const seenFileIds = new Set();
    const photos = [];
    for (const res of results) {
      if (res.status === "fulfilled") {
        for (const photo of res.value) {
          if (!seenFileIds.has(photo.id)) {
            seenFileIds.add(photo.id);
            photos.push(photo);
          }
        }
      }
    }

    return NextResponse.json({ ok: true, configured: true, photos });
  } catch (error) {
    console.error("[API /api/years/[year]/photos GET Error]", error);
    return NextResponse.json({ ok: false, error: error.message || "Failed to load year photos" }, { status: 500 });
  }
}
