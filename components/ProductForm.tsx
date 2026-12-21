"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase-client";
import type { LocationRow, ProductWithLocation } from "@/types";

interface ProductFormProps {
  locations: LocationRow[];
  product?: ProductWithLocation;
}

const pictogrammes = [
  "CMR",
  "Inflammable",
  "Corrosif",
  "Toxique",
  "Explosif",
  "Comburant",
  "Irritant",
  "Gaz sous pression",
  "Danger environnement",
];

function canonicalProductUrl(productId: string) {
  const configuredUrl = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "");
  const origin = configuredUrl || window.location.origin;
  return `${origin}/products/${productId}`;
}

function numberFromForm(value: FormDataEntryValue | null, fallback = 0) {
  if (typeof value !== "string" || value.trim() === "") {
    return fallback;
  }

  const numberValue = Number(value);
  return Number.isFinite(numberValue) ? numberValue : fallback;
}

export function ProductForm({ locations, product }: ProductFormProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isEditMode = Boolean(product);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    const formData = new FormData(event.currentTarget);
    const id = product?.id ?? crypto.randomUUID();
    const usageType = ["enseignement", "recherche"].filter((usage) =>
      formData.getAll("usage_type").includes(usage),
    );

    const payload = {
      designation: String(formData.get("designation") ?? "").trim(),
      reference: String(formData.get("reference") ?? "").trim() || null,
      marque: String(formData.get("marque") ?? "").trim() || null,
      conditionnement:
        String(formData.get("conditionnement") ?? "").trim() || null,
      quantite: numberFromForm(formData.get("quantite")),
      unite: String(formData.get("unite") ?? "").trim() || null,
      seuil_alerte: numberFromForm(formData.get("seuil_alerte"), 1),
      date_peremption: String(formData.get("date_peremption") ?? "") || null,
      location_id: String(formData.get("location_id") ?? "") || null,
      usage_type: usageType,
      manipulation: String(formData.get("manipulation") ?? "").trim() || null,
      pictogramme: String(formData.get("pictogramme") ?? "") || null,
      notes: String(formData.get("notes") ?? "").trim() || null,
    };

    if (!payload.designation) {
      setError("La désignation est obligatoire.");
      setIsSubmitting(false);
      return;
    }

    if (isEditMode) {
      const { error: updateError } = await supabase
        .from("products")
        .update(payload)
        .eq("id", id);

      if (updateError) {
        setError(updateError.message);
        setIsSubmitting(false);
        return;
      }
    } else {
      const { error: insertError } = await supabase
        .from("products")
        .insert({ ...payload, id, qr_code_url: canonicalProductUrl(id) });

      if (insertError) {
        setError(insertError.message);
        setIsSubmitting(false);
        return;
      }
    }

    router.push(`/products/${id}`);
    router.refresh();
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="card space-y-6"
    >
      <p className="text-sm text-muted-foreground">
        Les champs marqués d&apos;une étoile (*) sont obligatoires.
      </p>

      {error ? (
        <p role="alert" className="alert alert-error">
          {error}
        </p>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2">
        <label className="space-y-1 text-sm font-medium text-slate-700">
          Désignation *
          <input
            name="designation"
            required
            defaultValue={product?.designation ?? ""}
            className="w-full rounded-md border border-slate-300 px-3 py-2 font-normal"
          />
        </label>

        <label className="space-y-1 text-sm font-medium text-slate-700">
          Référence / lot
          <input
            name="reference"
            defaultValue={product?.reference ?? ""}
            className="w-full rounded-md border border-slate-300 px-3 py-2 font-normal"
          />
        </label>

        <label className="space-y-1 text-sm font-medium text-slate-700">
          Marque
          <input
            name="marque"
            defaultValue={product?.marque ?? ""}
            className="w-full rounded-md border border-slate-300 px-3 py-2 font-normal"
          />
        </label>

        <label className="space-y-1 text-sm font-medium text-slate-700">
          Conditionnement
          <input
            name="conditionnement"
            defaultValue={product?.conditionnement ?? ""}
            className="w-full rounded-md border border-slate-300 px-3 py-2 font-normal"
          />
        </label>

        <label className="space-y-1 text-sm font-medium text-slate-700">
          {isEditMode ? "Quantité" : "Quantité initiale"}
          <input
            name="quantite"
            type="number"
            step="0.01"
            min="0"
            defaultValue={product ? Number(product.quantite) : 0}
            className="w-full rounded-md border border-slate-300 px-3 py-2 font-normal"
          />
        </label>

        <label className="space-y-1 text-sm font-medium text-slate-700">
          Unité
          <input
            name="unite"
            placeholder="boîtes, flacons, mL..."
            defaultValue={product?.unite ?? ""}
            className="w-full rounded-md border border-slate-300 px-3 py-2 font-normal"
          />
        </label>

        <label className="space-y-1 text-sm font-medium text-slate-700">
          Seuil d&apos;alerte
          <input
            name="seuil_alerte"
            type="number"
            step="0.01"
            min="0"
            defaultValue={product ? Number(product.seuil_alerte ?? 1) : 1}
            className="w-full rounded-md border border-slate-300 px-3 py-2 font-normal"
          />
        </label>

        <label className="space-y-1 text-sm font-medium text-slate-700">
          Date péremption
          <input
            name="date_peremption"
            type="date"
            defaultValue={product?.date_peremption ?? ""}
            className="w-full rounded-md border border-slate-300 px-3 py-2 font-normal"
          />
        </label>

        <label className="space-y-1 text-sm font-medium text-slate-700">
          Emplacement
          <select
            name="location_id"
            defaultValue={product?.location_id ?? ""}
            className="w-full rounded-md border border-slate-300 px-3 py-2 font-normal"
          >
            <option value="">Sans emplacement</option>
            {locations.map((location) => (
              <option key={location.id} value={location.id}>
                {location.name}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1 text-sm font-medium text-slate-700">
          Pictogramme danger
          <select
            name="pictogramme"
            defaultValue={product?.pictogramme ?? ""}
            className="w-full rounded-md border border-slate-300 px-3 py-2 font-normal"
          >
            <option value="">Aucun</option>
            {pictogrammes.map((pictogramme) => (
              <option key={pictogramme} value={pictogramme}>
                {pictogramme}
              </option>
            ))}
          </select>
        </label>
      </div>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium text-slate-700">Usage</legend>
        <div className="flex flex-wrap gap-4 text-sm text-slate-700">
          <label className="inline-flex items-center gap-2">
            <input
              type="checkbox"
              name="usage_type"
              value="enseignement"
              defaultChecked={product?.usage_type?.includes("enseignement")}
              className="rounded border-slate-300"
            />
            Enseignement
          </label>
          <label className="inline-flex items-center gap-2">
            <input
              type="checkbox"
              name="usage_type"
              value="recherche"
              defaultChecked={product?.usage_type?.includes("recherche")}
              className="rounded border-slate-300"
            />
            Recherche
          </label>
        </div>
      </fieldset>

      <label className="block space-y-1 text-sm font-medium text-slate-700">
        Manipulation
        <textarea
          name="manipulation"
          rows={3}
          defaultValue={product?.manipulation ?? ""}
          className="w-full rounded-md border border-slate-300 px-3 py-2 font-normal"
        />
      </label>

      <label className="block space-y-1 text-sm font-medium text-slate-700">
        Notes
        <textarea
          name="notes"
          rows={3}
          defaultValue={product?.notes ?? ""}
          className="w-full rounded-md border border-slate-300 px-3 py-2 font-normal"
        />
      </label>

      <button
        type="submit"
        disabled={isSubmitting}
        aria-busy={isSubmitting}
        className="btn btn-primary btn-lg"
      >
        {isSubmitting
          ? isEditMode
            ? "Enregistrement..."
            : "Création..."
          : isEditMode
            ? "Enregistrer les modifications"
            : "Créer le produit"}
      </button>
    </form>
  );
}
