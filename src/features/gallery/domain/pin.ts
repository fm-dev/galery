export const categories = [
  "Semua",
  "Prewed",
  "Wedding",
  "Interior",
  "Arsitektur",
  "Alam",
  "Seni",
  "Fotografi",
  "Gaya",
  "Kuliner",
] as const;
export type Category = (typeof categories)[number];

export type Pin = Readonly<{
  id: string;
  title: string;
  category: Exclude<Category, "Semua">;
  image: string;
  width: number;
  height: number;
  tags: readonly string[];
  source: string;
}>;

export type GalleryState = {
  savedIds: string[];
};

export interface PinRepository {
  findAll(): Promise<readonly Pin[]>;
}
