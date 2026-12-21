import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { notFound } from "next/navigation";
import { ProductForm } from "@/components/ProductForm";
import { requireProductManager } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import type { LocationRow, ProductWithLocation } from "@/types";

export const metadata: Metadata = {
  title: "Modifier un produit",
};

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
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
      <Link
        href={`/products/${product.id}`}
        className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary underline-offset-4 hover:underline"
      >
        <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        Retour à la fiche produit
      </Link>
      <PageHeader
        title={`Modifier ${product.designation}`}
        description="Corrigez les informations du produit si besoin."
      />

      {locationsResult.error ? (
        <p role="alert" className="alert alert-error">
          Impossible de charger les emplacements.
        </p>
      ) : null}

      <ProductForm locations={locations} product={product} />
    </main>
  );
}
