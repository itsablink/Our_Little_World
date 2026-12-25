import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/session";
import { updateEventMetadata } from "@/lib/db/eventService";
import { updateLetter } from "@/lib/db/letterService";

// Note: No DELETE handler by design (No Delete Policy).

export async function PATCH(request) {
  const authError = requireAuth(request);
  if (authError) return authError;

  try {
    const body = await request.json();
    const { kind, id } = body;

    if (!id) {
      return NextResponse.json({ ok: false, error: "id is required" }, { status: 400 });
    }

    if (kind === "letter") {
      const letter = await updateLetter(id, {
        title: body.title,
        date: body.date,
        description: body.description
      });
      return NextResponse.json({ ok: true, letter });
    }

    const event = await updateEventMetadata(id, {
      label: body.label,
      year: body.year,
      categoryId: body.categoryId,
      parentGroup: body.parentGroup
    });
    return NextResponse.json({ ok: true, event });
  } catch (error) {
    console.error("[API /api/drive/metadata PATCH Error]", error);
    return NextResponse.json({ ok: false, error: error.message || "Failed to update metadata" }, { status: 400 });
  }
}
