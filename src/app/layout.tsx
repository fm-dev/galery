import type { Metadata } from "next";
import "./globals.css";
import { themeBootstrapScript } from "@/shared/theme";

export const metadata: Metadata = {
  title: "Aya & Iyan — Galeri Kenangan",
  description:
    "Galeri foto Aya dan Iyan. Momen bersama yang tersimpan untuk dikenang kembali.",
  openGraph: {
    title: "Aya & Iyan — Galeri Kenangan",
    description: "Momen bersama Aya dan Iyan, tersimpan dalam gambar.",
    locale: "id_ID",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootstrapScript }} />
      </head>
      <body>
        <a className="skip-link" href="#main">
          Langsung ke konten
        </a>
        {children}
      </body>
    </html>
  );
}
