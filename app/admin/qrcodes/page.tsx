import type { Metadata } from "next";
import { QRCodePrintGrid, type ProductQrItem } from "@/components/QRCodePrintGrid";
import { PageHeader } from "@/components/PageHeader";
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

export const metadata: Metadata = {
  title: "Étiquettes QR produits",
};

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
    <main className="qr-print-root mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
      <div className="qr-screen-only print:hidden">
        <PageHeader
        eyebrow="Administration"
        title="Étiquettes QR des produits"
        description="Générez, filtrez et imprimez les QR codes de traçabilité des produits."
      />
      </div>

      <QRCodePrintGrid products={products} baseUrl={baseUrl} />
    </main>
  );
}

