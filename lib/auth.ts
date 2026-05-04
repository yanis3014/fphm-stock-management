import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import type { Profile } from "@/types";

/** Temporaire : tout utilisateur connecté peut gérer le catalogue / import-export */
export function canManageProducts(profile: Profile | null) {
  return profile !== null;
}

export async function getProfile(): Promise<Profile | null> {
  const supabase = createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return null;
  }

  const { data } = await supabase
    .from("profiles")
    .select("id, full_name, role, email")
    .eq("id", user.id)
    .maybeSingle();

  return (
    data ?? {
      id: user.id,
      full_name: user.email?.split("@")[0] ?? "Utilisateur",
      role: "enseignant",
      email: user.email ?? null,
    }
  );
}

export async function requireProductManager() {
  const profile = await getProfile();

  if (!profile) {
    redirect("/auth/login");
  }

  return profile;
}
