"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main id="main" className="fallback">
      <span className="eyebrow">TERJADI KESALAHAN</span>
      <h1>Data belum bisa dimuat.</h1>
      <p>Silakan coba lagi beberapa saat lagi.</p>
      <button className="button" onClick={reset}>
        Coba lagi
      </button>
    </main>
  );
}
