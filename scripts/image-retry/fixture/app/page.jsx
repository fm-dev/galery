"use client";

import { useState } from "react";
import { GalleryClient } from "../../../../src/app/gallery-client";

const pins = Array.from({ length: 6 }, (_, i) => ({
  id: `s3-fixture-${i + 1}`,
  title: `Foto ${i + 1}`,
  category: i % 2 ? "Wedding" : "Prewed",
  image: `/api/images/s3-fixture-${i + 1}`,
  source: `/api/images/s3-fixture-${i + 1}`,
  width: 600,
  height: 400,
  tags: ["lokal"],
}));

export default function Fixture() {
  const [replacement, setReplacement] = useState(0);
  return (
    <>
      <button id="replace-pin" onClick={() => setReplacement((value) => value + 1)}>Fixture: replace same pin source</button>
      <GalleryClient pins={replacement ? pins.map((pin, i) => i ? pin : { ...pin, image: replacement === 1 ? "/api/images/s3-reset-error" : "/api/images/s3-replacement" }) : pins} />
    </>
  );
}
