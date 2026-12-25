"use client";

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle2, Film, RefreshCw, Upload, X, AlertCircle } from "lucide-react";
import GlassButton from "./GlassButton";

const VIDEO_EXT_RE = /\.(mov|mp4|m4v|webm|avi|mkv)$/i;
const IMAGE_EXT_RE = /\.(jpe?g|png|webp|heic|heif|gif)$/i;

function resolveClientMimeType(file) {
  if (file.type && file.type !== "application/octet-stream") return file.type;
  const name = file.name || "";
  if (/\.mov$/i.test(name)) return "video/quicktime";
  if (/\.mp4$/i.test(name)) return "video/mp4";
  if (/\.m4v$/i.test(name)) return "video/x-m4v";
  if (/\.webm$/i.test(name)) return "video/webm";
  if (/\.avi$/i.test(name)) return "video/x-msvideo";
  if (/\.mkv$/i.test(name)) return "video/x-matroska";
  if (/\.jpe?g$/i.test(name)) return "image/jpeg";
  if (/\.png$/i.test(name)) return "image/png";
  if (/\.webp$/i.test(name)) return "image/webp";
  if (/\.heic$/i.test(name)) return "image/heic";
  if (/\.gif$/i.test(name)) return "image/gif";
  return file.type || "application/octet-stream";
}

function isAcceptedMediaFile(file) {
  if (file.type.startsWith("image/") || file.type.startsWith("video/")) return true;
  return IMAGE_EXT_RE.test(file.name || "") || VIDEO_EXT_RE.test(file.name || "");
}

function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return "0 KB";
  const units = ["B", "KB", "MB", "GB"];
  let idx = 0;
  let val = bytes;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx += 1;
  }
  return `${val.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

function uploadDirectToSessionUrl({ sessionUrl, file, mimeType, targetFolderId, onProgress }) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", sessionUrl, true);
    xhr.setRequestHeader("Content-Type", mimeType);

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && onProgress) {
        onProgress(Math.round((evt.loaded / evt.total) * 100));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const parsed = JSON.parse(xhr.responseText || "{}");
          const fileId = parsed.id;
          resolve({
            id: fileId,
            name: parsed.name || file.name,
            mimeType: parsed.mimeType || mimeType,
            parentId: parsed.parents?.[0] || targetFolderId || null,
            webViewLink: parsed.webViewLink || (fileId ? `https://drive.google.com/file/d/${fileId}/view` : ""),
            viewUrl: fileId ? `https://lh3.googleusercontent.com/d/${fileId}` : ""
          });
        } catch {
          reject(new Error("Invalid response from Google Drive after upload"));
        }
      } else {
        let errMsg = `Drive upload failed (${xhr.status})`;
        try {
          const errJson = JSON.parse(xhr.responseText || "{}");
          if (errJson?.error?.message) errMsg = errJson.error.message;
        } catch {
          // ignore
        }
        reject(new Error(errMsg));
      }
    };

    xhr.onerror = () => {
      reject(new Error("Network error during direct Drive upload"));
    };

    xhr.send(file);
  });
}

export default function UploadMediaModal({ open, onClose, targetFolderId, folderLabel = "Album", onUploaded }) {
  const [queue, setQueue] = useState([]);
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progressText, setProgressText] = useState("");
  const [progressPct, setProgressPct] = useState(0);
  const previewUrlsRef = useRef(new Set());

  useEffect(() => {
    const urls = previewUrlsRef.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  function revokeItemUrl(url) {
    if (url && previewUrlsRef.current.has(url)) {
      URL.revokeObjectURL(url);
      previewUrlsRef.current.delete(url);
    }
  }

  function addFiles(fileList) {
    const incoming = Array.from(fileList || []).filter(isAcceptedMediaFile);
    if (incoming.length === 0) return;

    const newItems = incoming.map((file) => {
      const mimeType = resolveClientMimeType(file);
      const isImage = mimeType.startsWith("image/");
      const previewUrl = isImage ? URL.createObjectURL(file) : null;
      if (previewUrl) previewUrlsRef.current.add(previewUrl);

      return {
        id: `${file.name}-${file.size}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        name: file.name,
        mimeType,
        sizeLabel: formatBytes(file.size),
        isImage,
        isVideo: mimeType.startsWith("video/"),
        previewUrl,
        fileProgress: 0,
        status: "queued", // queued | uploading | done | error
        error: "",
        result: null
      };
    });

    setQueue((prev) => [...prev, ...newItems]);
  }

  function removePendingItem(id) {
    if (uploading) return;
    setQueue((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target?.previewUrl) revokeItemUrl(target.previewUrl);
      return prev.filter((item) => item.id !== id);
    });
  }

  async function processItems(targetIds) {
    if (targetIds.length === 0) return;
    setUploading(true);

    const total = targetIds.length;
    let completed = 0;
    const uploadedResults = [];

    for (let i = 0; i < targetIds.length; i++) {
      const itemId = targetIds[i];
      setProgressText(`Uploading ${i + 1} of ${total}...`);
      setProgressPct(Math.round((i / total) * 100));

      let currentItem = null;
      setQueue((prev) =>
        prev.map((item) => {
          if (item.id === itemId) {
            currentItem = item;
            return { ...item, status: "uploading", fileProgress: 0, error: "" };
          }
          return item;
        })
      );

      const snapshot = currentItem || queue.find((q) => q.id === itemId);
      const fileToUpload = snapshot?.file;
      if (!fileToUpload) {
        completed += 1;
        continue;
      }

      try {
        // Step 1: Ask backend OAuth 2.0 route for a resumable Drive upload session URL
        const sessionRes = await fetch("/api/drive/upload-session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fileName: fileToUpload.name,
            mimeType: snapshot.mimeType,
            fileSize: fileToUpload.size,
            targetFolderId: targetFolderId || undefined,
            type: "media"
          })
        });
        const sessionData = await sessionRes.json();
        if (!sessionRes.ok || !sessionData.ok || !sessionData.sessionUrl) {
          throw new Error(sessionData.error || "Failed to initiate resumable upload session");
        }

        // Step 2: Upload bytes directly from browser to Google Drive (bypasses Vercel 4.5 MB limit)
        const uploaded = await uploadDirectToSessionUrl({
          sessionUrl: sessionData.sessionUrl,
          file: fileToUpload,
          mimeType: sessionData.mimeType || snapshot.mimeType,
          targetFolderId: sessionData.targetFolderId,
          onProgress: (pct) => {
            setQueue((prev) =>
              prev.map((item) => (item.id === itemId ? { ...item, fileProgress: pct } : item))
            );
            const overall = Math.round(((i + pct / 100) / total) * 100);
            setProgressPct(overall);
          }
        });

        uploadedResults.push(uploaded);
        setQueue((prev) =>
          prev.map((item) =>
            item.id === itemId
              ? { ...item, status: "done", fileProgress: 100, error: "", result: uploaded }
              : item
          )
        );
      } catch (err) {
        const msg = err.message || "Upload failed";
        setQueue((prev) =>
          prev.map((item) =>
            item.id === itemId ? { ...item, status: "error", error: msg } : item
          )
        );
      }

      completed += 1;
      setProgressPct(Math.round((completed / total) * 100));
    }

    setProgressText(`Finished ${completed} of ${total}`);
    setUploading(false);

    if (uploadedResults.length > 0) {
      let refreshedFiles = null;
      if (targetFolderId) {
        try {
          const listRes = await fetch(`/api/drive/files?folderId=${encodeURIComponent(targetFolderId)}`, {
            cache: "no-store"
          });
          const listData = await listRes.json();
          if (listRes.ok && listData.ok) {
            refreshedFiles = listData.files;
          }
        } catch {
          // Ignore refresh error
        }
      }
      if (onUploaded) {
        onUploaded(uploadedResults, refreshedFiles);
      }
    }
  }

  function handleUploadQueued(e) {
    e.preventDefault();
    const queuedIds = queue.filter((item) => item.status === "queued").map((item) => item.id);
    processItems(queuedIds);
  }

  function handleRetryFailed() {
    const failedIds = queue.filter((item) => item.status === "error").map((item) => item.id);
    if (failedIds.length === 0) return;
    setQueue((prev) =>
      prev.map((item) => (item.status === "error" ? { ...item, status: "queued", error: "" } : item))
    );
    processItems(failedIds);
  }

  function handleClose() {
    if (uploading) return;
    queue.forEach((item) => revokeItemUrl(item.previewUrl));
    setQueue([]);
    setProgressText("");
    setProgressPct(0);
    setIsDragging(false);
    onClose();
  }

  const queuedCount = queue.filter((q) => q.status === "queued").length;
  const failedCount = queue.filter((q) => q.status === "error").length;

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
            className="glass-strong rounded-3xl shadow-glass border border-white/80 p-6 w-full max-w-lg max-h-[90vh] flex flex-col"
          >
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-display italic text-2xl text-wine">Upload Photos / Videos</h3>
                <p className="text-xs text-inkrose/60 mt-0.5">To: {folderLabel}</p>
              </div>
              <button
                type="button"
                onClick={handleClose}
                disabled={uploading}
                className="text-inkrose/60 hover:text-inkrose p-1 disabled:opacity-40"
                aria-label="Close"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleUploadQueued} className="flex flex-col gap-4 overflow-hidden">
              <label
                onDragOver={(e) => {
                  e.preventDefault();
                  if (!uploading) setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  if (!uploading && e.dataTransfer?.files?.length) {
                    addFiles(e.dataTransfer.files);
                  }
                }}
                className={`flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-4 py-6 text-center cursor-pointer transition-colors ${
                  isDragging
                    ? "bg-white/95 border-rose"
                    : "bg-white/70 border-rose/30 hover:bg-white/90"
                } ${uploading ? "opacity-60 pointer-events-none" : ""}`}
              >
                <Upload size={22} className="text-rose" />
                <span className="text-sm font-medium text-wine">
                  Drop photos or videos here, or tap to choose
                </span>
                <span className="text-xs text-inkrose/55">
                  Supports images, .MOV, .MP4 &amp; large videos (direct resumable upload)
                </span>
                <input
                  type="file"
                  accept="image/*,video/*,.mov,.MOV,.mp4,.MP4,.m4v,.webm"
                  multiple
                  disabled={uploading}
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files?.length) {
                      addFiles(e.target.files);
                      e.target.value = "";
                    }
                  }}
                />
              </label>

              {(uploading || progressText) && (
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-xs font-semibold text-wine">
                    <span>{progressText}</span>
                    <span>{progressPct}%</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-white/70 overflow-hidden">
                    <div
                      className="h-full bg-rose transition-all duration-300 rounded-full"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>
              )}

              {queue.length > 0 && (
                <div className="max-h-60 overflow-y-auto flex flex-col gap-2 pr-1">
                  {queue.map((item) => (
                    <div
                      key={item.id}
                      className="glass rounded-2xl px-3 py-2.5 flex items-center gap-3 border border-white/80"
                    >
                      <div className="w-11 h-11 rounded-xl overflow-hidden bg-cream/80 border border-white flex items-center justify-center shrink-0">
                        {item.isImage && item.previewUrl ? (
                          <img
                            src={item.previewUrl}
                            alt={item.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Film size={20} className="text-rose" />
                        )}
                      </div>

                      <div className="flex-1 min-w-0 text-left">
                        <p className="text-xs font-semibold text-wine truncate">{item.name}</p>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                          <span className="text-[11px] text-inkrose/55">{item.sizeLabel}</span>
                          {item.status === "queued" && (
                            <span className="text-[11px] text-inkrose/60 font-medium">Queued</span>
                          )}
                          {item.status === "uploading" && (
                            <span className="text-[11px] text-rose font-semibold">
                              Uploading... {item.fileProgress > 0 ? `${item.fileProgress}%` : ""}
                            </span>
                          )}
                          {item.status === "done" && (
                            <span className="inline-flex items-center gap-1 text-[11px] text-wine font-semibold">
                              <CheckCircle2 size={12} className="text-rose" />
                              Uploaded ✓
                              {item.result?.parentId && (
                                <span className="text-[10px] text-inkrose/50 font-normal">
                                  ({item.result.parentId.slice(0, 8)}…)
                                </span>
                              )}
                              {item.result?.webViewLink && (
                                <a
                                  href={item.result.webViewLink}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-rose underline ml-1"
                                >
                                  View
                                </a>
                              )}
                            </span>
                          )}
                          {item.status === "error" && (
                            <span className="inline-flex items-center gap-1 text-[11px] text-rose font-semibold">
                              <AlertCircle size={12} className="shrink-0" />
                              Failed ({item.error})
                            </span>
                          )}
                        </div>
                      </div>

                      {item.status === "queued" && !uploading && (
                        <button
                          type="button"
                          onClick={() => removePendingItem(item.id)}
                          className="text-inkrose/45 hover:text-rose p-1 shrink-0"
                          aria-label={`Remove ${item.name} from upload queue`}
                          title="Remove from queue"
                        >
                          <X size={15} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-3 mt-1">
                {failedCount > 0 && !uploading && (
                  <GlassButton
                    type="button"
                    variant="ghost"
                    onClick={handleRetryFailed}
                    className="inline-flex items-center gap-1.5 text-xs"
                  >
                    <RefreshCw size={14} />
                    <span>Retry Failed ({failedCount})</span>
                  </GlassButton>
                )}

                <GlassButton type="button" variant="ghost" onClick={handleClose} disabled={uploading}>
                  Close
                </GlassButton>

                <GlassButton type="submit" disabled={queuedCount === 0 || uploading}>
                  {uploading
                    ? "Uploading..."
                    : queuedCount > 1
                    ? `Upload ${queuedCount} Files`
                    : "Upload"}
                </GlassButton>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
