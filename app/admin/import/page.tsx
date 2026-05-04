import { ImportWizard } from "@/app/admin/import/ImportWizard";
import { requireAuthenticatedUser } from "@/lib/admin-auth";
import { getServerBaseUrl } from "@/lib/app-url";

export default async function AdminImportPage() {
  await requireAuthenticatedUser();

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-6 py-8">
      <div className="space-y-2">
        <p className="text-sm font-medium text-accent">Administration</p>
        <h1 className="font-heading text-3xl font-semibold text-primary">Premier import Excel</h1>
        <p className="max-w-3xl text-slate-600">
          Importez les inventaires Excel du laboratoire, vérifiez les colonnes détectées, corrigez les lignes si nécessaire puis créez les produits dans Supabase.
        </p>
      </div>

      <ImportWizard baseUrl={getServerBaseUrl()} />
    </main>
  );
}
