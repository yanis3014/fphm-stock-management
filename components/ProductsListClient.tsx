"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { ProductStatusBadge } from "@/components/ProductStatusBadge";
import {
  getProductStatus,
  PRODUCT_STATUS_LABELS,
  type ProductStatus,
} from "@/lib/products/status";
import type { LocationRow, ProductWithLocation } from "@/types";

interface ProductsListClientProps {
  products: ProductWithLocation[];
  locations: LocationRow[];
  canCreate: boolean;
}

const statusOptions: ProductStatus[] = ["expired", "out", "low", "ok"];
const PAGE_SIZE = 25;

function formatDate(value: string | null) {
  if (!value) {
    return "Non renseignée";
  }

  return new Intl.DateTimeFormat("fr-FR").format(new Date(`${value}T00:00:00`));
}

export function ProductsListClient({
  products,
  locations,
  canCreate,
}: ProductsListClientProps) {
  const [locationId, setLocationId] = useState("all");
  const [status, setStatus] = useState<ProductStatus | "all">("all");
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  const filteredProducts = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return products.filter((product) => {
      const productStatus = getProductStatus(product);
      const matchesLocation =
        locationId === "all" || product.location_id === locationId;
      const matchesStatus = status === "all" || productStatus === status;
      const searchable = [
        product.designation,
        product.reference,
        product.marque,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      const matchesSearch =
        !normalizedSearch || searchable.includes(normalizedSearch);

      return matchesLocation && matchesStatus && matchesSearch;
    });
  }, [locationId, products, search, status]);

  useEffect(() => {
    setCurrentPage(1);
  }, [locationId, status, search]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredProducts.length / PAGE_SIZE),
  );
  const paginatedProducts = filteredProducts.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm lg:flex-row lg:items-end lg:justify-between">
        <div className="grid flex-1 gap-3 md:grid-cols-3">
          <label className="space-y-1 text-sm font-medium text-slate-700">
            Recherche
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Désignation, référence, marque..."
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-normal"
            />
          </label>

          <label className="space-y-1 text-sm font-medium text-slate-700">
            Emplacement
            <select
              value={locationId}
              onChange={(event) => setLocationId(event.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-normal"
            >
              <option value="all">Tous les emplacements</option>
              {locations.map((location) => (
                <option key={location.id} value={location.id}>
                  {location.name}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-sm font-medium text-slate-700">
            Statut
            <select
              value={status}
              onChange={(event) =>
                setStatus(event.target.value as ProductStatus | "all")
              }
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-normal"
            >
              <option value="all">Tous les statuts</option>
              {statusOptions.map((option) => (
                <option key={option} value={option}>
                  {PRODUCT_STATUS_LABELS[option]}
                </option>
              ))}
            </select>
          </label>
        </div>

        {canCreate ? (
          <Link
            href="/products/new"
            className="inline-flex items-center justify-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-white transition hover:bg-primary/90"
          >
            <Plus className="h-4 w-4" />
            Ajouter un produit
          </Link>
        ) : null}
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">Désignation</th>
              <th className="px-4 py-3">Référence/Lot</th>
              <th className="px-4 py-3">Emplacement</th>
              <th className="px-4 py-3">Quantité</th>
              <th className="px-4 py-3">Date péremption</th>
              <th className="px-4 py-3">Statut</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {paginatedProducts.map((product) => {
              const productStatus = getProductStatus(product);

              return (
                <tr key={product.id} className="transition hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-slate-900">
                    <Link href={`/products/${product.id}`} className="block">
                      {product.designation}
                      {product.marque ? (
                        <span className="block text-xs font-normal text-slate-500">
                          {product.marque}
                        </span>
                      ) : null}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    <Link href={`/products/${product.id}`} className="block">
                      {product.reference ?? "Non renseignée"}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    <Link href={`/products/${product.id}`} className="block">
                      {product.locations?.name ?? "Sans emplacement"}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    <Link href={`/products/${product.id}`} className="block">
                      {Number(product.quantite).toLocaleString("fr-FR")}{" "}
                      {product.unite ?? ""}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    <Link href={`/products/${product.id}`} className="block">
                      {formatDate(product.date_peremption)}
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <Link href={`/products/${product.id}`} className="block">
                      <ProductStatusBadge status={productStatus} />
                    </Link>
                  </td>
                </tr>
              );
            })}

            {filteredProducts.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-10 text-center text-slate-500"
                >
                  Aucun produit ne correspond aux filtres.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      {totalPages > 1 ? (
        <div className="flex items-center justify-between px-2">
          <p className="text-sm text-slate-600">
            Page {currentPage} sur {totalPages} · {filteredProducts.length}{" "}
            produit(s)
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
              disabled={currentPage === 1}
              className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 disabled:opacity-40"
            >
              Précédent
            </button>
            <button
              type="button"
              onClick={() =>
                setCurrentPage((page) => Math.min(totalPages, page + 1))
              }
              disabled={currentPage === totalPages}
              className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 disabled:opacity-40"
            >
              Suivant
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
