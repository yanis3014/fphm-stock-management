"use client";

import { useEffect, useMemo, useState } from "react";
import JSZip from "jszip";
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

const SCREEN_PAGE_SIZE = 27; // 3 pages d'impression (9 par page) affichees a la fois a l'ecran

function chunk<T>(items: T[], size: number) {
  const chunks: T[][] = [];

  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size));
  }

  return chunks;
}

function sanitizeFilename(value: string) {
  return (
    value
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9-_]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 60) || "produit"
  );
}

async function svgElementToPngBlob(
  svg: SVGSVGElement,
  size: number,
): Promise<Blob> {
  const svgData = new XMLSerializer().serializeToString(svg);
  const svgBlob = new Blob([svgData], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(svgBlob);

  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Impossible de charger le QR code"));
      img.src = url;
    });

    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext("2d");

    if (!context) {
      throw new Error("Canvas non supporte par ce navigateur");
    }

    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, size, size);
    context.drawImage(image, 0, 0, size, size);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/png"),
    );

    if (!blob) {
      throw new Error("Export PNG impossible");
    }

    return blob;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function waitForNextPaint() {
  return new Promise<void>((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });
}

export function QRCodePrintGrid({ products, baseUrl }: QRCodePrintGridProps) {
  const [selectedLocation, setSelectedLocation] = useState("all");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [screenPage, setScreenPage] = useState(1);
  const [renderAll, setRenderAll] = useState(false); // true pendant impression/export ZIP

  const locations = useMemo(() => {
    const uniqueLocations = new Map<string, string>();

    products.forEach((product) => {
      if (product.locationId && product.locationName) {
        uniqueLocations.set(product.locationId, product.locationName);
      }
    });

    return Array.from(uniqueLocations, ([id, name]) => ({ id, name })).sort(
      (a, b) => a.name.localeCompare(b.name, "fr"),
    );
  }, [products]);

  const filteredProducts = useMemo(() => {
    if (selectedLocation === "all") {
      return products;
    }

    return products.filter(
      (product) => product.locationId === selectedLocation,
    );
  }, [products, selectedLocation]);

  useEffect(() => {
    setScreenPage(1);
  }, [selectedLocation]);

  const totalScreenPages = Math.max(
    1,
    Math.ceil(filteredProducts.length / SCREEN_PAGE_SIZE),
  );

  const visibleProducts = renderAll
    ? filteredProducts
    : filteredProducts.slice(
        (screenPage - 1) * SCREEN_PAGE_SIZE,
        screenPage * SCREEN_PAGE_SIZE,
      );

  const pages = chunk(visibleProducts, 9);

  const allVisibleSelected =
    filteredProducts.length > 0 &&
    filteredProducts.every((product) => selectedIds.has(product.id));

  function toggleProduct(id: string) {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  function toggleSelectAllVisible() {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (allVisibleSelected) {
        filteredProducts.forEach((product) => next.delete(product.id));
      } else {
        filteredProducts.forEach((product) => next.add(product.id));
      }
      return next;
    });
  }

  // Deplie tous les produits le temps de l'impression, puis replie apres
  useEffect(() => {
    function handleAfterPrint() {
      setRenderAll(false);
    }

    window.addEventListener("afterprint", handleAfterPrint);
    return () => window.removeEventListener("afterprint", handleAfterPrint);
  }, []);

  async function handlePrint() {
    setRenderAll(true);
    await waitForNextPaint();
    window.print();
  }

  async function handleDownloadZip() {
    const selectedProducts = filteredProducts.filter((product) =>
      selectedIds.has(product.id),
    );

    if (selectedProducts.length === 0) {
      return;
    }

    setIsExporting(true);
    setExportError(null);
    setRenderAll(true);
    await waitForNextPaint();

    try {
      const zip = new JSZip();
      const usedNames = new Set<string>();

      for (const product of selectedProducts) {
        const svg = document.querySelector<SVGSVGElement>(
          `#qr-${product.id} svg`,
        );

        if (!svg) {
          continue;
        }

        const blob = await svgElementToPngBlob(svg, 512);
        const base = sanitizeFilename(
          `${product.designation}_${product.reference ?? product.id.slice(0, 8)}`,
        );
        let filename = `${base}.png`;
        let suffix = 2;

        while (usedNames.has(filename)) {
          filename = `${base}_${suffix}.png`;
          suffix += 1;
        }

        usedNames.add(filename);
        zip.file(filename, blob);
      }

      const content = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(content);
      const link = document.createElement("a");
      link.href = url;
      link.download = `qr-codes-${new Date().toISOString().slice(0, 10)}.zip`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (error) {
      setExportError(
        error instanceof Error
          ? error.message
          : "Erreur lors de l'export du ZIP.",
      );
    } finally {
      setRenderAll(false);
      setIsExporting(false);
    }
  }

  return (
    <div className="qr-print-root space-y-6">
      <div className="qr-screen-only flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm print:hidden md:flex-row md:items-end md:justify-between">
        <div className="space-y-2">
          <label
            htmlFor="location-filter"
            className="block text-sm font-medium text-slate-700"
          >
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
            {filteredProducts.length} QR code
            {filteredProducts.length > 1 ? "s" : ""} pret
            {filteredProducts.length > 1 ? "s" : ""} · {selectedIds.size}{" "}
            selectionne
            {selectedIds.size > 1 ? "s" : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={toggleSelectAllVisible}
            className="rounded-md border border-slate-300 px-4 py-3 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
          >
            {allVisibleSelected ? "Tout deselectionner" : "Tout selectionner"}
          </button>
          <button
            type="button"
            onClick={handleDownloadZip}
            disabled={selectedIds.size === 0 || isExporting}
            className="rounded-md bg-emerald-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isExporting
              ? "Generation du ZIP..."
              : `Telecharger la selection (${selectedIds.size}) en ZIP`}
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="rounded-md bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90"
          >
            Imprimer tous les QR codes
          </button>
        </div>
      </div>

      {exportError ? (
        <p className="qr-screen-only rounded-md bg-red-50 px-4 py-3 text-sm text-red-700 print:hidden">
          {exportError}
        </p>
      ) : null}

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
                className="qr-print-cell relative rounded-xl border border-dashed border-slate-300 bg-white p-4 text-center shadow-sm"
              >
                <label className="qr-screen-only absolute left-3 top-3 inline-flex items-center gap-2 print:hidden">
                  <input
                    type="checkbox"
                    checked={selectedIds.has(product.id)}
                    onChange={() => toggleProduct(product.id)}
                    className="h-4 w-4 rounded border-slate-300"
                  />
                </label>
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
                  <p className="font-semibold text-slate-950">
                    {product.designation}
                  </p>
                  <p>Reference/lot : {product.reference || "Non renseigne"}</p>
                  <p>Emplacement : {product.locationName || "Non renseigne"}</p>
                </div>
              </article>
            ))}
          </section>
        ))}
      </div>

      {!renderAll && totalScreenPages > 1 ? (
        <div className="qr-screen-only flex items-center justify-between px-2 print:hidden">
          <p className="text-sm text-slate-600">
            Page {screenPage} sur {totalScreenPages}
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setScreenPage((page) => Math.max(1, page - 1))}
              disabled={screenPage === 1}
              className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 disabled:opacity-40"
            >
              Precedent
            </button>
            <button
              type="button"
              onClick={() =>
                setScreenPage((page) => Math.min(totalScreenPages, page + 1))
              }
              disabled={screenPage === totalScreenPages}
              className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 disabled:opacity-40"
            >
              Suivant
            </button>
          </div>
        </div>
      ) : null}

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
