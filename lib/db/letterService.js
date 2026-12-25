// Database service for Handwritten Letters using Neon PostgreSQL.
// Note: No delete method is provided by design (No Delete Policy for letters).

import { getDbClient } from "../db.js";
import seedLetters from "../../data/letters.json";

let letterTableInitPromise = null;

async function ensureLetterTable(sql) {
  if (!letterTableInitPromise) {
    letterTableInitPromise = (async () => {
      await sql`
        CREATE TABLE IF NOT EXISTS handwritten_letters (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          date TEXT DEFAULT '',
          description TEXT DEFAULT '',
          image_url TEXT NOT NULL,
          drive_file_id TEXT,
          created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
        );
      `;

      const countRows = await sql`SELECT COUNT(*)::int AS count FROM handwritten_letters;`;
      const count = countRows[0]?.count || 0;
      if (count === 0 && Array.isArray(seedLetters) && seedLetters.length > 0) {
        for (let i = 0; i < seedLetters.length; i++) {
          const item = seedLetters[i];
          const id = item.id || `letter-${i + 1}`;
          await sql`
            INSERT INTO handwritten_letters (id, title, date, description, image_url, drive_file_id)
            VALUES (
              ${String(id)},
              ${String(item.title || "Handwritten Letter")},
              ${String(item.date || "")},
              ${String(item.description || "")},
              ${String(item.imageUrl || "")},
              ${item.driveFileId || null}
            )
            ON CONFLICT (id) DO NOTHING;
          `;
        }
      }
    })().catch((err) => {
      letterTableInitPromise = null;
      throw err;
    });
  }
  return letterTableInitPromise;
}

function mapRow(row) {
  return {
    id: row.id,
    title: row.title,
    date: row.date || "",
    description: row.description || "",
    imageUrl: row.image_url,
    driveFileId: row.drive_file_id || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export async function listLetters() {
  const sql = getDbClient();
  await ensureLetterTable(sql);
  const rows = await sql`
    SELECT id, title, date, description, image_url, drive_file_id, created_at, updated_at
    FROM handwritten_letters
    ORDER BY created_at DESC;
  `;
  return (rows || []).map(mapRow);
}

export async function createLetter({ id, title, date = "", description = "", imageUrl, driveFileId = null }) {
  const sql = getDbClient();
  await ensureLetterTable(sql);

  const recordId = id || `letter-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const rows = await sql`
    INSERT INTO handwritten_letters (id, title, date, description, image_url, drive_file_id)
    VALUES (
      ${recordId},
      ${String(title).trim()},
      ${String(date || "").trim()},
      ${String(description || "").trim()},
      ${String(imageUrl).trim()},
      ${driveFileId}
    )
    RETURNING id, title, date, description, image_url, drive_file_id, created_at, updated_at;
  `;
  return mapRow(rows[0]);
}

export async function updateLetter(id, { title, date, description }) {
  const sql = getDbClient();
  await ensureLetterTable(sql);

  const existingRows = await sql`
    SELECT id, title, date, description, image_url, drive_file_id, created_at, updated_at
    FROM handwritten_letters
    WHERE id = ${String(id)};
  `;
  if (!existingRows || existingRows.length === 0) {
    throw new Error(`Letter ${id} not found.`);
  }
  const existing = existingRows[0];

  const nextTitle = title !== undefined ? String(title).trim() : existing.title;
  const nextDate = date !== undefined ? String(date).trim() : existing.date;
  const nextDescription = description !== undefined ? String(description).trim() : existing.description;

  const rows = await sql`
    UPDATE handwritten_letters
    SET title = ${nextTitle},
        date = ${nextDate},
        description = ${nextDescription},
        updated_at = CURRENT_TIMESTAMP
    WHERE id = ${String(id)}
    RETURNING id, title, date, description, image_url, drive_file_id, created_at, updated_at;
  `;
  return mapRow(rows[0]);
}
