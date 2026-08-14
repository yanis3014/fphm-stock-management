import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowDown, ArrowUp } from "lucide-react";
import { ProductStockActions } from "@/components/ProductStockActions";
import { QRCodeDisplay } from "@/components/QRCodeDisplay";
import { ProductStatusBadge } from "@/components/ProductStatusBadge";
import { canManageProducts, getProfile } from "@/lib/auth";
import { getServerBaseUrl } from "@/lib/app-url";
import { getProductStatus } from "@/lib/products/status";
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

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-6 py-8">
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div>
          <Link
            href="/products"
            className="text-sm text-slate-500 hover:text-primary"
          >
            Retour aux produits
          </Link>
          <h1 className="mt-2 font-heading text-3xl font-semibold text-primary">
            {product.designation}
          </h1>
          <p className="mt-1 text-slate-600">
            {product.reference
              ? `Référence/Lot ${product.reference}`
              : "Référence non renseignée"}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {canManageProducts(profile) ? (
            <Link
              href={`/products/${product.id}/edit`}
              className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
            >
              Modifier
            </Link>
          ) : null}
          <ProductStatusBadge status={getProductStatus(product)} />
        </div>
      </div>

      {canManageProducts(profile) ? (
        <ProductStockActions
          product={{
            id: product.id,
            designation: product.designation,
            quantite: Number(product.quantite),
            seuil_alerte: product.seuil_alerte,
          }}
        />
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="font-heading text-xl font-semibold text-slate-900">
            Informations produit
          </h2>
          <dl className="mt-5 grid gap-4 md:grid-cols-2">
            <div>
              <dt className="text-sm text-slate-500">Marque</dt>
              <dd className="font-medium text-slate-900">
                {product.marque ?? "Non renseignée"}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-slate-500">Conditionnement</dt>
              <dd className="font-medium text-slate-900">
                {product.conditionnement ?? "Non renseigné"}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-slate-500">Quantité</dt>
              <dd className="font-medium text-slate-900">
                {Number(product.quantite).toLocaleString("fr-FR")}{" "}
                {product.unite ?? ""}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-slate-500">{"Seuil d'alerte"}</dt>
              <dd className="font-medium text-slate-900">
                {Number(product.seuil_alerte ?? 1).toLocaleString("fr-FR")}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-slate-500">Date péremption</dt>
              <dd className="font-medium text-slate-900">
                {formatDate(product.date_peremption)}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-slate-500">Emplacement</dt>
              <dd className="font-medium text-slate-900">
                {product.locations?.name ?? "Sans emplacement"}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-slate-500">Pictogramme danger</dt>
              <dd className="font-medium text-slate-900">
                {product.pictogramme ?? "Aucun"}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-slate-500">Usage</dt>
              <dd className="mt-1 flex flex-wrap gap-2">
                {product.usage_type.length > 0 ? (
                  product.usage_type.map((usage) => (
                    <span
                      key={usage}
                      className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700"
                    >
                      {usage === "enseignement" ? "Ense" : "Recherche"}
                    </span>
                  ))
                ) : (
                  <span className="font-medium text-slate-900">
                    Non renseigné
                  </span>
                )}
              </dd>
            </div>
          </dl>

          <div className="mt-6 grid gap-4">
            <div>
              <h3 className="text-sm font-medium text-slate-500">
                Manipulation
              </h3>
              <p className="mt-1 whitespace-pre-wrap text-slate-800">
                {product.manipulation ?? "Non renseignée"}
              </p>
            </div>
            <div>
              <h3 className="text-sm font-medium text-slate-500">Notes</h3>
              <p className="mt-1 whitespace-pre-wrap text-slate-800">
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

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="font-heading text-xl font-semibold text-slate-900">
          Historique des mouvements
        </h2>
        {movements.length > 0 ? (
          <ol className="mt-6 space-y-4">
            {movements.map((movement) => {
              const isEntry = movement.type === "entree";

              return (
                <li key={movement.id} className="flex gap-4">
                  <span
                    className={`mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                      isEntry
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-red-50 text-red-700"
                    }`}
                  >
                    {isEntry ? (
                      <ArrowUp className="h-4 w-4" />
                    ) : (
                      <ArrowDown className="h-4 w-4" />
                    )}
                  </span>
                  <div className="flex-1 border-b border-slate-100 pb-4">
                    <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                      <p className="font-medium text-slate-900">
                        {isEntry ? "+" : "-"}
                        {Number(movement.quantite).toLocaleString("fr-FR")}{" "}
                        {product.unite ?? ""}
                      </p>
                      <time
                        className="text-sm text-slate-500"
                        dateTime={movement.created_at}
                      >
                        {formatDateTime(movement.created_at)}
                      </time>
                    </div>
                    <p className="mt-1 text-sm text-slate-600">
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
          <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
            Aucun mouvement enregistré.
          </p>
        )}
      </section>
    </main>
  );
}
