import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireAuth } from "@/lib/session";
import { listYears, getYearById, createYear, updateYear } from "@/lib/db/yearService";

export const dynamic = "force-dynamic";
export const revalidate = 0;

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
    const id = String(body.year || body.label || "").trim();

    if (/^(19|20)\d{2}$/.test(id)) {
      const existing = await getYearById(id);
      if (existing) {
        return NextResponse.json(
          {
            ok: false,
            exists: true,
            error: "Year already exists",
            year: existing,
            url: `/photos/year/${id}`
          },
          { status: 409 }
        );
      }
    }

    const year = await createYear({
      year: body.year,
      label: body.label,
      subtitle: body.subtitle,
      bgImage: body.bgImage
    });

    revalidatePath("/home");
    revalidatePath(`/photos/year/${year.id}`);

    return NextResponse.json({ ok: true, year, url: `/photos/year/${year.id}` });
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

    revalidatePath("/home");
    revalidatePath(`/photos/year/${year.id}`);

    return NextResponse.json({ ok: true, year });
  } catch (error) {
    console.error("[API /api/years PATCH Error]", error);
    return NextResponse.json({ ok: false, error: error.message || "Failed to update year" }, { status: 400 });
  }
}
