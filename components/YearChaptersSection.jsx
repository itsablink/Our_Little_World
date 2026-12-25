"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Check, Plus, X } from "lucide-react";
import YearCard from "./YearCard";
import GlassButton from "./GlassButton";
import { toDriveDirectImageUrl } from "@/lib/yearParser";

export default function YearChaptersSection({ initialYears, yearIndex }) {
  const router = useRouter();
  const [years, setYears] = useState(initialYears || []);
  const [editingYear, setEditingYear] = useState(null);
  const [addingYear, setAddingYear] = useState(false);

  // Keep synced with server props and always fetch fresh no-store list on mount
  useEffect(() => {
    setYears(initialYears || []);
  }, [initialYears]);

  useEffect(() => {
    let active = true;
    fetch("/api/years", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (active && data?.ok && Array.isArray(data.years)) {
          setYears(data.years);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Edit modal state
  const [editLabel, setEditLabel] = useState("");
  const [editSubtitle, setEditSubtitle] = useState("");
  const [editBgImage, setEditBgImage] = useState("");
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState("");

  // Year Photo Picker state
  const [yearPhotos, setYearPhotos] = useState([]);
  const [photosLoading, setPhotosLoading] = useState(false);
  const [driveNotice, setDriveNotice] = useState("");

  // Add modal state
  const [newYearVal, setNewYearVal] = useState("");
  const [newSubtitle, setNewSubtitle] = useState("");
  const [newBgImage, setNewBgImage] = useState("");
  const [newSaving, setNewSaving] = useState(false);
  const [newError, setNewError] = useState("");
  const [existingYearUrl, setExistingYearUrl] = useState("");

  async function openEditModal(album) {
    setEditingYear(album);
    setEditLabel(album.label || "");
    setEditSubtitle(album.subtitle || "");
    setEditBgImage(album.bgImage || "");
    setEditError("");
    setYearPhotos([]);
    setDriveNotice("");
    setPhotosLoading(true);

    try {
      const res = await fetch(`/api/years/${encodeURIComponent(album.id)}/photos`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setDriveNotice(data.error || "Could not load photos for this year.");
      } else if (data.configured === false) {
        setDriveNotice(data.message || "Google Drive is not configured locally yet.");
      } else {
        setYearPhotos(data.photos || []);
      }
    } catch {
      setDriveNotice("Could not reach the server to load photos for this year.");
    } finally {
      setPhotosLoading(false);
    }
  }

  function openAddModal() {
    setAddingYear(true);
    setNewYearVal("");
    setNewSubtitle("");
    setNewBgImage("");
    setNewError("");
    setExistingYearUrl("");
  }

  async function handleSaveEdit(e) {
    e.preventDefault();
    if (!editingYear) return;
    setEditSaving(true);
    setEditError("");
    try {
      const res = await fetch("/api/years", {
        method: "PATCH",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingYear.id,
          label: editLabel,
          subtitle: editSubtitle,
          bgImage: editBgImage
        })
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Failed to save changes");
      }
      setYears((prev) => prev.map((y) => (y.id === editingYear.id ? data.year : y)));
      setEditingYear(null);
      router.refresh();
    } catch (err) {
      setEditError(err.message || "Failed to save changes");
    } finally {
      setEditSaving(false);
    }
  }

  async function handleCreateYear(e) {
    e.preventDefault();
    setNewSaving(true);
    setNewError("");
    setExistingYearUrl("");
    try {
      const res = await fetch("/api/years", {
        method: "POST",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          year: newYearVal.trim(),
          label: newYearVal.trim(),
          subtitle: newSubtitle.trim(),
          bgImage: newBgImage.trim()
        })
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        if (data.exists && data.url) {
          setExistingYearUrl(data.url);
        }
        throw new Error(data.error || "Failed to create year");
      }
      setYears((prev) =>
        [...prev.filter((y) => y.id !== data.year.id), data.year].sort(
          (a, b) => Number(a.sortOrder || a.id) - Number(b.sortOrder || b.id)
        )
      );
      setAddingYear(false);
      router.refresh();
    } catch (err) {
      setNewError(err.message || "Failed to create year");
    } finally {
      setNewSaving(false);
    }
  }

  const normalizedSelected = toDriveDirectImageUrl(editBgImage);

  return (
    <>
      <div className="flex flex-wrap justify-center gap-6 max-w-4xl mx-auto">
        {years.map((album) => (
          <YearCard
            key={album.id}
            album={album}
            hasEvents={Boolean(yearIndex?.[album.id]?.length)}
            onEdit={openEditModal}
          />
        ))}

        {/* + Add New Year Card */}
        <motion.button
          type="button"
          onClick={openAddModal}
          whileHover={{ y: -8, scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          transition={{ type: "spring", stiffness: 260, damping: 20 }}
          className="glass rounded-3xl border-2 border-dashed border-rose/30 hover:border-rose/60 shadow-glass text-center w-full max-w-xs min-h-[260px] flex flex-col items-center justify-center p-6 gap-3 group transition-colors"
        >
          <span className="w-12 h-12 rounded-full bg-rose/10 text-rose flex items-center justify-center group-hover:bg-rose group-hover:text-white transition-colors">
            <Plus size={22} />
          </span>
          <p className="font-display text-xl text-wine">Add New Year</p>
          <p className="text-xs text-inkrose/60 max-w-[200px]">
            Start a new chapter like 2027 whenever you&apos;re ready ✨
          </p>
        </motion.button>
      </div>

      {/* Edit Cover Modal (Year Photo Picker — no local file upload, no delete) */}
      <AnimatePresence>
        {editingYear && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs px-4"
            onClick={() => setEditingYear(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              onClick={(e) => e.stopPropagation()}
              className="glass-strong rounded-3xl shadow-glass border border-white/80 p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-display italic text-2xl text-wine">Edit {editingYear.label} Cover</h3>
                <button
                  type="button"
                  onClick={() => setEditingYear(null)}
                  className="text-inkrose/60 hover:text-inkrose p-1"
                  aria-label="Close"
                >
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleSaveEdit} className="flex flex-col gap-4">
                {editBgImage && (
                  <div className="relative aspect-[4/3] rounded-2xl overflow-hidden bg-cream border border-white/80">
                    <img
                      src={normalizedSelected}
                      alt="Cover preview"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}

                {/* Visual Year Photo Picker */}
                <div>
                  <label className="text-xs uppercase tracking-widest text-rose font-semibold block mb-2">
                    Pick a Photo from {editingYear.label}
                  </label>

                  {photosLoading ? (
                    <div className="rounded-2xl bg-white/60 border border-white px-4 py-6 text-center text-xs text-inkrose/60">
                      Loading {editingYear.label} photos from Google Drive...
                    </div>
                  ) : driveNotice ? (
                    <div className="rounded-2xl bg-blush/40 border border-rose/20 px-4 py-3 text-xs text-wine">
                      {driveNotice}
                    </div>
                  ) : yearPhotos.length === 0 ? (
                    <div className="rounded-2xl bg-white/60 border border-white px-4 py-6 text-center text-xs text-inkrose/70">
                      No photos in this year yet — add photos to a {editingYear.label} event first.
                    </div>
                  ) : (
                    <div className="max-h-56 overflow-y-auto grid grid-cols-3 gap-2.5 p-1 rounded-2xl bg-white/40 border border-white/70">
                      {yearPhotos.map((photo) => {
                        const photoUrl = photo.viewUrl || `https://lh3.googleusercontent.com/d/${photo.id}`;
                        const isSelected = normalizedSelected === photoUrl;
                        return (
                          <button
                            key={photo.id}
                            type="button"
                            onClick={() => setEditBgImage(photoUrl)}
                            title={`${photo.name} (${photo.eventLabel})`}
                            className={`relative aspect-square rounded-xl overflow-hidden border-2 transition-all ${
                              isSelected
                                ? "border-rose ring-2 ring-rose/50 scale-[0.98]"
                                : "border-white/80 hover:border-rose/50"
                            }`}
                          >
                            <img
                              src={photoUrl}
                              alt={photo.name}
                              loading="lazy"
                              referrerPolicy="no-referrer"
                              onError={(e) => {
                                if (photo.thumbnailLink && e.currentTarget.src !== photo.thumbnailLink) {
                                  e.currentTarget.src = photo.thumbnailLink;
                                }
                              }}
                              className="w-full h-full object-cover"
                            />
                            {isSelected && (
                              <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-rose text-white flex items-center justify-center shadow">
                                <Check size={12} />
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div>
                  <label className="text-xs uppercase tracking-widest text-rose font-semibold block mb-1">
                    Cover Image URL
                  </label>
                  <input
                    type="text"
                    value={editBgImage}
                    onChange={(e) => setEditBgImage(e.target.value)}
                    placeholder="https://drive.google.com/file/d/..."
                    className="w-full rounded-2xl bg-white/70 border border-white px-4 py-2.5 text-sm text-inkrose placeholder:text-inkrose/40 focus:bg-white/95 outline-none"
                  />
                </div>

                <div>
                  <label className="text-xs uppercase tracking-widest text-rose font-semibold block mb-1">
                    Label
                  </label>
                  <input
                    type="text"
                    value={editLabel}
                    onChange={(e) => setEditLabel(e.target.value)}
                    required
                    className="w-full rounded-2xl bg-white/70 border border-white px-4 py-2.5 text-sm text-inkrose focus:bg-white/95 outline-none"
                  />
                </div>

                <div>
                  <label className="text-xs uppercase tracking-widest text-rose font-semibold block mb-1">
                    Tagline / Subtitle
                  </label>
                  <input
                    type="text"
                    value={editSubtitle}
                    onChange={(e) => setEditSubtitle(e.target.value)}
                    placeholder="Where it all began..."
                    className="w-full rounded-2xl bg-white/70 border border-white px-4 py-2.5 text-sm text-inkrose placeholder:text-inkrose/40 focus:bg-white/95 outline-none"
                  />
                </div>

                {editError && (
                  <p className="text-xs text-wine bg-blush/50 border border-rose/20 rounded-xl px-3 py-2">
                    {editError}
                  </p>
                )}

                <div className="flex justify-end gap-3 mt-2">
                  <GlassButton type="button" variant="ghost" onClick={() => setEditingYear(null)}>
                    Cancel
                  </GlassButton>
                  <GlassButton type="submit" disabled={editSaving}>
                    {editSaving ? "Saving..." : "Save Cover"}
                  </GlassButton>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Add New Year Modal */}
      <AnimatePresence>
        {addingYear && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs px-4"
            onClick={() => setAddingYear(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              onClick={(e) => e.stopPropagation()}
              className="glass-strong rounded-3xl shadow-glass border border-white/80 p-6 w-full max-w-md"
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-display italic text-2xl text-wine">Add New Year</h3>
                <button
                  type="button"
                  onClick={() => setAddingYear(false)}
                  className="text-inkrose/60 hover:text-inkrose p-1"
                  aria-label="Close"
                >
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleCreateYear} className="flex flex-col gap-4">
                <div>
                  <label className="text-xs uppercase tracking-widest text-rose font-semibold block mb-1">
                    Year (4 digits)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="(19|20)\d{2}"
                    value={newYearVal}
                    onChange={(e) => setNewYearVal(e.target.value)}
                    placeholder="2027"
                    required
                    className="w-full rounded-2xl bg-white/70 border border-white px-4 py-2.5 text-sm text-inkrose placeholder:text-inkrose/40 focus:bg-white/95 outline-none"
                  />
                </div>

                <div>
                  <label className="text-xs uppercase tracking-widest text-rose font-semibold block mb-1">
                    Tagline / Subtitle (optional)
                  </label>
                  <input
                    type="text"
                    value={newSubtitle}
                    onChange={(e) => setNewSubtitle(e.target.value)}
                    placeholder="Still writing this one..."
                    className="w-full rounded-2xl bg-white/70 border border-white px-4 py-2.5 text-sm text-inkrose placeholder:text-inkrose/40 focus:bg-white/95 outline-none"
                  />
                </div>

                <div>
                  <label className="text-xs uppercase tracking-widest text-rose font-semibold block mb-1">
                    Cover Image URL (optional)
                  </label>
                  <input
                    type="text"
                    value={newBgImage}
                    onChange={(e) => setNewBgImage(e.target.value)}
                    placeholder="Paste Drive / image URL"
                    className="w-full rounded-2xl bg-white/70 border border-white px-4 py-2.5 text-sm text-inkrose placeholder:text-inkrose/40 focus:bg-white/95 outline-none"
                  />
                </div>

                {newError && (
                  <div className="text-xs text-wine bg-blush/50 border border-rose/20 rounded-xl px-3 py-2 flex flex-col gap-1.5">
                    <span>{newError}</span>
                    {existingYearUrl && (
                      <Link
                        href={existingYearUrl}
                        onClick={() => setAddingYear(false)}
                        className="text-rose font-semibold underline"
                      >
                        Open {newYearVal.trim()} chapter →
                      </Link>
                    )}
                  </div>
                )}

                <div className="flex justify-end gap-3 mt-2">
                  <GlassButton type="button" variant="ghost" onClick={() => setAddingYear(false)}>
                    Cancel
                  </GlassButton>
                  <GlassButton type="submit" disabled={newSaving}>
                    {newSaving ? "Creating..." : "Create Year"}
                  </GlassButton>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
