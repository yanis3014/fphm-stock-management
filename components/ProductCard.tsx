import { format } from "date-fns";
import type { Product } from "@/types";

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  return (
    <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <h3 className="font-heading text-lg font-semibold text-slate-900">{product.name}</h3>
      <p className="mt-1 text-sm text-slate-500">Lot #{product.batchNumber}</p>
      <div className="mt-4 grid grid-cols-2 gap-4 text-sm">
        <div>
          <p className="text-slate-500">Quantite</p>
          <p className="font-medium text-slate-900">{product.quantity} {product.unit}</p>
        </div>
        <div>
          <p className="text-slate-500">Expiration</p>
          <p className="font-medium text-slate-900">{format(new Date(product.expirationDate), "dd/MM/yyyy")}</p>
        </div>
      </div>
    </article>
  );
}
