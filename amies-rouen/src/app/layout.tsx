import type { Metadata, Viewport } from "next";
import "./globals.css";
import { NavBar } from "@/components/nav-bar";
import { APP_NAME, APP_TAGLINE } from "@/lib/constants";

export const metadata: Metadata = {
  title: { default: `${APP_NAME} — ${APP_TAGLINE}`, template: `%s · ${APP_NAME}` },
  description: "Association de rencontres amicales entre femmes à Rouen : sorties, ateliers et nouvelles amitiés.",
  appleWebApp: { capable: true, title: APP_NAME },
};

export const viewport: Viewport = { themeColor: "#b43f6b", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>
        <NavBar />
        <main className="mx-auto max-w-5xl px-4 py-8">{children}</main>
        <footer className="mx-auto max-w-5xl px-4 pb-10 pt-4 text-sm text-muted">
          {APP_NAME} · Association loi 1901 · Réservée aux femmes majeures · Rouen
        </footer>
      </body>
    </html>
  );
}
