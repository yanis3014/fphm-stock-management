import type { Metadata } from "next";
import Link from "next/link";
import { BarChart3, Download, History, QrCode, RefreshCcw } from "lucide-react";
import { requireAuthenticatedUser } from "@/lib/admin-auth";
import ExportStockButton from "@/components/ExportStockButton";
import { PageHeader } from "@/components/PageHeader";

export const metadata: Metadata = {
  title: "Administration",
};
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
    title: "Importer un Excel",
    description: "Créer les produits à partir de vos fichiers Excel existants.",
    href: "/admin/import",
    icon: Download,
  },
  {
    title: "Inventaire",
    description: "Comparer un inventaire physique avec le stock enregistré.",
    href: "/admin/inventaire",
    icon: RefreshCcw,
  },
  {
    title: "Étiquettes QR produits",
    description: "Générer et imprimer les QR codes à coller sur les produits.",
    href: "/admin/qrcodes",
    icon: QrCode,
  },
  {
    title: "QR emplacements",
    description: "Imprimer les QR codes des armoires, frigos et paillasses.",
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
    <main className="mx-auto max-w-7xl space-y-8 px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
      <PageHeader
        title="Administration"
        description="Import, inventaire, étiquettes QR et historique. Accès ouvert à tous les comptes pour l'instant."
      />

      <section aria-label="Outils d'administration">
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {cards.map(({ title, description, href, icon: Icon }) => (
            <li key={href}>
              <Link
                href={href}
                className="card group flex h-full flex-col gap-3 transition-shadow hover:shadow-md"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-secondary text-primary">
                  <Icon className="h-6 w-6" aria-hidden="true" />
                </span>
                <span className="font-heading text-xl font-bold group-hover:text-primary">
                  {title}
                </span>
                <span className="text-sm text-muted-foreground">
                  {description}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="card">
        <div className="mb-4 flex items-center gap-2">
          <Download className="h-5 w-5 text-accent" aria-hidden="true" />
          <h2 className="font-heading text-2xl font-bold">
            Export de l&apos;inventaire
          </h2>
        </div>
        <p className="mb-4 text-sm text-slate-600">
          Téléchargez un instantané complet de l&apos;état actuel des stocks au
          format CSV.
        </p>
        <ExportStockButton />
      </section>

      <section className="card">
        <div className="mb-4 flex items-center gap-2">
          <History className="h-5 w-5 text-accent" aria-hidden="true" />
          <h2 className="font-heading text-2xl font-bold">
            Historique inventaires
          </h2>
        </div>

        {reports.length ? (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-border text-sm">
              <caption className="sr-only">Derniers rapports d&apos;inventaire</caption>
              <thead className="bg-muted text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th scope="col" className="px-4 py-3">Date</th>
                  <th scope="col" className="px-4 py-3">Responsable</th>
                  <th scope="col" className="px-4 py-3">Total</th>
                  <th scope="col" className="px-4 py-3">Concordants</th>
                  <th scope="col" className="px-4 py-3">Mis à jour</th>
                  <th scope="col" className="px-4 py-3">Nouveaux</th>
                  <th scope="col" className="px-4 py-3">Ignorés</th>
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
