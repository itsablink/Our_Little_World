// The Photos section has ONE source of truth for events (seeded from data/events.json
// into Neon PostgreSQL `event_entries`). Both Category view and Year Wise view
// read from this same tree/list.

import seedCategories from "../data/events.json";
import { extractDriveId } from "./yearParser.js";

export function getCategoryById(events, id) {
  return events.find((c) => c.id === id) || null;
}

// Recursively finds every leaf event (one without nested `events`) under a category,
// tracking the chain of group labels above it (e.g. ["Neha's bday"]).
function collectLeaves(node, path = []) {
  const leaves = [];
  for (const item of node.events || []) {
    if (item.events) {
      leaves.push(...collectLeaves(item, [...path, item.label]));
    } else {
      leaves.push({ ...item, path });
    }
  }
  return leaves;
}

/**
 * Reconstructs the category tree from flat DB event rows + category metadata from data/events.json.
 * Preserves nested parentGroup clusters (e.g. "Neha's bday") and attaches DB `id` & `driveFolderId`.
 */
export function buildCategoriesFromEvents(dbEvents, categories = seedCategories) {
  const baseCats = categories.map((c) => ({
    id: c.id,
    label: c.label,
    emoji: c.emoji,
    subtitle: c.subtitle,
    driveUrl: c.driveUrl,
    driveFolderId: extractDriveId(c.driveUrl),
    events: []
  }));

  const byCatId = new Map(baseCats.map((c) => [c.id, c]));

  for (const ev of dbEvents || []) {
    const cat = byCatId.get(ev.categoryId);
    if (!cat) continue;

    const leaf = {
      id: ev.id,
      label: ev.label,
      year: ev.year ?? null,
      driveUrl: ev.driveUrl,
      driveFolderId: ev.driveFolderId || extractDriveId(ev.driveUrl)
    };

    if (ev.parentGroup) {
      let group = cat.events.find((item) => item.events && item.label === ev.parentGroup);
      if (!group) {
        group = { label: ev.parentGroup, events: [] };
        cat.events.push(group);
      }
      group.events.push(leaf);
    } else {
      cat.events.push(leaf);
    }
  }

  return baseCats;
}

// Builds { [year]: [{ id, categoryId, categoryLabel, categoryEmoji, path, label, year, driveUrl, driveFolderId }] }
export function buildYearIndex(events) {
  const index = {};
  for (const category of events) {
    const leaves = collectLeaves(category);
    for (const leaf of leaves) {
      if (!leaf.year) continue;
      if (!index[leaf.year]) index[leaf.year] = [];
      index[leaf.year].push({
        id: leaf.id || null,
        categoryId: category.id,
        categoryLabel: category.label,
        categoryEmoji: category.emoji,
        path: leaf.path,
        label: leaf.label,
        year: leaf.year,
        driveUrl: leaf.driveUrl,
        driveFolderId: leaf.driveFolderId || extractDriveId(leaf.driveUrl)
      });
    }
  }
  return index;
}

// Flat list of every leaf event across every category — used by "Today in
// Our Story" and DB seeding.
export function getAllLeafEvents(events) {
  const all = [];
  for (const category of events) {
    for (const leaf of collectLeaves(category)) {
      all.push({
        id: leaf.id || null,
        categoryId: category.id,
        categoryLabel: category.label,
        categoryEmoji: category.emoji,
        path: leaf.path,
        label: leaf.label,
        year: leaf.year ?? null,
        driveUrl: leaf.driveUrl,
        driveFolderId: leaf.driveFolderId || extractDriveId(leaf.driveUrl)
      });
    }
  }
  return all;
}

export function groupLeavesByCategory(leaves) {
  const grouped = {};
  for (const leaf of leaves) {
    if (!grouped[leaf.categoryLabel]) grouped[leaf.categoryLabel] = [];
    grouped[leaf.categoryLabel].push(leaf);
  }
  return grouped;
}
