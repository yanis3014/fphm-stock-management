"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/lib/supabase-client";
import type { Profile } from "@/types";

interface ProductMovementActionsProps {
  productId: string;
  currentQuantity: number;
  unit: string | null;
  profile: Profile | null;
}

type MovementType = "entree" | "sortie";

export function ProductMovementActions({ productId, currentQuantity, unit, profile }: ProductMovementActionsProps) {
  const router = useRouter();
  const [movementType, setMovementType] = useState<MovementType | null>(null);
  const [quantity, setQuantity] = useState("");
  const [motif, setMotif] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function closeDialog() {
    setMovementType(null);
    setQuantity("");
    setMotif("");
    setError(null);
  }

  async function submitMovement(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!movementType) {
      return;
    }

    const movementQuantity = Number(quantity);

    if (!Number.isFinite(movementQuantity) || movementQuantity <= 0) {
      setError("La quantité doit être supérieure à 0.");
      return;
    }

    const nextQuantity = movementType === "entree" ? currentQuantity + movementQuantity : currentQuantity - movementQuantity;

    if (nextQuantity < 0) {
      setError("La sortie dépasse la quantité disponible.");
      return;
    }

    setIsSubmitting(true);
    setError(null);

    const {
      data: { user },
    } = await supabase.auth.getUser();

    const { error: updateError } = await supabase
      .from("products")
      .update({ quantite: nextQuantity })
      .eq("id", productId);

    if (updateError) {
      setError(updateError.message);
      setIsSubmitting(false);
      return;
    }

    const { error: insertError } = await supabase.from("movements").insert({
      product_id: productId,
      user_id: user?.id ?? profile?.id ?? null,
      user_name: profile?.full_name ?? user?.email ?? "Utilisateur",
      type: movementType,
      quantite: movementQuantity,
      motif: motif.trim() || null,
    });

    if (insertError) {
      await supabase.from("products").update({ quantite: currentQuantity }).eq("id", productId);
      setError(`${insertError.message}. La quantité a été restaurée.`);
      setIsSubmitting(false);
      return;
    }

    closeDialog();
    setIsSubmitting(false);
    router.refresh();
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-3">
        <Button type="button" onClick={() => setMovementType("sortie")} className="bg-primary text-white hover:bg-primary/90">
          <ArrowDown className="h-4 w-4" />
          Sortie stock
        </Button>
        <Button type="button" onClick={() => setMovementType("entree")} className="bg-accent text-white hover:bg-accent/90">
          <ArrowUp className="h-4 w-4" />
          Entrée stock
        </Button>
      </div>

      {movementType ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 px-4">
          <form onSubmit={submitMovement} className="w-full max-w-md space-y-4 rounded-xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="font-heading text-xl font-semibold text-slate-900">
                {movementType === "entree" ? "Entrée stock" : "Sortie stock"}
              </h2>
              <button type="button" onClick={closeDialog} className="rounded-md p-1 text-slate-500 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>

            {error ? <div className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div> : null}

            <p className="text-sm text-slate-600">
              Quantité actuelle : {currentQuantity.toLocaleString("fr-FR")} {unit ?? ""}
            </p>

            <label className="block space-y-1 text-sm font-medium text-slate-700">
              Quantité
              <input
                value={quantity}
                onChange={(event) => setQuantity(event.target.value)}
                type="number"
                min="0.01"
                step="0.01"
                required
                className="w-full rounded-md border border-slate-300 px-3 py-2 font-normal"
              />
            </label>

            <label className="block space-y-1 text-sm font-medium text-slate-700">
              Motif
              <textarea
                value={motif}
                onChange={(event) => setMotif(event.target.value)}
                rows={3}
                className="w-full rounded-md border border-slate-300 px-3 py-2 font-normal"
              />
            </label>

            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={closeDialog}>
                Annuler
              </Button>
              <Button type="submit" disabled={isSubmitting} className="bg-primary text-white hover:bg-primary/90">
                {isSubmitting ? "Enregistrement..." : "Enregistrer"}
              </Button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
