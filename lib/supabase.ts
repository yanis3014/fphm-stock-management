import {
  createBrowserClient,
  createServerClient,
} from "@supabase/auth-helpers-nextjs";

export type Profile = {
  id: string;
  full_name: string;
  role: "technicien" | "enseignant" | "admin";
  email: string | null;
  created_at: string;
};

export function createClientComponentClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}

export function createServerComponentClient() {
  const { cookies } = require("next/headers") as typeof import("next/headers");
  const cookieStore = cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
      },
    },
  );
}

export async function getUser() {
  const supabase = createServerComponentClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return user;
}

export async function getProfile(userId?: string) {
  const user = userId ? null : await getUser();
  const profileId = userId ?? user?.id;

  if (!profileId) {
    return null;
  }

  const supabase = createServerComponentClient();
  const { data } = await supabase
    .from("profiles")
    .select("id, full_name, role, email, created_at")
    .eq("id", profileId)
    .maybeSingle<Profile>();

  return data;
}

export async function signOut() {
  const supabase = createServerComponentClient();
  await supabase.auth.signOut();
}
