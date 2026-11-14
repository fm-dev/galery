"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import {
  ArrowDown,
  ArrowDownToLine,
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  Check,
  ChevronDown,
  Compass,
  Expand,
  Grid2X2,
  HelpCircle,
  LayoutGrid,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { categories, type Category, type Pin } from "../domain/pin";
import { filterPins } from "../application/filter-pins";
import { GalleryDialog } from "./gallery-dialog";
import { BrandImage } from "./brand-image";
import { ThemeSwitcher } from "@/shared/presentation/theme-switcher";

type View = "explore" | "saved";
type Props = {
  pins: readonly Pin[];
  savedIds: readonly string[];
  onToggleSave: (pin: Pin) => void;
  notice: string;
  onNotice: (message: string) => void;
};

export function Gallery({
  pins,
  savedIds,
  onToggleSave,
  notice,
  onNotice,
}: Props) {
  const [view, setView] = useState<View>("explore");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<Category>("Semua");
  const [sort, setSort] = useState<"curated" | "title">("curated");
  const [compact, setCompact] = useState(false);
  const [displayLimit, setDisplayLimit] = useState(48);
  const [selected, setSelected] = useState<Pin | null>(null);
  const [dialog, setDialog] = useState<"help" | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const searchShortcut = (event: KeyboardEvent) => {
      if (
        event.key === "/" &&
        !selected &&
        !dialog &&
        !(
          event.target instanceof HTMLElement &&
          event.target.closest("input, textarea, select, [contenteditable]")
        )
      ) {
        event.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", searchShortcut);
    return () => window.removeEventListener("keydown", searchShortcut);
  }, [selected, dialog]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => onNotice(""), 4000);
    return () => window.clearTimeout(timer);
  }, [notice, onNotice]);

  const visible = filterPins(pins, {
    query,
    category,
    savedOnly: view === "saved",
    savedIds,
    sort,
  });
  const savedCount = pins.filter((pin) => savedIds.includes(pin.id)).length;
  const isFiltering = query.trim() !== "" || category !== "Semua";
  const availableCategories = categories.filter(
    (item) => item === "Semua" || pins.some((pin) => pin.category === item),
  );
  const covers = pins.slice(0, 3);

  function navigate(next: View) {
    setView(next);
    setCategory("Semua");
    setQuery("");
    setDisplayLimit(48);
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function resetFilters() {
    setQuery("");
    setCategory("Semua");
  }

  return (
    <div className="gallery-app">
      <aside className="sidebar" aria-label="Navigasi utama">
        <button
          className="logo-symbol"
          aria-label="Aya dan Iyan, beranda"
          onClick={() => navigate("explore")}
        >
          <BrandImage width={48} height={48} alt="" />
        </button>
        <nav className="side-nav">
          <button
            className={`nav-icon ${view === "explore" ? "active" : ""}`}
            onClick={() => navigate("explore")}
            aria-label="Jelajahi inspirasi"
            aria-current={view === "explore" ? "page" : undefined}
          >
            <Compass size={23} strokeWidth={1.7} />
            <span>Jelajahi</span>
          </button>
          <button
            className={`nav-icon ${view === "saved" ? "active" : ""}`}
            onClick={() => navigate("saved")}
            aria-label={`Koleksi tersimpan, ${savedCount} pin`}
            aria-current={view === "saved" ? "page" : undefined}
          >
            <Bookmark size={22} strokeWidth={1.7} />
            <span>Tersimpan</span>
            {savedCount > 0 && <i className="nav-count">{savedCount}</i>}
          </button>
        </nav>
        <div className="sidebar-bottom">
          <button
            className="nav-icon help-button"
            aria-label="Tentang galeri Aya dan Iyan"
            onClick={() => setDialog("help")}
          >
            <HelpCircle size={22} strokeWidth={1.6} />
          </button>
        </div>
      </aside>

      <div className="app-content">
        <header className="topbar">
          <button
            className="wordmark"
            onClick={() => navigate("explore")}
            aria-label="Aya dan Iyan, kembali ke beranda"
          >
            <BrandImage
              variant="logo"
              width={280}
              height={80}
              alt="Aya & Iyan — Galeri Kenangan"
            />
          </button>
          <div className="search-box" role="search">
            <Search size={19} strokeWidth={1.8} />
            <label htmlFor="gallery-search" className="visually-hidden">
              Cari inspirasi
            </label>
            <input
              ref={searchRef}
              id="gallery-search"
              type="search"
              placeholder="Cari inspirasi, warna, atau suasana…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              autoComplete="off"
            />
            {query ? (
              <button
                aria-label="Hapus pencarian"
                className="clear-search"
                onClick={() => setQuery("")}
              >
                <X size={16} />
              </button>
            ) : (
              <kbd>/</kbd>
            )}
          </div>
          <ThemeSwitcher />
        </header>

        <main className="gallery-main" id="main">
          <div className="page-intro">
            <div>
              <p className="eyebrow">
                <span />{" "}
                {view === "explore"
                  ? "GALERI AYA & IYAN"
                  : "RUANG UNTUK HAL YANG KAMU SUKA"}
              </p>
              <h1>
                {view === "explore" ? (
                  <>
                    Momen bersama,
                    <span className="heading-serif"> untuk dikenang.</span>
                  </>
                ) : (
                  <>
                    Hal-hal yang
                    <span className="heading-serif"> ingin disimpan.</span>
                  </>
                )}
              </h1>
              <p className="intro-description">
                {view === "explore"
                  ? "Foto-foto dari perjalanan Aya dan Iyan, tersimpan dalam satu galeri."
                  : "Foto favoritmu dari galeri Aya dan Iyan, dikumpulkan di satu tempat."}
              </p>
            </div>
            <div className="intro-note">
              <span className="stacked-images">
                {covers.map((pin) => (
                  <Image
                    key={pin.id}
                    src={pin.image}
                    width={40}
                    height={48}
                    alt=""
                    sizes="40px"
                  />
                ))}
              </span>
              <p>
                Aya &amp; Iyan
                <br />
                <strong>Kenangan dalam gambar.</strong>
              </p>
            </div>
          </div>

          <nav className="category-strip" aria-label="Kategori inspirasi">
            {availableCategories.map((item) => (
              <button
                key={item}
                className={`category-chip ${category === item ? "selected" : ""}`}
                aria-pressed={category === item}
                onClick={() => {
                  setCategory(item);
                  setDisplayLimit(48);
                }}
              >
                {item === "Semua" ? (
                  <Grid2X2 size={16} />
                ) : (
                  <Image
                    src={pins.find((pin) => pin.category === item)!.image}
                    width={28}
                    height={28}
                    alt=""
                    sizes="28px"
                  />
                )}
                {item}
              </button>
            ))}
          </nav>

          <div className="feed-toolbar">
            <div className="feed-label">
              <span className="feed-dot" />
              <h2>
                {query.trim()
                  ? `Hasil untuk “${query.trim()}”`
                  : view === "saved"
                    ? "Koleksimu"
                    : category === "Semua"
                      ? "Untuk kamu"
                      : category}
              </h2>
              <span className="result-count" aria-live="polite">
                {visible.length} inspirasi
              </span>
              {isFiltering && (
                <button className="reset-link" onClick={resetFilters}>
                  Reset
                </button>
              )}
            </div>
            <div className="feed-controls">
              <label className="sort-control">
                <span className="visually-hidden">Urutkan inspirasi</span>
                <ArrowDown size={14} />
                <select
                  value={sort}
                  onChange={(event) =>
                    setSort(event.target.value as "curated" | "title")
                  }
                >
                  <option value="curated">Urutan galeri</option>
                  <option value="title">Judul A–Z</option>
                </select>
                <ChevronDown size={13} />
              </label>
              <span className="control-divider" />
              <button
                className={`icon-button density-button ${compact ? "pressed" : ""}`}
                onClick={() => setCompact(!compact)}
                aria-label="Tampilan lebih rapat"
                aria-pressed={compact}
              >
                <LayoutGrid size={19} strokeWidth={1.7} />
              </button>
            </div>
          </div>

          {visible.length > 0 ? (
            <div
              className={`masonry ${compact ? "compact" : ""}`}
              aria-label="Galeri inspirasi"
              data-total={visible.length}
            >
              {visible.slice(0, displayLimit).map((pin, index) => {
                const saved = savedIds.includes(pin.id);
                return (
                  <article className="pin-card" key={pin.id}>
                    <div className="pin-visual">
                      <button
                        className="pin-open"
                        onClick={() => setSelected(pin)}
                        aria-label={`Lihat ${pin.title}`}
                      >
                        <Image
                          src={pin.image}
                          alt={pin.title}
                          width={pin.width}
                          height={pin.height}
                          sizes="(max-width: 640px) 46vw, (max-width: 1000px) 30vw, (max-width: 1250px) 22vw, 18vw"
                          loading={index === 0 ? "eager" : "lazy"}
                          className="pin-image"
                        />
                      </button>
                      <button
                        className={`save-pin ${saved ? "is-saved" : ""}`}
                        onClick={() => onToggleSave(pin)}
                        aria-pressed={saved}
                        aria-label={`${saved ? "Hapus" : "Simpan"} ${pin.title}${saved ? " dari koleksi" : " ke koleksi"}`}
                      >
                        {saved ? <Check size={15} /> : <Bookmark size={14} />}
                        <span>{saved ? "Tersimpan" : "Simpan"}</span>
                      </button>
                      <button
                        className="expand-pin"
                        aria-label={`Perbesar ${pin.title}`}
                        onClick={() => setSelected(pin)}
                      >
                        <Expand size={16} />
                      </button>
                      <span className="pin-source">
                        Koleksi galeri <ArrowUpRight size={12} />
                      </span>
                    </div>
                    <div className="pin-caption">
                      <button
                        className="pin-title"
                        onClick={() => setSelected(pin)}
                      >
                        {pin.title}
                      </button>
                      <div className="pin-meta">
                        <span
                          className={`category-dot category-${pin.category.toLowerCase()}`}
                        />
                        {pin.category}
                        <span className="meta-divider">·</span>
                        <span>Aya &amp; Iyan</span>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="empty-gallery">
              <span className="empty-icon">
                {view === "saved" ? (
                  <Bookmark size={30} />
                ) : (
                  <Search size={30} />
                )}
              </span>
              <h3>
                {isFiltering
                  ? "Belum menemukan yang pas?"
                  : view === "saved"
                    ? "Belum ada foto tersimpan."
                    : "Galeri belum berisi foto."}
              </h3>
              <p>
                {isFiltering
                  ? "Coba kata lain atau pilih kategori yang berbeda."
                  : view === "saved"
                    ? "Ketuk Simpan pada foto yang kamu suka untuk melihatnya kembali di sini."
                    : "Foto-foto Aya dan Iyan akan tampil di sini."}
              </p>
              {(isFiltering || view === "saved") && (
                <button
                  className="button-primary"
                  onClick={() =>
                    isFiltering ? resetFilters() : navigate("explore")
                  }
                >
                  {isFiltering ? "Reset pencarian" : "Lihat galeri"}
                  <ArrowRight size={17} />
                </button>
              )}
            </div>
          )}

          {visible.length > displayLimit && (
            <div className="load-more">
              <p>
                {Math.min(displayLimit, visible.length)} dari {visible.length}{" "}
                foto
              </p>
              <button
                className="button-primary"
                onClick={() => setDisplayLimit((limit) => limit + 48)}
              >
                Muat lebih banyak <ArrowDown size={17} />
              </button>
            </div>
          )}

          <footer className="gallery-footer">
            <BrandImage width={38} height={38} alt="Aya dan Iyan" />
            <p>
              {visible.length > 0
                ? "Aya & Iyan · Momen bersama, untuk dikenang kembali."
                : "Beri ruang untuk ide berikutnya."}
            </p>
            <div>
              <button
                onClick={() => {
                  window.scrollTo({
                    top: 0,
                    behavior: window.matchMedia(
                      "(prefers-reduced-motion: reduce)",
                    ).matches
                      ? "instant"
                      : "smooth",
                  });
                }}
              >
                Kembali ke atas ↑
              </button>
              <span>·</span>
              <span>Galeri Aya &amp; Iyan</span>
            </div>
          </footer>
        </main>
      </div>

      <nav className="mobile-nav" aria-label="Navigasi mobile">
        <button
          aria-label="Jelajahi inspirasi"
          aria-current={view === "explore" ? "page" : undefined}
          onClick={() => navigate("explore")}
        >
          <Compass size={22} />
          <span>Jelajahi</span>
        </button>
        <button
          aria-label="Koleksi tersimpan"
          aria-current={view === "saved" ? "page" : undefined}
          onClick={() => navigate("saved")}
        >
          <Bookmark size={21} />
          <span>Tersimpan</span>
        </button>
        <button
          aria-label="Tentang galeri Aya dan Iyan"
          onClick={() => setDialog("help")}
        >
          <HelpCircle size={22} />
          <span>Tentang</span>
        </button>
      </nav>

      {selected && (
        <GalleryDialog
          labelId="pin-detail-title"
          onClose={() => setSelected(null)}
          className="pin-detail"
        >
          <div className="detail-image">
            <Image
              src={selected.image}
              alt={selected.title}
              width={selected.width}
              height={selected.height}
              sizes="(max-width: 640px) 90vw, 550px"
            />
          </div>
          <div className="detail-body">
            <span className="detail-category">
              <span
                className={`category-dot category-${selected.category.toLowerCase()}`}
              />
              {selected.category}
            </span>
            <h2 id="pin-detail-title">{selected.title}</h2>
            <p className="detail-description">
              Momen dari galeri Aya dan Iyan. Simpan sebagai favorit atau unduh
              foto aslinya.
            </p>
            <div className="detail-credit">
              <div>
                <strong>Aya &amp; Iyan</strong>
                <span>Galeri Kenangan</span>
              </div>
            </div>
            <div className="detail-tags">
              {selected.tags.map((tag) => (
                <button
                  key={tag}
                  onClick={() => {
                    setQuery(tag);
                    setCategory("Semua");
                    setView("explore");
                    setSelected(null);
                  }}
                >
                  #{tag}
                </button>
              ))}
            </div>
            <div className="detail-actions">
              <button
                className={`button-primary ${savedIds.includes(selected.id) ? "saved-button" : ""}`}
                onClick={() => onToggleSave(selected)}
              >
                {savedIds.includes(selected.id) ? (
                  <Check size={18} />
                ) : (
                  <Bookmark size={18} />
                )}
                {savedIds.includes(selected.id)
                  ? "Tersimpan"
                  : "Simpan inspirasi"}
              </button>
              <a
                className="icon-button download-button"
                href={`${selected.image}${selected.image.includes("?") ? "&" : "?"}download=1`}
                download
                aria-label="Unduh gambar"
              >
                <ArrowDownToLine size={20} />
              </a>
            </div>
            <a
              className="original-link"
              href={selected.source}
              target="_blank"
              rel="noreferrer"
            >
              Lihat sumber gambar <ArrowUpRight size={15} />
            </a>
          </div>
        </GalleryDialog>
      )}

      {dialog === "help" && (
        <GalleryDialog
          labelId="help-title"
          onClose={() => setDialog(null)}
          className="help-dialog"
        >
          <BrandImage width={58} height={58} alt="" />
          <h2 id="help-title">Galeri Aya &amp; Iyan.</h2>
          <p>
            Kumpulan momen Aya dan Iyan. Lihat kembali foto-foto bersama dan
            simpan momen favoritmu.
          </p>
          <ul>
            <li>
              <Bookmark size={18} />
              <span>
                <strong>Simpan yang kamu suka.</strong> Buka kembali lewat menu
                Tersimpan.
              </span>
            </li>
            <li>
              <ArrowDownToLine size={18} />
              <span>
                <strong>Unduh foto asli.</strong> Buka detail foto lalu pilih
                tombol unduh.
              </span>
            </li>
            <li>
              <Sparkles size={18} />
              <span>
                <strong>Favorit tanpa akun.</strong> Foto tersimpan ditandai di
                browser ini. Menghapus data situs juga menghapus daftar
                favoritmu.
              </span>
            </li>
          </ul>
          <p>
            Galeri ini terbuka untuk dilihat tanpa akun. Semua foto berasal dari
            koleksi Aya dan Iyan.
          </p>
        </GalleryDialog>
      )}
      <div
        className={`toast ${notice ? "visible" : ""}`}
        role="status"
        aria-live="polite"
      >
        {notice && (
          <>
            <Check size={17} />
            <span>{notice}</span>
            <button
              aria-label="Tutup pemberitahuan"
              onClick={() => onNotice("")}
            >
              <X size={16} />
            </button>
          </>
        )}
      </div>
    </div>
  );
}
