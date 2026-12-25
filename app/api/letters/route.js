import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/session";
import { listLetters, createLetter, updateLetter } from "@/lib/db/letterService";

// Note: No DELETE handler by design (No Delete Policy).

export async function GET(request) {
  const authError = requireAuth(request);
  if (authError) return authError;

  try {
    const letters = await listLetters();
    return NextResponse.json({ ok: true, letters });
  } catch (error) {
    console.error("[API /api/letters GET Error]", error);
    return NextResponse.json({ ok: false, error: error.message || "Failed to load letters" }, { status: 500 });
  }
}

export async function POST(request) {
  const authError = requireAuth(request);
  if (authError) return authError;

  try {
    const body = await request.json();
    if (!body.title || !body.imageUrl) {
      return NextResponse.json({ ok: false, error: "Title and imageUrl are required" }, { status: 400 });
    }
    const letter = await createLetter({
      title: body.title,
      date: body.date,
      description: body.description,
      imageUrl: body.imageUrl,
      driveFileId: body.driveFileId || null
    });
    return NextResponse.json({ ok: true, letter });
  } catch (error) {
    console.error("[API /api/letters POST Error]", error);
    return NextResponse.json({ ok: false, error: error.message || "Failed to create letter" }, { status: 400 });
  }
}

export async function PATCH(request) {
  const authError = requireAuth(request);
  if (authError) return authError;

  try {
    const body = await request.json();
    if (!body.id) {
      return NextResponse.json({ ok: false, error: "Letter id is required" }, { status: 400 });
    }
    const letter = await updateLetter(body.id, {
      title: body.title,
      date: body.date,
      description: body.description
    });
    return NextResponse.json({ ok: true, letter });
  } catch (error) {
    console.error("[API /api/letters PATCH Error]", error);
    return NextResponse.json({ ok: false, error: error.message || "Failed to update letter" }, { status: 400 });
  }
}
