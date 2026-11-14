import { describe, expect, it } from "vitest";
import { imageContentType, s3ImageToPin } from "./s3-image";

describe("S3 image mapping", () => {
  it.each([
    ["prewed/foto-01.JPG", "Prewed"],
    ["wedding/foto-01.JPG", "Wedding"],
    ["PreWed/detail/foto-02.webp", "Prewed"],
    ["album/WEDDING/detail/foto-03.png", "Wedding"],
  ])("mengelompokkan path %s ke filter %s", (key, category) => {
    expect(s3ImageToPin(key).category).toBe(category);
  });
  it("tidak menganggap potongan nama file atau folder sebagai album", () => {
    expect(s3ImageToPin("foto-wedding.JPG").category).toBe("Fotografi");
    expect(s3ImageToPin("prewed-lain/foto.JPG").category).toBe("Fotografi");
  });
  it("menerima ekstensi gambar tanpa membedakan kapital, menolak file lain", () => {
    expect(imageContentType("foto/ANT_3955.JPG")).toBe("image/jpeg");
    expect(imageContentType("foto.webp")).toBe("image/webp");
    expect(imageContentType("foto.avif")).toBe("image/avif");
    expect(imageContentType("dokumen.pdf")).toBeUndefined();
    expect(imageContentType("gambar.svg")).toBeUndefined();
    expect(imageContentType("file.__proto__")).toBeUndefined();
    expect(imageContentType("file.constructor")).toBeUndefined();
    expect(imageContentType("folder/")).toBeUndefined();
  });
  it("membentuk judul, kategori, dan URL proxy dari nama objek", () => {
    const pin = s3ImageToPin(
      "Interior/ruang-tamu_01.JPG",
      new Date("2026-11-14T00:00:00Z"),
    );
    expect(pin.title).toBe("ruang tamu 01");
    expect(pin.category).toBe("Interior");
    expect(pin.tags).toEqual(["Interior"]);
    expect(pin.image).toMatch(/^\/api\/images\/s3-[\w-]+\?v=\d+$/);
    expect(pin.source).toBe(pin.image);
  });
  it("memakai Fotografi saat kategori tidak diketahui dan ID aman untuk nama Unicode", () => {
    const key = "acara/Foto ruang & café #1.JPG";
    const pin = s3ImageToPin(key);
    expect(pin.category).toBe("Fotografi");
    expect(Buffer.from(pin.id.slice(3), "base64url").toString("utf8")).toBe(
      key,
    );
    expect(pin.id).toMatch(/^s3-[\w-]+$/);
    expect(pin.id).toBe(s3ImageToPin(key).id);
  });
});
