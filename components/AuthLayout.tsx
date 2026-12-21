import type { ReactNode } from "react";
import { FlaskConical, ScanLine, TriangleAlert, FileSpreadsheet } from "lucide-react";

const benefits = [
  {
    icon: ScanLine,
    title: "Scannez, c'est enregistré",
    text: "Un QR code sur chaque produit pour noter une entrée ou une sortie en quelques secondes.",
  },
  {
    icon: TriangleAlert,
    title: "Alertes avant qu'il soit trop tard",
    text: "Péremptions, ruptures et stocks faibles remontent en tête du tableau de bord.",
  },
  {
    icon: FileSpreadsheet,
    title: "Votre Excel, importé",
    text: "Repartez de votre inventaire actuel, sans tout ressaisir.",
  },
];

export function AuthLayout({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <section
        data-on-dark
        className="hidden flex-col justify-between gap-10 bg-primary px-12 py-12 text-white lg:flex xl:px-16"
        aria-label="Présentation de Labo Stock"
      >
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-white text-primary">
            <FlaskConical className="h-7 w-7" aria-hidden="true" />
          </span>
          <span className="flex flex-col leading-tight">
            <span className="font-heading text-xl font-bold">Labo Stock</span>
            <span className="text-sm text-white/85">
              Faculté de Pharmacie de Monastir
            </span>
          </span>
        </div>

        <div className="max-w-lg space-y-8">
          <p className="font-heading text-5xl font-bold leading-[1.08] tracking-tight">
            Le stock du laboratoire, toujours à jour.
          </p>
          <ul className="space-y-5">
            {benefits.map(({ icon: Icon, title: benefitTitle, text }) => (
              <li key={benefitTitle} className="flex items-start gap-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="flex flex-col">
                  <span className="font-semibold">{benefitTitle}</span>
                  <span className="text-sm text-white/85">{text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <p className="text-sm text-white/85">
          Accès réservé au personnel du laboratoire.
        </p>
      </section>

      <section className="flex items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-md space-y-8">
          <div className="flex items-center gap-3 lg:hidden">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-white">
              <FlaskConical className="h-6 w-6" aria-hidden="true" />
            </span>
            <span className="font-heading text-xl font-bold">Labo Stock</span>
          </div>

          <div className="space-y-2">
            <h1 className="font-heading text-4xl font-bold tracking-tight">
              {title}
            </h1>
            <p className="text-base text-muted-foreground">{subtitle}</p>
          </div>

          {children}
        </div>
      </section>
    </main>
  );
}
