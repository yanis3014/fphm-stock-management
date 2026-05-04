"use client";

import { ChangeEvent, DragEvent, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, FileSpreadsheet, UploadCloud, XCircle } from "lucide-react";
import {
  deriveRowStatus,
  getParsingWarnings,
  normalizeText,
  parseLabExcel,
  type ParsedProduct,
  resetParsingWarnings,
} from "@/lib/excelParser";
import { createClientComponentClient } from "@/lib/supabase-client";

type LocationRow = {
  id: string;
  name: string;
};

type ImportError = {
  row: string;
  message: string;
};

interface ImportWizardProps {
  baseUrl: string;
}

const CHUNK_SIZE = 50;

export function ImportWizard({ baseUrl }: ImportWizardProps) {
  const supabase = createClientComponentClient();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [files, setFiles] = useState<File[]>([]);
  const [rows, setRows] = useState<ParsedProduct[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [isParsing, setIsParsing] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [importedCount, setImportedCount] = useState(0);
  const [errors, setErrors] = useState<ImportError[]>([]);

  const validRows = useMemo(() => rows.filter((row) => deriveRowStatus(row).level !== "error"), [rows]);

  function addFiles(nextFiles: FileList | File[]) {
    const accepted = Array.from(nextFiles).filter((file) => file.name.toLowerCase().endsWith(".xlsx"));
    setFiles((current) => {
      const existing = new Set(current.map((file) => `${file.name}-${file.size}`));
      return [...current, ...accepted.filter((file) => !existing.has(`${file.name}-${file.size}`))];
    });
  }

  function handleBrowse(event: ChangeEvent<HTMLInputElement>) {
    if (event.target.files) {
      addFiles(event.target.files);
    }
  }

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    addFiles(event.dataTransfer.files);
  }

  async function parseFiles() {
    if (files.length === 0) return;

    setIsParsing(true);
    setErrors([]);
    resetParsingWarnings();

    try {
      const parsedFiles = await Promise.all(files.map((file) => parseLabExcel(file)));
      setRows(parsedFiles.flat());
      setWarnings(getParsingWarnings().map(formatWarning));
      setStep(2);
    } catch (error) {
      setErrors([{ row: "Fichier", message: error instanceof Error ? error.message : "Lecture Excel impossible." }]);
    } finally {
      setIsParsing(false);
    }
  }

  function updateRow(index: number, field: keyof ParsedProduct, value: string) {
    setRows((current) =>
      current.map((row, rowIndex) => {
        if (rowIndex !== index) return row;

        if (field === "quantite") {
          return {
            ...row,
            quantite: Number.parseFloat(value) || 0,
            raw_quantite: value,
            quantite_estimee: false,
            errors: [],
          };
        }

        return { ...row, [field]: value || null, errors: field === "designation" && !value.trim() ? ["Désignation requise."] : [] };
      }),
    );
  }

  async function importRows() {
    setIsImporting(true);
    setImportedCount(0);
    setErrors([]);

    const { data: locations, error: locationsError } = await supabase
      .from("locations")
      .select("id, name")
      .returns<LocationRow[]>();

    if (locationsError) {
      setErrors([{ row: "Emplacements", message: locationsError.message }]);
      setIsImporting(false);
      return;
    }

    const locationByName = new Map((locations ?? []).map((location) => [normalizeText(location.name), location.id]));
    const collectedErrors: ImportError[] = [];

    for (let index = 0; index < validRows.length; index += CHUNK_SIZE) {
      const chunk = validRows.slice(index, index + CHUNK_SIZE);
      const payload = chunk.map((row) => ({
        designation: row.designation,
        reference: row.reference,
        marque: row.marque,
        conditionnement: row.conditionnement,
        quantite: row.quantite,
        date_peremption: row.date_peremption,
        usage_type: row.usage_type,
        manipulation: row.manipulation,
        pictogramme: row.pictogramme,
        location_id: locationByName.get(normalizeText(row.location_name)) ?? null,
        notes: `Import Excel: ${row.source_sheet}${row.row_number ? ` ligne ${row.row_number}` : ""}`,
        qr_code_url: null,
      }));

      const { data: inserted, error } = await supabase.from("products").insert(payload).select("id");

      if (error) {
        collectedErrors.push({ row: `${index + 1}-${index + chunk.length}`, message: error.message });
        continue;
      }

      const insertedRows = (inserted ?? []) as { id: string }[];
      await Promise.all(
        insertedRows.map((product) =>
          supabase
            .from("products")
            .update({ qr_code_url: `${baseUrl || window.location.origin}/products/${product.id}` })
            .eq("id", product.id),
        ),
      );
      setImportedCount((current) => current + insertedRows.length);
    }

    setErrors(collectedErrors);
    setIsImporting(false);
    setStep(3);
  }

  return (
    <div className="space-y-6">
      <StepIndicator step={step} />

      {step === 1 ? (
        <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <label
            onDragOver={(event) => event.preventDefault()}
            onDrop={handleDrop}
            className="flex cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 px-6 py-12 text-center transition hover:border-accent hover:bg-accent/5"
          >
            <UploadCloud className="h-10 w-10 text-accent" />
            <span className="font-heading text-xl font-semibold text-slate-950">
              Déposez vos fichiers Excel ou cliquez pour parcourir
            </span>
            <span className="text-sm text-slate-500">Format accepté : .xlsx, plusieurs fichiers possibles.</span>
            <input type="file" accept=".xlsx" multiple className="sr-only" onChange={handleBrowse} />
          </label>

          {files.length ? (
            <div className="space-y-3">
              <h2 className="font-semibold text-slate-900">Fichiers sélectionnés</h2>
              <ul className="grid gap-2 md:grid-cols-2">
                {files.map((file) => (
                  <li key={`${file.name}-${file.size}`} className="flex items-center gap-2 rounded-lg bg-slate-100 px-3 py-2 text-sm">
                    <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
                    {file.name}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {errors.map((error) => (
            <p key={`${error.row}-${error.message}`} className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error.row}: {error.message}
            </p>
          ))}

          <button
            type="button"
            onClick={parseFiles}
            disabled={!files.length || isParsing}
            className="rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isParsing ? "Analyse en cours..." : "Analyser les fichiers"}
          </button>
        </section>
      ) : null}

      {step === 2 ? (
        <section className="space-y-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div>
                <h2 className="font-heading text-2xl font-semibold text-primary">Prévisualisation</h2>
                <p className="text-sm text-slate-600">
                  {rows.length} ligne{rows.length > 1 ? "s" : ""} détectée{rows.length > 1 ? "s" : ""}, {validRows.length} importable{validRows.length > 1 ? "s" : ""}.
                </p>
              </div>
              <button
                type="button"
                onClick={importRows}
                disabled={isImporting || validRows.length === 0}
                className="rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isImporting ? `Import... ${importedCount}/${validRows.length}` : "Importer les produits"}
              </button>
            </div>
          </div>

          {warnings.length ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
              <h3 className="font-semibold">Avertissements</h3>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                {warnings.slice(0, 25).map((warning) => (
                  <li key={warning}>{warning}</li>
                ))}
              </ul>
              {warnings.length > 25 ? <p className="mt-2">+ {warnings.length - 25} autre(s) avertissement(s).</p> : null}
            </div>
          ) : null}

          <PreviewTable rows={rows} onUpdate={updateRow} />
        </section>
      ) : null}

      {step === 3 ? (
        <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <CheckCircle2 className="h-12 w-12 text-emerald-600" />
          <div>
            <h2 className="font-heading text-2xl font-semibold text-primary">Import terminé</h2>
            <p className="text-slate-600">
              {importedCount} produit{importedCount > 1 ? "s" : ""} importé{importedCount > 1 ? "s" : ""}. {errors.length} erreur{errors.length > 1 ? "s" : ""}.
            </p>
          </div>
          {errors.length ? (
            <ul className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              {errors.map((error) => (
                <li key={`${error.row}-${error.message}`}>{error.row}: {error.message}</li>
              ))}
            </ul>
          ) : null}
          <a className="inline-flex rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90" href="/products">
            Voir les produits
          </a>
        </section>
      ) : null}
    </div>
  );
}

function PreviewTable({ rows, onUpdate }: { rows: ParsedProduct[]; onUpdate: (index: number, field: keyof ParsedProduct, value: string) => void }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">Désignation</th>
              <th className="px-4 py-3">Lot</th>
              <th className="px-4 py-3">Qty</th>
              <th className="px-4 py-3">Conditionnement</th>
              <th className="px-4 py-3">Emplacement</th>
              <th className="px-4 py-3">Péremption</th>
              <th className="px-4 py-3">Usage</th>
              <th className="px-4 py-3">Statut</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((row, index) => {
              const status = deriveRowStatus(row);
              return (
                <tr key={`${row.source_sheet}-${row.row_number}-${index}`} className="align-top">
                  <td className="min-w-64 px-4 py-3">
                    <input
                      value={row.designation}
                      onChange={(event) => onUpdate(index, "designation", event.target.value)}
                      className="w-full rounded-md border border-slate-200 px-2 py-1"
                    />
                  </td>
                  <td className="px-4 py-3">{row.reference || "-"}</td>
                  <td className="px-4 py-3">
                    <input
                      type="number"
                      value={row.quantite}
                      onChange={(event) => onUpdate(index, "quantite", event.target.value)}
                      className="w-24 rounded-md border border-slate-200 px-2 py-1"
                    />
                  </td>
                  <td className="px-4 py-3">{row.conditionnement || "-"}</td>
                  <td className="min-w-56 px-4 py-3">
                    <input
                      value={row.location_name}
                      onChange={(event) => onUpdate(index, "location_name", event.target.value)}
                      className="w-full rounded-md border border-slate-200 px-2 py-1"
                    />
                  </td>
                  <td className="px-4 py-3">{row.date_peremption || "-"}</td>
                  <td className="px-4 py-3">{row.usage_type.join(", ") || "-"}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={status} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: ReturnType<typeof deriveRowStatus> }) {
  const classes = {
    ok: "border-emerald-200 bg-emerald-50 text-emerald-700",
    warning: "border-amber-200 bg-amber-50 text-amber-700",
    error: "border-red-200 bg-red-50 text-red-700",
  }[status.level];
  const Icon = status.level === "ok" ? CheckCircle2 : status.level === "warning" ? AlertTriangle : XCircle;

  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-1 text-xs font-semibold ${classes}`} title={status.messages.join("\n")}>
      <Icon className="h-3.5 w-3.5" />
      {status.label}
    </span>
  );
}

function StepIndicator({ step }: { step: 1 | 2 | 3 }) {
  return (
    <div className="grid gap-3 md:grid-cols-3">
      {[
        ["1", "Fichiers"],
        ["2", "Prévisualisation"],
        ["3", "Résumé"],
      ].map(([number, label], index) => {
        const active = step >= index + 1;
        return (
          <div key={number} className={`rounded-xl border px-4 py-3 text-sm font-semibold ${active ? "border-accent bg-accent/10 text-primary" : "border-slate-200 bg-white text-slate-500"}`}>
            {number}. {label}
          </div>
        );
      })}
    </div>
  );
}

function formatWarning(warning: ReturnType<typeof getParsingWarnings>[number]) {
  const row = warning.row_number ? ` ligne ${warning.row_number}` : "";
  return `${warning.source_sheet}${row}: ${warning.message}`;
}
