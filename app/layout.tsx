import type { Metadata } from "next";
import { Inter, Roboto_Mono } from "next/font/google";
import { Navbar } from "@/components/Navbar";
import { InactivityGuard } from "@/components/InactivityGuard"; // ← ajouté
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

export const metadata: Metadata = {
  title: "Labo Stock",
  description:
    "Application de gestion de stock pour laboratoire pharmaceutique.",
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
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-background font-sans text-foreground">
        {user ? <Navbar profile={profile} userEmail={user.email} /> : null}
        {user ? <InactivityGuard /> : null}{" "}
        {/* ← ajouté, pas besoin sur les pages login/register */}
        {children}
      </body>
    </html>
  );
}
