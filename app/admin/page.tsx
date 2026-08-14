import Link from "next/link";
import { BarChart3, Download, History, QrCode, RefreshCcw } from "lucide-react";
import { requireAuthenticatedUser } from "@/lib/admin-auth";
import ExportStockButton from "@/components/ExportStockButton";
type InventoryReportRow = {
  id: string;
  date_inventaire: string;
  responsable_name: string | null;
  total_produits: number | null;
  concordants: number | null;
  mis_a_jour: number | null;
  nouveaux: number | null;
  ignores: number | null;
};

const cards = [
  {
    title: "Premier import",
    description: "Créer les produits depuis un ou plusieurs fichiers Excel.",
    href: "/admin/import",
    icon: Download,
  },
  {
    title: "Inventaire",
    description: "Comparer un inventaire physique avec la base Supabase.",
    href: "/admin/inventaire",
    icon: RefreshCcw,
  },
  {
    title: "QR",
    description: "Générer et imprimer les QR codes produits.",
    href: "/admin/qrcodes",
    icon: QrCode,
  },
  {
    title: "QR emplacements",
    description: "Imprimer les QR codes des emplacements.",
    href: "/admin/locations",
    icon: BarChart3,
  },
];

export default async function AdminPage() {
  const { supabase } = await requireAuthenticatedUser();
  const { data } = await supabase
    .from("inventory_reports")
    .select(
      "id, date_inventaire, responsable_name, total_produits, concordants, mis_a_jour, nouveaux, ignores",
    )
    .order("date_inventaire", { ascending: false })
    .limit(8);
  const reports = (data ?? []) as InventoryReportRow[];

  return (
    <main className="mx-auto max-w-7xl space-y-8 px-6 py-8">
      <div className="space-y-2">
        <h1 className="font-heading text-3xl font-semibold text-primary">
          Administration
        </h1>
        <p className="text-slate-600">
          Import, inventaire, QR codes et historiques (accès ouvert à tous les
          comptes pour l’instant).
        </p>
      </div>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {cards.map(({ title, description, href, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-accent hover:shadow-md"
          >
            <div className="mb-4 inline-flex rounded-xl bg-accent/10 p-3 text-accent">
              <Icon className="h-6 w-6" />
            </div>
            <h2 className="font-heading text-xl font-semibold text-slate-950 group-hover:text-primary">
              {title}
            </h2>
            <p className="mt-2 text-sm text-slate-600">{description}</p>
          </Link>
        ))}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex items-center gap-2">
          <Download className="h-5 w-5 text-accent" />
          <h2 className="font-heading text-2xl font-semibold text-primary">
            Export de l&apos;inventaire
          </h2>
        </div>
        <p className="mb-4 text-sm text-slate-600">
          Téléchargez un instantané complet de l&apos;état actuel des stocks au
          format CSV.
        </p>
        <ExportStockButton />
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex items-center gap-2">
          <History className="h-5 w-5 text-accent" />
          <h2 className="font-heading text-2xl font-semibold text-primary">
            Historique inventaires
          </h2>
        </div>

        {reports.length ? (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Responsable</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3">Concordants</th>
                  <th className="px-4 py-3">Mis à jour</th>
                  <th className="px-4 py-3">Nouveaux</th>
                  <th className="px-4 py-3">Ignorés</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reports.map((report) => (
                  <tr key={report.id}>
                    <td className="px-4 py-3">
                      {new Date(report.date_inventaire).toLocaleString("fr-FR")}
                    </td>
                    <td className="px-4 py-3">
                      {report.responsable_name || "-"}
                    </td>
                    <td className="px-4 py-3">{report.total_produits ?? 0}</td>
                    <td className="px-4 py-3">{report.concordants ?? 0}</td>
                    <td className="px-4 py-3">{report.mis_a_jour ?? 0}</td>
                    <td className="px-4 py-3">{report.nouveaux ?? 0}</td>
                    <td className="px-4 py-3">{report.ignores ?? 0}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-slate-500">
            Aucun rapport d&apos;inventaire enregistré pour le moment.
          </p>
        )}
      </section>
    </main>
  );
}
