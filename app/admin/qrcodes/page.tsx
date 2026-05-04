import { QRCodePrintGrid, type ProductQrItem } from "@/components/QRCodePrintGrid";
import { requireAuthenticatedUser } from "@/lib/admin-auth";
import { getServerBaseUrl } from "@/lib/app-url";

type ProductRow = {
  id: string;
  designation: string;
  reference: string | null;
  location_id: string | null;
  locations: { name: string } | { name: string }[] | null;
};

function getLocationName(locations: ProductRow["locations"]) {
  if (Array.isArray(locations)) {
    return locations[0]?.name ?? null;
  }

  return locations?.name ?? null;
}

export default async function AdminQRCodesPage() {
  const { supabase } = await requireAuthenticatedUser();
  const baseUrl = getServerBaseUrl();
  const { data, error } = await supabase
    .from("products")
    .select("id, designation, reference, location_id, locations(name)")
    .order("designation", { ascending: true });

  if (error) {
    throw new Error(`Impossible de charger les produits: ${error.message}`);
  }

  const products: ProductQrItem[] = ((data ?? []) as ProductRow[]).map((product) => ({
    id: product.id,
    designation: product.designation,
    reference: product.reference,
    locationId: product.location_id,
    locationName: getLocationName(product.locations),
  }));

  return (
    <main className="qr-print-root mx-auto max-w-7xl space-y-6 px-6 py-8">
      <div className="qr-screen-only space-y-2 print:hidden">
        <p className="text-sm font-medium text-accent">Administration</p>
        <h1 className="font-heading text-3xl font-semibold text-primary">
          QR codes produits
        </h1>
        <p className="max-w-2xl text-slate-600">
          Generez, filtrez et imprimez les QR codes de tracabilite des produits.
        </p>
      </div>

      <QRCodePrintGrid products={products} baseUrl={baseUrl} />
    </main>
  );
}

