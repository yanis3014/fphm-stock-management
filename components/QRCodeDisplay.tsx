"use client";

import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";

interface QRCodeDisplayProps {
  id: string;
  type: "product" | "location";
  name: string;
  baseUrl?: string;
  className?: string;
  qrClassName?: string;
  size?: number;
  showPrintButton?: boolean;
}

function normalizeBaseUrl(url: string | undefined) {
  return url?.trim().replace(/\/$/, "") ?? "";
}

function getConfiguredBaseUrl() {
  return normalizeBaseUrl(process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_APP_URL);
}

function getQrUrl(type: QRCodeDisplayProps["type"], id: string, baseUrl: string) {
  const path = type === "product" ? `/products/${id}` : `/location/${id}`;

  return `${baseUrl}${path}`;
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

export function QRCodeDisplay({
  id,
  type,
  name,
  baseUrl: serverBaseUrl,
  className = "",
  qrClassName = "",
  size = 180,
  showPrintButton = true,
}: QRCodeDisplayProps) {
  const [baseUrl, setBaseUrl] = useState(
    () => normalizeBaseUrl(serverBaseUrl) || getConfiguredBaseUrl(),
  );
  const qrUrl = getQrUrl(type, id, baseUrl);

  useEffect(() => {
    if (!baseUrl) {
      setBaseUrl(window.location.origin);
    }
  }, [baseUrl]);

  const handlePrint = () => {
    const printWindow = window.open("", "_blank", "width=420,height=520");

    if (!printWindow) {
      window.print();
      return;
    }

    const safeName = escapeHtml(name);

    printWindow.document.write(`
      <!doctype html>
      <html lang="fr">
        <head>
          <meta charset="utf-8" />
          <title>QR code - ${safeName}</title>
          <style>
            * { box-sizing: border-box; }
            body {
              margin: 0;
              min-height: 100vh;
              display: grid;
              place-items: center;
              background: #fff;
              color: #111827;
              font-family: Arial, sans-serif;
            }
            .card {
              width: 7cm;
              padding: 0.6cm;
              border: 1px dashed #111827;
              text-align: center;
            }
            .qr svg {
              width: 5cm;
              height: 5cm;
            }
            .label {
              margin-top: 0.35cm;
              font-size: 12pt;
              font-weight: 700;
              word-break: break-word;
            }
            @page { size: auto; margin: 1cm; }
          </style>
        </head>
        <body>
          <div class="card">
            <div class="qr">${document.getElementById(`qr-${id}`)?.innerHTML ?? ""}</div>
            <div class="label">${safeName}</div>
          </div>
          <script>
            window.addEventListener("load", () => {
              window.print();
              window.close();
            });
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  return (
    <div className={`inline-flex flex-col items-center gap-3 rounded-xl border border-slate-200 bg-white p-5 ${className}`}>
      <div id={`qr-${id}`} className={qrClassName}>
        <QRCodeSVG value={qrUrl} size={size} bgColor="#ffffff" fgColor="#111827" />
      </div>
      <p className="text-center text-sm font-medium text-slate-700">{name}</p>
      {showPrintButton ? (
        <button
          type="button"
          onClick={handlePrint}
          className="rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground transition hover:bg-primary/90 print:hidden"
        >
          Imprimer ce QR code
        </button>
      ) : null}
    </div>
  );
}
