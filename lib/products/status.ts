export type ProductStatus = "expired" | "out" | "low" | "ok";

export type ProductStatusInput = {
  quantite: number | string | null;
  seuil_alerte: number | string | null;
  date_peremption: string | null;
};

export const productStatusLabels: Record<ProductStatus, string> = {
  expired: "Périmé",
  out: "Rupture",
  low: "Stock faible",
  ok: "OK",
};

export const PRODUCT_STATUS_LABELS = productStatusLabels;

export const PRODUCT_STATUS_CLASSES: Record<ProductStatus, string> = {
  expired: "bg-red-100 text-red-700 ring-red-200",
  out: "bg-red-100 text-red-700 ring-red-200",
  low: "bg-orange-100 text-orange-700 ring-orange-200",
  ok: "bg-emerald-100 text-emerald-700 ring-emerald-200",
};

export function toNumber(value: number | string | null | undefined, fallback = 0) {
  if (value === null || value === undefined || value === "") {
    return fallback;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function getTodayIso() {
  return new Date().toISOString().slice(0, 10);
}

export function addDaysIso(dateIso: string, days: number) {
  const date = new Date(`${dateIso}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function normalizeTodayIso(today: Date | string) {
  return typeof today === "string" ? today : today.toISOString().slice(0, 10);
}

export function getProductStatus(product: ProductStatusInput, today: Date | string = getTodayIso()): ProductStatus {
  const quantity = toNumber(product.quantite);
  const alertThreshold = toNumber(product.seuil_alerte, 1);
  const todayIso = normalizeTodayIso(today);

  if (product.date_peremption && product.date_peremption < todayIso) {
    return "expired";
  }

  if (quantity <= 0) {
    return "out";
  }

  if (quantity > 0 && quantity <= alertThreshold) {
    return "low";
  }

  return "ok";
}

export function isExpiringSoon(product: ProductStatusInput, todayIso: string, limitIso: string) {
  return Boolean(
    product.date_peremption &&
      product.date_peremption >= todayIso &&
      product.date_peremption < limitIso,
  );
}
