"use client";

import { useEffect, useId, useRef } from "react";
import { Html5QrcodeScanType, Html5QrcodeScanner } from "html5-qrcode";

interface QRScannerProps {
  onScanSuccess: (text: string) => void;
  onScanError?: (err: unknown) => void;
}

export default function QRScanner({ onScanSuccess, onScanError }: QRScannerProps) {
  const reactId = useId();
  const readerId = `qr-reader-${reactId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const scannerRef = useRef<Html5QrcodeScanner | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    let isActive = true;

    // Nettoie systematiquement le conteneur avant de demarrer une nouvelle instance.
    // Necessaire car React (mode dev) peut monter/demonter le composant deux fois
    // et html5-qrcode se detruit de facon asynchrone, ce qui provoquait un
    // dedoublement visuel de la camera.
    const container = document.getElementById(readerId);
    if (container) {
      container.innerHTML = "";
    }

    const scanner = new Html5QrcodeScanner(
      readerId,
      {
        fps: 10,
        qrbox: (viewportWidth, viewportHeight) => {
          const edge = Math.floor(Math.min(viewportWidth, viewportHeight) * 0.72);
          return { width: edge, height: edge };
        },
        aspectRatio: 1,
        disableFlip: false,
        rememberLastUsedCamera: true,
        supportedScanTypes: [Html5QrcodeScanType.SCAN_TYPE_CAMERA],
        showTorchButtonIfSupported: true,
        videoConstraints: {
          facingMode: { ideal: "environment" },
        },
      },
      false,
    );

    scannerRef.current = scanner;
    scanner.render(
      (decodedText) => {
        if (isActive) {
          onScanSuccess(decodedText);
        }
      },
      (errorMessage) => {
        if (isActive) {
          onScanError?.(errorMessage);
        }
      },
    );

    return () => {
      isActive = false;
      const activeScanner = scannerRef.current;
      scannerRef.current = null;

      void activeScanner
        ?.clear()
        .catch(() => {
          // Peut deja etre arrete par l'UI de la librairie pendant le demontage.
        })
        .finally(() => {
          const staleContainer = document.getElementById(readerId);
          if (staleContainer) {
            staleContainer.innerHTML = "";
          }
        });
    };
  }, [onScanError, onScanSuccess, readerId]);

  return (
    <div className="qr-scanner-shell relative overflow-hidden rounded-3xl border border-white/20 bg-slate-950 shadow-2xl">
      <div id={readerId} className="min-h-[320px] text-slate-100 md:min-h-[520px]" />
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-10">
        <div className="h-60 w-60 animate-pulse rounded-3xl border-4 border-dashed border-cyan-300/95 shadow-[0_0_0_9999px_rgba(15,23,42,0.30)] md:h-80 md:w-80" />
      </div>

      <style jsx global>{`
        .qr-scanner-shell #${readerId} {
          border: none !important;
        }

        /* Cache le texte d'instructions et les liens par defaut de la librairie */
        .qr-scanner-shell #${readerId} > div:first-child > span,
        .qr-scanner-shell #${readerId} #${readerId}__dashboard_section_swaplink,
        .qr-scanner-shell #${readerId} #${readerId}__dashboard_section_fsr > span {
          display: none !important;
        }

        /* Style le bouton "Demander l'autorisation camera" en coherence avec l'app */
        .qr-scanner-shell #${readerId} button {
          background: #0891b2 !important;
          border: none !important;
          border-radius: 9999px !important;
          color: #fff !important;
          cursor: pointer;
          font-weight: 600;
          padding: 0.75rem 1.5rem !important;
        }

        .qr-scanner-shell #${readerId} select {
          border-radius: 9999px !important;
          padding: 0.5rem 1rem !important;
        }

        .qr-scanner-shell #${readerId} video {
          border-radius: 1.5rem;
          object-fit: cover;
        }
      `}</style>
    </div>
  );
}