"use client";

import { ChangeEvent, DragEvent, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, FileSpreadsheet, PlusCircle, Printer, RefreshCcw, UploadCloud } from "lucide-react";
import {
  normalizeText,
  parseLabExcel,
  resetParsingWarnings,
  similarity,
  type ParsedProduct,
} from "@/lib/excelParser";
import { createClientComponentClient } from "@/lib/supabase-client";

type LocationRow = {
  id: string;
  name: string;
};

type ProductRow = {
  id: string;
  designation: string;
  reference: string | null;
  quantite: number;
  location_id: string | null;
  locations: { name: string } | { name: string }[] | null;
};

type ProfileRow = {
  full_name: string;
};

type CompareCategory = "concordant" | "minor" | "major" | "nouveau" | "non_verifie";

type CompareRow = {
  id: string;
  category: CompareCategory;
  excelProduct?: ParsedProduct;
  dbProduct?: ProductRow;
  locationId?: string | null;
  locationName?: string | null;
  delta: number;
  percentDiff: number;
  updated?: boolean;
  error?: string;
};

type FilterKey = "all" | "ecarts" | "nouveaux" | "non_verifies";

interface InventoryCompareProps {
  baseUrl: string;
}

export function InventoryCompare({ baseUrl }: InventoryCompareProps) {
  const supabase = createClientComponentClient();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [files, setFiles] = useState<File[]>([]);
  const [rows, setRows] = useState<CompareRow[]>([]);
  const [filter, setFilter] = useState<FilterKey>("all");
  const [isParsing, setIsParsing] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [reportId, setReportId] = useState<string | null>(null);

  const summary = useMemo(() => buildSummary(rows), [rows]);
  const filteredRows = useMemo(() => {
    if (filter === "ecarts") return rows.filter((row) => row.category === "minor" || row.category === "major");
    if (filter === "nouveaux") return rows.filter((row) => row.category === "nouveau");
    if (filter === "non_verifies") return rows.filter((row) => row.category === "non_verifie");
    return rows;
  }, [filter, rows]);

  function addFiles(nextFiles: FileList | File[]) {
    setFiles((current) => {
      const existing = new Set(current.map((file) => `${file.name}-${file.size}`));
      return [
        ...current,
        ...Array.from(nextFiles).filter(
          (file) => file.name.toLowerCase().endsWith(".xlsx") && !existing.has(`${file.name}-${file.size}`),
        ),
      ];
    });
  }

  function handleBrowse(event: ChangeEvent<HTMLInputElement>) {
    if (event.target.files) addFiles(event.target.files);
  }

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    addFiles(event.dataTransfer.files);
  }

  async function parseAndCompare() {
    if (!files.length) return;

    setIsParsing(true);
    resetParsingWarnings();

    const [parsedFiles, locationsResult, productsResult] = await Promise.all([
      Promise.all(files.map((file) => parseLabExcel(file))),
      supabase.from("locations").select("id, name").returns<LocationRow[]>(),
      supabase
        .from("products")
        .select("id, designation, reference, quantite, location_id, locations(name)")
        .returns<ProductRow[]>(),
    ]);

    if (locationsResult.error || productsResult.error) {
      setRows([
        {
          id: "chargement-erreur",
          category: "major",
          delta: 0,
          percentDiff: 0,
          error: locationsResult.error?.message ?? productsResult.error?.message ?? "Chargement impossible.",
        },
      ]);
      setStep(2);
      setIsParsing(false);
      return;
    }

    const compared = buildComparison(
      parsedFiles.flat(),
      productsResult.data ?? [],
      locationsResult.data ?? [],
    );
    setRows(compared);
    setStep(2);
    setIsParsing(false);
  }

  async function updateDifference(rowId: string) {
    const row = rows.find((current) => current.id === rowId);
    if (!row?.dbProduct || !row.excelProduct || row.delta === 0) return;

    setRows((current) => current.map((item) => (item.id === rowId ? { ...item, error: undefined } : item)));

    const {
      data: { user },
    } = await supabase.auth.getUser();
    const { data: profile } = user
      ? await supabase.from("profiles").select("full_name").eq("id", user.id).single<ProfileRow>()
      : { data: null };

    const movementType = row.delta > 0 ? "entree" : "sortie";
    const movementQuantity = Math.abs(row.delta);

    const { error: updateError } = await supabase
      .from("products")
      .update({ quantite: row.excelProduct.quantite })
      .eq("id", row.dbProduct.id);

    if (updateError) {
      markRowError(rowId, updateError.message);
      return;
    }

    // Les mouvements ne supportent que entree/sortie; on encode donc l'écart net de l'inventaire physique.
    const { error: movementError } = await supabase.from("movements").insert({
      product_id: row.dbProduct.id,
      user_id: user?.id ?? null,
      user_name: profile?.full_name ?? user?.email ?? "Inventaire",
      type: movementType,
      quantite: movementQuantity,
      motif: "Inventaire physique",
      notes: `Ajustement inventaire: ${row.dbProduct.quantite} -> ${row.excelProduct.quantite}`,
    });

    if (movementError) {
      markRowError(rowId, movementError.message);
      return;
    }

    setRows((current) => current.map((item) => (item.id === rowId ? { ...item, updated: true, error: undefined } : item)));
  }

  async function updateAllDifferences() {
    setIsUpdating(true);
    const targets = rows.filter((row) => (row.category === "minor" || row.category === "major") && !row.updated);

    for (const row of targets) {
      await updateDifference(row.id);
    }

    setIsUpdating(false);
  }

  async function addNewProduct(rowId: string) {
    const row = rows.find((current) => current.id === rowId);
    if (!row?.excelProduct) return;

    const { error, data } = await supabase
      .from("products")
      .insert({
        designation: row.excelProduct.designation,
        reference: row.excelProduct.reference,
        marque: row.excelProduct.marque,
        conditionnement: row.excelProduct.conditionnement,
        quantite: row.excelProduct.quantite,
        date_peremption: row.excelProduct.date_peremption,
        usage_type: row.excelProduct.usage_type,
        manipulation: row.excelProduct.manipulation,
        pictogramme: row.excelProduct.pictogramme,
        location_id: row.locationId ?? null,
        notes: "Ajout depuis inventaire physique",
      })
      .select("id")
      .single<{ id: string }>();

    if (error) {
      markRowError(rowId, error.message);
      return;
    }

    await supabase
      .from("products")
      .update({ qr_code_url: `${baseUrl || window.location.origin}/products/${data.id}` })
      .eq("id", data.id);

    setRows((current) => current.map((item) => (item.id === rowId ? { ...item, updated: true, error: undefined } : item)));
  }

  async function addAllNewProducts() {
    setIsUpdating(true);
    const targets = rows.filter((row) => row.category === "nouveau" && !row.updated);

    for (const row of targets) {
      await addNewProduct(row.id);
    }

    setIsUpdating(false);
  }

  async function saveReport() {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const { data: profile } = user
      ? await supabase.from("profiles").select("full_name").eq("id", user.id).single<ProfileRow>()
      : { data: null };
    const freshSummary = buildSummary(rows);

    const { data, error } = await supabase
      .from("inventory_reports")
      .insert({
        responsable_id: user?.id ?? null,
        responsable_name: profile?.full_name ?? user?.email ?? "Utilisateur",
        total_produits: freshSummary.total,
        concordants: freshSummary.concordant,
        mis_a_jour: freshSummary.updated,
        nouveaux: freshSummary.nouveau,
        ignores: freshSummary.non_verifie,
        details: rows.map((row) => ({
          category: row.category,
          designation: row.excelProduct?.designation ?? row.dbProduct?.designation,
          reference: row.excelProduct?.reference ?? row.dbProduct?.reference,
          db_quantity: row.dbProduct?.quantite ?? null,
          excel_quantity: row.excelProduct?.quantite ?? null,
          delta: row.delta,
          updated: Boolean(row.updated),
          error: row.error ?? null,
        })),
      })
      .select("id")
      .single<{ id: string }>();

    if (error) {
      setRows((current) => [
        ...current,
        { id: `rapport-${Date.now()}`, category: "major", delta: 0, percentDiff: 0, error: error.message },
      ]);
      return;
    }

    setReportId(data.id);
    setStep(3);
  }

  function markRowError(rowId: string, message: string) {
    setRows((current) => current.map((item) => (item.id === rowId ? { ...item, error: message } : item)));
  }

  return (
    <div className="space-y-6">
      <StepIndicator step={step} />

      {step === 1 ? (
        <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-slate-600">
            Importez le fichier d&apos;inventaire physique. L&apos;application compare les quantités Excel avec Supabase, signale les écarts et permet d&apos;enregistrer les ajustements avec un mouvement &quot;Inventaire physique&quot;.
          </p>
          <label
            onDragOver={(event) => event.preventDefault()}
            onDrop={handleDrop}
            className="flex cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 px-6 py-12 text-center transition hover:border-accent hover:bg-accent/5"
          >
            <UploadCloud className="h-10 w-10 text-accent" />
            <span className="font-heading text-xl font-semibold text-slate-950">Déposez le fichier Excel d&apos;inventaire</span>
            <span className="text-sm text-slate-500">Format accepté : .xlsx</span>
            <input type="file" accept=".xlsx" multiple className="sr-only" onChange={handleBrowse} />
          </label>

          {files.length ? (
            <ul className="grid gap-2 md:grid-cols-2">
              {files.map((file) => (
                <li key={`${file.name}-${file.size}`} className="flex items-center gap-2 rounded-lg bg-slate-100 px-3 py-2 text-sm">
                  <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
                  {file.name}
                </li>
              ))}
            </ul>
          ) : null}

          <button
            type="button"
            onClick={parseAndCompare}
            disabled={!files.length || isParsing}
            className="rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isParsing ? "Comparaison..." : "Comparer avec la base"}
          </button>
        </section>
      ) : null}

      {step === 2 ? (
        <section className="space-y-5">
          <SummaryCards summary={summary} />

          <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap gap-2">
              {[
                ["all", "Tous"],
                ["ecarts", "Écarts uniquement"],
                ["nouveaux", "Nouveaux"],
                ["non_verifies", "Non vérifiés"],
              ].map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key as FilterKey)}
                  className={`rounded-full px-3 py-2 text-sm font-semibold ${filter === key ? "bg-primary text-primary-foreground" : "bg-slate-100 text-slate-600"}`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={updateAllDifferences}
                disabled={isUpdating}
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-60"
              >
                <RefreshCcw className="h-4 w-4" />
                Mettre à jour tous les écarts
              </button>
              <button
                type="button"
                onClick={addAllNewProducts}
                disabled={isUpdating}
                className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground transition hover:bg-accent/90 disabled:opacity-60"
              >
                <PlusCircle className="h-4 w-4" />
                Ajouter les nouveaux
              </button>
              <button
                type="button"
                onClick={saveReport}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Enregistrer le rapport
              </button>
            </div>
          </div>

          <ComparisonTable rows={filteredRows} onUpdate={updateDifference} onAdd={addNewProduct} />
        </section>
      ) : null}

      {step === 3 ? (
        <section className="inventory-report space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="text-sm font-medium text-accent">Rapport enregistré</p>
              <h2 className="font-heading text-2xl font-semibold text-primary">Inventaire physique</h2>
              <p className="text-sm text-slate-500">Identifiant rapport : {reportId}</p>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground print:hidden"
            >
              <Printer className="h-4 w-4" />
              Exporter PDF (impression)
            </button>
          </div>
          <SummaryCards summary={summary} />
          <p className="text-sm text-slate-600 print:hidden">
            Le bouton ouvre la boîte d&apos;impression du navigateur; choisissez &quot;Enregistrer au format PDF&quot;.
          </p>
        </section>
      ) : null}

      <style jsx global>{`
        @media print {
          body > header,
          .print\\:hidden {
            display: none !important;
          }
        }
      `}</style>
    </div>
  );
}

function buildComparison(excelProducts: ParsedProduct[], dbProducts: ProductRow[], locations: LocationRow[]) {
  const locationByName = new Map(locations.map((location) => [normalizeText(location.name), location]));
  const matchedDbIds = new Set<string>();
  const result: CompareRow[] = [];

  excelProducts.forEach((excelProduct, index) => {
    const location = locationByName.get(normalizeText(excelProduct.location_name));
    const match = findMatch(excelProduct, location?.id ?? null, dbProducts, matchedDbIds);
    const id = `excel-${index}-${excelProduct.source_sheet}-${excelProduct.row_number ?? index}`;

    if (!match) {
      result.push({
        id,
        category: "nouveau",
        excelProduct,
        locationId: location?.id ?? null,
        locationName: location?.name ?? excelProduct.location_name,
        delta: excelProduct.quantite,
        percentDiff: 100,
      });
      return;
    }

    matchedDbIds.add(match.id);
    const delta = excelProduct.quantite - Number(match.quantite);
    const percentDiff = Math.abs(delta) / Math.max(Number(match.quantite), 1);
    const category: CompareCategory = delta === 0 ? "concordant" : percentDiff <= 0.2 ? "minor" : "major";

    result.push({
      id,
      category,
      excelProduct,
      dbProduct: match,
      locationId: location?.id ?? match.location_id,
      locationName: getLocationName(match.locations),
      delta,
      percentDiff,
    });
  });

  dbProducts
    .filter((product) => !matchedDbIds.has(product.id))
    .forEach((product) => {
      result.push({
        id: `db-${product.id}`,
        category: "non_verifie",
        dbProduct: product,
        locationId: product.location_id,
        locationName: getLocationName(product.locations),
        delta: 0,
        percentDiff: 0,
      });
    });

  return result;
}

function findMatch(excelProduct: ParsedProduct, locationId: string | null, dbProducts: ProductRow[], matchedDbIds: Set<string>) {
  const designation = normalizeText(excelProduct.designation);
  const reference = normalizeText(excelProduct.reference);

  if (reference) {
    const byReference = dbProducts.find(
      (product) =>
        !matchedDbIds.has(product.id) &&
        normalizeText(product.designation) === designation &&
        normalizeText(product.reference) === reference,
    );
    if (byReference) return byReference;
  }

  if (locationId) {
    const byLocation = dbProducts.find(
      (product) =>
        !matchedDbIds.has(product.id) &&
        normalizeText(product.designation) === designation &&
        product.location_id === locationId,
    );
    if (byLocation) return byLocation;
  }

  let bestMatch: ProductRow | null = null;
  let bestScore = 0;

  dbProducts.forEach((product) => {
    if (matchedDbIds.has(product.id)) return;
    const score = similarity(excelProduct.designation, product.designation);
    if (score > bestScore) {
      bestMatch = product;
      bestScore = score;
    }
  });

  return bestScore >= 0.82 ? bestMatch : null;
}

function buildSummary(rows: CompareRow[]) {
  return {
    total: rows.length,
    concordant: rows.filter((row) => row.category === "concordant").length,
    minor: rows.filter((row) => row.category === "minor").length,
    major: rows.filter((row) => row.category === "major").length,
    nouveau: rows.filter((row) => row.category === "nouveau").length,
    non_verifie: rows.filter((row) => row.category === "non_verifie").length,
    updated: rows.filter((row) => row.updated).length,
  };
}

function getLocationName(locations: ProductRow["locations"]) {
  if (Array.isArray(locations)) return locations[0]?.name ?? null;
  return locations?.name ?? null;
}

function SummaryCards({ summary }: { summary: ReturnType<typeof buildSummary> }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
      <SummaryCard label="Concordants" value={summary.concordant} className="border-emerald-200 bg-emerald-50 text-emerald-800" />
      <SummaryCard label="Écarts mineurs" value={summary.minor} className="border-amber-200 bg-amber-50 text-amber-800" />
      <SummaryCard label="Écarts majeurs" value={summary.major} className="border-red-200 bg-red-50 text-red-800" />
      <SummaryCard label="Nouveaux" value={summary.nouveau} className="border-blue-200 bg-blue-50 text-blue-800" />
      <SummaryCard label="Non vérifiés" value={summary.non_verifie} className="border-slate-200 bg-slate-50 text-slate-700" />
      <SummaryCard label="Mis à jour" value={summary.updated} className="border-primary/20 bg-primary/10 text-primary" />
    </div>
  );
}

function SummaryCard({ label, value, className }: { label: string; value: number; className: string }) {
  return (
    <div className={`rounded-xl border p-4 ${className}`}>
      <p className="text-xs font-semibold uppercase tracking-wide">{label}</p>
      <p className="mt-1 text-2xl font-bold">{value}</p>
    </div>
  );
}

function ComparisonTable({
  rows,
  onUpdate,
  onAdd,
}: {
  rows: CompareRow[];
  onUpdate: (rowId: string) => void;
  onAdd: (rowId: string) => void;
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">Produit</th>
              <th className="px-4 py-3">Lot</th>
              <th className="px-4 py-3">Emplacement</th>
              <th className="px-4 py-3">Qté DB</th>
              <th className="px-4 py-3">Qté Excel</th>
              <th className="px-4 py-3">Delta</th>
              <th className="px-4 py-3">Statut</th>
              <th className="px-4 py-3">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((row) => (
              <tr key={row.id} className="align-top">
                <td className="min-w-72 px-4 py-3 font-medium text-slate-950">{row.excelProduct?.designation ?? row.dbProduct?.designation ?? "Erreur"}</td>
                <td className="px-4 py-3">{row.excelProduct?.reference ?? row.dbProduct?.reference ?? "-"}</td>
                <td className="px-4 py-3">{row.locationName ?? "-"}</td>
                <td className="px-4 py-3">{row.dbProduct?.quantite ?? "-"}</td>
                <td className="px-4 py-3">{row.excelProduct?.quantite ?? "-"}</td>
                <td className="px-4 py-3">{row.delta ? formatDelta(row.delta) : "-"}</td>
                <td className="px-4 py-3">
                  <CategoryBadge row={row} />
                  {row.error ? <p className="mt-1 text-xs text-red-600">{row.error}</p> : null}
                </td>
                <td className="px-4 py-3">
                  {row.category === "minor" || row.category === "major" ? (
                    <button
                      type="button"
                      onClick={() => onUpdate(row.id)}
                      disabled={row.updated}
                      className="rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-60"
                    >
                      {row.updated ? "Mis à jour" : "Mettre à jour"}
                    </button>
                  ) : null}
                  {row.category === "nouveau" ? (
                    <button
                      type="button"
                      onClick={() => onAdd(row.id)}
                      disabled={row.updated}
                      className="rounded-lg bg-accent px-3 py-2 text-xs font-semibold text-accent-foreground disabled:opacity-60"
                    >
                      {row.updated ? "Ajouté" : "Ajouter"}
                    </button>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function CategoryBadge({ row }: { row: CompareRow }) {
  const config = {
    concordant: ["Concordant", "border-emerald-200 bg-emerald-50 text-emerald-700", CheckCircle2],
    minor: ["Écart mineur", "border-amber-200 bg-amber-50 text-amber-700", AlertTriangle],
    major: ["Écart majeur", "border-red-200 bg-red-50 text-red-700", AlertTriangle],
    nouveau: ["Nouveau", "border-blue-200 bg-blue-50 text-blue-700", PlusCircle],
    non_verifie: ["Non vérifié", "border-slate-200 bg-slate-50 text-slate-600", AlertTriangle],
  } as const;
  const [label, className, Icon] = config[row.category];

  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-1 text-xs font-semibold ${className}`}>
      <Icon className="h-3.5 w-3.5" />
      {row.updated ? `${label} traité` : label}
    </span>
  );
}

function formatDelta(delta: number) {
  return `${delta > 0 ? "+" : ""}${delta}`;
}

function StepIndicator({ step }: { step: 1 | 2 | 3 }) {
  return (
    <div className="grid gap-3 md:grid-cols-3">
      {[
        ["1", "Upload"],
        ["2", "Comparaison"],
        ["3", "Rapport"],
      ].map(([number, label], index) => (
        <div key={number} className={`rounded-xl border px-4 py-3 text-sm font-semibold ${step >= index + 1 ? "border-accent bg-accent/10 text-primary" : "border-slate-200 bg-white text-slate-500"}`}>
          {number}. {label}
        </div>
      ))}
    </div>
  );
}
