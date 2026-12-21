"use client";

import { useRef, useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { StockMovementForm } from "@/components/StockMovementForm";

type MovementType = "entree" | "sortie";

type ProductStockActionsProps = {
  product: {
    id: string;
    designation: string;
    quantite: number;
    seuil_alerte: number | null;
  };
};

export function ProductStockActions({ product }: ProductStockActionsProps) {
  const [open, setOpen] = useState(false);
  const [defaultType, setDefaultType] = useState<MovementType>("sortie");
  const lastTrigger = useRef<HTMLButtonElement | null>(null);

  const openForm = (type: MovementType, trigger: HTMLButtonElement) => {
    lastTrigger.current = trigger;
    setDefaultType(type);
    setOpen(true);
  };

  // Rend le focus au bouton qui a ouvert la fenêtre, pour ne pas perdre le lecteur d'écran ou le clavier.
  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) {
      window.setTimeout(() => lastTrigger.current?.focus(), 0);
    }
  };

  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={(event) => openForm("entree", event.currentTarget)}
          className="btn btn-primary btn-lg"
        >
          <ArrowUp className="h-6 w-6" aria-hidden="true" />
          Entrée
          <span className="sr-only"> de stock</span>
        </button>
        <button
          type="button"
          onClick={(event) => openForm("sortie", event.currentTarget)}
          className="btn btn-lg border-2 border-primary bg-white text-primary hover:bg-secondary"
        >
          <ArrowDown className="h-6 w-6" aria-hidden="true" />
          Sortie
          <span className="sr-only"> de stock</span>
        </button>
      </div>

      <StockMovementForm
        product={product}
        open={open}
        onOpenChange={handleOpenChange}
        defaultType={defaultType}
      />
    </>
  );
}
