"use client";

import { useState, useSyncExternalStore } from "react";
import type { Pin } from "@/features/gallery/domain/pin";
import { browserGalleryStore } from "@/features/gallery/infrastructure/browser-gallery-store";
import { Gallery } from "@/features/gallery/presentation/gallery";

export function GalleryClient({ pins }: { pins: readonly Pin[] }) {
  const state = useSyncExternalStore(
    browserGalleryStore.subscribe,
    browserGalleryStore.getSnapshot,
    browserGalleryStore.getServerSnapshot,
  );
  const [notice, setNotice] = useState("");

  function toggleSave(pin: Pin) {
    const current = browserGalleryStore.getSnapshot();
    const saved = current.savedIds.includes(pin.id);
    try {
      browserGalleryStore.write({
        ...current,
        savedIds: saved
          ? current.savedIds.filter((id) => id !== pin.id)
          : [...current.savedIds, pin.id],
      });
      setNotice(
        saved ? "Pin dihapus dari koleksimu." : "Pin disimpan ke koleksimu.",
      );
    } catch {
      setNotice(
        "Pin belum tersimpan. Penyimpanan browser tidak tersedia atau sudah penuh.",
      );
    }
  }

  return (
    <Gallery
      pins={pins}
      savedIds={state.savedIds}
      onToggleSave={toggleSave}
      notice={notice}
      onNotice={setNotice}
    />
  );
}
