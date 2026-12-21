import type { Metadata, Viewport } from "next";
import { Inter, Roboto_Mono, Space_Grotesk } from "next/font/google";
import { AppShell } from "@/components/AppShell";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";
import { InactivityGuard } from "@/components/InactivityGuard";
import { getProfile, getUser } from "@/lib/supabase";
import "./globals.css";

const geistSans = Inter({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Roboto_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const display = Space_Grotesk({
  variable: "--font-display",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "Labo Stock",
    template: "%s | Labo Stock",
  },
  description:
    "Application de gestion de stock pour laboratoire pharmaceutique.",
  applicationName: "Labo Stock",
  appleWebApp: { capable: true, title: "Labo Stock", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0b5d55",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const user = await getUser();
  const profile = user ? await getProfile(user.id) : null;

  return (
    <html
      lang="fr"
      className={`${geistSans.variable} ${geistMono.variable} ${display.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-background font-sans text-foreground">
        <a
          href="#contenu"
          className="sr-only z-[100] rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
        >
          Aller au contenu principal
        </a>
        {user ? (
          <AppShell
            fullName={profile?.full_name ?? null}
            role={profile?.role ?? null}
            email={user.email ?? null}
          >
            {children}
          </AppShell>
        ) : (
          <div id="contenu" tabIndex={-1} className="outline-none">
            {children}
          </div>
        )}
        <ServiceWorkerRegister />
        {user ? <InactivityGuard /> : null}
      </body>
    </html>
  );
}
