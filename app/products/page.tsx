import { ProductsListClient } from "@/components/ProductsListClient";
import { canManageProducts, getProfile } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import type { LocationRow, ProductWithLocation } from "@/types";

export default async function ProductsPage() {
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

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-6 py-8">
      <div>
        <h1 className="font-heading text-3xl font-semibold text-primary">Produits</h1>
        <p className="mt-2 text-slate-600">Catalogue des réactifs et consommables du laboratoire.</p>
      </div>

      {productsResult.error || locationsResult.error ? (
        <div className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">
          Impossible de charger le catalogue.
        </div>
      ) : null}

      <ProductsListClient products={products} locations={locations} canCreate={canManageProducts(profile)} />
    </main>
  );
}
