"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Plus, Search } from "lucide-react";
import { ProductStatusBadge } from "@/components/ProductStatusBadge";
import {
  addDaysIso,
  getProductStatus,
  getTodayIso,
  isExpiringSoon,
  type ProductStatus,
} from "@/lib/products/status";
import { cn } from "@/lib/utils";
import type { LocationRow, ProductWithLocation } from "@/types";

export type StatusFilter = ProductStatus | "soon" | "all";

interface ProductsListClientProps {
  products: ProductWithLocation[];
  locations: LocationRow[];
  canCreate: boolean;
  initialStatus?: StatusFilter;
  initialLocationId?: string;
}

const PAGE_SIZE = 25;

const filterChips: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "Tous" },
  { value: "expired", label: "Périmés" },
  { value: "out", label: "En rupture" },
  { value: "low", label: "Stock faible" },
  { value: "soon", label: "Expirent sous 30 jours" },
];

function formatDate(value: string | null) {
  if (!value) {
    return "Sans date";
  }

  return new Intl.DateTimeFormat("fr-FR").format(new Date(`${value}T00:00:00`));
}

function formatQuantity(product: ProductWithLocation) {
  return `${Number(product.quantite).toLocaleString("fr-FR")} ${product.unite ?? ""}`.trim();
}

export function ProductsListClient({
  products,
  locations,
  canCreate,
  initialStatus = "all",
  initialLocationId = "all",
}: ProductsListClientProps) {
  const router = useRouter();
  const [locationId, setLocationId] = useState(initialLocationId);
  const [status, setStatus] = useState<StatusFilter>(initialStatus);
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  const todayIso = getTodayIso();
  const limitIso = addDaysIso(todayIso, 30);

  const enriched = useMemo(
    () =>
      products.map((product) => ({
        product,
        status: getProductStatus(product),
        soon: isExpiringSoon(product, todayIso, limitIso),
      })),
    [products, todayIso, limitIso],
  );

  const counts = useMemo(
    () => ({
      all: enriched.length,
      expired: enriched.filter((item) => item.status === "expired").length,
      out: enriched.filter((item) => item.status === "out").length,
      low: enriched.filter((item) => item.status === "low").length,
      ok: enriched.filter((item) => item.status === "ok").length,
      soon: enriched.filter((item) => item.soon).length,
    }),
    [enriched],
  );

  const filtered = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return enriched.filter(({ product, status: productStatus, soon }) => {
      const matchesLocation =
        locationId === "all" || product.location_id === locationId;
      const matchesStatus =
        status === "all" ||
        (status === "soon" ? soon : productStatus === status);
      const searchable = [product.designation, product.reference, product.marque]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      const matchesSearch =
        !normalizedSearch || searchable.includes(normalizedSearch);

      return matchesLocation && matchesStatus && matchesSearch;
    });
  }, [enriched, locationId, search, status]);

  useEffect(() => {
    setCurrentPage(1);
  }, [locationId, status, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageItems = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );
  const hasFilters = search !== "" || status !== "all" || locationId !== "all";

  function resetFilters() {
    setSearch("");
    setStatus("all");
    setLocationId("all");
  }

  return (
    <div className="space-y-5">
      <section
        aria-label="Recherche et filtres"
        className="card space-y-4 !p-4 sm:!p-5"
      >
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
          <div className="flex-[2]">
            <label htmlFor="recherche-produit" className="field-label">
              Rechercher un produit
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <input
                id="recherche-produit"
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Nom, référence ou marque"
                autoComplete="off"
                className="w-full !pl-11"
              />
            </div>
          </div>

          <div className="flex-1">
            <label htmlFor="filtre-emplacement" className="field-label">
              Emplacement
            </label>
            <select
              id="filtre-emplacement"
              value={locationId}
              onChange={(event) => setLocationId(event.target.value)}
              className="w-full"
            >
              <option value="all">Tous les emplacements</option>
              {locations.map((location) => (
                <option key={location.id} value={location.id}>
                  {location.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div
          role="group"
          aria-label="Filtrer par statut"
          className="flex flex-wrap gap-2"
        >
          {filterChips.map((chip) => {
            const active = status === chip.value;

            return (
              <button
                key={chip.value}
                type="button"
                aria-pressed={active}
                onClick={() => setStatus(chip.value)}
                className={cn(
                  "btn-reset inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors",
                  active
                    ? "border-primary bg-primary text-white"
                    : "border-input bg-white text-foreground hover:bg-muted",
                )}
              >
                {chip.label}
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-xs",
                    active ? "bg-white/20" : "bg-muted",
                  )}
                >
                  {counts[chip.value]}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p role="status" aria-live="polite" className="text-sm font-medium">
          {filtered.length === 0
            ? "Aucun produit trouvé"
            : `${filtered.length.toLocaleString("fr-FR")} ${filtered.length > 1 ? "produits" : "produit"}`}
          {hasFilters ? " avec ces filtres" : ""}
        </p>
        <div className="flex flex-wrap gap-3">
          {hasFilters ? (
            <button
              type="button"
              onClick={resetFilters}
              className="btn btn-secondary"
            >
              Réinitialiser les filtres
            </button>
          ) : null}
          {canCreate ? (
            <Link href="/products/new" className="btn btn-primary">
              <Plus className="h-5 w-5" aria-hidden="true" />
              Ajouter un produit
            </Link>
          ) : null}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="card py-12 text-center">
          <p className="font-heading text-xl font-bold">
            Aucun produit ne correspond
          </p>
          <p className="mt-1 text-muted-foreground">
            Essayez un autre mot ou retirez un filtre.
          </p>
        </div>
      ) : (
        <>
          <div className="hidden overflow-hidden rounded-2xl border border-border bg-white md:block">
            <table className="w-full border-collapse text-left text-sm">
              <caption className="sr-only">
                Liste des produits, page {currentPage} sur {totalPages}
              </caption>
              <thead className="bg-muted text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Produit
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Emplacement
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Quantité
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Péremption
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Statut
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {pageItems.map(({ product, status: productStatus }) => (
                  <tr
                    key={product.id}
                    onClick={() => router.push(`/products/${product.id}`)}
                    className="cursor-pointer transition-colors hover:bg-muted/60"
                  >
                    <th scope="row" className="px-4 py-3.5 font-normal">
                      <Link
                        href={`/products/${product.id}`}
                        className="block font-semibold text-foreground underline-offset-4 hover:underline"
                        onClick={(event) => event.stopPropagation()}
                      >
                        {product.designation}
                      </Link>
                      <span className="text-sm text-muted-foreground">
                        {[product.reference, product.marque]
                          .filter(Boolean)
                          .join(" · ") || "Sans référence"}
                      </span>
                    </th>
                    <td className="px-4 py-3.5">
                      {product.locations?.name ?? "Sans emplacement"}
                    </td>
                    <td className="px-4 py-3.5 font-semibold">
                      {formatQuantity(product)}
                    </td>
                    <td className="px-4 py-3.5">
                      {formatDate(product.date_peremption)}
                    </td>
                    <td className="px-4 py-3.5">
                      <ProductStatusBadge status={productStatus} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="space-y-3 md:hidden" aria-label="Liste des produits">
            {pageItems.map(({ product, status: productStatus }) => (
              <li key={product.id}>
                <Link
                  href={`/products/${product.id}`}
                  className="card block space-y-3 !p-4 transition-shadow hover:shadow-md"
                >
                  <span className="flex items-start justify-between gap-3">
                    <span className="flex min-w-0 flex-col">
                      <span className="font-semibold">{product.designation}</span>
                      <span className="text-sm text-muted-foreground">
                        {product.locations?.name ?? "Sans emplacement"}
                      </span>
                    </span>
                    <ChevronRight
                      className="mt-1 h-5 w-5 shrink-0 text-muted-foreground"
                      aria-hidden="true"
                    />
                  </span>
                  <span className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-lg font-bold">
                      {formatQuantity(product)}
                    </span>
                    <ProductStatusBadge status={productStatus} />
                  </span>
                  {product.date_peremption ? (
                    <span className="block text-sm text-muted-foreground">
                      Péremption : {formatDate(product.date_peremption)}
                    </span>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}

      {totalPages > 1 ? (
        <nav
          aria-label="Pagination"
          className="flex flex-wrap items-center justify-between gap-3"
        >
          <p className="text-sm text-muted-foreground">
            Page {currentPage} sur {totalPages}
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
              disabled={currentPage === 1}
              className="btn btn-secondary"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
              Précédent
            </button>
            <button
              type="button"
              onClick={() =>
                setCurrentPage((page) => Math.min(totalPages, page + 1))
              }
              disabled={currentPage === totalPages}
              className="btn btn-secondary"
            >
              Suivant
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </nav>
      ) : null}
    </div>
  );
}
