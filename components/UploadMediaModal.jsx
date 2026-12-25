"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Upload, X, CheckCircle2 } from "lucide-react";
import GlassButton from "./GlassButton";

export default function UploadMediaModal({ open, onClose, targetFolderId, folderLabel = "Album", onUploaded }) {
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [successFile, setSuccessFile] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!file) return;
    setUploading(true);
    setError("");
    setSuccessFile(null);

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("type", "media");
      if (targetFolderId) {
        formData.append("targetFolderId", targetFolderId);
      }

      const res = await fetch("/api/drive/upload", {
        method: "POST",
        body: formData
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Upload failed");
      }

      setSuccessFile(data);
      setFile(null);
      if (onUploaded) onUploaded(data);
    } catch (err) {
      setError(err.message || "Failed to upload media to Google Drive");
    } finally {
      setUploading(false);
    }
  }

  function handleClose() {
    setFile(null);
    setError("");
    setSuccessFile(null);
    onClose();
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs px-4"
          onClick={handleClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            onClick={(e) => e.stopPropagation()}
            className="glass-strong rounded-3xl shadow-glass border border-white/80 p-6 w-full max-w-md"
          >
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-display italic text-2xl text-wine">Upload Photo / Video</h3>
                <p className="text-xs text-inkrose/60 mt-0.5">To: {folderLabel}</p>
              </div>
              <button type="button" onClick={handleClose} className="text-inkrose/60 hover:text-inkrose p-1" aria-label="Close">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <label className="flex flex-col items-center justify-center gap-2 rounded-2xl bg-white/70 border-2 border-dashed border-rose/30 px-4 py-8 text-center cursor-pointer hover:bg-white/90 transition-colors">
                <Upload size={24} className="text-rose" />
                <span className="text-sm font-medium text-wine">
                  {file ? file.name : "Tap to choose a photo or video"}
                </span>
                <span className="text-xs text-inkrose/50">Images & videos are saved directly to Google Drive</span>
                <input
                  type="file"
                  accept="image/*,video/*"
                  disabled={uploading}
                  className="hidden"
                  onChange={(e) => {
                    setFile(e.target.files?.[0] || null);
                    setSuccessFile(null);
                    setError("");
                  }}
                />
              </label>

              {successFile && (
                <div className="flex items-center gap-2 text-xs text-wine bg-white/80 border border-rose/20 rounded-xl px-3 py-2.5">
                  <CheckCircle2 size={16} className="text-rose shrink-0" />
                  <span>
                    Uploaded <strong>{successFile.name}</strong>!{" "}
                    <a
                      href={successFile.webViewLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-rose underline font-semibold"
                    >
                      View in Drive →
                    </a>
                  </span>
                </div>
              )}

              {error && (
                <p className="text-xs text-wine bg-blush/50 border border-rose/20 rounded-xl px-3 py-2">
                  {error}
                </p>
              )}

              <div className="flex justify-end gap-3 mt-1">
                <GlassButton type="button" variant="ghost" onClick={handleClose}>
                  Close
                </GlassButton>
                <GlassButton type="submit" disabled={!file || uploading}>
                  {uploading ? "Uploading..." : "Upload"}
                </GlassButton>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
