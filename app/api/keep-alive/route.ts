import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

// Empêche Next.js de mettre cette route en cache (sinon Vercel ne fera pas de vraie requête)
export const dynamic = "force-dynamic";

export async function GET() {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );

  try {
    // Requête ultra-légère pour simuler une activité
    const { error } = await supabase.from("products").select("id").limit(1);

    if (error) throw error;

    return NextResponse.json({
      status: "Ping réussi, Supabase est réveillé !",
      time: new Date().toISOString(),
    });
  } catch (error) {
    return NextResponse.json(
      { status: "Erreur lors du ping", error },
      { status: 500 },
    );
  }
}
