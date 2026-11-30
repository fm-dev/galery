"use client";

import { useCallback, useState } from "react";
import Image from "next/image";
import { RotateCw } from "lucide-react";
import type { Pin } from "../domain/pin";

export function PinImage({
  pin,
  sizes,
  loading,
  onOpen,
}: {
  pin: Pin;
  sizes: string;
  loading?: "eager" | "lazy";
  onOpen?: () => void;
}) {
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<
    "loading" | "error" | "retrying" | "loaded"
  >("loading");
  const isLoading = status === "loading" || status === "retrying";
  const imageRef = useCallback((image: HTMLImageElement | null) => {
    // An SSR image can finish before hydration installs the event handlers.
    if (image?.complete) setStatus(image.naturalWidth > 0 ? "loaded" : "error");
  }, []);
  const image = (
    <Image
      key={attempt}
      ref={imageRef}
      src={pin.image}
      alt={pin.title}
      width={pin.width}
      height={pin.height}
      sizes={sizes}
      loading={loading}
      aria-busy={isLoading}
      className={onOpen ? "pin-image" : undefined}
      style={{
        aspectRatio: status !== "loaded" ? `${pin.width} / ${pin.height}` : undefined,
        opacity: status === "loaded" ? 1 : 0,
      }}
      // Next's onError prop replays src on mount; capture avoids an automatic retry.
      onErrorCapture={() => setStatus("error")}
      onLoad={(event) => {
        if (event.currentTarget.naturalWidth > 0) setStatus("loaded");
      }}
    />
  );

  return (
    <>
      {onOpen ? (
        <button className="pin-open" onClick={onOpen} aria-label={`Lihat ${pin.title}`}>
          {image}
        </button>
      ) : image}
      {isLoading && <span className="image-skeleton" aria-hidden="true" />}
      <div className="image-retry-controls">
        {(status === "error" || status === "retrying") && (
          <button
            type="button"
            className="image-retry"
            aria-label={`Muat ulang gambar ${pin.title}`}
            title="Muat ulang gambar"
            disabled={status === "retrying"}
            aria-busy={status === "retrying"}
            onClick={() => {
              setStatus("retrying");
              setAttempt((value) => value + 1);
            }}
          >
            <RotateCw size={20} aria-hidden="true" />
          </button>
        )}
        <span className="image-retry-status" role="status" aria-atomic="true">
          {status === "retrying"
            ? "Memuat ulang…"
            : status === "error" && attempt > 0
              ? "Gagal memuat. Coba lagi."
              : ""}
        </span>
      </div>
    </>
  );
}
