import Link from "next/link";
import { ProductForm } from "@/components/ProductForm";
import { requireProductManager } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import type { LocationRow } from "@/types";

export default async function NewProductPage() {
  await requireProductManager();

  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase
    .from("locations")
    .select("id, name, type, description")
    .order("name", { ascending: true });

  const locations = (data ?? []) as LocationRow[];

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-6 py-8">
      <div>
        <Link href="/products" className="text-sm text-slate-500 hover:text-primary">
          Retour aux produits
        </Link>
        <h1 className="mt-2 font-heading text-3xl font-semibold text-primary">Ajouter un produit</h1>
        <p className="mt-2 text-slate-600">Renseignez les informations du produit et son emplacement de stockage.</p>
      </div>

      {error ? (
        <div className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">
          Impossible de charger les emplacements.
        </div>
      ) : null}

      <ProductForm locations={locations} />
    </main>
  );
}
