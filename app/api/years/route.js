import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/session";
import { listYears, createYear, updateYear } from "@/lib/db/yearService";

// Note: No DELETE handler by design (No Delete Policy).

export async function GET(request) {
  const authError = requireAuth(request);
  if (authError) return authError;

  try {
    const years = await listYears();
    return NextResponse.json({ ok: true, years });
  } catch (error) {
    console.error("[API /api/years GET Error]", error);
    return NextResponse.json({ ok: false, error: error.message || "Failed to load years" }, { status: 500 });
  }
}

export async function POST(request) {
  const authError = requireAuth(request);
  if (authError) return authError;

  try {
    const body = await request.json();
    const year = await createYear({
      year: body.year,
      label: body.label,
      subtitle: body.subtitle,
      bgImage: body.bgImage
    });
    return NextResponse.json({ ok: true, year });
  } catch (error) {
    console.error("[API /api/years POST Error]", error);
    return NextResponse.json({ ok: false, error: error.message || "Failed to create year" }, { status: 400 });
  }
}

export async function PATCH(request) {
  const authError = requireAuth(request);
  if (authError) return authError;

  try {
    const body = await request.json();
    if (!body.id) {
      return NextResponse.json({ ok: false, error: "Year id is required" }, { status: 400 });
    }
    const year = await updateYear(body.id, {
      label: body.label,
      subtitle: body.subtitle,
      bgImage: body.bgImage
    });
    return NextResponse.json({ ok: true, year });
  } catch (error) {
    console.error("[API /api/years PATCH Error]", error);
    return NextResponse.json({ ok: false, error: error.message || "Failed to update year" }, { status: 400 });
  }
}
