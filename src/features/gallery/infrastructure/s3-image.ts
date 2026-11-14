import { Buffer } from "node:buffer";
import { categories, type Pin } from "../domain/pin";

export function imageContentType(key: string): string | undefined {
  const extension = key.split(".").at(-1)?.toLowerCase();
  const types: Record<string, string> = {
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    webp: "image/webp",
    avif: "image/avif",
    gif: "image/gif",
  };
  return extension && Object.hasOwn(types, extension) ? types[extension] : undefined;
}

export function s3ImageToPin(key: string, lastModified?: Date): Pin {
  const parts = key.split("/");
  const fileName = parts.pop() || key;
  const category =
    categories.find(
      (item): item is Pin["category"] =>
        item !== "Semua" &&
        parts.some((part) => part.toLowerCase() === item.toLowerCase()),
    ) || "Fotografi";
  const id = `s3-${Buffer.from(key, "utf8").toString("base64url")}`;
  const image = `/api/images/${id}${lastModified ? `?v=${lastModified.getTime()}` : ""}`;
  return {
    id,
    title:
      fileName
        .replace(/\.[^.]+$/, "")
        .replace(/[-_]+/g, " ")
        .trim() || fileName,
    category,
    image,
    // shortcut: rasio awal untuk foto tanpa metadata; browser memakai rasio asli setelah gambar dimuat.
    width: 1200,
    height: 800,
    tags: parts.filter(Boolean),
    source: image,
  };
}
