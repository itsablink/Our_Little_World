// Database service for Year Chapters ("Every year, another chapter") using Neon PostgreSQL.
// Note: No delete method is provided by design (No Delete Policy for media/chapters).

import { getDbClient } from "../db.js";
import seedAlbums from "../../data/albums.json";

let yearTableInitPromise = null;

async function ensureYearTable(sql) {
  if (!yearTableInitPromise) {
    yearTableInitPromise = (async () => {
      await sql`
        CREATE TABLE IF NOT EXISTS year_chapters (
          id TEXT PRIMARY KEY,
          label TEXT NOT NULL,
          subtitle TEXT DEFAULT '',
          bg_image TEXT DEFAULT '',
          sort_order INT NOT NULL DEFAULT 0,
          created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
        );
      `;

      const countRows = await sql`SELECT COUNT(*)::int AS count FROM year_chapters;`;
      const count = countRows[0]?.count || 0;
      if (count === 0 && Array.isArray(seedAlbums) && seedAlbums.length > 0) {
        for (let i = 0; i < seedAlbums.length; i++) {
          const album = seedAlbums[i];
          const sortOrder = Number(album.id) || 2000 + i;
          await sql`
            INSERT INTO year_chapters (id, label, subtitle, bg_image, sort_order)
            VALUES (${String(album.id)}, ${String(album.label)}, ${album.subtitle || ""}, ${album.bgImage || ""}, ${sortOrder})
            ON CONFLICT (id) DO NOTHING;
          `;
        }
      }
    })().catch((err) => {
      yearTableInitPromise = null;
      throw err;
    });
  }
  return yearTableInitPromise;
}

function mapRow(row) {
  return {
    id: row.id,
    label: row.label,
    subtitle: row.subtitle || "",
    bgImage: row.bg_image || "",
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export async function listYears() {
  const sql = getDbClient();
  await ensureYearTable(sql);

  // Sync any years present in event_entries (e.g. 2027) into year_chapters automatically
  try {
    await sql`
      INSERT INTO year_chapters (id, label, subtitle, bg_image, sort_order)
      SELECT DISTINCT
        CAST(year AS TEXT),
        CAST(year AS TEXT),
        'Memories from ' || CAST(year AS TEXT),
        '',
        year
      FROM event_entries
      WHERE year IS NOT NULL
      ON CONFLICT (id) DO NOTHING;
    `;
  } catch {
    // event_entries may not be initialized yet; safe to ignore
  }

  const rows = await sql`
    SELECT id, label, subtitle, bg_image, sort_order, created_at, updated_at
    FROM year_chapters
    ORDER BY sort_order ASC, id ASC;
  `;
  return (rows || []).map(mapRow);
}

export async function ensureYearExists(year) {
  const id = String(year || "").trim();
  if (!/^(19|20)\d{2}$/.test(id)) return null;

  const sql = getDbClient();
  await ensureYearTable(sql);
  const sortOrder = Number(id);

  await sql`
    INSERT INTO year_chapters (id, label, subtitle, bg_image, sort_order)
    VALUES (${id}, ${id}, ${`Memories from ${id}`}, '', ${sortOrder})
    ON CONFLICT (id) DO NOTHING;
  `;
  return id;
}

export async function getYearById(id) {
  const sql = getDbClient();
  await ensureYearTable(sql);
  const rows = await sql`
    SELECT id, label, subtitle, bg_image, sort_order, created_at, updated_at
    FROM year_chapters
    WHERE id = ${String(id).trim()};
  `;
  return rows && rows[0] ? mapRow(rows[0]) : null;
}

export async function createYear({ year, label, subtitle = "", bgImage = "" }) {
  const sql = getDbClient();
  await ensureYearTable(sql);

  const id = String(year || label || "").trim();
  if (!/^(19|20)\d{2}$/.test(id)) {
    throw new Error("Year must be a valid 4-digit year (e.g. 2027).");
  }

  const existing = await sql`SELECT id FROM year_chapters WHERE id = ${id};`;
  if (existing && existing.length > 0) {
    throw new Error(`Year ${id} already exists.`);
  }

  const finalLabel = String(label || id).trim();
  const sortOrder = Number(id);
  const rows = await sql`
    INSERT INTO year_chapters (id, label, subtitle, bg_image, sort_order)
    VALUES (${id}, ${finalLabel}, ${String(subtitle || "").trim()}, ${String(bgImage || "").trim()}, ${sortOrder})
    RETURNING id, label, subtitle, bg_image, sort_order, created_at, updated_at;
  `;
  return mapRow(rows[0]);
}

export async function updateYear(id, { label, subtitle, bgImage }) {
  const sql = getDbClient();
  await ensureYearTable(sql);

  const existingRows = await sql`
    SELECT id, label, subtitle, bg_image, sort_order, created_at, updated_at
    FROM year_chapters
    WHERE id = ${String(id)};
  `;
  if (!existingRows || existingRows.length === 0) {
    throw new Error(`Year chapter ${id} not found.`);
  }
  const existing = existingRows[0];

  const nextLabel = label !== undefined ? String(label).trim() : existing.label;
  const nextSubtitle = subtitle !== undefined ? String(subtitle).trim() : existing.subtitle;
  const nextBgImage = bgImage !== undefined ? String(bgImage).trim() : existing.bg_image;

  const rows = await sql`
    UPDATE year_chapters
    SET label = ${nextLabel},
        subtitle = ${nextSubtitle},
        bg_image = ${nextBgImage},
        updated_at = CURRENT_TIMESTAMP
    WHERE id = ${String(id)}
    RETURNING id, label, subtitle, bg_image, sort_order, created_at, updated_at;
  `;
  return mapRow(rows[0]);
}
