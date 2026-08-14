"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  Boxes,
  FileSpreadsheet,
  FlaskConical,
  LayoutDashboard,
  LogOut,
  Menu,
  QrCode,
  Shield,
  X,
} from "lucide-react";
import type { Profile } from "@/lib/supabase";
import { createClientComponentClient } from "@/lib/supabase-client";

const links = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/products", label: "Produits", icon: Boxes },
  { href: "/scan", label: "Scanner", icon: QrCode, prominent: true },
  { href: "/admin/import", label: "Import Excel", icon: FileSpreadsheet },
];

type NavbarProps = {
  profile: Profile | null;
  userEmail?: string | null;
};

export function Navbar({ profile, userEmail }: NavbarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const supabase = createClientComponentClient();
  const [isOpen, setIsOpen] = useState(false);
  const displayName = profile?.full_name || userEmail || "Utilisateur";
  const visibleLinks = [
    ...links,
    { href: "/admin", label: "Outils", icon: Shield },
  ];

  async function handleSignOut() {
    await supabase.auth.signOut();
    router.replace("/auth/login");
    router.refresh();
  }

  return (
    <header className="border-b border-slate-200 bg-white/95 backdrop-blur">
      <nav className="mx-auto max-w-7xl px-6 py-4">
        <div className="flex items-center justify-between gap-4">
          <Link
            href="/dashboard"
            className="flex items-center gap-2 text-primary"
          >
            <FlaskConical className="h-5 w-5" />
            <span className="font-heading text-lg font-semibold">
              Parasito Stock
            </span>
          </Link>

          <button
            className="inline-flex items-center justify-center rounded-md border border-slate-200 p-2 text-slate-700 md:hidden"
            type="button"
            aria-label={isOpen ? "Fermer le menu" : "Ouvrir le menu"}
            aria-expanded={isOpen}
            onClick={() => setIsOpen((current) => !current)}
          >
            {isOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>

          <div className="hidden items-center gap-2 md:flex">
            <NavLinks links={visibleLinks} pathname={pathname} />
            <UserActions displayName={displayName} onSignOut={handleSignOut} />
          </div>
        </div>

        {isOpen ? (
          <div className="mt-4 space-y-3 border-t border-slate-200 pt-4 md:hidden">
            <div className="grid gap-1">
              <NavLinks
                links={visibleLinks}
                pathname={pathname}
                onNavigate={() => setIsOpen(false)}
              />
            </div>
            <UserActions displayName={displayName} onSignOut={handleSignOut} />
          </div>
        ) : null}
      </nav>
    </header>
  );
}

type NavLink = {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  prominent?: boolean;
};

function isLinkActive(pathname: string, href: string) {
  if (href === "/dashboard") {
    return pathname === "/dashboard";
  }

  return pathname === href || pathname.startsWith(`${href}/`);
}

function NavLinks({
  links,
  pathname,
  onNavigate,
}: {
  links: NavLink[];
  pathname: string;
  onNavigate?: () => void;
}) {
  return (
    <>
      {links.map(({ href, label, icon: Icon, prominent }) => {
        const active = isLinkActive(pathname, href);

        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={`inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition ${
              active
                ? "bg-primary text-primary-foreground shadow-sm"
                : prominent
                  ? "justify-center bg-primary/10 text-primary hover:bg-primary/20"
                  : "text-slate-600 hover:bg-accent hover:text-accent-foreground"
            }`}
          >
            <Icon className="h-4 w-4" />
            <span>{label}</span>
          </Link>
        );
      })}
    </>
  );
}

function UserActions({
  displayName,
  onSignOut,
}: {
  displayName: string;
  onSignOut: () => void;
}) {
  return (
    <div className="flex items-center gap-3 border-t border-slate-200 pt-3 md:ml-2 md:border-l md:border-t-0 md:pl-4 md:pt-0">
      <span className="truncate text-sm font-medium text-slate-700 md:max-w-32">
        {displayName}
      </span>
      <button
        className="inline-flex items-center justify-center rounded-md p-2 text-slate-500 transition hover:bg-red-50 hover:text-red-600"
        type="button"
        onClick={onSignOut}
        title="Déconnexion"
        aria-label="Déconnexion"
      >
        <LogOut className="h-4 w-4" />
      </button>
    </div>
  );
}
