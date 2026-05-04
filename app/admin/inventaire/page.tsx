import { InventoryCompare } from "@/app/admin/inventaire/InventoryCompare";
import { requireAuthenticatedUser } from "@/lib/admin-auth";
import { getServerBaseUrl } from "@/lib/app-url";

export default async function AdminInventairePage() {
  await requireAuthenticatedUser();

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-6 py-8">
      <div className="space-y-2">
        <p className="text-sm font-medium text-accent">Administration</p>
        <h1 className="font-heading text-3xl font-semibold text-primary">Inventaire physique</h1>
        <p className="max-w-3xl text-slate-600">
          Comparez un inventaire Excel avec les produits existants, corrigez les écarts et conservez un rapport historisé.
        </p>
      </div>

      <InventoryCompare baseUrl={getServerBaseUrl()} />
    </main>
  );
}
