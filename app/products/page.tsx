import type { Metadata } from "next";
import { PageHeader } from "@/components/PageHeader";
import {
  ProductsListClient,
  type StatusFilter,
} from "@/components/ProductsListClient";
import { canManageProducts, getProfile } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import type { LocationRow, ProductWithLocation } from "@/types";

export const metadata: Metadata = {
  title: "Produits",
};

const validStatuses: StatusFilter[] = [
  "all",
  "expired",
  "out",
  "low",
  "ok",
  "soon",
];

export default async function ProductsPage({
  searchParams,
}: {
  searchParams?: { statut?: string; emplacement?: string };
}) {
  const supabase = createSupabaseServerClient();
  const [profile, productsResult, locationsResult] = await Promise.all([
    getProfile(),
    supabase
      .from("products")
      .select("*, locations(id, name)")
      .order("designation", { ascending: true }),
    supabase
      .from("locations")
      .select("id, name, type, description")
      .order("name", { ascending: true }),
  ]);

  const products = (productsResult.data ?? []) as ProductWithLocation[];
  const locations = (locationsResult.data ?? []) as LocationRow[];
  const initialStatus = validStatuses.includes(
    searchParams?.statut as StatusFilter,
  )
    ? (searchParams?.statut as StatusFilter)
    : "all";

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
      <PageHeader
        title="Produits"
        description="Catalogue des réactifs et consommables du laboratoire."
      />

      {productsResult.error || locationsResult.error ? (
        <p role="alert" className="alert alert-error">
          Impossible de charger le catalogue. Vérifiez votre connexion puis
          rechargez la page.
        </p>
      ) : null}

      <ProductsListClient
        products={products}
        locations={locations}
        canCreate={canManageProducts(profile)}
        initialStatus={initialStatus}
        initialLocationId={searchParams?.emplacement ?? "all"}
      />
    </main>
  );
}
