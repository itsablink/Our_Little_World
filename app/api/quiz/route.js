import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/session";
import {
  listLevels,
  createLevel,
  updateLevel,
  listQuestions,
  createQuestion,
  updateQuestion
} from "@/lib/db/quizService";

export async function GET(request) {
  const authError = requireAuth(request);
  if (authError) return authError;

  try {
    const { searchParams } = new URL(request.url);
    const levelParam = searchParams.get("level");
    const [levels, questions] = await Promise.all([
      listLevels(),
      listQuestions(levelParam)
    ]);
    return NextResponse.json({ ok: true, levels, questions });
  } catch (error) {
    console.error("[API /api/quiz GET Error]", error);
    return NextResponse.json({ ok: false, error: error.message || "Failed to load quiz data" }, { status: 500 });
  }
}

export async function POST(request) {
  const authError = requireAuth(request);
  if (authError) return authError;

  try {
    const body = await request.json();

    if (body.kind === "level") {
      const level = await createLevel({ name: body.name });
      return NextResponse.json({ ok: true, level });
    }

    if (!body.question || !body.answer) {
      return NextResponse.json({ ok: false, error: "Question and answer are required" }, { status: 400 });
    }
    const question = await createQuestion({
      question: body.question,
      type: body.type || "choice",
      options: body.options || [],
      answer: body.answer,
      category: body.category || "",
      difficulty: body.difficulty || "",
      level: Number(body.level || 1),
      correctResponse: body.correctResponse,
      wrongResponse: body.wrongResponse
    });
    return NextResponse.json({ ok: true, question });
  } catch (error) {
    console.error("[API /api/quiz POST Error]", error);
    return NextResponse.json({ ok: false, error: error.message || "Failed to create quiz item" }, { status: 400 });
  }
}

export async function PATCH(request) {
  const authError = requireAuth(request);
  if (authError) return authError;

  try {
    const body = await request.json();

    if (body.kind === "level") {
      if (!body.levelNumber) {
        return NextResponse.json({ ok: false, error: "levelNumber is required" }, { status: 400 });
      }
      const level = await updateLevel(body.levelNumber, { name: body.name });
      return NextResponse.json({ ok: true, level });
    }

    if (!body.id) {
      return NextResponse.json({ ok: false, error: "Question id is required" }, { status: 400 });
    }
    const question = await updateQuestion(body.id, {
      question: body.question,
      type: body.type,
      options: body.options,
      answer: body.answer,
      category: body.category,
      difficulty: body.difficulty,
      level: body.level,
      correctResponse: body.correctResponse,
      wrongResponse: body.wrongResponse
    });
    return NextResponse.json({ ok: true, question });
  } catch (error) {
    console.error("[API /api/quiz PATCH Error]", error);
    return NextResponse.json({ ok: false, error: error.message || "Failed to update quiz item" }, { status: 400 });
  }
}
