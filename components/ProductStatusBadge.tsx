import { CalendarX2, Check, PackageX, TriangleAlert } from "lucide-react";
import {
  PRODUCT_STATUS_LABELS,
  type ProductStatus,
} from "@/lib/products/status";
import { cn } from "@/lib/utils";

interface ProductStatusBadgeProps {
  status: ProductStatus;
  /** Remplace le libellé par défaut, par exemple "Expire dans 12 jours". */
  label?: string;
  className?: string;
}

const statusStyles: Record<ProductStatus, string> = {
  expired: "bg-red-100 text-red-900 ring-red-300",
  out: "bg-red-100 text-red-900 ring-red-300",
  low: "bg-amber-100 text-amber-950 ring-amber-400",
  ok: "bg-emerald-100 text-emerald-900 ring-emerald-300",
};

const statusIcons = {
  expired: CalendarX2,
  out: PackageX,
  low: TriangleAlert,
  ok: Check,
} as const;

/**
 * Le statut est toujours donné par un mot ET une icône, jamais par la couleur seule.
 */
export function ProductStatusBadge({
  status,
  label,
  className,
}: ProductStatusBadgeProps) {
  const Icon = statusIcons[status];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-sm font-semibold ring-1 ring-inset",
        statusStyles[status],
        className,
      )}
    >
      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      {label ?? PRODUCT_STATUS_LABELS[status]}
    </span>
  );
}
