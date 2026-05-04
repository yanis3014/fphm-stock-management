"use client";

import { useMemo, useState } from "react";
import * as XLSX from "xlsx";
import { UploadCloud } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/lib/supabase-client";
import type { LocationRow } from "@/types";

interface ImportProductsClientProps {
  locations: LocationRow[];
}

interface PreviewRow {
  rowNumber: number;
  designation: string;
  reference: string | null;
  date_peremption: string | null;
  quantite: number;
  conditionnement: string | null;
  marque: string | null;
  emplacement: string;
  location_id: string | null;
  usage_type: string[];
  manipulation: string | null;
  warning: string | null;
}

const columnAliases = {
  designation: ["Désignation", "Designation"],
  reference: ["N°lot", "N lot", "Lot", "Référence", "Reference"],
  date_peremption: ["Date péremption", "Date peremption", "Péremption", "Peremption"],
  quantite: ["Quantité", "Quantite", "Qté", "Qte"],
  conditionnement: ["Conditionnement"],
  marque: ["Marque"],
  emplacement: ["Emplacement"],
  usage: ["Enseignement/Recherche", "Usage"],
  enseignement: ["Enseignement", "Ense"],
  recherche: ["Recherche"],
  manipulation: ["Manipulation"],
};

function normalizeKey(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function getValue(row: Record<string, unknown>, aliases: string[]) {
  const normalizedAliases = aliases.map(normalizeKey);
  const entry = Object.entries(row).find(([key]) => normalizedAliases.includes(normalizeKey(key)));
  return entry?.[1] ?? "";
}

function toText(value: unknown) {
  return String(value ?? "").trim();
}

function toNumber(value: unknown) {
  const parsed = Number(String(value ?? "").replace(",", "."));
  return Number.isFinite(parsed) ? parsed : 0;
}

function toDate(value: unknown) {
  if (!value) {
    return null;
  }

  if (typeof value === "number") {
    const parsed = XLSX.SSF.parse_date_code(value);
    if (!parsed) {
      return null;
    }

    return `${parsed.y}-${String(parsed.m).padStart(2, "0")}-${String(parsed.d).padStart(2, "0")}`;
  }

  const text = toText(value);
  const date = new Date(text);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return date.toISOString().slice(0, 10);
}

function isTruthyCell(value: unknown) {
  const text = normalizeKey(toText(value));
  return ["oui", "yes", "x", "true", "1", "vrai"].includes(text);
}

function inferUsage(row: Record<string, unknown>) {
  const usage = normalizeKey(toText(getValue(row, columnAliases.usage)));
  const result = new Set<string>();

  if (usage.includes("ense") || usage.includes("enseignement") || usage.includes("lesdeux") || usage.includes("both")) {
    result.add("enseignement");
  }

  if (usage.includes("recherche") || usage.includes("research") || usage.includes("lesdeux") || usage.includes("both")) {
    result.add("recherche");
  }

  if (isTruthyCell(getValue(row, columnAliases.enseignement))) {
    result.add("enseignement");
  }

  if (isTruthyCell(getValue(row, columnAliases.recherche))) {
    result.add("recherche");
  }

  return Array.from(result);
}

function canonicalProductUrl(productId: string) {
  const configuredUrl = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "");
  const origin = configuredUrl || window.location.origin;
  return `${origin}/products/${productId}`;
}

function chunk<T>(items: T[], size: number) {
  const chunks: T[][] = [];

  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size));
  }

  return chunks;
}

export function ImportProductsClient({ locations }: ImportProductsClientProps) {
  const [previewRows, setPreviewRows] = useState<PreviewRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isImporting, setIsImporting] = useState(false);

  const locationMap = useMemo(() => {
    return new Map(locations.map((location) => [normalizeKey(location.name), location]));
  }, [locations]);

  const warnings = previewRows.filter((row) => row.warning);
  const importableRows = previewRows.filter((row) => !row.warning);

  async function parseFile(file: File) {
    setError(null);
    setSuccess(null);

    if (!file.name.toLowerCase().endsWith(".xlsx")) {
      setError("Merci de déposer un fichier .xlsx.");
      return;
    }

    const workbook = XLSX.read(await file.arrayBuffer(), { type: "array" });
    const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, { defval: "" });

    const parsedRows = rows
      .map((row, index) => {
        const designation = toText(getValue(row, columnAliases.designation));
        const emplacement = toText(getValue(row, columnAliases.emplacement));
        const location = locationMap.get(normalizeKey(emplacement));
        const warning = !designation
          ? "Désignation manquante"
          : emplacement && !location
            ? `Emplacement introuvable : ${emplacement}`
            : null;

        return {
          rowNumber: index + 2,
          designation,
          reference: toText(getValue(row, columnAliases.reference)) || null,
          date_peremption: toDate(getValue(row, columnAliases.date_peremption)),
          quantite: toNumber(getValue(row, columnAliases.quantite)),
          conditionnement: toText(getValue(row, columnAliases.conditionnement)) || null,
          marque: toText(getValue(row, columnAliases.marque)) || null,
          emplacement,
          location_id: location?.id ?? null,
          usage_type: inferUsage(row),
          manipulation: toText(getValue(row, columnAliases.manipulation)) || null,
          warning,
        } satisfies PreviewRow;
      })
      .filter((row) => row.designation || row.reference || row.emplacement);

    setPreviewRows(parsedRows);
  }

  async function importRows() {
    setError(null);
    setSuccess(null);
    setIsImporting(true);

    const payload = importableRows.map((row) => {
      const id = crypto.randomUUID();

      return {
        id,
        designation: row.designation,
        reference: row.reference,
        marque: row.marque,
        conditionnement: row.conditionnement,
        quantite: row.quantite,
        date_peremption: row.date_peremption,
        location_id: row.location_id,
        usage_type: row.usage_type,
        manipulation: row.manipulation,
        qr_code_url: canonicalProductUrl(id),
      };
    });

    for (const rowsChunk of chunk(payload, 100)) {
      const { error: insertError } = await supabase.from("products").insert(rowsChunk);

      if (insertError) {
        setError(insertError.message);
        setIsImporting(false);
        return;
      }
    }

    setSuccess(`${payload.length} produit(s) importé(s).`);
    setPreviewRows([]);
    setIsImporting(false);
  }

  return (
    <div className="space-y-6">
      <div
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          const file = event.dataTransfer.files[0];
          if (file) {
            void parseFile(file);
          }
        }}
        className="flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-slate-300 bg-white p-10 text-center shadow-sm"
      >
        <UploadCloud className="h-10 w-10 text-slate-400" />
        <div>
          <p className="font-medium text-slate-900">Déposez un fichier .xlsx</p>
          <p className="text-sm text-slate-500">Colonnes attendues : Désignation, N°lot, Date péremption, Quantité, Conditionnement, Marque, Emplacement, Enseignement/Recherche, Manipulation.</p>
        </div>
        <input
          type="file"
          accept=".xlsx"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) {
              void parseFile(file);
            }
          }}
          className="text-sm"
        />
      </div>

      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
        L&apos;usage est détecté depuis une colonne combinée contenant &quot;enseignement&quot;, &quot;recherche&quot;, &quot;les deux&quot; ou depuis des colonnes séparées avec oui/x/1.
      </div>

      {error ? <div className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div> : null}
      {success ? <div className="rounded-md bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{success}</div> : null}

      {previewRows.length > 0 ? (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-heading text-xl font-semibold text-slate-900">Prévisualisation</h2>
              <p className="text-sm text-slate-500">
                {importableRows.length} ligne(s) importable(s), {warnings.length} avertissement(s).
              </p>
            </div>
            <Button type="button" onClick={importRows} disabled={isImporting || importableRows.length === 0} className="bg-primary text-white hover:bg-primary/90">
              {isImporting ? "Import..." : "Importer dans Supabase"}
            </Button>
          </div>

          {warnings.length > 0 ? (
            <div className="rounded-md bg-orange-50 px-4 py-3 text-sm text-orange-700">
              Les lignes avec avertissement sont ignorées jusqu&apos;à correction.
            </div>
          ) : null}

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Ligne</th>
                  <th className="px-4 py-3">Désignation</th>
                  <th className="px-4 py-3">Lot</th>
                  <th className="px-4 py-3">Emplacement</th>
                  <th className="px-4 py-3">Quantité</th>
                  <th className="px-4 py-3">Usage</th>
                  <th className="px-4 py-3">Avertissement</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {previewRows.map((row) => (
                  <tr key={row.rowNumber}>
                    <td className="px-4 py-3 text-slate-500">{row.rowNumber}</td>
                    <td className="px-4 py-3 font-medium text-slate-900">{row.designation || "-"}</td>
                    <td className="px-4 py-3 text-slate-600">{row.reference ?? "-"}</td>
                    <td className="px-4 py-3 text-slate-600">{row.emplacement || "Sans emplacement"}</td>
                    <td className="px-4 py-3 text-slate-600">{row.quantite.toLocaleString("fr-FR")}</td>
                    <td className="px-4 py-3 text-slate-600">{row.usage_type.join(", ") || "-"}</td>
                    <td className="px-4 py-3 text-orange-700">{row.warning ?? "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </div>
  );
}
