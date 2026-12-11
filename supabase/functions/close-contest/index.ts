// Edge Function « close-contest »
// Clôture les concours terminés (gagnants, badges, XP) et ouvre le suivant.
// À appeler toutes les heures par un cron (voir README.md, section « Cron »).
//
// Sécurité : l'appel doit présenter l'en-tête  Authorization: Bearer <CRON_SECRET>.
// Le secret se définit avec :  supabase secrets set CRON_SECRET=...
import { createClient } from "npm:@supabase/supabase-js@2";

Deno.serve(async (req) => {
  const secret = Deno.env.get("CRON_SECRET");
  if (!secret || req.headers.get("Authorization") !== `Bearer ${secret}`) {
    return new Response(JSON.stringify({ error: "unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  // SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont fournis automatiquement par la plateforme
  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );

  const { data, error } = await admin.rpc("close_finished_contests");
  if (error) {
    console.error("close_finished_contests failed", error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }

  return new Response(JSON.stringify(data), {
    headers: { "Content-Type": "application/json" },
  });
});
