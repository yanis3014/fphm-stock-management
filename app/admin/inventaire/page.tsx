import type { Metadata } from "next";
import { InventoryCompare } from "@/app/admin/inventaire/InventoryCompare";
import { PageHeader } from "@/components/PageHeader";
import { requireAuthenticatedUser } from "@/lib/admin-auth";
import { getServerBaseUrl } from "@/lib/app-url";

export const metadata: Metadata = {
  title: "Inventaire physique",
};

export default async function AdminInventairePage() {
  await requireAuthenticatedUser();

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
      <PageHeader
        eyebrow="Administration"
        title="Inventaire physique"
        description="Comparez un inventaire Excel avec les produits existants, corrigez les écarts et gardez un rapport daté."
      />

      <InventoryCompare baseUrl={getServerBaseUrl()} />
    </main>
  );
}
