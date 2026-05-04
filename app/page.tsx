import Link from "next/link";

export default function Home() {
  return (
    <main className="mx-auto flex min-h-[calc(100vh-5rem)] max-w-7xl flex-col items-center justify-center px-6 text-center">
      <h1 className="font-heading text-4xl font-bold text-primary">Gestion de stock laboratoire pharmaceutique</h1>
      <p className="mt-4 max-w-2xl text-slate-600">
        Suivez vos produits, lots, emplacements et mouvements en temps reel avec des QR codes.
      </p>
      <div className="mt-8 flex gap-3">
        <Link href="/dashboard" className="rounded-md bg-primary px-5 py-3 text-sm font-medium text-white">
          Acceder au dashboard
        </Link>
        <Link href="/auth/login" className="rounded-md border border-slate-300 bg-white px-5 py-3 text-sm font-medium text-slate-700">
          Se connecter
        </Link>
      </div>
    </main>
  );
}
