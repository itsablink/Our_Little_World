"use client";

import { motion } from "framer-motion";
import { Pencil } from "lucide-react";
import { toDriveDirectImageUrl } from "@/lib/yearParser";

function formatDate(dateStr) {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

function isReady(url) {
  return Boolean(url) && !url.startsWith("REPLACE_WITH");
}

export default function LetterCard({ letter, onOpen, onEdit }) {
  const ready = isReady(letter.imageUrl);
  const displayUrl = toDriveDirectImageUrl(letter.imageUrl);

  return (
    <motion.div
      whileHover={{ y: -6, scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
      className="glass rounded-2xl overflow-hidden shadow-glass text-left w-full max-w-xs flex flex-col relative group"
    >
      {onEdit && (
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onEdit(letter);
          }}
          className="absolute top-3 right-3 z-20 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/85 hover:bg-white text-wine text-xs font-semibold shadow-glass transition-opacity opacity-95 md:opacity-0 md:group-hover:opacity-100 focus:opacity-100"
          aria-label={`Edit details for ${letter.title}`}
        >
          <Pencil size={11} />
          <span>Edit Details</span>
        </button>
      )}

      <button type="button" onClick={() => onOpen(letter)} className="text-left flex flex-col flex-1">
        <div className="aspect-[4/3] w-full bg-gradient-to-br from-blush/60 via-lilacsoft to-cream flex items-center justify-center overflow-hidden">
          {ready ? (
            <img
              src={displayUrl}
              alt={letter.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          ) : (
            <span className="text-3xl">💌</span>
          )}
        </div>
        <div className="px-5 py-4 flex-1 flex flex-col">
          <p className="font-display text-lg text-wine">{letter.title}</p>
          {letter.date && <p className="text-xs text-inkrose/60 mt-1">{formatDate(letter.date)}</p>}
          {letter.description && <p className="text-sm text-inkrose/70 mt-2">{letter.description}</p>}
          <p className="text-xs text-rose mt-auto pt-3 font-semibold uppercase tracking-wide">
            {ready ? "Open Letter →" : "Photo coming soon"}
          </p>
        </div>
      </button>
    </motion.div>
  );
}
