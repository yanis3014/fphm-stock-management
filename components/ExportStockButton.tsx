"use client";

import { useState } from "react";
import { createBrowserClient } from "@supabase/ssr";
import { downloadCSV } from "@/lib/exportStock";

export default function ExportStockButton() {
  const [isExporting, setIsExporting] = useState(false);

  // Initialisation du client Supabase
  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );

  const handleExport = async () => {
    setIsExporting(true);
    try {
      const { data, error } = await supabase
        .from("products")
        .select(
          `
          id,
          designation,
          reference,
          marque,
          conditionnement,
          quantite,
          unite,
          date_peremption,
          created_at
        `,
        )
        .order("designation", { ascending: true });

      if (error) throw error;

      if (data) {
        const date = new Date().toISOString().split("T")[0];
        downloadCSV(data, `etat_stock_${date}.csv`);
      }
    } catch (error) {
      console.error("Erreur lors de l'export :", error);
      alert("Une erreur est survenue lors de la récupération du stock.");
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <button
      onClick={handleExport}
      disabled={isExporting}
      className="flex items-center gap-2 rounded-lg bg-cyan-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-cyan-700 disabled:cursor-not-allowed disabled:opacity-50"
    >
      {isExporting ? (
        <span className="animate-pulse">Génération en cours...</span>
      ) : (
        <>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="7 10 12 15 17 10" />
            <line x1="12" x2="12" y1="15" y2="3" />
          </svg>
          Exporter le stock
        </>
      )}
    </button>
  );
}
