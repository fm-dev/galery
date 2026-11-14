import { describe, expect, it } from "vitest";
import type { Pin } from "../domain/pin";
import { filterPins, type GalleryFilter } from "./filter-pins";
import { emptyGalleryState, parseGalleryState } from "./gallery-state";

const pins: Pin[] = [
  {
    id: "pin-1",
    title: "Potret berdua",
    category: "Prewed",
    image: "/api/images/s3-test-1",
    width: 720,
    height: 960,
    tags: ["senja", "pantai"],
    source: "/api/images/s3-test-1",
  },
  {
    id: "pin-2",
    title: "Akad nikah",
    category: "Wedding",
    image: "/api/images/s3-test-2",
    width: 720,
    height: 800,
    tags: ["keluarga"],
    source: "/api/images/s3-test-2",
  },
];
const defaults: GalleryFilter = {
  query: "",
  category: "Semua",
  savedOnly: false,
  savedIds: [],
  sort: "curated",
};

function albumPins(ids: string[]): Pin[] {
  return ids.map((id) => ({
    ...pins[id.startsWith("p") ? 0 : 1]!,
    id,
    title: `Kenangan ${id}`,
  }));
}

describe("gallery filtering", () => {
  it.each([
    {
      label: "jumlah seimbang",
      input: ["w1", "w2", "p1", "p2"],
      expected: ["p1", "w1", "p2", "w2"],
    },
    {
      label: "Prewed lebih banyak",
      input: ["p1", "p2", "p3", "w1"],
      expected: ["p1", "w1", "p2", "p3"],
    },
    {
      label: "Wedding lebih banyak",
      input: ["w1", "w2", "w3", "p1"],
      expected: ["p1", "w1", "w2", "w3"],
    },
    { label: "hanya Prewed", input: ["p1", "p2"], expected: ["p1", "p2"] },
    { label: "hanya Wedding", input: ["w1", "w2"], expected: ["w1", "w2"] },
    { label: "galeri kosong", input: [], expected: [] },
  ])("menyelang-nyeling filter Semua: $label", ({ input, expected }) => {
    const source = albumPins(input);
    expect(filterPins(source, defaults).map((pin) => pin.id)).toEqual(expected);
    expect(source.map((pin) => pin.id)).toEqual(input);
  });
  it("mencampur hanya foto yang lolos pencarian dan favorit", () => {
    const source = albumPins(["w1", "w2", "w3", "p1", "p2"]);
    expect(
      filterPins(source, {
        ...defaults,
        query: "kenangan",
        savedOnly: true,
        savedIds: ["p2", "w2", "w3"],
      }).map((pin) => pin.id),
    ).toEqual(["p2", "w2", "w3"]);
  });
  it("tetap menyertakan foto kategori lain setelah kedua album", () => {
    const other: Pin = { ...pins[0]!, id: "other", category: "Fotografi" };
    expect(
      filterPins([other, ...albumPins(["w1", "p1"])], defaults).map(
        (pin) => pin.id,
      ),
    ).toEqual(["p1", "w1", "other"]);
  });
  it("mencari judul, kategori, dan tag dengan beberapa kata tanpa membedakan kapital", () => {
    expect(
      filterPins(pins, { ...defaults, query: "  PREWED senja  " }),
    ).toEqual([pins[0]]);
  });
  it("menggabungkan kategori dan koleksi tersimpan", () => {
    expect(
      filterPins(pins, {
        ...defaults,
        category: "Wedding",
        savedOnly: true,
        savedIds: ["pin-1"],
      }),
    ).toEqual([]);
    expect(
      filterPins(pins, { ...defaults, savedOnly: true, savedIds: ["pin-2"] }),
    ).toEqual([pins[1]]);
  });
  it("mengurutkan judul tanpa mengubah data sumber", () => {
    expect(filterPins(pins, { ...defaults, sort: "title" })[0]?.id).toBe(
      "pin-2",
    );
    expect(pins[0]?.id).toBe("pin-1");
  });
  it("mengembalikan kosong untuk pencarian tanpa hasil", () => {
    expect(filterPins(pins, { ...defaults, query: "tidak-ada" })).toEqual([]);
  });
});

describe("browser gallery state", () => {
  it.each([null, "{broken", "null", "[]"])(
    "menangani data rusak: %s",
    (raw) => {
      expect(parseGalleryState(raw)).toEqual(emptyGalleryState);
    },
  );
  it("membersihkan ID duplikat dan mengabaikan data unggahan versi lama", () => {
    expect(
      parseGalleryState(
        JSON.stringify({
          savedIds: ["pin-1", "pin-1", 12],
          uploads: [pins[0], { image: "javascript:alert(1)" }],
        }),
      ),
    ).toEqual({ savedIds: ["pin-1"] });
  });
  it("mempertahankan ID S3 panjang dan menolak nilai yang bukan ID", () => {
    const id = `s3-${"a".repeat(300)}`;
    expect(
      parseGalleryState(
        JSON.stringify({ savedIds: [id, 42, null, "a".repeat(1500)] }),
      ),
    ).toEqual({ savedIds: [id] });
  });
});
