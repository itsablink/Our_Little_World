// Database service for Quiz Levels & Questions using Neon PostgreSQL.

import { getDbClient } from "../db.js";
import seedQuestions from "../../data/questions.json";

const DEFAULT_LEVELS = [
  { levelNumber: 1, name: "Cute Beginner" },
  { levelNumber: 2, name: "You Better Know This" },
  { levelNumber: 3, name: "Memory Master" },
  { levelNumber: 4, name: "Certified Us Historian" },
  { levelNumber: 5, name: "Final Boss" }
];

let quizInitPromise = null;

async function ensureQuizTables(sql) {
  if (!quizInitPromise) {
    quizInitPromise = (async () => {
      await sql`
        CREATE TABLE IF NOT EXISTS quiz_levels (
          id SERIAL PRIMARY KEY,
          level_number INT UNIQUE NOT NULL,
          name TEXT NOT NULL,
          created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
        );
      `;

      await sql`
        CREATE TABLE IF NOT EXISTS quiz_questions (
          id TEXT PRIMARY KEY,
          question TEXT NOT NULL,
          type TEXT NOT NULL DEFAULT 'choice',
          options JSONB NOT NULL DEFAULT '[]'::jsonb,
          answer TEXT NOT NULL,
          category TEXT DEFAULT '',
          difficulty TEXT DEFAULT '',
          level INT NOT NULL REFERENCES quiz_levels(level_number) ON UPDATE CASCADE,
          correct_response TEXT DEFAULT '',
          wrong_response TEXT DEFAULT '',
          created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
        );
      `;

      const levelCountRows = await sql`SELECT COUNT(*)::int AS count FROM quiz_levels;`;
      if ((levelCountRows[0]?.count || 0) === 0) {
        for (const lvl of DEFAULT_LEVELS) {
          await sql`
            INSERT INTO quiz_levels (level_number, name)
            VALUES (${lvl.levelNumber}, ${lvl.name})
            ON CONFLICT (level_number) DO NOTHING;
          `;
        }
      }

      const qCountRows = await sql`SELECT COUNT(*)::int AS count FROM quiz_questions;`;
      if ((qCountRows[0]?.count || 0) === 0 && Array.isArray(seedQuestions) && seedQuestions.length > 0) {
        for (const q of seedQuestions) {
          const optionsJson = JSON.stringify(Array.isArray(q.options) ? q.options : []);
          await sql`
            INSERT INTO quiz_questions (
              id, question, type, options, answer, category, difficulty, level, correct_response, wrong_response
            )
            VALUES (
              ${String(q.id)},
              ${String(q.question)},
              ${String(q.type || "choice")},
              ${optionsJson}::jsonb,
              ${String(q.answer)},
              ${String(q.category || "")},
              ${String(q.difficulty || "")},
              ${Number(q.level || 1)},
              ${String(q.correctResponse || "")},
              ${String(q.wrongResponse || "")}
            )
            ON CONFLICT (id) DO NOTHING;
          `;
        }
      }
    })().catch((err) => {
      quizInitPromise = null;
      throw err;
    });
  }
  return quizInitPromise;
}

function mapLevel(row) {
  return {
    id: row.id,
    levelNumber: Number(row.level_number),
    name: row.name,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function mapQuestion(row) {
  let opts = row.options;
  if (typeof opts === "string") {
    try {
      opts = JSON.parse(opts);
    } catch {
      opts = [];
    }
  }
  return {
    id: row.id,
    question: row.question,
    type: row.type || "choice",
    options: Array.isArray(opts) ? opts : [],
    answer: row.answer,
    category: row.category || "",
    difficulty: row.difficulty || "",
    level: Number(row.level),
    correctResponse: row.correct_response || "",
    wrongResponse: row.wrong_response || "",
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export async function listLevels() {
  const sql = getDbClient();
  await ensureQuizTables(sql);
  const rows = await sql`
    SELECT id, level_number, name, created_at, updated_at
    FROM quiz_levels
    ORDER BY level_number ASC;
  `;
  return (rows || []).map(mapLevel);
}

export async function createLevel({ name }) {
  const sql = getDbClient();
  await ensureQuizTables(sql);

  const trimmed = String(name || "").trim();
  if (!trimmed) throw new Error("Level name is required.");

  const maxRows = await sql`SELECT COALESCE(MAX(level_number), 0)::int AS max_num FROM quiz_levels;`;
  const nextNumber = (maxRows[0]?.max_num || 0) + 1;

  const rows = await sql`
    INSERT INTO quiz_levels (level_number, name)
    VALUES (${nextNumber}, ${trimmed})
    RETURNING id, level_number, name, created_at, updated_at;
  `;
  return mapLevel(rows[0]);
}

export async function updateLevel(levelNumber, { name }) {
  const sql = getDbClient();
  await ensureQuizTables(sql);

  const trimmed = String(name || "").trim();
  if (!trimmed) throw new Error("Level name is required.");

  const rows = await sql`
    UPDATE quiz_levels
    SET name = ${trimmed}, updated_at = CURRENT_TIMESTAMP
    WHERE level_number = ${Number(levelNumber)}
    RETURNING id, level_number, name, created_at, updated_at;
  `;
  if (!rows || rows.length === 0) {
    throw new Error(`Level ${levelNumber} not found.`);
  }
  return mapLevel(rows[0]);
}

export async function listQuestions(level = null) {
  const sql = getDbClient();
  await ensureQuizTables(sql);
  if (level !== null && level !== undefined && level !== "") {
    const rows = await sql`
      SELECT id, question, type, options, answer, category, difficulty, level, correct_response, wrong_response, created_at, updated_at
      FROM quiz_questions
      WHERE level = ${Number(level)}
      ORDER BY id ASC;
    `;
    return (rows || []).map(mapQuestion);
  }
  const rows = await sql`
    SELECT id, question, type, options, answer, category, difficulty, level, correct_response, wrong_response, created_at, updated_at
    FROM quiz_questions
    ORDER BY level ASC, id ASC;
  `;
  return (rows || []).map(mapQuestion);
}

export async function createQuestion({
  question,
  type = "choice",
  options = [],
  answer,
  category = "",
  difficulty = "",
  level = 1,
  correctResponse = "You got it! ✨",
  wrongResponse = "Not quite, try again! 👀"
}) {
  const sql = getDbClient();
  await ensureQuizTables(sql);

  const id = `Q-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  const cleanOptions = Array.isArray(options) ? options.map((o) => String(o).trim()).filter(Boolean) : [];
  const optionsJson = JSON.stringify(cleanOptions);

  const rows = await sql`
    INSERT INTO quiz_questions (
      id, question, type, options, answer, category, difficulty, level, correct_response, wrong_response
    )
    VALUES (
      ${id},
      ${String(question).trim()},
      ${String(type || "choice")},
      ${optionsJson}::jsonb,
      ${String(answer).trim()},
      ${String(category || "").trim()},
      ${String(difficulty || "").trim()},
      ${Number(level)},
      ${String(correctResponse || "").trim()},
      ${String(wrongResponse || "").trim()}
    )
    RETURNING id, question, type, options, answer, category, difficulty, level, correct_response, wrong_response, created_at, updated_at;
  `;
  return mapQuestion(rows[0]);
}

export async function updateQuestion(id, patch) {
  const sql = getDbClient();
  await ensureQuizTables(sql);

  const existingRows = await sql`
    SELECT id, question, type, options, answer, category, difficulty, level, correct_response, wrong_response
    FROM quiz_questions
    WHERE id = ${String(id)};
  `;
  if (!existingRows || existingRows.length === 0) {
    throw new Error(`Question ${id} not found.`);
  }
  const existing = mapQuestion(existingRows[0]);

  const nextQuestion = patch.question !== undefined ? String(patch.question).trim() : existing.question;
  const nextType = patch.type !== undefined ? String(patch.type) : existing.type;
  const nextOptions =
    patch.options !== undefined
      ? (Array.isArray(patch.options) ? patch.options.map((o) => String(o).trim()).filter(Boolean) : existing.options)
      : existing.options;
  const nextAnswer = patch.answer !== undefined ? String(patch.answer).trim() : existing.answer;
  const nextCategory = patch.category !== undefined ? String(patch.category).trim() : existing.category;
  const nextDifficulty = patch.difficulty !== undefined ? String(patch.difficulty).trim() : existing.difficulty;
  const nextLevel = patch.level !== undefined ? Number(patch.level) : existing.level;
  const nextCorrect = patch.correctResponse !== undefined ? String(patch.correctResponse).trim() : existing.correctResponse;
  const nextWrong = patch.wrongResponse !== undefined ? String(patch.wrongResponse).trim() : existing.wrongResponse;

  const rows = await sql`
    UPDATE quiz_questions
    SET question = ${nextQuestion},
        type = ${nextType},
        options = ${JSON.stringify(nextOptions)}::jsonb,
        answer = ${nextAnswer},
        category = ${nextCategory},
        difficulty = ${nextDifficulty},
        level = ${nextLevel},
        correct_response = ${nextCorrect},
        wrong_response = ${nextWrong},
        updated_at = CURRENT_TIMESTAMP
    WHERE id = ${String(id)}
    RETURNING id, question, type, options, answer, category, difficulty, level, correct_response, wrong_response, created_at, updated_at;
  `;
  return mapQuestion(rows[0]);
}
