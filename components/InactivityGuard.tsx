"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase-client";

const STORAGE_KEY = "labo-stock:last-activity";
const INACTIVITY_LIMIT_MS = 30 * 60 * 1000; // 30 minutes — ajuste selon tes besoins
const WARNING_BEFORE_MS = 2 * 60 * 1000; // prévient 2 minutes avant la déconnexion
const CHECK_INTERVAL_MS = 15 * 1000; // vérifie toutes les 15s

const ACTIVITY_EVENTS = [
  "mousedown",
  "keydown",
  "touchstart",
  "scroll",
] as const;

export function InactivityGuard() {
  const router = useRouter();
  const [warning, setWarning] = useState(false);
  const stayButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    function markActive() {
      localStorage.setItem(STORAGE_KEY, Date.now().toString());
    }

    async function checkInactivity() {
      const last = Number(localStorage.getItem(STORAGE_KEY) ?? Date.now());
      const idle = Date.now() - last;

      if (idle > INACTIVITY_LIMIT_MS) {
        await supabase.auth.signOut();
        localStorage.removeItem(STORAGE_KEY);
        setWarning(false);
        router.replace("/auth/login");
        return;
      }

      setWarning(idle > INACTIVITY_LIMIT_MS - WARNING_BEFORE_MS);
    }

    // Initialise au montage si aucune activité connue
    if (!localStorage.getItem(STORAGE_KEY)) {
      markActive();
    }

    // Tant que l'avertissement est affiché, l'activité ne le masque pas toute seule :
    // seul le bouton "Rester connecté" prolonge la session.
    function onActivity() {
      const last = Number(localStorage.getItem(STORAGE_KEY) ?? Date.now());
      if (Date.now() - last <= INACTIVITY_LIMIT_MS - WARNING_BEFORE_MS) {
        markActive();
      }
    }

    ACTIVITY_EVENTS.forEach((event) =>
      window.addEventListener(event, onActivity),
    );
    const intervalId = window.setInterval(checkInactivity, CHECK_INTERVAL_MS);

    // Vérifie aussi dès l'ouverture/retour sur l'onglet (ex: PC réveillé après une pause)
    document.addEventListener("visibilitychange", checkInactivity);

    return () => {
      ACTIVITY_EVENTS.forEach((event) =>
        window.removeEventListener(event, onActivity),
      );
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", checkInactivity);
    };
  }, [router]);

  useEffect(() => {
    if (warning) {
      stayButtonRef.current?.focus();
    }
  }, [warning]);

  function stayConnected() {
    localStorage.setItem(STORAGE_KEY, Date.now().toString());
    setWarning(false);
  }

  if (!warning) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-slate-950/50 p-4 sm:items-center">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="inactivity-title"
        aria-describedby="inactivity-desc"
        className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-2xl"
      >
        <h2 id="inactivity-title" className="font-heading text-xl font-bold">
          Toujours là ?
        </h2>
        <p id="inactivity-desc" className="text-muted-foreground">
          Sans action de votre part, vous serez déconnecté dans moins de 2
          minutes, pour protéger l&apos;accès au stock.
        </p>
        <button
          ref={stayButtonRef}
          type="button"
          onClick={stayConnected}
          className="btn btn-primary btn-lg w-full"
        >
          Rester connecté
        </button>
      </div>
    </div>
  );
}
