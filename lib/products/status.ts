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
  ok: "En stock",
};

export const PRODUCT_STATUS_LABELS = productStatusLabels;

export const PRODUCT_STATUS_CLASSES: Record<ProductStatus, string> = {
  expired: "bg-red-100 text-red-900 ring-red-300",
  out: "bg-red-100 text-red-900 ring-red-300",
  low: "bg-amber-100 text-amber-950 ring-amber-400",
  ok: "bg-emerald-100 text-emerald-900 ring-emerald-300",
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

/** Nombre de jours entre deux dates ISO (négatif si la date cible est passée). */
export function daysUntil(targetIso: string, fromIso: string = getTodayIso()) {
  const from = new Date(`${fromIso}T00:00:00Z`).getTime();
  const target = new Date(`${targetIso}T00:00:00Z`).getTime();
  return Math.round((target - from) / 86_400_000);
}

/** Phrase lisible : "Périmé depuis 4 jours", "Expire dans 12 jours"… */
export function describeExpiry(dateIso: string | null, fromIso: string = getTodayIso()) {
  if (!dateIso) {
    return null;
  }

  const days = daysUntil(dateIso, fromIso);
  const unit = (count: number) => (count > 1 ? "jours" : "jour");

  if (days < 0) {
    return `Périmé depuis ${Math.abs(days)} ${unit(Math.abs(days))}`;
  }

  if (days === 0) {
    return "Expire aujourd'hui";
  }

  return `Expire dans ${days} ${unit(days)}`;
}
