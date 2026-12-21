import type { Metadata } from "next";
import Link from "next/link";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarClock,
  ChevronRight,
  MapPin,
  PackageCheck,
  PackageX,
  Plus,
  ScanLine,
  TriangleAlert,
} from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { ProductStatusBadge } from "@/components/ProductStatusBadge";
import {
  addDaysIso,
  getProductStatus,
  getTodayIso,
  isExpiringSoon,
  toNumber,
  type ProductStatus,
} from "@/lib/products/status";
import { createServerComponentClient, getProfile } from "@/lib/supabase";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Tableau de bord",
};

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
  user_role: string | null;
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
  return format(new Date(dateIso), "d MMM 'à' HH:mm", { locale: fr });
}

function daysBetween(fromIso: string, toIso: string) {
  const from = new Date(`${fromIso}T00:00:00Z`).getTime();
  const to = new Date(`${toIso}T00:00:00Z`).getTime();
  return Math.round((to - from) / 86_400_000);
}

function plural(count: number, one: string, many: string) {
  return count > 1 ? many : one;
}

function getMovementProductName(products: MovementRow["products"]) {
  if (Array.isArray(products)) {
    return products[0]?.designation ?? "Produit supprimé";
  }

  return products?.designation ?? "Produit supprimé";
}

function quantityLabel(product: ProductRow) {
  const unit = product.unite ? ` ${product.unite}` : "";
  return `${toNumber(product.quantite).toLocaleString("fr-FR")}${unit}`;
}

function capitalize(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

type AlertItem = ProductRow & {
  status: ProductStatus;
  expiringSoon: boolean;
};

function expiryLabel(product: AlertItem, todayIso: string) {
  if (!product.date_peremption) {
    return null;
  }

  const days = daysBetween(todayIso, product.date_peremption);

  if (days < 0) {
    const late = Math.abs(days);
    return `Périmé depuis ${late} ${plural(late, "jour", "jours")}`;
  }

  if (days === 0) {
    return "Expire aujourd'hui";
  }

  return `Expire dans ${days} ${plural(days, "jour", "jours")}`;
}

export default async function DashboardPage() {
  const supabase = createServerComponentClient();
  const todayIso = getTodayIso();
  const inThirtyDaysIso = addDaysIso(todayIso, 30);

  const [productsResult, locationsResult, movementsResult, profile] =
    await Promise.all([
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
      getProfile(),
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
  const locationNames = new Map(locations.map((l) => [l.id, l.name]));

  const productsWithStatus: AlertItem[] = products.map((product) => ({
    ...product,
    status: getProductStatus(product, todayIso),
    expiringSoon: isExpiringSoon(product, todayIso, inThirtyDaysIso),
  }));

  const inStockCount = productsWithStatus.filter(
    (product) => toNumber(product.quantite) > 0,
  ).length;
  const outCount = productsWithStatus.filter(
    (product) => toNumber(product.quantite) <= 0,
  ).length;
  const lowCount = productsWithStatus.filter(
    (product) => product.status === "low",
  ).length;
  const soonCount = productsWithStatus.filter(
    (product) => product.expiringSoon,
  ).length;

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

  const alertTotal =
    expiredAlerts.length + soonAlerts.length + stockAlerts.length;

  const stats = [
    {
      label: "Produits en stock",
      value: inStockCount,
      hint: "Voir tout le catalogue",
      href: "/products",
      icon: PackageCheck,
      tone: "text-emerald-900 bg-emerald-100",
    },
    {
      label: "En rupture",
      value: outCount,
      hint: "À recommander",
      href: "/products?statut=out",
      icon: PackageX,
      tone: "text-red-900 bg-red-100",
    },
    {
      label: "Stock faible",
      value: lowCount,
      hint: "Sous le seuil d'alerte",
      href: "/products?statut=low",
      icon: TriangleAlert,
      tone: "text-amber-950 bg-amber-100",
    },
    {
      label: "Expirent sous 30 jours",
      value: soonCount,
      hint: "À utiliser en priorité",
      href: "/products?statut=soon",
      icon: CalendarClock,
      tone: "text-orange-950 bg-orange-100",
    },
  ];

  const alertSections = [
    {
      id: "perimes",
      title: "Périmés",
      items: expiredAlerts,
      href: "/products?statut=expired",
    },
    {
      id: "ruptures",
      title: "Rupture ou stock faible",
      items: stockAlerts,
      href: "/products?statut=out",
    },
    {
      id: "expirations",
      title: "Expirent sous 30 jours",
      items: soonAlerts,
      href: "/products?statut=soon",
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

  const firstName = profile?.full_name?.trim().split(/\s+/)[0];
  const today = capitalize(format(new Date(), "EEEE d MMMM yyyy", { locale: fr }));

  return (
    <main className="mx-auto max-w-7xl space-y-8 px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
      <PageHeader
        eyebrow={today}
        title={firstName ? `Bonjour ${firstName}` : "Tableau de bord"}
        description={
          alertTotal > 0
            ? `${alertTotal} ${plural(alertTotal, "produit demande", "produits demandent")} votre attention aujourd'hui.`
            : "Tout est en ordre : aucun produit à traiter aujourd'hui."
        }
        actions={
          <>
            <Link href="/scan" className="btn btn-secondary">
              <ScanLine className="h-5 w-5" aria-hidden="true" />
              Entrée / Sortie
            </Link>
            <Link href="/products/new" className="btn btn-primary">
              <Plus className="h-5 w-5" aria-hidden="true" />
              Nouveau produit
            </Link>
          </>
        }
      />

      <section aria-labelledby="indicateurs">
        <h2 id="indicateurs" className="sr-only">
          Indicateurs principaux
        </h2>
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {stats.map(({ label, value, hint, href, icon: Icon, tone }) => (
            <li key={label}>
              <Link
                href={href}
                className="card flex h-full items-start justify-between gap-4 transition-shadow hover:shadow-md"
              >
                <span className="flex flex-col gap-1">
                  <span className="text-sm font-semibold text-muted-foreground">
                    {label}
                  </span>
                  <span className="font-heading text-4xl font-bold">
                    {value}
                  </span>
                  <span className="text-sm text-muted-foreground">{hint}</span>
                </span>
                <span
                  className={cn(
                    "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl",
                    tone,
                  )}
                >
                  <Icon className="h-6 w-6" aria-hidden="true" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <div className="grid gap-6 xl:grid-cols-[3fr_2fr]">
        <section
          className="card space-y-6"
          aria-labelledby="alertes-prioritaires"
        >
          <div>
            <h2
              id="alertes-prioritaires"
              className="font-heading text-2xl font-bold"
            >
              À traiter en priorité
            </h2>
            <p className="text-sm text-muted-foreground">
              Chaque produit n&apos;apparaît qu&apos;une seule fois, classé par
              urgence.
            </p>
          </div>

          {alertTotal === 0 ? (
            <p className="alert alert-success" role="status">
              Aucune alerte en cours. Beau travail !
            </p>
          ) : null}

          {alertSections
            .filter((section) => section.items.length > 0)
            .map((section) => (
              <div key={section.id} className="space-y-2">
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="text-base font-bold">
                    {section.title}{" "}
                    <span className="font-semibold text-muted-foreground">
                      ({section.items.length})
                    </span>
                  </h3>
                  {section.items.length > 5 ? (
                    <Link
                      href={section.href}
                      className="text-sm font-semibold text-primary underline-offset-4 hover:underline"
                    >
                      Voir les {section.items.length}
                      <span className="sr-only"> produits : {section.title}</span>
                    </Link>
                  ) : null}
                </div>
                <ul className="divide-y divide-border rounded-xl border border-border">
                  {section.items.slice(0, 5).map((product) => (
                    <li key={product.id}>
                      <Link
                        href={`/products/${product.id}`}
                        className="flex min-h-16 items-center gap-3 px-4 py-3 transition-colors hover:bg-muted"
                      >
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="font-semibold">
                            {product.designation}
                          </span>
                          <span className="text-sm text-muted-foreground">
                            {product.location_id
                              ? (locationNames.get(product.location_id) ??
                                "Sans emplacement")
                              : "Sans emplacement"}{" "}
                            · {quantityLabel(product)}
                          </span>
                        </span>
                        <ProductStatusBadge
                          status={product.status}
                          label={
                            section.id === "expirations" ||
                            section.id === "perimes"
                              ? (expiryLabel(product, todayIso) ?? undefined)
                              : undefined
                          }
                        />
                        <ChevronRight
                          className="hidden h-5 w-5 shrink-0 text-muted-foreground sm:block"
                          aria-hidden="true"
                        />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
        </section>

        <div className="space-y-6">
          <section className="card space-y-3" aria-labelledby="mouvements">
            <h2 id="mouvements" className="font-heading text-2xl font-bold">
              Derniers mouvements
            </h2>
            {movements.length > 0 ? (
              <ul className="divide-y divide-border">
                {movements.map((movement) => {
                  const isEntry = movement.type === "entree";
                  const Icon = isEntry ? ArrowUpRight : ArrowDownRight;

                  return (
                    <li
                      key={movement.id}
                      className="flex items-center gap-3 py-3"
                    >
                      <span
                        className={cn(
                          "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                          isEntry
                            ? "bg-emerald-100 text-emerald-900"
                            : "bg-orange-100 text-orange-950",
                        )}
                      >
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate font-semibold">
                          {getMovementProductName(movement.products)}
                        </span>
                        <span className="text-sm text-muted-foreground">
                          {movement.user_name ?? "Utilisateur inconnu"} ·{" "}
                          <time dateTime={movement.created_at}>
                            {formatDateTime(movement.created_at)}
                          </time>
                        </span>
                      </span>
                      <span className="text-right text-sm font-bold">
                        <span className="sr-only">
                          {isEntry ? "Entrée de " : "Sortie de "}
                        </span>
                        {isEntry ? "+" : "-"}
                        {toNumber(movement.quantite).toLocaleString("fr-FR")}
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">
                Aucun mouvement récent.
              </p>
            )}
          </section>

          <section className="card space-y-3" aria-labelledby="emplacements">
            <h2 id="emplacements" className="font-heading text-2xl font-bold">
              Par emplacement
            </h2>
            {locations.length > 0 ? (
              <ul className="space-y-1">
                {locations.map((location) => {
                  const alerts = alertCountByLocation.get(location.id) ?? 0;

                  return (
                    <li key={location.id}>
                      <Link
                        href={`/location/${location.id}`}
                        className="flex min-h-14 items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-muted"
                      >
                        <MapPin
                          className="h-5 w-5 shrink-0 text-accent"
                          aria-hidden="true"
                        />
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="font-semibold">{location.name}</span>
                          <span className="text-sm text-muted-foreground">
                            {productCountByLocation.get(location.id) ?? 0}{" "}
                            produits
                          </span>
                        </span>
                        <span
                          className={cn(
                            "rounded-full px-3 py-1 text-sm font-semibold",
                            alerts > 0
                              ? "bg-amber-100 text-amber-950"
                              : "bg-emerald-100 text-emerald-900",
                          )}
                        >
                          {alerts > 0
                            ? `${alerts} ${plural(alerts, "alerte", "alertes")}`
                            : "Aucune alerte"}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">
                Aucun emplacement configuré.
              </p>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
