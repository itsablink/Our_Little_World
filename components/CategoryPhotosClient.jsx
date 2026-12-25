"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Upload } from "lucide-react";
import CategoryEventTree from "./CategoryEventTree";
import GlassButton from "./GlassButton";
import NewAlbumModal from "./NewAlbumModal";
import UploadMediaModal from "./UploadMediaModal";

export default function CategoryPhotosClient({ initialCategory, years }) {
  const router = useRouter();
  const [category, setCategory] = useState(initialCategory);
  const [newAlbumOpen, setNewAlbumOpen] = useState(false);
  const [uploadTarget, setUploadTarget] = useState(null);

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

    function updateItems(list) {
      return (list || []).map((item) => {
        if (item.events) {
          return { ...item, events: updateItems(item.events) };
        }
        if (item.id === eventId) {
          return { ...item, year: data.event.year };
        }
        return item;
      });
    }

    setCategory((prev) => ({
      ...prev,
      events: updateItems(prev.events)
    }));
    router.refresh();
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
    </>
  );
}
