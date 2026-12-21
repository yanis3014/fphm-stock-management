"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CameraOff, ChevronRight, History, Search } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { supabase } from "@/lib/supabase-client";

const QRScanner = dynamic(() => import("@/components/QRScanner"), { ssr: false });

const UUID_PATTERN = "[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}";

type ProductSearchResult = {
  id: string;
  designation: string;
  reference: string | null;
  quantite: number | null;
  unite: string | null;
};

const RECENT_KEY = "labo-stock-recent-scans";
const RECENT_MAX = 5;

type RecentProduct = { id: string; designation: string };

function readRecentIds(): string[] {
  try {
    const raw = window.localStorage.getItem(RECENT_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === "string").slice(0, RECENT_MAX)
      : [];
  } catch {
    return [];
  }
}

function rememberProduct(productId: string) {
  try {
    const next = [productId, ...readRecentIds().filter((id) => id !== productId)].slice(0, RECENT_MAX);
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    // Stockage indisponible : la liste des récents est un confort, pas une nécessité.
  }
}

function resolveQrDestination(text: string) {
  const trimmed = text.trim();

  try {
    const url = new URL(trimmed);
    const productMatch = url.pathname.match(new RegExp(`/products/(${UUID_PATTERN})(?:/)?$`, "i"));
    if (productMatch) {
      return `/products/${productMatch[1]}`;
    }

    const locationMatch = url.pathname.match(new RegExp(`/location/(${UUID_PATTERN})(?:/)?$`, "i"));
    if (locationMatch) {
      return `/location/${locationMatch[1]}`;
    }
  } catch {
    // Fallback below handles bare paths copied from labels or older QR payloads.
  }

  const productMatch = trimmed.match(new RegExp(`(?:^|/)products/(${UUID_PATTERN})(?:/)?$`, "i"));
  if (productMatch) {
    return `/products/${productMatch[1]}`;
  }

  const locationMatch = trimmed.match(new RegExp(`(?:^|/)location/(${UUID_PATTERN})(?:/)?$`, "i"));
  if (locationMatch) {
    return `/location/${locationMatch[1]}`;
  }

  return null;
}

export default function ScanPage() {
  const router = useRouter();
  const lockUntilRef = useRef(0);
  const lastTextRef = useRef("");
  const [cameraError, setCameraError] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ProductSearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [scanMessage, setScanMessage] = useState("Cadrez le QR code du produit ou de l'emplacement.");

  const [recent, setRecent] = useState<RecentProduct[]>([]);

  useEffect(() => {
    const ids = readRecentIds();
    if (ids.length === 0) return;
    let cancelled = false;
    supabase
      .from("products")
      .select("id, designation")
      .in("id", ids)
      .then(({ data }) => {
        if (cancelled || !data) return;
        const byId = new Map(data.map((row) => [row.id as string, row as RecentProduct]));
        setRecent(ids.map((id) => byId.get(id)).filter((r): r is RecentProduct => Boolean(r)));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleCameraError = useCallback(() => setCameraError(true), []);

  const handleScanSuccess = useCallback(
    (text: string) => {
      const now = Date.now();
      if (now < lockUntilRef.current || text === lastTextRef.current) {
        return;
      }

      lastTextRef.current = text;
      const destination = resolveQrDestination(text);

      if (destination) {
        lockUntilRef.current = now + 2500;
        setScanMessage("QR code reconnu, ouverture…");
        const productId = destination.startsWith("/products/") ? destination.split("/")[2] : null;
        if (productId) rememberProduct(productId);
        router.push(destination);
        return;
      }

      lockUntilRef.current = now + 1600;
      setScanMessage("QR code non reconnu. Réessayez ou cherchez le produit ci-dessous.");
      window.setTimeout(() => {
        lastTextRef.current = "";
      }, 1600);
    },
    [router],
  );

  useEffect(() => {
    const cleanedQuery = query.trim();
    if (cleanedQuery.length < 2) {
      setResults([]);
      setIsSearching(false);
      return;
    }

    const timeout = window.setTimeout(async () => {
      setIsSearching(true);
      const safeQuery = cleanedQuery.replace(/[%,]/g, "");
      const { data, error } = await supabase
        .from("products")
        .select("id, designation, reference, quantite, unite")
        .or(`designation.ilike.%${safeQuery}%,reference.ilike.%${safeQuery}%`)
        .order("designation", { ascending: true })
        .limit(15);

      if (error) {
        setResults([]);
      } else {
        setResults((data ?? []) as ProductSearchResult[]);
      }
      setIsSearching(false);
    }, 250);

    return () => window.clearTimeout(timeout);
  }, [query]);

  const unrecognized = scanMessage.startsWith("QR code non reconnu");
  const showNoResult =
    !isSearching && query.trim().length >= 2 && results.length === 0;

  return (
    <main className="mx-auto max-w-2xl space-y-6 px-4 py-6 sm:px-6 lg:py-10">
      <PageHeader
        title="Scanner un QR"
        description="Visez l'étiquette collée sur le produit ou sur l'emplacement."
      />

      <section aria-labelledby="camera-titre" className="space-y-3">
        <h2 id="camera-titre" className="sr-only">
          Caméra
        </h2>

        {cameraError ? (
          <div role="alert" className="alert alert-warning">
            <CameraOff className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <span>
              La caméra n&apos;a pas pu démarrer. Autorisez son accès dans votre
              navigateur, ou utilisez la recherche manuelle ci-dessous.
            </span>
          </div>
        ) : (
          <QRScanner
            onScanSuccess={handleScanSuccess}
            onCameraError={handleCameraError}
          />
        )}

        <p
          role="status"
          aria-live="polite"
          className={`rounded-xl px-4 py-3 text-center text-sm font-semibold ${
            unrecognized
              ? "border border-red-300 bg-red-50 text-red-900"
              : "bg-muted text-foreground"
          }`}
        >
          {scanMessage}
        </p>
      </section>

      <section aria-labelledby="recherche-manuelle" className="card space-y-4">
        <div>
          <h2
            id="recherche-manuelle"
            className="font-heading text-xl font-bold"
          >
            Ou chercher à la main
          </h2>
          <p className="text-sm text-muted-foreground">
            Tapez au moins 2 lettres du nom ou de la référence.
          </p>
        </div>

        <div>
          <label htmlFor="product-search" className="field-label">
            Nom ou référence du produit
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              id="product-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              autoComplete="off"
              className="w-full !pl-11"
              placeholder="Ex. Formol, Giemsa, REF-123"
            />
          </div>
        </div>

        <div role="status" aria-live="polite" className="text-sm text-muted-foreground">
          {isSearching ? "Recherche en cours…" : null}
          {showNoResult ? "Aucun produit trouvé." : null}
          {!isSearching && results.length > 0
            ? `${results.length} ${results.length > 1 ? "résultats" : "résultat"}`
            : null}
        </div>

        {results.length > 0 ? (
          <ul className="divide-y divide-border rounded-xl border border-border">
            {results.map((product) => (
              <li key={product.id}>
                <button
                  type="button"
                  onClick={() => {
                    rememberProduct(product.id);
                    router.push(`/products/${product.id}`);
                  }}
                  className="btn-reset flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-muted"
                >
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="font-semibold">{product.designation}</span>
                    <span className="text-sm text-muted-foreground">
                      {product.reference || "Sans référence"} ·{" "}
                      {product.quantite ?? 0} {product.unite || ""}
                    </span>
                  </span>
                  <ChevronRight
                    className="h-5 w-5 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      {recent.length > 0 ? (
        <section aria-labelledby="recents-titre" className="card space-y-3">
          <h2
            id="recents-titre"
            className="flex items-center gap-2 font-heading text-xl font-bold"
          >
            <History className="h-5 w-5 text-accent" aria-hidden="true" />
            Scannés récemment
          </h2>
          <ul className="divide-y divide-border">
            {recent.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => router.push(`/products/${item.id}`)}
                  className="btn-reset flex min-h-12 w-full items-center justify-between gap-3 py-2 text-left font-semibold hover:text-primary"
                >
                  <span>{item.designation}</span>
                  <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </main>
  );
}
