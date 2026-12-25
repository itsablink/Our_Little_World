import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireAuth } from "@/lib/session";
import { listEvents, createEvent, updateEventMetadata } from "@/lib/db/eventService";
import { ensureYearExists } from "@/lib/db/yearService";
import { buildCategoriesFromEvents } from "@/lib/photoIndex";

export const dynamic = "force-dynamic";
export const revalidate = 0;

// Note: No DELETE handler by design (No Delete Policy).

export async function GET(request) {
  const authError = requireAuth(request);
  if (authError) return authError;

  try {
    const events = await listEvents();
    const categories = buildCategoriesFromEvents(events);
    return NextResponse.json({ ok: true, events, categories });
  } catch (error) {
    console.error("[API /api/events GET Error]", error);
    return NextResponse.json({ ok: false, error: error.message || "Failed to load events" }, { status: 500 });
  }
}

export async function POST(request) {
  const authError = requireAuth(request);
  if (authError) return authError;

  try {
    const body = await request.json();
    if (!body.label || !body.categoryId) {
      return NextResponse.json({ ok: false, error: "Label and categoryId are required" }, { status: 400 });
    }
    const event = await createEvent({
      categoryId: body.categoryId,
      parentGroup: body.parentGroup || null,
      label: body.label,
      year: body.year,
      driveUrl: body.driveUrl || "",
      driveFolderId: body.driveFolderId || null
    });
    if (event.year) {
      await ensureYearExists(event.year);
      revalidatePath(`/photos/year/${event.year}`);
    }
    revalidatePath("/home");
    if (event.categoryId) {
      revalidatePath(`/photos/category/${event.categoryId}`);
    }
    return NextResponse.json({ ok: true, event });
  } catch (error) {
    console.error("[API /api/events POST Error]", error);
    return NextResponse.json({ ok: false, error: error.message || "Failed to create event" }, { status: 400 });
  }
}

export async function PATCH(request) {
  const authError = requireAuth(request);
  if (authError) return authError;

  try {
    const body = await request.json();
    if (!body.id) {
      return NextResponse.json({ ok: false, error: "Event id is required" }, { status: 400 });
    }
    const event = await updateEventMetadata(body.id, {
      label: body.label,
      year: body.year,
      categoryId: body.categoryId,
      parentGroup: body.parentGroup
    });
    if (event.year) {
      await ensureYearExists(event.year);
      revalidatePath(`/photos/year/${event.year}`);
    }
    revalidatePath("/home");
    if (event.categoryId) {
      revalidatePath(`/photos/category/${event.categoryId}`);
    }
    return NextResponse.json({ ok: true, event });
  } catch (error) {
    console.error("[API /api/events PATCH Error]", error);
    return NextResponse.json({ ok: false, error: error.message || "Failed to update event" }, { status: 400 });
  }
}
