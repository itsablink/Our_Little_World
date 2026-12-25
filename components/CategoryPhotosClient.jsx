"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Upload } from "lucide-react";
import CategoryEventTree from "./CategoryEventTree";
import GlassButton from "./GlassButton";
import NewAlbumModal from "./NewAlbumModal";
import UploadMediaModal from "./UploadMediaModal";
import RenameAlbumModal from "./RenameAlbumModal";
import ConfirmDialog from "./ConfirmDialog";

export default function CategoryPhotosClient({ initialCategory, years }) {
  const router = useRouter();
  const [category, setCategory] = useState(initialCategory);
  const [newAlbumOpen, setNewAlbumOpen] = useState(false);
  const [uploadTarget, setUploadTarget] = useState(null);
  const [renamingAlbum, setRenamingAlbum] = useState(null);
  const [trashingAlbum, setTrashingAlbum] = useState(null);

  function handleAlbumCreated(newEvent) {
    setCategory((prev) => ({
      ...prev,
      events: [
        ...(prev.events || []),
        {
          id: newEvent.id,
          label: newEvent.label,
          year: newEvent.year,
          driveUrl: newEvent.driveUrl,
          driveFolderId: newEvent.driveFolderId
        }
      ]
    }));
  }

  function updateTreeItem(list, eventId, updater) {
    return (list || [])
      .map((item) => {
        if (item.events) {
          return { ...item, events: updateTreeItem(item.events, eventId, updater) };
        }
        if (item.id === eventId) {
          return updater(item);
        }
        return item;
      })
      .filter(Boolean);
  }

  async function handleAssignYear(eventId, yearVal) {
    const res = await fetch("/api/events", {
      method: "PATCH",
      cache: "no-store",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: eventId, year: yearVal })
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      alert(data.error || "Failed to assign year");
      return;
    }

    setCategory((prev) => ({
      ...prev,
      events: updateTreeItem(prev.events, eventId, (item) => ({ ...item, year: data.event.year }))
    }));
    router.refresh();
  }

  function handleAlbumRenamed(updatedEvent) {
    setCategory((prev) => ({
      ...prev,
      events: updateTreeItem(prev.events, updatedEvent.id, (item) => ({
        ...item,
        label: updatedEvent.label,
        year: updatedEvent.year
      }))
    }));
  }

  async function confirmTrashAlbum() {
    if (!trashingAlbum) return;
    try {
      const res = await fetch("/api/drive/folders/trash", {
        method: "POST",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventId: trashingAlbum.id,
          driveFolderId: trashingAlbum.driveFolderId
        })
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Failed to move album to Drive Trash");
      }
      setCategory((prev) => ({
        ...prev,
        events: updateTreeItem(prev.events, trashingAlbum.id, () => null)
      }));
      setTrashingAlbum(null);
      router.refresh();
    } catch (err) {
      alert(err.message || "Failed to move album to Drive Trash");
      setTrashingAlbum(null);
    }
  }

  return (
    <>
      <div className="relative z-10 flex flex-wrap items-center justify-center gap-3 mb-8">
        <GlassButton onClick={() => setNewAlbumOpen(true)} className="inline-flex items-center gap-1.5 text-sm">
          <Plus size={16} />
          <span>New Album / Event</span>
        </GlassButton>
        {category.driveFolderId && (
          <GlassButton
            variant="ghost"
            onClick={() =>
              setUploadTarget({
                driveFolderId: category.driveFolderId,
                label: category.label
              })
            }
            className="inline-flex items-center gap-1.5 text-sm"
          >
            <Upload size={16} />
            <span>Upload Photo / Video</span>
          </GlassButton>
        )}
      </div>

      <div className="relative z-10 w-full flex justify-center">
        <CategoryEventTree
          items={category.events || []}
          availableYears={years}
          onAssignYear={handleAssignYear}
          onUploadClick={(item) =>
            setUploadTarget({
              driveFolderId: item.driveFolderId,
              label: item.label
            })
          }
          onRenameClick={(item) => setRenamingAlbum(item)}
          onTrashClick={(item) => setTrashingAlbum(item)}
        />
      </div>

      <NewAlbumModal
        open={newAlbumOpen}
        onClose={() => setNewAlbumOpen(false)}
        onCreated={handleAlbumCreated}
        defaultCategoryId={category.id}
        availableYears={years}
      />

      <UploadMediaModal
        open={Boolean(uploadTarget)}
        onClose={() => setUploadTarget(null)}
        targetFolderId={uploadTarget?.driveFolderId}
        folderLabel={uploadTarget?.label || category.label}
      />

      <RenameAlbumModal
        album={renamingAlbum}
        onClose={() => setRenamingAlbum(null)}
        onRenamed={handleAlbumRenamed}
        availableYears={years}
      />

      <ConfirmDialog
        open={Boolean(trashingAlbum)}
        title={`Move "${trashingAlbum?.label || "album"}" to Google Drive Trash?`}
        message="This moves the album folder to Google Drive Trash (recoverable for 30 days) and hides it from the website."
        confirmLabel="Move to Trash"
        onConfirm={confirmTrashAlbum}
        onCancel={() => setTrashingAlbum(null)}
      />
    </>
  );
}
