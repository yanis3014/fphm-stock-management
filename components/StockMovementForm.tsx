"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Minus, Plus, X } from "lucide-react";
import { supabase } from "@/lib/supabase-client";

type MovementType = "entree" | "sortie";

type MovementProduct = {
  id: string;
  designation: string;
  quantite: number;
  seuil_alerte: number | null;
};

type ToastState = {
  tone: "success" | "warning" | "error";
  message: string;
} | null;

const motifs = [
  "TP Parasitologie L2",
  "TP Parasitologie L3",
  "Recherche",
  "Vérification",
  "Commande reçue",
  "Autre",
];

interface StockMovementFormProps {
  product: MovementProduct;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultType?: MovementType;
  onSuccess?: () => void;
}

export function StockMovementForm({
  product,
  open,
  onOpenChange,
  defaultType = "sortie",
  onSuccess,
}: StockMovementFormProps) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDivElement>(null);
  const [movementType, setMovementType] = useState<MovementType>(defaultType);
  const [quantity, setQuantity] = useState("1");
  const [motif, setMotif] = useState(motifs[0]);
  const [notes, setNotes] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState>(null);

  useEffect(() => {
    if (!open) {
      return;
    }

    setMovementType(defaultType);
    setQuantity("1");
    setMotif(motifs[0]);
    setNotes("");
    setConfirmed(false);
    setError(null);

    const firstField = dialogRef.current?.querySelector<HTMLElement>(
      "button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])",
    );
    firstField?.focus();
  }, [defaultType, open]);

  useEffect(() => {
    if (!open) {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onOpenChange(false);
        return;
      }

      if (event.key !== "Tab" || !dialogRef.current) {
        return;
      }

      const focusable = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          "button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex='-1'])",
        ),
      );

      if (focusable.length === 0) {
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onOpenChange, open]);

  const numericQuantity = Number(quantity);
  const safeQuantity = Number.isFinite(numericQuantity)
    ? Math.max(0, Math.floor(numericQuantity))
    : 0;
  const previewQuantity = useMemo(() => {
    if (movementType === "entree") {
      return product.quantite + safeQuantity;
    }

    return Math.max(0, product.quantite - safeQuantity);
  }, [movementType, product.quantite, safeQuantity]);

  const showToast = (nextToast: ToastState) => {
    setToast(nextToast);
    window.setTimeout(() => setToast(null), 5000);
  };

  const submitMovement = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (!confirmed) {
      setError(
        "Veuillez confirmer explicitement le mouvement avant d'enregistrer.",
      );
      return;
    }

    if (!Number.isInteger(numericQuantity) || numericQuantity < 1) {
      setError("La quantité doit être un nombre entier supérieur ou égal à 1.");
      return;
    }

    setIsSubmitting(true);

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        throw new Error(
          "Vous devez être connecté pour enregistrer un mouvement.",
        );
      }

      const { data: latestProduct, error: productError } = await supabase
        .from("products")
        .select("quantite, seuil_alerte")
        .eq("id", product.id)
        .single();

      if (productError || !latestProduct) {
        throw new Error(
          productError?.message ?? "Impossible de lire le stock actuel.",
        );
      }

      const currentStock = Number(latestProduct.quantite);
      const alertThreshold =
        latestProduct.seuil_alerte === null ||
        latestProduct.seuil_alerte === undefined
          ? null
          : Number(latestProduct.seuil_alerte);

      if (movementType === "sortie" && safeQuantity > currentStock) {
        throw new Error("La quantité demandée dépasse le stock disponible.");
      }

      const nextQuantity =
        movementType === "entree"
          ? currentStock + safeQuantity
          : currentStock - safeQuantity;

      const { data: profile } = await supabase
        .from("profiles")
        .select("full_name, email, role")
        .eq("id", user.id)
        .maybeSingle();

      const userName =
        profile?.full_name?.trim() ||
        profile?.email?.trim() ||
        user.email ||
        "Utilisateur";

      const { error: insertError } = await supabase.from("movements").insert({
        product_id: product.id,
        user_id: user.id,
        user_name: userName,
        user_role: profile?.role ?? null, // ← ajouté
        type: movementType,
        quantite: safeQuantity,
        motif,
        notes: notes.trim() || null,
      });

      if (insertError) {
        throw new Error(insertError.message);
      }

      let updateQuery = supabase
        .from("products")
        .update({ quantite: nextQuantity })
        .eq("id", product.id);

      if (movementType === "sortie") {
        updateQuery = updateQuery.gte("quantite", safeQuantity);
      }

      const { error: updateError } = await updateQuery;

      if (updateError) {
        throw new Error(updateError.message);
      }

      showToast({ tone: "success", message: "Stock mis à jour" });

      if (
        movementType === "sortie" &&
        alertThreshold !== null &&
        nextQuantity <= alertThreshold
      ) {
        window.setTimeout(() => {
          showToast({ tone: "warning", message: "Attention : stock faible pour ce produit." });
        }, 250);
      }

      onSuccess?.();
      router.refresh();
      onOpenChange(false);
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Une erreur est survenue.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!open) {
    return <ToastBanner toast={toast} onDismiss={() => setToast(null)} />;
  }

  return (
    <>
      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
      <div
        className="fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-sm"
        aria-hidden="true"
        onClick={() => onOpenChange(false)}
      />
      <div className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center">
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="stock-movement-title"
          className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-t-2xl border border-slate-200 bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6"
        >
          <div className="mb-5 flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-slate-500">
                Mouvement de stock
              </p>
              <h2
                id="stock-movement-title"
                className="font-heading text-2xl font-semibold text-slate-900"
              >
                {product.designation}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="rounded-full p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
              aria-label="Fermer la fenêtre"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <form className="space-y-5" onSubmit={submitMovement}>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setMovementType("sortie");
                  setConfirmed(false);
                }}
                aria-pressed={movementType === "sortie"}
                className={`btn-reset flex min-h-20 flex-col items-center justify-center gap-2 rounded-xl border-2 px-4 py-3 text-base font-semibold transition ${
                  movementType === "sortie"
                    ? "border-primary bg-secondary text-primary"
                    : "border-border bg-white text-foreground hover:bg-muted"
                }`}
              >
                <ArrowDown className="h-6 w-6" aria-hidden="true" />
                Sortie
              </button>
              <button
                type="button"
                onClick={() => {
                  setMovementType("entree");
                  setConfirmed(false);
                }}
                aria-pressed={movementType === "entree"}
                className={`btn-reset flex min-h-20 flex-col items-center justify-center gap-2 rounded-xl border-2 px-4 py-3 text-base font-semibold transition ${
                  movementType === "entree"
                    ? "border-primary bg-secondary text-primary"
                    : "border-border bg-white text-foreground hover:bg-muted"
                }`}
              >
                <ArrowUp className="h-6 w-6" aria-hidden="true" />
                Entrée
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <label
                  className="text-sm font-medium text-slate-700"
                  htmlFor="movement-quantity"
                >
                  Quantité
                </label>
                <div className="flex items-stretch gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setQuantity(String(Math.max(1, safeQuantity - 1)));
                      setConfirmed(false);
                    }}
                    className="btn-reset flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-input bg-white hover:bg-muted"
                    aria-label="Diminuer la quantité"
                  >
                    <Minus className="h-5 w-5" aria-hidden="true" />
                  </button>
                  <input
                    id="movement-quantity"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={movementType === "sortie" ? product.quantite : undefined}
                    value={quantity}
                    onChange={(event) => {
                      setQuantity(event.target.value);
                      setConfirmed(false);
                    }}
                    className="w-full min-w-0 text-center text-lg font-semibold"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const next = safeQuantity + 1;
                      setQuantity(
                        String(
                          movementType === "sortie"
                            ? Math.min(next, Math.max(1, product.quantite))
                            : next,
                        ),
                      );
                      setConfirmed(false);
                    }}
                    className="btn-reset flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-input bg-white hover:bg-muted"
                    aria-label="Augmenter la quantité"
                  >
                    <Plus className="h-5 w-5" aria-hidden="true" />
                  </button>
                </div>
              </div>
              <div className="space-y-2">
                <label
                  className="text-sm font-medium text-slate-700"
                  htmlFor="movement-motif"
                >
                  Motif
                </label>
                <select
                  id="movement-motif"
                  value={motif}
                  onChange={(event) => setMotif(event.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-slate-900 outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/20"
                >
                  {motifs.map((motifOption) => (
                    <option key={motifOption} value={motifOption}>
                      {motifOption}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <label
                className="text-sm font-medium text-slate-700"
                htmlFor="movement-notes"
              >
                Notes
              </label>
              <textarea
                id="movement-notes"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                rows={3}
                placeholder="Notes facultatives"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-slate-900 outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/20"
              />
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
              <div className="flex items-center justify-between gap-4">
                <span className="text-slate-500">Quantité actuelle</span>
                <span className="font-semibold text-slate-900">
                  {product.quantite}
                </span>
              </div>
              <div className="mt-2 flex items-center justify-between gap-4">
                <span className="text-slate-500">Après mouvement</span>
                <span
                  className={
                    previewQuantity <= (product.seuil_alerte ?? -1)
                      ? "font-semibold text-amber-700"
                      : "font-semibold text-slate-900"
                  }
                >
                  {previewQuantity}
                </span>
              </div>
            </div>

            <label className="flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(event) => setConfirmed(event.target.checked)}
                className="mt-1 h-4 w-4 rounded border-amber-300"
              />
              <span>
                Je confirme le mouvement{" "}
                {movementType === "entree" ? "d'entrée" : "de sortie"} de{" "}
                <strong>{safeQuantity || 0}</strong> unité(s) pour{" "}
                <strong>{product.designation}</strong>.
              </span>
            </label>

            {error ? (
              <p role="alert" className="alert alert-error">
                {error}
              </p>
            ) : null}

            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                className="btn btn-secondary"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                aria-busy={isSubmitting}
                className="btn btn-primary"
              >
                {isSubmitting
                  ? "Enregistrement..."
                  : "Enregistrer le mouvement"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </>
  );
}

function ToastBanner({
  toast,
  onDismiss,
}: {
  toast: ToastState;
  onDismiss: () => void;
}) {
  if (!toast) {
    return null;
  }

  const toneClass =
    toast.tone === "success"
      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
      : toast.tone === "warning"
        ? "border-amber-200 bg-amber-50 text-amber-800"
        : "border-red-200 bg-red-50 text-red-800";

  return (
    <div
      role={toast.tone === "error" ? "alert" : "status"}
      aria-live={toast.tone === "error" ? "assertive" : "polite"}
      className={`fixed inset-x-4 top-4 z-[60] flex items-center gap-3 rounded-xl border px-4 py-3 text-sm font-medium shadow-lg sm:left-auto sm:max-w-sm ${toneClass}`}
    >
      <span>{toast.message}</span>
      <button
        type="button"
        onClick={onDismiss}
        className="ml-auto rounded p-1 hover:bg-white/60"
        aria-label="Masquer le message"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
