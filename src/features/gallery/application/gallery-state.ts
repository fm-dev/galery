import type { GalleryState } from "../domain/pin";

export const emptyGalleryState: GalleryState = { savedIds: [] };

export function parseGalleryState(raw: string | null): GalleryState {
  try {
    const value: unknown = raw ? JSON.parse(raw) : null;
    if (!value || typeof value !== "object") return emptyGalleryState;
    const state = value as Record<string, unknown>;
    return {
      savedIds: Array.isArray(state.savedIds)
        ? [
            ...new Set(
              state.savedIds.filter(
                (id): id is string =>
                  typeof id === "string" && id.length <= 1400,
              ),
            ),
          ]
        : [],
    };
  } catch {
    return emptyGalleryState;
  }
}
