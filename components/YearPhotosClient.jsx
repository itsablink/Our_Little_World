"use client";

import { useState } from "react";
import { Plus, Upload } from "lucide-react";
import GlassButton from "./GlassButton";
import NewAlbumModal from "./NewAlbumModal";
import UploadMediaModal from "./UploadMediaModal";

const CATEGORY_META = {
  trips: { label: "Trips", emoji: "✈️" },
  birthdays: { label: "Birthdays", emoji: "🎂" },
  college: { label: "College", emoji: "🎓" },
  dates: { label: "Dates", emoji: "🌷" },
  "random-specials": { label: "Random Special's", emoji: "✨" }
};

export default function YearPhotosClient({ year, initialItems, years }) {
  const [items, setItems] = useState(initialItems || []);
  const [newAlbumOpen, setNewAlbumOpen] = useState(false);
  const [uploadTarget, setUploadTarget] = useState(null);

  function handleAlbumCreated(newEvent) {
    const meta = CATEGORY_META[newEvent.categoryId] || { label: newEvent.categoryId, emoji: "📸" };
    setItems((prev) => [
      ...prev,
      {
        id: newEvent.id,
        categoryId: newEvent.categoryId,
        categoryLabel: meta.label,
        categoryEmoji: meta.emoji,
        path: newEvent.parentGroup ? [newEvent.parentGroup] : [],
        label: newEvent.label,
        year: newEvent.year,
        driveUrl: newEvent.driveUrl,
        driveFolderId: newEvent.driveFolderId
      }
    ]);
  }

  const byCategory = {};
  for (const item of items) {
    if (!byCategory[item.categoryLabel]) {
      byCategory[item.categoryLabel] = { emoji: item.categoryEmoji, items: [] };
    }
    byCategory[item.categoryLabel].items.push(item);
  }

  return (
    <>
      <div className="relative z-10 mb-8 flex flex-wrap justify-center gap-3">
        <GlassButton onClick={() => setNewAlbumOpen(true)} className="inline-flex items-center gap-1.5 text-sm">
          <Plus size={16} />
          <span>New Album / Event</span>
        </GlassButton>
      </div>

      {items.length === 0 ? (
        <div className="relative z-10 glass rounded-3xl px-8 py-12 text-center max-w-md shadow-glass">
          <p className="text-3xl mb-3">📸</p>
          <p className="font-display italic text-xl text-wine mb-2">Nothing in {year} yet</p>
          <p className="text-inkrose/60 text-sm mb-6">
            Start this chapter by creating your first album or event in {year}.
          </p>
          <GlassButton onClick={() => setNewAlbumOpen(true)} className="inline-flex items-center gap-1.5 text-sm">
            <Plus size={16} />
            <span>New Album in {year}</span>
          </GlassButton>
        </div>
      ) : (
        <div className="relative z-10 w-full max-w-lg flex flex-col gap-5">
          {Object.entries(byCategory).map(([categoryLabel, { emoji, items: catItems }]) => (
            <div key={categoryLabel} className="glass rounded-2xl px-5 py-4 shadow-glass">
              <p className="font-display text-lg text-wine mb-2">
                {emoji} {categoryLabel}
              </p>
              <div className="flex flex-col gap-2">
                {catItems.map((item) => (
                  <div
                    key={item.id || item.driveUrl}
                    className="flex items-center justify-between gap-2 text-sm py-1 text-inkrose/80"
                  >
                    <a
                      href={item.driveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-rose transition-colors"
                    >
                      {[...item.path, item.label].join(" → ")}
                    </a>
                    <div className="flex items-center gap-2 shrink-0">
                      {item.driveFolderId && (
                        <button
                          type="button"
                          onClick={() =>
                            setUploadTarget({
                              driveFolderId: item.driveFolderId,
                              label: item.label
                            })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/70 hover:bg-white text-wine text-[11px] font-semibold transition-colors"
                          title="Upload photo or video"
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
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <NewAlbumModal
        open={newAlbumOpen}
        onClose={() => setNewAlbumOpen(false)}
        onCreated={handleAlbumCreated}
        defaultYear={year}
        availableYears={years}
      />

      <UploadMediaModal
        open={Boolean(uploadTarget)}
        onClose={() => setUploadTarget(null)}
        targetFolderId={uploadTarget?.driveFolderId}
        folderLabel={uploadTarget?.label || String(year)}
      />
    </>
  );
}
