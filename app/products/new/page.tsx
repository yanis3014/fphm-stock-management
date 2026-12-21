import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { ProductForm } from "@/components/ProductForm";
import { requireProductManager } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import type { LocationRow } from "@/types";

export const metadata: Metadata = {
  title: "Ajouter un produit",
};

export default async function NewProductPage() {
  await requireProductManager();

  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase
    .from("locations")
    .select("id, name, type, description")
    .order("name", { ascending: true });

  const locations = (data ?? []) as LocationRow[];

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
      <Link
        href="/products"
        className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary underline-offset-4 hover:underline"
      >
        <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        Retour aux produits
      </Link>
      <PageHeader
        title="Ajouter un produit"
        description="Renseignez le produit et son emplacement de stockage."
      />

      {error ? (
        <p role="alert" className="alert alert-error">
          Impossible de charger les emplacements.
        </p>
      ) : null}

      <ProductForm locations={locations} />
    </main>
  );
}
