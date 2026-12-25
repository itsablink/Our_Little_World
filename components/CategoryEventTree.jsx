"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Upload } from "lucide-react";

// Renders one level of a category's event tree. Groups (items with their own
// `events`) render as a labeled cluster; leaves render as a card with Drive link,
// Upload Photo/Video button, and an inline "Assign Year" dropdown if undated.
export default function CategoryEventTree({
  items,
  depth = 0,
  availableYears = [],
  onAssignYear,
  onUploadClick
}) {
  const [savingId, setSavingId] = useState(null);

  async function handleYearChange(item, yearVal) {
    if (!item.id || !yearVal || !onAssignYear) return;
    setSavingId(item.id);
    try {
      await onAssignYear(item.id, Number(yearVal));
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div
      className={
        depth === 0
          ? "grid grid-cols-1 sm:grid-cols-2 gap-4 w-full max-w-2xl"
          : "flex flex-col gap-2 mt-2 pl-4 border-l border-wine/15 w-full"
      }
    >
      {items.map((item, i) =>
        item.events ? (
          <div key={item.label} className={depth === 0 ? "glass rounded-2xl px-5 py-4 shadow-glass" : ""}>
            <p className="font-display text-base text-wine mb-1">{item.label}</p>
            <CategoryEventTree
              items={item.events}
              depth={depth + 1}
              availableYears={availableYears}
              onAssignYear={onAssignYear}
              onUploadClick={onUploadClick}
            />
          </div>
        ) : (
          <motion.div
            key={item.id || `${item.label}-${item.year || "undated"}`}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: i * 0.04 }}
            className={
              depth === 0
                ? "glass rounded-2xl px-5 py-4 shadow-glass flex flex-col gap-2 hover:bg-white/70 transition-colors"
                : "flex flex-col gap-1 py-1.5"
            }
          >
            <div className="flex items-center justify-between gap-2">
              <a
                href={item.driveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`${
                  depth === 0 ? "font-display text-base text-wine" : "text-sm text-inkrose/80"
                } hover:text-rose transition-colors`}
              >
                {item.label}{" "}
                {item.year ? (
                  <span className="text-inkrose/50 text-xs">({item.year})</span>
                ) : (
                  <span className="text-rose/70 text-xs italic">(No year)</span>
                )}
              </a>

              <div className="flex items-center gap-2 shrink-0">
                {onUploadClick && item.driveFolderId && (
                  <button
                    type="button"
                    onClick={() => onUploadClick(item)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/70 hover:bg-white text-wine text-[11px] font-semibold transition-colors shadow-xs"
                    title="Upload photo or video to this folder"
                  >
                    <Upload size={11} />
                    <span>Upload</span>
                  </button>
                )}
                <a
                  href={item.driveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-rose text-xs font-semibold uppercase tracking-wide"
                >
                  Open →
                </a>
              </div>
            </div>

            {!item.year && item.id && onAssignYear && (
              <div className="flex items-center gap-2 mt-1">
                <label className="text-[11px] text-inkrose/60">Assign Year:</label>
                <select
                  defaultValue=""
                  disabled={savingId === item.id}
                  onChange={(e) => handleYearChange(item, e.target.value)}
                  className="rounded-xl bg-white/75 border border-white px-2.5 py-1 text-xs text-wine outline-none"
                >
                  <option value="" disabled>
                    {savingId === item.id ? "Saving..." : "Select year..."}
                  </option>
                  {availableYears.map((y) => (
                    <option key={y.id || y} value={y.id || y}>
                      {y.label || y}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </motion.div>
        )
      )}
    </div>
  );
}
