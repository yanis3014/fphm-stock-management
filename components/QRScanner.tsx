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
    if (typeof window === "undefined" || scannerRef.current) {
      return;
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
        videoConstraints: {
          facingMode: { ideal: "environment" },
        },
      },
      false,
    );

    scannerRef.current = scanner;
    scanner.render(
      (decodedText) => onScanSuccess(decodedText),
      (errorMessage) => onScanError?.(errorMessage),
    );

    return () => {
      const activeScanner = scannerRef.current;
      scannerRef.current = null;

      void activeScanner?.clear().catch(() => {
        // The scanner can already be stopped by the library UI during teardown.
      });
    };
  }, [onScanError, onScanSuccess, readerId]);

  return (
    <div className="relative overflow-hidden rounded-3xl border border-white/20 bg-slate-950 shadow-2xl">
      <div id={readerId} className="min-h-[320px] text-slate-100 md:min-h-[520px]" />
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-10">
        <div className="h-60 w-60 animate-pulse rounded-3xl border-4 border-dashed border-cyan-300/95 shadow-[0_0_0_9999px_rgba(15,23,42,0.30)] md:h-80 md:w-80" />
      </div>
    </div>
  );
}
