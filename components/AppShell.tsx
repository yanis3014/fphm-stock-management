"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import {
  ClipboardCheck,
  FileSpreadsheet,
  FlaskConical,
  LayoutDashboard,
  LogOut,
  MapPin,
  Package,
  Printer,
  QrCode,
  ScanLine,
  Settings,
  type LucideIcon,
} from "lucide-react";
import { createClientComponentClient } from "@/lib/supabase-client";
import { cn } from "@/lib/utils";

type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
};

const stockLinks: NavItem[] = [
  { href: "/dashboard", label: "Tableau de bord", icon: LayoutDashboard },
  { href: "/products", label: "Produits", icon: Package },
];

const adminLinks: NavItem[] = [
  { href: "/admin", label: "Administration", icon: Settings },
  { href: "/admin/import", label: "Importer un Excel", icon: FileSpreadsheet },
  { href: "/admin/inventaire", label: "Inventaire", icon: ClipboardCheck },
  { href: "/admin/qrcodes", label: "Étiquettes QR produits", icon: Printer },
  { href: "/admin/locations", label: "QR emplacements", icon: MapPin },
];

const mobileTabs: NavItem[] = [
  { href: "/dashboard", label: "Accueil", icon: LayoutDashboard },
  { href: "/products", label: "Produits", icon: Package },
  { href: "/scan", label: "Scanner", icon: ScanLine },
  { href: "/admin", label: "Plus", icon: Settings },
];

const roleLabels: Record<string, string> = {
  admin: "Administrateur",
  enseignant: "Enseignant",
  technicien: "Technicien",
};

function isActive(pathname: string, href: string) {
  if (href === "/admin") {
    return pathname === "/admin";
  }

  return pathname === href || pathname.startsWith(`${href}/`);
}

function initials(name: string) {
  const letters = name
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  return letters || "?";
}

type AppShellProps = {
  children: ReactNode;
  fullName: string | null;
  role: string | null;
  email: string | null;
};

export function AppShell({ children, fullName, role, email }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = createClientComponentClient();
  const displayName = fullName || email || "Utilisateur";
  const roleLabel = role ? (roleLabels[role] ?? role) : "Compte";

  async function handleSignOut() {
    await supabase.auth.signOut();
    router.replace("/auth/login");
    router.refresh();
  }

  return (
    <div className="md:flex md:min-h-screen">
      <aside
        className="hidden w-64 shrink-0 border-r border-border bg-white md:sticky md:top-0 md:flex md:h-screen md:flex-col md:gap-6 md:overflow-y-auto md:px-4 md:py-6 lg:w-72"
        aria-label="Barre latérale"
      >
        <Link
          href="/dashboard"
          className="flex items-center gap-3 rounded-xl px-2 py-1"
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-white">
            <FlaskConical className="h-6 w-6" aria-hidden="true" />
          </span>
          <span className="flex flex-col leading-tight">
            <span className="font-heading text-lg font-bold">Labo Stock</span>
            <span className="text-xs text-muted-foreground">
              Faculté de Pharmacie de Monastir
            </span>
          </span>
        </Link>

        <Link
          href="/scan"
          className="btn btn-primary btn-lg"
          aria-current={isActive(pathname, "/scan") ? "page" : undefined}
        >
          <QrCode className="h-5 w-5" aria-hidden="true" />
          Scanner un QR
        </Link>

        <nav aria-label="Stock" className="flex flex-col gap-1">
          <p className="px-3 pb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Stock
          </p>
          {stockLinks.map((item) => (
            <SideLink key={item.href} item={item} pathname={pathname} />
          ))}
        </nav>

        <nav aria-label="Administration" className="flex flex-col gap-1">
          <p className="px-3 pb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Administration
          </p>
          {adminLinks.map((item) => (
            <SideLink key={item.href} item={item} pathname={pathname} />
          ))}
        </nav>

        <div className="mt-auto flex items-center gap-3 rounded-2xl bg-muted p-3">
          <span
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-white"
            aria-hidden="true"
          >
            {initials(displayName)}
          </span>
          <span className="flex min-w-0 flex-1 flex-col leading-tight">
            <span className="truncate text-sm font-semibold">{displayName}</span>
            <span className="text-xs text-muted-foreground">{roleLabel}</span>
          </span>
          <button
            type="button"
            onClick={handleSignOut}
            className="btn-reset flex h-11 w-11 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-white hover:text-destructive"
            aria-label="Se déconnecter"
          >
            <LogOut className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-border bg-white px-4 py-2 md:hidden">
          <Link href="/dashboard" className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-white">
              <FlaskConical className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="font-heading text-lg font-bold">Labo Stock</span>
          </Link>
          <button
            type="button"
            onClick={handleSignOut}
            className="btn-reset flex h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-muted-foreground"
          >
            <LogOut className="h-5 w-5" aria-hidden="true" />
            Quitter
          </button>
        </header>

        <div id="contenu" tabIndex={-1} className="pb-28 outline-none md:pb-0">
          {children}
        </div>
      </div>

      <nav
        aria-label="Navigation principale"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-white pb-[env(safe-area-inset-bottom)] md:hidden no-print"
      >
        <ul className="mx-auto grid max-w-lg grid-cols-4">
          {mobileTabs.map((item) => {
            const active = isActive(pathname, item.href);
            const Icon = item.icon;

            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-semibold",
                    active ? "text-primary" : "text-muted-foreground",
                  )}
                >
                  <span
                    className={cn(
                      "flex h-8 w-14 items-center justify-center rounded-full",
                      active ? "bg-secondary" : "",
                    )}
                  >
                    <Icon className="h-6 w-6" aria-hidden="true" />
                  </span>
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}

function SideLink({ item, pathname }: { item: NavItem; pathname: string }) {
  const active = isActive(pathname, item.href);
  const Icon = item.icon;

  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm transition-colors",
        active
          ? "bg-secondary font-semibold text-primary"
          : "font-medium text-foreground/80 hover:bg-muted",
      )}
    >
      <Icon className="h-5 w-5" aria-hidden="true" />
      {item.label}
    </Link>
  );
}
