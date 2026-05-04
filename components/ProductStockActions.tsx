"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { StockMovementForm } from "@/components/StockMovementForm";
import { useMediaQuery } from "@/lib/useMediaQuery";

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
  const isMobile = useMediaQuery("(max-width: 768px)");
  const [open, setOpen] = useState(false);
  const [defaultType, setDefaultType] = useState<MovementType>("sortie");

  const openForm = (type: MovementType) => {
    setDefaultType(type);
    setOpen(true);
  };

  return (
    <>
      <div className="flex flex-col gap-3 sm:flex-row">
        <button
          type="button"
          onClick={() => openForm("sortie")}
          className={`inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 font-semibold text-white shadow-sm transition hover:bg-red-700 ${
            isMobile ? "min-h-24 flex-col px-5 py-4 text-lg" : "px-5 py-3 text-sm"
          }`}
        >
          <ArrowDown className={isMobile ? "h-6 w-6" : "h-4 w-4"} />
          📤 Sortie
        </button>
        <button
          type="button"
          onClick={() => openForm("entree")}
          className={`inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 font-semibold text-white shadow-sm transition hover:bg-emerald-700 ${
            isMobile ? "min-h-24 flex-col px-5 py-4 text-lg" : "px-5 py-3 text-sm"
          }`}
        >
          <ArrowUp className={isMobile ? "h-6 w-6" : "h-4 w-4"} />
          📥 Entrée
        </button>
      </div>

      <StockMovementForm
        product={product}
        open={open}
        onOpenChange={setOpen}
        defaultType={defaultType}
      />
    </>
  );
}
