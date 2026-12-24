import type { Metadata } from "next";
import { BRAND, SITE } from "@/lib/brand.ts";

export const metadata: Metadata = {
  // Share pictures load from our own address. Without this Next.js takes the project's first domain, the old name's.
  metadataBase: new URL(SITE),
  title: `${BRAND}: the GLP-1 AI meal coach`,
  description: "Support your muscle while you lose. A calm AI meal coach for GLP-1 medicines like semaglutide and tirzepatide.",
};

const css = `:root{--ink:#1C1427;--muted:#5E5566;--line:rgba(28,20,39,.10);--bg:#F7F2EB;--accent:#C2582B}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.6 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
.wrap{max-width:760px;margin:0 auto;padding:32px 22px}a{color:var(--accent)}h1{line-height:1.15;font-size:2.2rem;margin:.2em 0}
.muted{color:var(--muted)}.card{background:#FFFDF9;border:1px solid var(--line);border-radius:14px;padding:18px;margin:14px 0}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head><style>{css}</style></head>
      <body>{children}</body>
    </html>
  );
}
