import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Boxes, CalendarDays, MapPin, Package } from "lucide-react";
import { ProductStatusBadge } from "@/components/ProductStatusBadge";
import { getProductStatus, getTodayIso, toNumber } from "@/lib/products/status";
import { createServerComponentClient } from "@/lib/supabase";

type LocationRow = {
  id: string;
  name: string;
  type: string | null;
  description: string | null;
};

type ProductRow = {
  id: string;
  designation: string;
  reference: string | null;
  quantite: number | string | null;
  unite: string | null;
  seuil_alerte: number | string | null;
  date_peremption: string | null;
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

function quantityLabel(product: ProductRow) {
  const unit = product.unite ? ` ${product.unite}` : "";
  return `${toNumber(product.quantite)}${unit}`;
}

export default async function LocationPage({ params }: { params: { id: string } }) {
  const supabase = createServerComponentClient();
  const todayIso = getTodayIso();

  const [locationResult, productsResult] = await Promise.all([
    supabase
      .from("locations")
      .select("id, name, type, description")
      .eq("id", params.id)
      .maybeSingle(),
    supabase
      .from("products")
      .select("id, designation, reference, quantite, unite, seuil_alerte, date_peremption")
      .eq("location_id", params.id)
      .order("designation"),
  ]);

  if (locationResult.error) {
    throw new Error(locationResult.error.message);
  }

  if (!locationResult.data) {
    notFound();
  }

  if (productsResult.error) {
    throw new Error(productsResult.error.message);
  }

  const location = locationResult.data as LocationRow;
  const products = ((productsResult.data ?? []) as ProductRow[]).map((product) => ({
    ...product,
    status: getProductStatus(product, todayIso),
  }));
  const alertCount = products.filter((product) => product.status !== "ok").length;

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <Link
        href="/dashboard"
        className="inline-flex min-h-11 items-center gap-2 rounded-full border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 shadow-sm transition hover:border-accent hover:text-primary"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Retour au dashboard
      </Link>

      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-3">
            <span className="inline-flex w-fit items-center gap-2 rounded-full bg-sky-50 px-3 py-1 text-sm font-semibold capitalize text-accent">
              <MapPin className="h-4 w-4" aria-hidden="true" />
              {location.type ?? "autre"}
            </span>
            <div>
              <h1 className="font-heading text-3xl font-semibold text-primary">{location.name}</h1>
              <p className="mt-2 max-w-2xl text-sm text-slate-600">
                {location.description ?? "Vue détaillée des produits stockés à cet emplacement."}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:min-w-64">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-sm text-slate-500">Produits</p>
              <p className="mt-2 text-2xl font-semibold text-slate-950">{products.length}</p>
            </div>
            <div className="rounded-2xl border border-red-100 bg-red-50 p-4">
              <p className="text-sm text-red-700">Alertes</p>
              <p className="mt-2 text-2xl font-semibold text-red-800">{alertCount}</p>
            </div>
          </div>
        </div>
      </section>

      <section className="space-y-4" aria-labelledby="produits-emplacement">
        <div>
          <h2 id="produits-emplacement" className="font-heading text-2xl font-semibold text-primary">
            Produits stockés
          </h2>
          <p className="text-sm text-slate-600">Chaque ligne ouvre la fiche produit correspondante.</p>
        </div>

        {products.length > 0 ? (
          <div className="grid gap-3">
            {products.map((product) => (
              <Link
                key={product.id}
                href={`/products/${product.id}`}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-accent hover:bg-sky-50/40 hover:shadow-md"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-heading text-lg font-semibold text-slate-950">
                        {product.designation}
                      </h3>
                      <ProductStatusBadge status={product.status} />
                    </div>
                    <p className="text-sm text-slate-500">
                      Référence : {product.reference ?? "Non renseignée"}
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-3 sm:min-w-80">
                    <div className="flex min-h-14 items-center gap-3 rounded-xl bg-slate-50 px-3 py-2">
                      <Package className="h-4 w-4 text-accent" aria-hidden="true" />
                      <div>
                        <p className="text-xs text-slate-500">Quantité</p>
                        <p className="font-medium text-slate-950">{quantityLabel(product)}</p>
                      </div>
                    </div>
                    <div className="flex min-h-14 items-center gap-3 rounded-xl bg-slate-50 px-3 py-2">
                      <CalendarDays className="h-4 w-4 text-accent" aria-hidden="true" />
                      <div>
                        <p className="text-xs text-slate-500">Péremption</p>
                        <p className="font-medium text-slate-950">{formatDate(product.date_peremption)}</p>
                      </div>
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
            <Boxes className="mx-auto h-8 w-8 text-slate-400" aria-hidden="true" />
            <p className="mt-3 font-medium text-slate-900">Aucun produit dans cet emplacement</p>
            <p className="mt-1 text-sm text-slate-600">
              Les produits associés à cette zone apparaîtront ici.
            </p>
          </div>
        )}
      </section>
    </main>
  );
}
