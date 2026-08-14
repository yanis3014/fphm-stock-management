import Link from "next/link";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Boxes,
  CalendarClock,
  MapPin,
  PackageCheck,
} from "lucide-react";
import { ProductStatusBadge } from "@/components/ProductStatusBadge";
import {
  addDaysIso,
  getProductStatus,
  getTodayIso,
  isExpiringSoon,
  productStatusLabels,
  toNumber,
  type ProductStatus,
} from "@/lib/products/status";
import { createServerComponentClient } from "@/lib/supabase";
import { cn } from "@/lib/utils";

type ProductRow = {
  id: string;
  designation: string;
  quantite: number | string | null;
  unite: string | null;
  seuil_alerte: number | string | null;
  date_peremption: string | null;
  location_id: string | null;
};

type LocationRow = {
  id: string;
  name: string;
  type: string | null;
};

type MovementRow = {
  id: string;
  user_name: string | null;
  user_role: string | null; // ← ajouté
  type: "entree" | "sortie" | string;
  quantite: number | string | null;
  created_at: string;
  products: { designation: string } | { designation: string }[] | null;
};

const dateFormatter = new Intl.DateTimeFormat("fr-FR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

function formatDate(dateIso: string | null) {
  if (!dateIso) {
    return "Non renseignée";
  }

  return dateFormatter.format(new Date(`${dateIso}T00:00:00`));
}

function formatDateTime(dateIso: string) {
  return format(new Date(dateIso), "dd MMM yyyy à HH:mm", { locale: fr });
}

function movementLabel(type: string) {
  return type === "entree" ? "Entrée" : "Sortie";
}

function movementTone(type: string) {
  return type === "entree"
    ? "bg-emerald-50 text-emerald-700"
    : "bg-red-50 text-red-700";
}

function getMovementProductName(products: MovementRow["products"]) {
  if (Array.isArray(products)) {
    return products[0]?.designation ?? "Produit supprimé";
  }

  return products?.designation ?? "Produit supprimé";
}

function quantityLabel(product: ProductRow) {
  const unit = product.unite ? ` ${product.unite}` : "";
  return `${toNumber(product.quantite)}${unit}`;
}

function alertReason(
  product: ProductRow,
  status: ProductStatus,
  bucket: "expired" | "soon" | "stock",
) {
  if (bucket === "soon") {
    return `Péremption le ${formatDate(product.date_peremption)}`;
  }

  return productStatusLabels[status];
}

export default async function DashboardPage() {
  const supabase = createServerComponentClient();
  const todayIso = getTodayIso();
  const inThirtyDaysIso = addDaysIso(todayIso, 30);

  const [productsResult, locationsResult, movementsResult] = await Promise.all([
    supabase
      .from("products")
      .select(
        "id, designation, quantite, unite, seuil_alerte, date_peremption, location_id",
      ),
    supabase.from("locations").select("id, name, type").order("name"),
    supabase
      .from("movements")
      .select(
        "id, user_name, user_role, type, quantite, created_at, products(designation)",
      )
      .order("created_at", { ascending: false })
      .limit(10),
  ]);

  if (productsResult.error) {
    throw new Error(productsResult.error.message);
  }

  if (locationsResult.error) {
    throw new Error(locationsResult.error.message);
  }

  if (movementsResult.error) {
    throw new Error(movementsResult.error.message);
  }

  const products = (productsResult.data ?? []) as ProductRow[];
  const locations = (locationsResult.data ?? []) as LocationRow[];
  const movements = (movementsResult.data ?? []) as unknown as MovementRow[];

  const productsWithStatus = products.map((product) => ({
    ...product,
    status: getProductStatus(product, todayIso),
    expiringSoon: isExpiringSoon(product, todayIso, inThirtyDaysIso),
  }));

  const stats = [
    {
      label: "Produits en stock",
      value: productsWithStatus.filter(
        (product) => toNumber(product.quantite) > 0,
      ).length,
      icon: PackageCheck,
      tone: "bg-emerald-50 text-emerald-700 ring-emerald-100",
    },
    {
      label: "Rupture",
      value: productsWithStatus.filter(
        (product) => toNumber(product.quantite) <= 0,
      ).length,
      icon: Boxes,
      tone: "bg-red-50 text-red-700 ring-red-100",
    },
    {
      label: "Sous seuil d'alerte",
      value: productsWithStatus.filter((product) => product.status === "low")
        .length,
      icon: AlertTriangle,
      tone: "bg-orange-50 text-orange-700 ring-orange-100",
    },
    {
      label: "Périmant dans 30j",
      value: productsWithStatus.filter((product) => product.expiringSoon)
        .length,
      icon: CalendarClock,
      tone: "bg-sky-50 text-sky-700 ring-sky-100",
    },
  ];

  const expiredAlerts = productsWithStatus.filter(
    (product) => product.status === "expired",
  );
  const soonAlerts = productsWithStatus.filter(
    (product) => product.status !== "expired" && product.expiringSoon,
  );
  const stockAlerts = productsWithStatus.filter(
    (product) =>
      product.status !== "expired" &&
      !product.expiringSoon &&
      (product.status === "out" || product.status === "low"),
  );

  const alertSections = [
    {
      title: "Périmés",
      bucket: "expired" as const,
      products: expiredAlerts,
      className: "border-red-200 bg-red-50",
      titleClassName: "text-red-800",
    },
    {
      title: "Expire < 30j",
      bucket: "soon" as const,
      products: soonAlerts,
      className: "border-orange-200 bg-orange-50",
      titleClassName: "text-orange-800",
    },
    {
      title: "Rupture ou sous seuil",
      bucket: "stock" as const,
      products: stockAlerts,
      className: "border-amber-200 bg-amber-50",
      titleClassName: "text-amber-800",
    },
  ];

  const productCountByLocation = new Map<string, number>();
  const alertCountByLocation = new Map<string, number>();

  productsWithStatus.forEach((product) => {
    if (!product.location_id) {
      return;
    }

    productCountByLocation.set(
      product.location_id,
      (productCountByLocation.get(product.location_id) ?? 0) + 1,
    );

    if (product.status !== "ok" || product.expiringSoon) {
      alertCountByLocation.set(
        product.location_id,
        (alertCountByLocation.get(product.location_id) ?? 0) + 1,
      );
    }
  });

  return (
    <main className="mx-auto max-w-7xl space-y-8 px-4 py-6 sm:px-6 lg:px-8">
      <div className="space-y-2">
        <p className="text-sm font-medium uppercase tracking-wide text-accent">
          Pilotage du stock
        </p>
        <h1 className="font-heading text-3xl font-semibold text-primary">
          Dashboard
        </h1>
        <p className="max-w-2xl text-sm text-slate-600">
          Vue priorisée des niveaux de stock, péremptions et mouvements récents
          du laboratoire.
        </p>
      </div>

      <section
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
        aria-label="Indicateurs principaux"
      >
        {stats.map(({ label, value, icon: Icon, tone }) => (
          <article
            key={label}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-slate-500">{label}</p>
                <p className="mt-3 text-3xl font-semibold text-slate-950">
                  {value}
                </p>
              </div>
              <span className={cn("rounded-xl p-3 ring-1", tone)}>
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
            </div>
          </article>
        ))}
      </section>

      <section className="space-y-4" aria-labelledby="alertes-prioritaires">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2
              id="alertes-prioritaires"
              className="font-heading text-2xl font-semibold text-primary"
            >
              Alertes prioritaires
            </h2>
            <p className="text-sm text-slate-600">
              Les produits sont classés par urgence sans doublon.
            </p>
          </div>
        </div>
        <div className="grid gap-4 lg:grid-cols-3">
          {alertSections.map((section) => (
            <article
              key={section.title}
              className={cn("rounded-2xl border p-4", section.className)}
            >
              <div className="flex items-center justify-between gap-3">
                <h3
                  className={cn(
                    "font-heading text-lg font-semibold",
                    section.titleClassName,
                  )}
                >
                  {section.title}
                </h3>
                <span className="rounded-full bg-white/80 px-2.5 py-1 text-xs font-semibold text-slate-700">
                  {section.products.length}
                </span>
              </div>
              <div className="mt-4 space-y-3">
                {section.products.length > 0 ? (
                  section.products.slice(0, 6).map((product) => (
                    <Link
                      key={product.id}
                      href={`/products/${product.id}`}
                      className="block rounded-xl border border-white/70 bg-white/85 p-4 shadow-sm transition hover:-translate-y-0.5 hover:bg-white hover:shadow-md"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-medium text-slate-950">
                            {product.designation}
                          </p>
                          <p className="mt-1 text-sm text-slate-600">
                            {quantityLabel(product)} ·{" "}
                            {alertReason(
                              product,
                              product.status,
                              section.bucket,
                            )}
                          </p>
                        </div>
                        <ProductStatusBadge status={product.status} />
                      </div>
                    </Link>
                  ))
                ) : (
                  <p className="rounded-xl border border-white/70 bg-white/70 p-4 text-sm text-slate-600">
                    Aucune alerte dans cette catégorie.
                  </p>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-heading text-2xl font-semibold text-primary">
                Mouvements récents
              </h2>
              <p className="text-sm text-slate-600">
                Les 10 dernières entrées et sorties enregistrées.
              </p>
            </div>
          </div>
          <div className="mt-5 overflow-hidden rounded-xl border border-slate-200">
            <div className="hidden grid-cols-[1.5fr_0.8fr_0.7fr_1fr_1fr] bg-slate-50 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500 md:grid">
              <span>Produit</span>
              <span>Type</span>
              <span>Quantité</span>
              <span>Utilisateur</span>
              <span>Date</span>
            </div>
            <div className="divide-y divide-slate-200">
              {movements.length > 0 ? (
                movements.map((movement) => {
                  const isEntry = movement.type === "entree";

                  return (
                    <div
                      key={movement.id}
                      className="grid gap-3 p-4 text-sm md:grid-cols-[1.5fr_0.8fr_0.7fr_1fr_1fr] md:items-center"
                    >
                      <div>
                        <p className="font-medium text-slate-950">
                          {getMovementProductName(movement.products)}
                        </p>
                        <p className="mt-1 text-xs text-slate-500 md:hidden">
                          {formatDateTime(movement.created_at)}
                        </p>
                      </div>
                      <span
                        className={cn(
                          "inline-flex w-fit items-center rounded-full px-2.5 py-1 text-xs font-semibold",
                          movementTone(movement.type),
                        )}
                      >
                        {isEntry ? (
                          <ArrowUpRight className="mr-1 h-3.5 w-3.5" />
                        ) : (
                          <ArrowDownRight className="mr-1 h-3.5 w-3.5" />
                        )}
                        {movementLabel(movement.type)}
                      </span>
                      <p className="font-medium text-slate-900">
                        {isEntry ? "+" : "-"}
                        {toNumber(movement.quantite)}
                      </p>
                      <p className="text-slate-600">
                        {movement.user_name ?? "Utilisateur inconnu"}
                        {movement.user_role ? ` · ${movement.user_role}` : ""}
                      </p>
                      <p className="hidden text-slate-600 md:block">
                        {formatDateTime(movement.created_at)}
                      </p>
                    </div>
                  );
                })
              ) : (
                <p className="p-4 text-sm text-slate-600">
                  Aucun mouvement récent.
                </p>
              )}
            </div>
          </div>
        </article>

        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div>
            <h2 className="font-heading text-2xl font-semibold text-primary">
              Stock par emplacement
            </h2>
            <p className="text-sm text-slate-600">
              Nombre de produits et alertes par zone.
            </p>
          </div>
          <div className="mt-5 space-y-3">
            {locations.length > 0 ? (
              locations.map((location) => (
                <Link
                  key={location.id}
                  href={`/location/${location.id}`}
                  className="flex min-h-16 items-center justify-between gap-4 rounded-xl border border-slate-200 p-4 transition hover:border-accent hover:bg-sky-50/40"
                >
                  <div className="flex items-start gap-3">
                    <span className="rounded-lg bg-sky-50 p-2 text-accent">
                      <MapPin className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="font-medium text-slate-950">
                        {location.name}
                      </p>
                      <p className="text-xs capitalize text-slate-500">
                        {location.type ?? "autre"}
                      </p>
                    </div>
                  </div>
                  <div className="text-right text-sm">
                    <p className="font-semibold text-slate-950">
                      {productCountByLocation.get(location.id) ?? 0} produits
                    </p>
                    <p className="text-red-700">
                      {alertCountByLocation.get(location.id) ?? 0} alertes
                    </p>
                  </div>
                </Link>
              ))
            ) : (
              <p className="rounded-xl border border-slate-200 p-4 text-sm text-slate-600">
                Aucun emplacement configuré.
              </p>
            )}
          </div>
        </article>
      </section>
    </main>
  );
}
