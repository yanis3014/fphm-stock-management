"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase-client";

const STORAGE_KEY = "labo-stock:last-activity";
const INACTIVITY_LIMIT_MS = 30 * 60 * 1000; // 30 minutes — ajuste selon tes besoins
const CHECK_INTERVAL_MS = 30 * 1000; // vérifie toutes les 30s

const ACTIVITY_EVENTS = [
  "mousedown",
  "keydown",
  "touchstart",
  "scroll",
] as const;

export function InactivityGuard() {
  const router = useRouter();

  useEffect(() => {
    function markActive() {
      localStorage.setItem(STORAGE_KEY, Date.now().toString());
    }

    async function checkInactivity() {
      const last = Number(localStorage.getItem(STORAGE_KEY) ?? Date.now());
      if (Date.now() - last > INACTIVITY_LIMIT_MS) {
        await supabase.auth.signOut();
        localStorage.removeItem(STORAGE_KEY);
        router.replace("/auth/login");
      }
    }

    // Initialise au montage si aucune activité connue
    if (!localStorage.getItem(STORAGE_KEY)) {
      markActive();
    }

    ACTIVITY_EVENTS.forEach((event) =>
      window.addEventListener(event, markActive),
    );
    const intervalId = window.setInterval(checkInactivity, CHECK_INTERVAL_MS);

    // Vérifie aussi dès l'ouverture/retour sur l'onglet (ex: PC réveillé après une pause)
    document.addEventListener("visibilitychange", checkInactivity);

    return () => {
      ACTIVITY_EVENTS.forEach((event) =>
        window.removeEventListener(event, markActive),
      );
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", checkInactivity);
    };
  }, [router]);

  return null;
}
