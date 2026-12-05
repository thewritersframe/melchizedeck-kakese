import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

/**
 * Database client with full access, for trusted server code only. It talks to the same project the site is built for,
 * and needs SUPABASE_SERVICE_ROLE_KEY from that project to be set on the host.
 */
export async function getAdminDb() {
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined) || process.env.SUPABASE_URL;
  if (!url) throw new Error("Server is missing the Supabase address.");
  if (!serviceKey) throw new Error("Server is missing SUPABASE_SERVICE_ROLE_KEY. Add it on Vercel (the key of the same Supabase project) and redeploy.");
  return createClient<Database>(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false, storage: undefined },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (serviceKey.startsWith("sb_") && headers.get("Authorization") === `Bearer ${serviceKey}`) headers.delete("Authorization");
        headers.set("apikey", serviceKey);
        return fetch(input, { ...init, headers });
      },
    },
  });
}
