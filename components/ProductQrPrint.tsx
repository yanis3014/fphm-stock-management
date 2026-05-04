"use client";

import { Printer } from "lucide-react";
import { QRCodeDisplay } from "@/components/QRCodeDisplay";
import { Button } from "@/components/ui/button";

interface ProductQrPrintProps {
  id: string;
  name: string;
  baseUrl?: string;
}

export function ProductQrPrint({ id, name, baseUrl }: ProductQrPrintProps) {
  return (
    <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm print:shadow-none">
      <div className="print:block">
        <QRCodeDisplay id={id} type="product" name={name} baseUrl={baseUrl} />
      </div>
      <Button type="button" variant="outline" onClick={() => window.print()} className="print:hidden">
        <Printer className="h-4 w-4" />
        Imprimer
      </Button>
    </section>
  );
}
