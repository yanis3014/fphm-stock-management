"use client";

import { useMemo, useState } from "react";
import { QRCodeDisplay } from "@/components/QRCodeDisplay";

export interface ProductQrItem {
  id: string;
  designation: string;
  reference: string | null;
  locationId: string | null;
  locationName: string | null;
}

interface QRCodePrintGridProps {
  products: ProductQrItem[];
  baseUrl: string;
}

function chunk<T>(items: T[], size: number) {
  const chunks: T[][] = [];

  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size));
  }

  return chunks;
}

export function QRCodePrintGrid({ products, baseUrl }: QRCodePrintGridProps) {
  const [selectedLocation, setSelectedLocation] = useState("all");

  const locations = useMemo(() => {
    const uniqueLocations = new Map<string, string>();

    products.forEach((product) => {
      if (product.locationId && product.locationName) {
        uniqueLocations.set(product.locationId, product.locationName);
      }
    });

    return Array.from(uniqueLocations, ([id, name]) => ({ id, name })).sort((a, b) =>
      a.name.localeCompare(b.name, "fr"),
    );
  }, [products]);

  const filteredProducts = useMemo(() => {
    if (selectedLocation === "all") {
      return products;
    }

    return products.filter((product) => product.locationId === selectedLocation);
  }, [products, selectedLocation]);

  const pages = chunk(filteredProducts, 9);

  return (
    <div className="qr-print-root space-y-6">
      <div className="qr-screen-only flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm print:hidden md:flex-row md:items-end md:justify-between">
        <div className="space-y-2">
          <label htmlFor="location-filter" className="block text-sm font-medium text-slate-700">
            Filtrer par emplacement
          </label>
          <select
            id="location-filter"
            value={selectedLocation}
            onChange={(event) => setSelectedLocation(event.target.value)}
            className="min-w-64 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          >
            <option value="all">Tous les emplacements</option>
            {locations.map((location) => (
              <option key={location.id} value={location.id}>
                {location.name}
              </option>
            ))}
          </select>
          <p className="text-sm text-slate-500">
            {filteredProducts.length} QR code{filteredProducts.length > 1 ? "s" : ""} pret
            {filteredProducts.length > 1 ? "s" : ""} a imprimer.
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="rounded-md bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90"
        >
          Imprimer tous les QR codes
        </button>
      </div>

      {filteredProducts.length === 0 ? (
        <p className="qr-screen-only rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-slate-500 print:hidden">
          Aucun produit trouve pour cet emplacement.
        </p>
      ) : null}

      <div className="space-y-4">
        {pages.map((pageProducts, pageIndex) => (
          <section
            key={pageIndex}
            className="qr-print-page grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
          >
            {pageProducts.map((product) => (
              <article
                key={product.id}
                className="qr-print-cell rounded-xl border border-dashed border-slate-300 bg-white p-4 text-center shadow-sm"
              >
                <QRCodeDisplay
                  id={product.id}
                  type="product"
                  name={product.designation}
                  baseUrl={baseUrl}
                  showPrintButton={false}
                  className="border-0 p-0 shadow-none"
                  qrClassName="qr-print-svg"
                />
                <div className="mt-3 space-y-1 text-sm text-slate-700">
                  <p className="font-semibold text-slate-950">{product.designation}</p>
                  <p>Reference/lot : {product.reference || "Non renseigne"}</p>
                  <p>Emplacement : {product.locationName || "Non renseigne"}</p>
                </div>
              </article>
            ))}
          </section>
        ))}
      </div>

      <style jsx global>{`
        @media print {
          @page {
            size: A4;
            margin: 1cm;
          }

          html,
          body {
            background: #fff !important;
            color: #000 !important;
          }

          body > header,
          .qr-screen-only {
            display: none !important;
          }

          .qr-print-root {
            margin: 0 !important;
            max-width: none !important;
            padding: 0 !important;
          }

          .qr-print-page {
            display: grid !important;
            grid-template-columns: repeat(3, 1fr) !important;
            grid-template-rows: repeat(3, 1fr) !important;
            gap: 0.35cm !important;
            width: 19cm !important;
            min-height: 27.7cm !important;
            break-after: page;
            page-break-after: always;
          }

          .qr-print-page:last-child {
            break-after: auto;
            page-break-after: auto;
          }

          .qr-print-cell {
            align-items: center;
            border: 1px dashed #000 !important;
            border-radius: 0 !important;
            box-shadow: none !important;
            color: #000 !important;
            display: flex;
            flex-direction: column;
            justify-content: center;
            min-height: 8.7cm;
            padding: 0.35cm !important;
          }

          .qr-print-cell * {
            color: #000 !important;
          }

          .qr-print-svg svg {
            height: 5cm !important;
            width: 5cm !important;
          }
        }
      `}</style>
    </div>
  );
}

