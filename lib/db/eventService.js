// Database service for Photo Albums / Events using Neon PostgreSQL.
// Note: No delete method is provided by design (No Delete Policy for media/albums).

import { getDbClient } from "../db.js";
import seedEvents from "../../data/events.json";
import { getAllLeafEvents } from "../photoIndex.js";
import { extractDriveId } from "../yearParser.js";

let eventTableInitPromise = null;

async function ensureEventTable(sql) {
  if (!eventTableInitPromise) {
    eventTableInitPromise = (async () => {
      await sql`
        CREATE TABLE IF NOT EXISTS event_entries (
          id TEXT PRIMARY KEY,
          category_id TEXT NOT NULL,
          parent_group TEXT,
          label TEXT NOT NULL,
          year INT,
          drive_url TEXT NOT NULL DEFAULT '',
          drive_folder_id TEXT,
          is_archived BOOLEAN NOT NULL DEFAULT FALSE,
          created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
        );
      `;
      await sql`
        ALTER TABLE event_entries
        ADD COLUMN IF NOT EXISTS is_archived BOOLEAN NOT NULL DEFAULT FALSE;
      `;

      const countRows = await sql`SELECT COUNT(*)::int AS count FROM event_entries;`;
      const count = countRows[0]?.count || 0;
      if (count === 0) {
        const leaves = getAllLeafEvents(seedEvents);
        for (let i = 0; i < leaves.length; i++) {
          const leaf = leaves[i];
          const id = `seed-${leaf.categoryId}-${i + 1}`;
          const parentGroup = leaf.path && leaf.path.length > 0 ? leaf.path.join(" / ") : null;
          const folderId = extractDriveId(leaf.driveUrl);
          const yearVal = leaf.year ? Number(leaf.year) : null;
          await sql`
            INSERT INTO event_entries (id, category_id, parent_group, label, year, drive_url, drive_folder_id)
            VALUES (
              ${id},
              ${leaf.categoryId},
              ${parentGroup},
              ${leaf.label},
              ${yearVal},
              ${leaf.driveUrl || ""},
              ${folderId}
            )
            ON CONFLICT (id) DO NOTHING;
          `;
        }
      }
    })().catch((err) => {
      eventTableInitPromise = null;
      throw err;
    });
  }
  return eventTableInitPromise;
}

function mapRow(row) {
  return {
    id: row.id,
    categoryId: row.category_id,
    parentGroup: row.parent_group || null,
    label: row.label,
    year: row.year !== null && row.year !== undefined ? Number(row.year) : null,
    driveUrl: row.drive_url || "",
    driveFolderId: row.drive_folder_id || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export async function listEvents() {
  const sql = getDbClient();
  await ensureEventTable(sql);
  const rows = await sql`
    SELECT id, category_id, parent_group, label, year, drive_url, drive_folder_id, created_at, updated_at
    FROM event_entries
    WHERE is_archived = FALSE
    ORDER BY year ASC NULLS LAST, created_at ASC;
  `;
  return (rows || []).map(mapRow);
}

export async function getEventById(id) {
  const sql = getDbClient();
  await ensureEventTable(sql);
  const rows = await sql`
    SELECT id, category_id, parent_group, label, year, drive_url, drive_folder_id, created_at, updated_at
    FROM event_entries
    WHERE id = ${String(id)};
  `;
  return rows && rows[0] ? mapRow(rows[0]) : null;
}

export async function createEvent({
  id,
  categoryId,
  parentGroup = null,
  label,
  year = null,
  driveUrl = "",
  driveFolderId = null
}) {
  const sql = getDbClient();
  await ensureEventTable(sql);

  const recordId = id || `event-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const finalYear = year !== null && year !== undefined && year !== "" ? Number(year) : null;
  const finalFolderId = driveFolderId || extractDriveId(driveUrl);

  const rows = await sql`
    INSERT INTO event_entries (id, category_id, parent_group, label, year, drive_url, drive_folder_id)
    VALUES (
      ${recordId},
      ${String(categoryId)},
      ${parentGroup ? String(parentGroup).trim() : null},
      ${String(label).trim()},
      ${finalYear},
      ${String(driveUrl || "").trim()},
      ${finalFolderId}
    )
    RETURNING id, category_id, parent_group, label, year, drive_url, drive_folder_id, created_at, updated_at;
  `;
  return mapRow(rows[0]);
}

export async function updateEventMetadata(id, { label, year, categoryId, parentGroup }) {
  const sql = getDbClient();
  await ensureEventTable(sql);

  const existingRows = await sql`
    SELECT id, category_id, parent_group, label, year, drive_url, drive_folder_id, created_at, updated_at
    FROM event_entries
    WHERE id = ${String(id)};
  `;
  if (!existingRows || existingRows.length === 0) {
    throw new Error(`Event ${id} not found.`);
  }
  const existing = existingRows[0];

  const nextLabel = label !== undefined ? String(label).trim() : existing.label;
  const nextYear =
    year !== undefined
      ? year === null || year === ""
        ? null
        : Number(year)
      : existing.year;
  const nextCategoryId = categoryId !== undefined ? String(categoryId) : existing.category_id;
  const nextParentGroup = parentGroup !== undefined ? parentGroup : existing.parent_group;

  const rows = await sql`
    UPDATE event_entries
    SET label = ${nextLabel},
        year = ${nextYear},
        category_id = ${nextCategoryId},
        parent_group = ${nextParentGroup},
        updated_at = CURRENT_TIMESTAMP
    WHERE id = ${String(id)}
    RETURNING id, category_id, parent_group, label, year, drive_url, drive_folder_id, created_at, updated_at;
  `;
  return mapRow(rows[0]);
}

export async function archiveEvent(id) {
  const sql = getDbClient();
  await ensureEventTable(sql);

  const rows = await sql`
    UPDATE event_entries
    SET is_archived = TRUE,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = ${String(id)}
    RETURNING id, category_id, parent_group, label, year, drive_url, drive_folder_id, created_at, updated_at;
  `;
  if (!rows || rows.length === 0) {
    throw new Error(`Event ${id} not found.`);
  }
  return mapRow(rows[0]);
}
