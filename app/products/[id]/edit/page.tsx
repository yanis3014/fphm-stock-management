import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductForm } from "@/components/ProductForm";
import { requireProductManager } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import type { LocationRow, ProductWithLocation } from "@/types";

export default async function EditProductPage({
  params,
}: {
  params: { id: string };
}) {
  await requireProductManager();

  const supabase = createSupabaseServerClient();
  const [productResult, locationsResult] = await Promise.all([
    supabase
      .from("products")
      .select("*, locations(id, name)")
      .eq("id", params.id)
      .single(),
    supabase
      .from("locations")
      .select("id, name, type, description")
      .order("name", { ascending: true }),
  ]);

  if (productResult.error || !productResult.data) {
    notFound();
  }

  const product = productResult.data as ProductWithLocation;
  const locations = (locationsResult.data ?? []) as LocationRow[];

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-6 py-8">
      <div>
        <Link
          href={`/products/${product.id}`}
          className="text-sm text-slate-500 hover:text-primary"
        >
          Retour à la fiche produit
        </Link>
        <h1 className="mt-2 font-heading text-3xl font-semibold text-primary">
          Modifier {product.designation}
        </h1>
        <p className="mt-2 text-slate-600">
          Corrige les informations du produit si besoin.
        </p>
      </div>

      {locationsResult.error ? (
        <div className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">
          Impossible de charger les emplacements.
        </div>
      ) : null}

      <ProductForm locations={locations} product={product} />
    </main>
  );
}
