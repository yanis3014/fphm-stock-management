import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowDownRight, ArrowLeft, ArrowUpRight, Pencil } from "lucide-react";
import { ProductStockActions } from "@/components/ProductStockActions";
import { QRCodeDisplay } from "@/components/QRCodeDisplay";
import { ProductStatusBadge } from "@/components/ProductStatusBadge";
import { canManageProducts, getProfile } from "@/lib/auth";
import { getServerBaseUrl } from "@/lib/app-url";
import {
  describeExpiry,
  getProductStatus,
  isExpiringSoon,
  addDaysIso,
  getTodayIso,
} from "@/lib/products/status";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import type { MovementRow, ProductWithLocation } from "@/types";

function formatDate(value: string | null) {
  if (!value) {
    return "Non renseignée";
  }

  return new Intl.DateTimeFormat("fr-FR").format(new Date(`${value}T00:00:00`));
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));
}

export async function generateMetadata({
  params,
}: {
  params: { id: string };
}): Promise<Metadata> {
  const supabase = createSupabaseServerClient();
  const { data } = await supabase
    .from("products")
    .select("designation")
    .eq("id", params.id)
    .maybeSingle();

  return { title: data?.designation ?? "Fiche produit" };
}

export default async function ProductDetailsPage({
  params,
}: {
  params: { id: string };
}) {
  const supabase = createSupabaseServerClient();
  const baseUrl = getServerBaseUrl();
  const [profile, productResult, movementsResult] = await Promise.all([
    getProfile(),
    supabase
      .from("products")
      .select("*, locations(id, name)")
      .eq("id", params.id)
      .single(),
    supabase
      .from("movements")
      .select("*")
      .eq("product_id", params.id)
      .order("created_at", { ascending: false }),
  ]);

  if (productResult.error || !productResult.data) {
    notFound();
  }

  const product = productResult.data as ProductWithLocation;
  const movements = (movementsResult.data ?? []) as MovementRow[];
  const status = getProductStatus(product);
  const todayIso = getTodayIso();
  const expiringSoon = isExpiringSoon(
    product,
    todayIso,
    addDaysIso(todayIso, 30),
  );
  const expiryText = describeExpiry(product.date_peremption);
  const canManage = canManageProducts(profile);
  const unit = product.unite ?? "";

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
      <nav aria-label="Fil d'Ariane">
        <Link
          href="/products"
          className="inline-flex min-h-11 items-center gap-2 rounded-xl text-sm font-semibold text-primary underline-offset-4 hover:underline"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          Retour aux produits
        </Link>
      </nav>

      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <h1 className="font-heading text-3xl font-bold tracking-tight sm:text-4xl">
            {product.designation}
          </h1>
          <p className="text-muted-foreground">
            {product.reference
              ? `Référence / lot ${product.reference}`
              : "Référence non renseignée"}
            {product.locations?.name ? ` · ${product.locations.name}` : ""}
          </p>
          <div className="flex flex-wrap gap-2">
            <ProductStatusBadge status={status} />
            {expiryText && (status === "expired" || expiringSoon) ? (
              <span className="inline-flex items-center rounded-full bg-orange-100 px-3 py-1 text-sm font-semibold text-orange-950 ring-1 ring-inset ring-orange-300">
                {expiryText}
              </span>
            ) : null}
          </div>
        </div>
        {canManage ? (
          <Link
            href={`/products/${product.id}/edit`}
            className="btn btn-secondary self-start"
          >
            <Pencil className="h-4 w-4" aria-hidden="true" />
            Modifier la fiche
          </Link>
        ) : null}
      </header>

      <section className="card space-y-5" aria-labelledby="stock-actuel">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2
              id="stock-actuel"
              className="text-sm font-semibold text-muted-foreground"
            >
              En stock
            </h2>
            <p className="font-heading text-5xl font-bold">
              {Number(product.quantite).toLocaleString("fr-FR")}{" "}
              <span className="text-xl font-semibold text-muted-foreground">
                {unit}
              </span>
            </p>
          </div>
          <p className="text-right text-sm text-muted-foreground">
            Seuil d&apos;alerte
            <br />
            <strong className="text-base text-foreground">
              {Number(product.seuil_alerte ?? 1).toLocaleString("fr-FR")} {unit}
            </strong>
          </p>
        </div>

        {canManage ? (
          <ProductStockActions
            product={{
              id: product.id,
              designation: product.designation,
              quantite: Number(product.quantite),
              seuil_alerte: product.seuil_alerte,
            }}
          />
        ) : null}
      </section>

      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <section className="card" aria-labelledby="infos-produit">
          <h2
            id="infos-produit"
            className="font-heading text-xl font-bold"
          >
            Informations
          </h2>
          <dl className="mt-4 grid gap-x-8 gap-y-4 sm:grid-cols-2">
            <div>
              <dt className="text-sm text-muted-foreground">Marque</dt>
              <dd className="font-semibold">
                {product.marque ?? "Non renseignée"}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Conditionnement</dt>
              <dd className="font-semibold">
                {product.conditionnement ?? "Non renseigné"}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Date de péremption</dt>
              <dd className="font-semibold">
                {formatDate(product.date_peremption)}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Emplacement</dt>
              <dd className="font-semibold">
                {product.locations?.name ?? "Sans emplacement"}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Pictogramme de danger</dt>
              <dd className="font-semibold">{product.pictogramme ?? "Aucun"}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Usage</dt>
              <dd className="mt-1 flex flex-wrap gap-2">
                {product.usage_type.length > 0 ? (
                  product.usage_type.map((usage) => (
                    <span
                      key={usage}
                      className="rounded-full bg-muted px-3 py-1 text-sm font-semibold"
                    >
                      {usage === "enseignement" ? "Enseignement" : "Recherche"}
                    </span>
                  ))
                ) : (
                  <span className="font-semibold">Non renseigné</span>
                )}
              </dd>
            </div>
          </dl>

          <div className="mt-6 grid gap-4 border-t border-border pt-5">
            <div>
              <h3 className="text-sm font-semibold text-muted-foreground">
                Manipulation
              </h3>
              <p className="mt-1 whitespace-pre-wrap">
                {product.manipulation ?? "Non renseignée"}
              </p>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-muted-foreground">
                Notes
              </h3>
              <p className="mt-1 whitespace-pre-wrap">
                {product.notes ?? "Aucune note"}
              </p>
            </div>
          </div>
        </section>

        <QRCodeDisplay
          id={product.id}
          type="product"
          name={product.designation}
          baseUrl={baseUrl}
        />
      </div>

      <section className="card" aria-labelledby="historique">
        <h2 id="historique" className="font-heading text-xl font-bold">
          Historique des mouvements
        </h2>
        {movements.length > 0 ? (
          <ol className="mt-4 divide-y divide-border">
            {movements.map((movement) => {
              const isEntry = movement.type === "entree";
              const Icon = isEntry ? ArrowUpRight : ArrowDownRight;

              return (
                <li key={movement.id} className="flex gap-4 py-4">
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                      isEntry
                        ? "bg-emerald-100 text-emerald-900"
                        : "bg-orange-100 text-orange-950"
                    }`}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div className="flex-1">
                    <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                      <p className="font-bold">
                        <span className="sr-only">
                          {isEntry ? "Entrée de " : "Sortie de "}
                        </span>
                        {isEntry ? "+" : "-"}
                        {Number(movement.quantite).toLocaleString("fr-FR")}{" "}
                        {unit}
                      </p>
                      <time
                        className="text-sm text-muted-foreground"
                        dateTime={movement.created_at}
                      >
                        {formatDateTime(movement.created_at)}
                      </time>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {movement.motif ?? "Motif non renseigné"} ·{" "}
                      {movement.user_name ?? movement.user_id ?? "Utilisateur"}
                      {movement.user_role ? ` (${movement.user_role})` : ""}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        ) : (
          <p className="mt-4 rounded-xl bg-muted p-4 text-sm text-muted-foreground">
            Aucun mouvement enregistré.
          </p>
        )}
      </section>
    </main>
  );
}
