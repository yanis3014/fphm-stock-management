import { PRODUCT_STATUS_CLASSES, PRODUCT_STATUS_LABELS, type ProductStatus } from "@/lib/products/status";
import { cn } from "@/lib/utils";

interface ProductStatusBadgeProps {
  status: ProductStatus;
}

export function ProductStatusBadge({ status }: ProductStatusBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset",
        PRODUCT_STATUS_CLASSES[status],
      )}
    >
      {PRODUCT_STATUS_LABELS[status]}
    </span>
  );
}
