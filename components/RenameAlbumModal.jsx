"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { X } from "lucide-react";
import GlassButton from "./GlassButton";

export default function RenameAlbumModal({ album, onClose, onRenamed, availableYears = [] }) {
  const router = useRouter();
  const [newName, setNewName] = useState("");
  const [year, setYear] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (album) {
      setNewName(album.label || "");
      setYear(album.year ? String(album.year) : "");
      setError("");
    }
  }, [album]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!album) return;
    setSaving(true);
    setError("");

    try {
      const res = await fetch("/api/drive/folders", {
        method: "PATCH",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventId: album.id,
          driveFolderId: album.driveFolderId,
          newName: newName.trim(),
          year: year.trim() ? Number(year.trim()) : null
        })
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Failed to rename album");
      }
      if (onRenamed) onRenamed(data.event);
      router.refresh();
      onClose();
    } catch (err) {
      setError(err.message || "Failed to rename album");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AnimatePresence>
      {album && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs px-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            onClick={(e) => e.stopPropagation()}
            className="glass-strong rounded-3xl shadow-glass border border-white/80 p-6 w-full max-w-md"
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display italic text-2xl text-wine">Rename Album</h3>
              <button type="button" onClick={onClose} className="text-inkrose/60 hover:text-inkrose p-1" aria-label="Close">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div>
                <label className="text-xs uppercase tracking-widest text-rose font-semibold block mb-1">
                  Album / Event Name
                </label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  required
                  className="w-full rounded-2xl bg-white/70 border border-white px-4 py-2.5 text-sm text-inkrose focus:bg-white/95 outline-none"
                />
              </div>

              <div>
                <label className="text-xs uppercase tracking-widest text-rose font-semibold block mb-1">
                  Year
                </label>
                <input
                  type="text"
                  list="rename-year-suggestions"
                  inputMode="numeric"
                  pattern="(19|20)\d{2}"
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                  placeholder={String(new Date().getFullYear())}
                  className="w-full rounded-2xl bg-white/70 border border-white px-4 py-2.5 text-sm text-inkrose focus:bg-white/95 outline-none"
                />
                <datalist id="rename-year-suggestions">
                  {availableYears.map((y) => (
                    <option key={y.id || y} value={y.id || y} />
                  ))}
                </datalist>
                <p className="text-[11px] text-inkrose/55 mt-1">
                  Drive folder will be updated to &quot;{newName.trim() || "Name"}{year.trim() ? ` (${year.trim()})` : ""}&quot;.
                </p>
              </div>

              {error && (
                <p className="text-xs text-wine bg-blush/50 border border-rose/20 rounded-xl px-3 py-2">
                  {error}
                </p>
              )}

              <div className="flex justify-end gap-3 mt-1">
                <GlassButton type="button" variant="ghost" onClick={onClose}>
                  Cancel
                </GlassButton>
                <GlassButton type="submit" disabled={saving || !newName.trim()}>
                  {saving ? "Saving..." : "Save Name"}
                </GlassButton>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
