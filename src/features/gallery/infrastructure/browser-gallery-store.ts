import {
  emptyGalleryState,
  parseGalleryState,
} from "../application/gallery-state";
import type { GalleryState } from "../domain/pin";

const key = "galery:favorites:v1";
const legacyKey = "galery:collection:v1";
const eventName = "galery:collection-change";
let cachedRaw: string | null | undefined;
let cachedState = emptyGalleryState;

export const browserGalleryStore = {
  subscribe(listener: () => void) {
    window.addEventListener("storage", listener);
    window.addEventListener(eventName, listener);
    return () => {
      window.removeEventListener("storage", listener);
      window.removeEventListener(eventName, listener);
    };
  },
  getSnapshot() {
    try {
      // Ambil favorit lama tanpa mengubah data unggahan versi sebelumnya.
      const raw = localStorage.getItem(key) ?? localStorage.getItem(legacyKey);
      if (raw !== cachedRaw) {
        cachedRaw = raw;
        cachedState = parseGalleryState(raw);
      }
      return cachedState;
    } catch {
      return cachedState;
    }
  },
  getServerSnapshot: () => emptyGalleryState,
  write(state: GalleryState) {
    // shortcut: koleksi disimpan per browser; gunakan backend ketika membutuhkan sinkronisasi akun.
    localStorage.setItem(key, JSON.stringify(state));
    window.dispatchEvent(new Event(eventName));
  },
};
