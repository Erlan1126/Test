import type { Metadata } from "next";
import { BRAND } from "@/lib/brand.ts";

export const metadata: Metadata = {
  title: `${BRAND}: the GLP-1 meal coach`,
  description: "Snap your plate. See your protein and fiber. Feel better on Ozempic, Wegovy, Mounjaro or Zepbound.",
};

const css = `:root{--ink:#14211b;--muted:#5d6b64;--line:#e3e8e5;--bg:#f7faf8;--accent:#1f8a5b}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.6 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
.wrap{max-width:760px;margin:0 auto;padding:32px 22px}a{color:var(--accent)}h1{line-height:1.15;font-size:2.2rem;margin:.2em 0}
.muted{color:var(--muted)}.card{background:#fff;border:1px solid var(--line);border-radius:14px;padding:18px;margin:14px 0}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head><style>{css}</style></head>
      <body>{children}</body>
    </html>
  );
}
