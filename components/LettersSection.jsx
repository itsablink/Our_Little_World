"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Plus, Upload, X } from "lucide-react";
import LetterCard from "./LetterCard";
import LetterViewer from "./LetterViewer";
import MessageMemoryCard from "./MessageMemoryCard";
import MessageUpload from "./MessageUpload";
import MessageViewer from "./MessageViewer";
import ConfirmDialog from "./ConfirmDialog";
import GlassButton from "./GlassButton";
import FloatingHearts from "./FloatingHearts";
import LogoutLink from "./LogoutLink";
import SiteNav from "./SiteNav";
import {
  fetchMemoriesFromApi,
  addMemoryApi,
  updateMemoryApi,
  deleteMemoryApi,
  sortByDateDesc
} from "@/lib/messageStore";

export default function LettersSection({ letters: initialLetters, lettersFolderUrl }) {
  const searchParams = useSearchParams();
  const [tab, setTab] = useState(searchParams.get("tab") === "messages" ? "messages" : "letters");

  // Handwritten letters state (No Delete Policy)
  const [letters, setLetters] = useState(initialLetters || []);
  const [activeLetterIndex, setActiveLetterIndex] = useState(null);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [editingLetter, setEditingLetter] = useState(null);

  // Upload letter form
  const [letterFile, setLetterFile] = useState(null);
  const [letterTitle, setLetterTitle] = useState("");
  const [letterDate, setLetterDate] = useState("");
  const [letterDesc, setLetterDesc] = useState("");
  const [letterUploading, setLetterUploading] = useState(false);
  const [letterError, setLetterError] = useState("");

  // Edit letter details form
  const [editTitle, setEditTitle] = useState("");
  const [editDate, setEditDate] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState("");

  // Messages state
  const [memories, setMemories] = useState([]);
  const [memoryStage, setMemoryStage] = useState("list"); // list | create | edit | view
  const [activeMemory, setActiveMemory] = useState(null);
  const [pendingDeleteId, setPendingDeleteId] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    async function load() {
      try {
        const remote = await fetchMemoriesFromApi();
        setMemories(sortByDateDesc(remote));
      } catch (err) {
        console.error("Failed to load message memories:", err);
        setErrorMessage(err.message || "Failed to load messages from server.");
      } finally {
        setLoaded(true);
      }
    }
    load();
  }, []);

  const activeLetter = activeLetterIndex === null ? null : letters[activeLetterIndex];

  function openLetter(letter) {
    setActiveLetterIndex(letters.findIndex((l) => l.id === letter.id));
  }

  function openEditLetter(letter) {
    setEditingLetter(letter);
    setEditTitle(letter.title || "");
    setEditDate(letter.date || "");
    setEditDesc(letter.description || "");
    setEditError("");
  }

  async function handleUploadLetter(e) {
    e.preventDefault();
    if (!letterFile || !letterTitle.trim()) return;
    setLetterUploading(true);
    setLetterError("");

    try {
      const formData = new FormData();
      formData.append("file", letterFile);
      formData.append("type", "letter");
      formData.append("title", letterTitle.trim());
      formData.append("date", letterDate.trim());
      formData.append("description", letterDesc.trim());

      const res = await fetch("/api/drive/upload", {
        method: "POST",
        body: formData
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Failed to upload letter");
      }

      if (data.letter) {
        setLetters((prev) => [data.letter, ...prev]);
      }
      setLetterFile(null);
      setLetterTitle("");
      setLetterDate("");
      setLetterDesc("");
      setUploadModalOpen(false);
    } catch (err) {
      setLetterError(err.message || "Failed to upload letter");
    } finally {
      setLetterUploading(false);
    }
  }

  async function handleSaveLetterDetails(e) {
    e.preventDefault();
    if (!editingLetter) return;
    setEditSaving(true);
    setEditError("");

    try {
      const res = await fetch("/api/letters", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingLetter.id,
          title: editTitle.trim(),
          date: editDate.trim(),
          description: editDesc.trim()
        })
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Failed to update letter");
      }
      setLetters((prev) => prev.map((l) => (l.id === editingLetter.id ? data.letter : l)));
      setEditingLetter(null);
    } catch (err) {
      setEditError(err.message || "Failed to update letter");
    } finally {
      setEditSaving(false);
    }
  }

  async function handleSaveMemory(memoryData) {
    try {
      setErrorMessage("");
      if (memoryStage === "edit" && activeMemory) {
        const updatedRecord = await updateMemoryApi(activeMemory.id, memoryData);
        setMemories((prev) => sortByDateDesc(prev.map((m) => (m.id === activeMemory.id ? updatedRecord : m))));
        setActiveMemory(updatedRecord);
        setMemoryStage("view");
      } else {
        const saved = await addMemoryApi(memoryData);
        setMemories((prev) => sortByDateDesc([saved, ...prev.filter((m) => m.id !== saved.id)]));
        setMemoryStage("list");
      }
    } catch (err) {
      console.error("Error saving message:", err);
      alert("Failed to save message: " + (err.message || "Database connection error"));
    }
  }

  async function confirmDeleteMemory() {
    const idToDelete = pendingDeleteId || activeMemory?.id;
    if (!idToDelete) return;

    try {
      setErrorMessage("");
      await deleteMemoryApi(idToDelete);
      setMemories((prev) => prev.filter((m) => m.id !== idToDelete));
      setPendingDeleteId(null);
      if (activeMemory && activeMemory.id === idToDelete) {
        setActiveMemory(null);
      }
      setMemoryStage("list");
    } catch (err) {
      console.error("Error deleting message:", err);
      alert("Failed to delete message: " + (err.message || "Database connection error"));
    }
  }

  function openMemory(memory) {
    setActiveMemory(memory);
    setMemoryStage("view");
  }

  return (
    <main className="relative min-h-screen flex flex-col items-center px-6 py-16 overflow-hidden">
      <FloatingHearts />
      <LogoutLink />
      <div className="relative z-10 mb-6">
        <SiteNav />
      </div>
      <p className="text-3xl mb-2 relative z-10">💌</p>
      <h1 className="font-display italic text-3xl text-wine mb-6 relative z-10">Letters</h1>

      <div className="flex gap-2 mb-10 relative z-10">
        <button
          onClick={() => {
            setTab("letters");
            setMemoryStage("list");
          }}
          className={`px-5 py-2 rounded-full text-sm font-semibold transition-colors ${
            tab === "letters" ? "bg-rose text-white" : "glass text-wine"
          }`}
        >
          Handwritten Letters
        </button>
        <button
          onClick={() => {
            setTab("messages");
            setMemoryStage("list");
          }}
          className={`px-5 py-2 rounded-full text-sm font-semibold transition-colors ${
            tab === "messages" ? "bg-rose text-white" : "glass text-wine"
          }`}
        >
          Messages
        </button>
      </div>

      {errorMessage && (
        <div className="relative z-10 mb-6 bg-red-100/80 border border-red-300 text-red-700 px-4 py-3 rounded-2xl text-xs max-w-md text-center">
          {errorMessage}
        </div>
      )}

      <div className="relative z-10 w-full flex flex-col items-center">
        {tab === "letters" ? (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="w-full flex flex-col items-center gap-8">
            <GlassButton
              onClick={() => {
                setLetterError("");
                setUploadModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 text-sm"
            >
              <Plus size={16} />
              <span>Upload Letter</span>
            </GlassButton>

            {letters.length > 0 && (
              <div className="w-full flex flex-wrap gap-6 justify-center max-w-4xl">
                {letters.map((letter) => (
                  <LetterCard
                    key={letter.id}
                    letter={letter}
                    onOpen={openLetter}
                    onEdit={openEditLetter}
                  />
                ))}
              </div>
            )}

            {lettersFolderUrl && (
              <a
                href={lettersFolderUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="glass shadow-glass rounded-2xl px-8 py-6 text-center max-w-sm hover:bg-white/70 transition-colors"
              >
                <p className="text-2xl mb-2">💌</p>
                <p className="font-display text-lg text-wine mb-1">Open the Letters folder</p>
                <p className="text-xs text-inkrose/60">All the handwritten letters, on Google Drive</p>
              </a>
            )}
          </motion.div>
        ) : (
          <div className="w-full max-w-lg flex flex-col items-center">
            <AnimatePresence mode="wait">
              {!loaded ? null : memoryStage === "create" ? (
                <MessageUpload
                  key="create"
                  onSave={handleSaveMemory}
                  onCancel={() => setMemoryStage("list")}
                />
              ) : memoryStage === "edit" && activeMemory ? (
                <MessageUpload
                  key="edit"
                  initialMemory={activeMemory}
                  onSave={handleSaveMemory}
                  onCancel={() => setMemoryStage("view")}
                />
              ) : memoryStage === "view" && activeMemory ? (
                <MessageViewer
                  key="view"
                  memory={activeMemory}
                  onBack={() => setMemoryStage("list")}
                  onEdit={() => setMemoryStage("edit")}
                  onDelete={() => setPendingDeleteId(activeMemory.id)}
                />
              ) : (
                <motion.div
                  key="list"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="w-full flex flex-col items-center gap-5"
                >
                  <GlassButton onClick={() => setMemoryStage("create")}>
                    + Save a Memory
                  </GlassButton>

                  {memories.length === 0 ? (
                    <div className="glass rounded-2xl px-8 py-10 text-center max-w-sm shadow-glass mt-2">
                      <p className="text-3xl mb-2">💬</p>
                      <p className="font-display italic text-lg text-wine mb-1">Special Messages</p>
                      <p className="text-inkrose/60 text-xs leading-relaxed">
                        No special messages have been saved yet. Save a heartfelt text, a birthday message, or a romantic paragraph.
                      </p>
                    </div>
                  ) : (
                    <div className="w-full flex flex-wrap gap-4 justify-center max-w-3xl mt-2">
                      {memories.map((memory) => (
                        <MessageMemoryCard
                          key={memory.id}
                          memory={memory}
                          onOpen={openMemory}
                          onDelete={(id) => setPendingDeleteId(id)}
                        />
                      ))}
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
      </div>

      <Link href="/home" className="text-xs text-inkrose/50 uppercase tracking-widest mt-10 hover:text-inkrose relative z-10">
        ← Back home
      </Link>

      {/* Upload Letter Modal */}
      <AnimatePresence>
        {uploadModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs px-4"
            onClick={() => setUploadModalOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              onClick={(e) => e.stopPropagation()}
              className="glass-strong rounded-3xl shadow-glass border border-white/80 p-6 w-full max-w-md"
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-display italic text-2xl text-wine">Upload Handwritten Letter</h3>
                <button
                  type="button"
                  onClick={() => setUploadModalOpen(false)}
                  className="text-inkrose/60 hover:text-inkrose p-1"
                  aria-label="Close"
                >
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleUploadLetter} className="flex flex-col gap-4">
                <label className="flex flex-col items-center justify-center gap-2 rounded-2xl bg-white/70 border-2 border-dashed border-rose/30 px-4 py-6 text-center cursor-pointer hover:bg-white/90 transition-colors">
                  <Upload size={22} className="text-rose" />
                  <span className="text-sm font-medium text-wine">
                    {letterFile ? letterFile.name : "Choose image or PDF"}
                  </span>
                  <input
                    type="file"
                    accept="image/*,application/pdf"
                    required
                    disabled={letterUploading}
                    className="hidden"
                    onChange={(e) => setLetterFile(e.target.files?.[0] || null)}
                  />
                </label>

                <div>
                  <label className="text-xs uppercase tracking-widest text-rose font-semibold block mb-1">
                    Title
                  </label>
                  <input
                    type="text"
                    value={letterTitle}
                    onChange={(e) => setLetterTitle(e.target.value)}
                    placeholder="First Anniversary Letter"
                    required
                    className="w-full rounded-2xl bg-white/70 border border-white px-4 py-2.5 text-sm text-inkrose placeholder:text-inkrose/40 focus:bg-white/95 outline-none"
                  />
                </div>

                <div>
                  <label className="text-xs uppercase tracking-widest text-rose font-semibold block mb-1">
                    Date (optional)
                  </label>
                  <input
                    type="date"
                    value={letterDate}
                    onChange={(e) => setLetterDate(e.target.value)}
                    className="w-full rounded-2xl bg-white/70 border border-white px-4 py-2.5 text-sm text-inkrose focus:bg-white/95 outline-none"
                  />
                </div>

                <div>
                  <label className="text-xs uppercase tracking-widest text-rose font-semibold block mb-1">
                    Description (optional)
                  </label>
                  <textarea
                    rows={2}
                    value={letterDesc}
                    onChange={(e) => setLetterDesc(e.target.value)}
                    placeholder="A short note about this letter..."
                    className="w-full rounded-2xl bg-white/70 border border-white px-4 py-2.5 text-sm text-inkrose placeholder:text-inkrose/40 focus:bg-white/95 outline-none"
                  />
                </div>

                {letterError && (
                  <p className="text-xs text-wine bg-blush/50 border border-rose/20 rounded-xl px-3 py-2">
                    {letterError}
                  </p>
                )}

                <div className="flex justify-end gap-3 mt-1">
                  <GlassButton type="button" variant="ghost" onClick={() => setUploadModalOpen(false)}>
                    Cancel
                  </GlassButton>
                  <GlassButton type="submit" disabled={letterUploading || !letterFile}>
                    {letterUploading ? "Uploading..." : "Upload Letter"}
                  </GlassButton>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Edit Letter Details Modal */}
      <AnimatePresence>
        {editingLetter && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs px-4"
            onClick={() => setEditingLetter(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              onClick={(e) => e.stopPropagation()}
              className="glass-strong rounded-3xl shadow-glass border border-white/80 p-6 w-full max-w-md"
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-display italic text-2xl text-wine">Edit Letter Details</h3>
                <button
                  type="button"
                  onClick={() => setEditingLetter(null)}
                  className="text-inkrose/60 hover:text-inkrose p-1"
                  aria-label="Close"
                >
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleSaveLetterDetails} className="flex flex-col gap-4">
                <div>
                  <label className="text-xs uppercase tracking-widest text-rose font-semibold block mb-1">
                    Title
                  </label>
                  <input
                    type="text"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    required
                    className="w-full rounded-2xl bg-white/70 border border-white px-4 py-2.5 text-sm text-inkrose focus:bg-white/95 outline-none"
                  />
                </div>

                <div>
                  <label className="text-xs uppercase tracking-widest text-rose font-semibold block mb-1">
                    Date (optional)
                  </label>
                  <input
                    type="date"
                    value={editDate}
                    onChange={(e) => setEditDate(e.target.value)}
                    className="w-full rounded-2xl bg-white/70 border border-white px-4 py-2.5 text-sm text-inkrose focus:bg-white/95 outline-none"
                  />
                </div>

                <div>
                  <label className="text-xs uppercase tracking-widest text-rose font-semibold block mb-1">
                    Description (optional)
                  </label>
                  <textarea
                    rows={3}
                    value={editDesc}
                    onChange={(e) => setEditDesc(e.target.value)}
                    className="w-full rounded-2xl bg-white/70 border border-white px-4 py-2.5 text-sm text-inkrose focus:bg-white/95 outline-none"
                  />
                </div>

                {editError && (
                  <p className="text-xs text-wine bg-blush/50 border border-rose/20 rounded-xl px-3 py-2">
                    {editError}
                  </p>
                )}

                <div className="flex justify-end gap-3 mt-1">
                  <GlassButton type="button" variant="ghost" onClick={() => setEditingLetter(null)}>
                    Cancel
                  </GlassButton>
                  <GlassButton type="submit" disabled={editSaving}>
                    {editSaving ? "Saving..." : "Save Details"}
                  </GlassButton>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {activeLetter && (
        <LetterViewer
          letter={activeLetter}
          onClose={() => setActiveLetterIndex(null)}
          onPrev={() => setActiveLetterIndex((i) => Math.max(0, i - 1))}
          onNext={() => setActiveLetterIndex((i) => Math.min(letters.length - 1, i + 1))}
          hasPrev={activeLetterIndex > 0}
          hasNext={activeLetterIndex < letters.length - 1}
        />
      )}

      <ConfirmDialog
        open={Boolean(pendingDeleteId)}
        title="Delete this special message memory permanently?"
        message="This memory will be permanently removed from your archive."
        confirmLabel="Delete"
        onConfirm={confirmDeleteMemory}
        onCancel={() => setPendingDeleteId(null)}
      />
    </main>
  );
}
