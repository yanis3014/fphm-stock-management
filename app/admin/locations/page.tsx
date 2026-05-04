import { QRCodeDisplay } from "@/components/QRCodeDisplay";
import { requireAuthenticatedUser } from "@/lib/admin-auth";
import { getServerBaseUrl } from "@/lib/app-url";

type LocationRow = {
  id: string;
  name: string;
  type: string | null;
  description: string | null;
};

export default async function AdminLocationsPage() {
  const { supabase } = await requireAuthenticatedUser();
  const baseUrl = getServerBaseUrl();
  const { data, error } = await supabase
    .from("locations")
    .select("id, name, type, description")
    .order("name", { ascending: true });

  if (error) {
    throw new Error(`Impossible de charger les emplacements: ${error.message}`);
  }

  const locations = (data ?? []) as LocationRow[];

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-6 py-8">
      <div className="space-y-2">
        <p className="text-sm font-medium text-accent">Administration</p>
        <h1 className="font-heading text-3xl font-semibold text-primary">
          QR codes emplacements
        </h1>
        <p className="max-w-2xl text-slate-600">
          Imprimez un QR code pour chaque zone de stockage du laboratoire.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {locations.map((location) => (
          <article
            key={location.id}
            className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center"
          >
            <QRCodeDisplay
              id={location.id}
              type="location"
              name={location.name}
              baseUrl={baseUrl}
            />
            <div className="space-y-2">
              <h2 className="font-heading text-xl font-semibold text-slate-950">
                {location.name}
              </h2>
              <p className="text-sm text-slate-500">
                Type : {location.type || "Non renseigne"}
              </p>
              {location.description ? (
                <p className="text-sm text-slate-600">{location.description}</p>
              ) : null}
            </div>
          </article>
        ))}
      </div>
    </main>
  );
}

