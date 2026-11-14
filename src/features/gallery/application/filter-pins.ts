import type { Category, Pin } from "../domain/pin";

export type GalleryFilter = {
  query: string;
  category: Category;
  savedOnly: boolean;
  savedIds: readonly string[];
  sort: "curated" | "title";
};

export function filterPins(pins: readonly Pin[], filter: GalleryFilter): Pin[] {
  const words = filter.query
    .toLocaleLowerCase("id")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const result = pins.filter((pin) => {
    const text = [pin.title, pin.category, ...pin.tags]
      .join(" ")
      .toLocaleLowerCase("id");
    return (
      (filter.category === "Semua" || pin.category === filter.category) &&
      (!filter.savedOnly || filter.savedIds.includes(pin.id)) &&
      words.every((word) => text.includes(word))
    );
  });
  if (filter.sort === "title") {
    return result.sort((a, b) => a.title.localeCompare(b.title, "id"));
  }
  if (filter.category !== "Semua") return result;

  const prewed = result.filter((pin) => pin.category === "Prewed");
  const wedding = result.filter((pin) => pin.category === "Wedding");
  const others = result.filter(
    (pin) => pin.category !== "Prewed" && pin.category !== "Wedding",
  );
  const mixed: Pin[] = [];
  for (
    let index = 0;
    index < Math.max(prewed.length, wedding.length);
    index++
  ) {
    const prewedPin = prewed[index];
    const weddingPin = wedding[index];
    if (prewedPin) mixed.push(prewedPin);
    if (weddingPin) mixed.push(weddingPin);
  }
  return [...mixed, ...others];
}
