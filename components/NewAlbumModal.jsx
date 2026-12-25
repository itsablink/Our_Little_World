"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { X } from "lucide-react";
import GlassButton from "./GlassButton";
import seedEvents from "@/data/events.json";

export default function NewAlbumModal({
  open,
  onClose,
  onCreated,
  defaultYear = "",
  defaultCategoryId = "trips",
  availableYears = [],
  categories = seedEvents
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [year, setYear] = useState(defaultYear ? String(defaultYear) : "");
  const [categoryId, setCategoryId] = useState(defaultCategoryId || categories[0]?.id || "trips");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/drive/folders", {
        method: "POST",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          year: year.trim(),
          categoryId
        })
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Failed to create album");
      }
      setName("");
      if (onCreated) onCreated(data.event);
      router.refresh();
      onClose();
    } catch (err) {
      setError(err.message || "Failed to create album");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AnimatePresence>
      {open && (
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
              <h3 className="font-display italic text-2xl text-wine">New Album / Event</h3>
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
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Goa Trip"
                  required
                  className="w-full rounded-2xl bg-white/70 border border-white px-4 py-2.5 text-sm text-inkrose placeholder:text-inkrose/40 focus:bg-white/95 outline-none"
                />
              </div>

              <div>
                <label className="text-xs uppercase tracking-widest text-rose font-semibold block mb-1">
                  Year
                </label>
                <input
                  type="text"
                  list="album-year-suggestions"
                  inputMode="numeric"
                  pattern="(19|20)\d{2}"
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                  placeholder={String(new Date().getFullYear())}
                  required
                  className="w-full rounded-2xl bg-white/70 border border-white px-4 py-2.5 text-sm text-inkrose placeholder:text-inkrose/40 focus:bg-white/95 outline-none"
                />
                <datalist id="album-year-suggestions">
                  {availableYears.map((y) => (
                    <option key={y.id || y} value={y.id || y} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="text-xs uppercase tracking-widest text-rose font-semibold block mb-1">
                  Category
                </label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full rounded-2xl bg-white/70 border border-white px-4 py-2.5 text-sm text-inkrose focus:bg-white/95 outline-none"
                >
                  {categories.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {error && (
                <p className="text-xs text-wine bg-blush/50 border border-rose/20 rounded-xl px-3 py-2">
                  {error}
                </p>
              )}

              <div className="flex justify-end gap-3 mt-2">
                <GlassButton type="button" variant="ghost" onClick={onClose}>
                  Cancel
                </GlassButton>
                <GlassButton type="submit" disabled={submitting}>
                  {submitting ? "Creating..." : "Create Album"}
                </GlassButton>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
