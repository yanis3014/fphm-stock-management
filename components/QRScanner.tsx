"use client";

import { useEffect, useId, useRef } from "react";
import { Html5Qrcode } from "html5-qrcode"; // Attention: On importe Html5Qrcode et non Html5QrcodeScanner

interface QRScannerProps {
  onScanSuccess: (text: string) => void;
  onScanError?: (err: unknown) => void;
  /** Appelé quand la caméra ne peut pas démarrer (permission refusée, aucune caméra…). */
  onCameraError?: (err: unknown) => void;
}

export default function QRScanner({
  onScanSuccess,
  onScanError,
  onCameraError,
}: QRScannerProps) {
  const reactId = useId();
  const readerId = `qr-reader-${reactId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const html5QrCodeRef = useRef<Html5Qrcode | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    let isActive = true;

    // Initialise l'instance principale
    const html5QrCode = new Html5Qrcode(readerId);
    html5QrCodeRef.current = html5QrCode;

    const startScanner = async () => {
      try {
        await html5QrCode.start(
          { facingMode: "environment" }, // "user" = caméra de devant (selfie). Mets "environment" si tu veux la caméra arrière.
          {
            fps: 10,
            qrbox: (viewportWidth, viewportHeight) => {
              const edge = Math.floor(
                Math.min(viewportWidth, viewportHeight) * 0.72,
              );
              return { width: edge, height: edge };
            },
            aspectRatio: 1,
          },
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
      } catch (err) {
        console.error("Erreur au lancement de la caméra :", err);
        if (isActive) {
          onCameraError?.(err);
        }
      }
    };

    startScanner();

    // Nettoyage au démontage du composant
    return () => {
      isActive = false;
      if (html5QrCode.isScanning) {
        html5QrCode
          .stop()
          .then(() => {
            html5QrCode.clear();
          })
          .catch(console.error);
      } else {
        html5QrCode.clear();
      }
    };
  }, [onCameraError, onScanError, onScanSuccess, readerId]);

  return (
    <div
      role="region"
      aria-label="Caméra de lecture des QR codes"
      className="qr-scanner-shell relative overflow-hidden rounded-3xl bg-slate-950"
    >
      <div
        id={readerId}
        className="min-h-[320px] text-slate-100 md:min-h-[520px]"
      />

      {/* Ton calque visuel (le carré en pointillé cyan) */}
      <div
        className="pointer-events-none absolute inset-0 flex items-center justify-center p-10"
        aria-hidden="true"
      >
        <div className="h-60 w-60 rounded-3xl border-4 border-white shadow-[0_0_0_9999px_rgba(15,23,42,0.35)] md:h-80 md:w-80" />
      </div>

      {/* Le CSS est beaucoup plus court car Html5Qrcode n'injecte pas d'interface indésirable */}
      <style jsx global>{`
        .qr-scanner-shell #${readerId} video {
          border-radius: 1.5rem;
          object-fit: cover;
          width: 100% !important;
          height: 100% !important;
        }
      `}</style>
    </div>
  );
}
