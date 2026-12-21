import type { Metadata } from "next";
import { ImportWizard } from "@/app/admin/import/ImportWizard";
import { PageHeader } from "@/components/PageHeader";
import { requireAuthenticatedUser } from "@/lib/admin-auth";
import { getServerBaseUrl } from "@/lib/app-url";

export const metadata: Metadata = {
  title: "Importer un Excel",
};

export default async function AdminImportPage() {
  await requireAuthenticatedUser();

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
      <PageHeader
        eyebrow="Administration"
        title="Importer un Excel"
        description="Importez vos inventaires Excel, vérifiez les colonnes détectées, corrigez les lignes si besoin, puis créez les produits."
      />

      <ImportWizard baseUrl={getServerBaseUrl()} />
    </main>
  );
}
