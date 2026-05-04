"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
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
  const [manualOpen, setManualOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ProductSearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [scanMessage, setScanMessage] = useState("Cadrez un QR code produit ou emplacement.");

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
        setScanMessage("QR code reconnu, ouverture...");
        router.push(destination);
        return;
      }

      lockUntilRef.current = now + 1600;
      setScanMessage("QR code non reconnu");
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

  return (
    <main className="min-h-[calc(100svh-73px)] bg-slate-950 px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] pt-[calc(env(safe-area-inset-top)+1rem)] text-white">
      <section className="mx-auto flex min-h-[calc(100svh-105px)] max-w-xl flex-col justify-between gap-5">
        <div className="space-y-2">
          <p className="text-sm font-medium uppercase tracking-[0.2em] text-cyan-200">Scanner</p>
          <h1 className="font-heading text-3xl font-semibold">Lecture QR mobile</h1>
          <p className="text-sm text-slate-300">
            Autorisez la camera, puis visez le QR code du produit ou de l&apos;emplacement.
          </p>
        </div>

        <div className="space-y-4">
          <QRScanner onScanSuccess={handleScanSuccess} />
          <p
            className={`rounded-2xl px-4 py-3 text-center text-sm font-medium ${
              scanMessage === "QR code non reconnu"
                ? "bg-rose-500/15 text-rose-100 ring-1 ring-rose-300/40"
                : "bg-white/10 text-slate-100 ring-1 ring-white/15"
            }`}
          >
            {scanMessage}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setManualOpen(true)}
          className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-white px-4 py-4 text-base font-semibold text-slate-950 shadow-lg transition hover:bg-cyan-50"
        >
          <Search className="h-5 w-5" />
          Saisie manuelle
        </button>
      </section>

      {manualOpen ? (
        <div className="fixed inset-0 z-50 flex items-end bg-slate-950/70 p-3 backdrop-blur-sm sm:items-center sm:justify-center">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="manual-search-title"
            className="max-h-[85svh] w-full max-w-lg overflow-hidden rounded-3xl bg-white text-slate-950 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h2 id="manual-search-title" className="font-heading text-lg font-semibold">
                Rechercher un produit
              </h2>
              <button
                type="button"
                onClick={() => setManualOpen(false)}
                className="rounded-full p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                aria-label="Fermer la saisie manuelle"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4 p-5">
              <label className="block text-sm font-medium text-slate-700" htmlFor="product-search">
                Designation ou reference
              </label>
              <input
                id="product-search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                autoFocus
                className="w-full rounded-2xl border border-slate-300 px-4 py-3 text-base outline-none transition focus:border-cyan-500 focus:ring-4 focus:ring-cyan-100"
                placeholder="Ex. Paracetamol, REF-123..."
              />

              <div className="max-h-[48svh] space-y-2 overflow-y-auto">
                {isSearching ? <p className="text-sm text-slate-500">Recherche...</p> : null}
                {!isSearching && query.trim().length >= 2 && results.length === 0 ? (
                  <p className="text-sm text-slate-500">Aucun produit trouve.</p>
                ) : null}
                {results.map((product) => (
                  <button
                    type="button"
                    key={product.id}
                    onClick={() => router.push(`/products/${product.id}`)}
                    className="w-full rounded-2xl border border-slate-200 p-4 text-left transition hover:border-cyan-300 hover:bg-cyan-50"
                  >
                    <span className="block font-medium text-slate-950">{product.designation}</span>
                    <span className="mt-1 block text-sm text-slate-500">
                      {product.reference || "Sans reference"} - {product.quantite ?? 0} {product.unite || ""}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}
