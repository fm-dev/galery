import { getPins } from "@/composition/gallery";
import { GalleryClient } from "./gallery-client";
import { connection } from "next/server";

export default async function Home() {
  await connection();
  return <GalleryClient pins={await getPins()} />;
}
