import { OWNER_EMAIL } from "@/lib/form-submissions";
import { formStorageConfig } from "@/lib/form-config";
import { NEWSLETTER_SITE_URL } from "@/lib/newsletter-template";

function secret(): string {
  const s = process.env.NEWSLETTER_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.BREVO_DIRECT_API_KEY || process.env.BREVO_API_KEY;
  if (!s) throw new Error("Newsletter signing key is not configured (set BREVO_DIRECT_API_KEY or NEWSLETTER_SECRET).");
  return s;
}

async function hmacHex(message: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret()), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message.trim().toLowerCase()));
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function unsubscribeLink(email: string): Promise<string> {
  const t = await hmacHex(email);
  return `${NEWSLETTER_SITE_URL}/unsubscribe?e=${encodeURIComponent(email)}&t=${t}`;
}

export async function verifyUnsubscribeToken(email: string, token: string): Promise<boolean> {
  const expected = await hmacHex(email);
  if (expected.length !== token.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ token.charCodeAt(i);
  return diff === 0;
}

/** Same project the browser signs in to (the build-time VITE values), so the admin's token is always recognised. */
function projectConfig() {
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const key = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY) as string | undefined;
  if (url && key) return { url, key };
  return formStorageConfig(process.env, {
    VITE_SUPABASE_URL: import.meta.env.VITE_SUPABASE_URL,
    VITE_SUPABASE_PUBLISHABLE_KEY: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
    VITE_SUPABASE_ANON_KEY: import.meta.env.VITE_SUPABASE_ANON_KEY,
  });
}

function supabaseFetch(key: string): typeof fetch {
  return (input, init) => {
    const headers = new Headers(init?.headers);
    if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
    headers.set("apikey", key);
    return fetch(input, { ...init, headers });
  };
}

/** A Supabase client that acts as the signed-in admin (their own access token), so database rules still apply. */
export async function adminClient(accessToken: string) {
  const { createClient } = await import("@supabase/supabase-js");
  const { url, key } = projectConfig();
  const client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${accessToken}` }, fetch: supabaseFetch(key) },
  });
  const { data: who, error: whoErr } = await client.auth.getUser(accessToken);
  if (whoErr || !who?.user) {
    let issuer = "unknown";
    try { issuer = new URL(JSON.parse(atob(accessToken.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).iss).host; } catch { /* ignore */ }
    throw new Error(`[v3] Sign-in not accepted. Your login comes from ${issuer} but the server checked ${new URL(url).host}. (${whoErr?.message ?? "no user"})`);
  }
  const { data, error } = await client.rpc("is_admin");
  if (data === true) return client;
  // Fallback: look the role up directly for this user.
  const { data: role, error: roleErr } = await client.from("user_roles").select("role").eq("user_id", who.user.id).eq("role", "admin").maybeSingle();
  if (role) return client;
  throw new Error(`Admin check failed for ${who.user.email ?? "this account"} (rpc: ${error?.message ?? String(data)}; roles: ${roleErr?.message ?? "no admin role found"}).`);
}

export async function anonClient() {
  const { createClient } = await import("@supabase/supabase-js");
  const { url, key } = projectConfig();
  return createClient(url, key, { auth: { persistSession: false }, global: { fetch: supabaseFetch(key) } });
}

/** Only used when the hosting provider has the service key. Lets a subscriber remove themselves instantly. */
export async function serviceClient() {
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceKey) return null;
  const { createClient } = await import("@supabase/supabase-js");
  const { url } = projectConfig();
  if (process.env.SUPABASE_URL && process.env.SUPABASE_URL !== url) return null; // service key belongs to another project
  return createClient(url, serviceKey, { auth: { persistSession: false }, global: { fetch: supabaseFetch(serviceKey) } });
}

export async function sendNewsletterEmail(to: string, subject: string, html: string, text: string, unsubUrl: string): Promise<{ ok: boolean; error?: string }> {
  const directKey = process.env.BREVO_DIRECT_API_KEY;
  const apiKey = process.env.LOVABLE_API_KEY;
  const connectionKey = process.env.BREVO_API_KEY;
  if (!directKey && (!apiKey || !connectionKey)) return { ok: false, error: "Email service is not configured" };
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (directKey) headers["api-key"] = directKey;
  else if (apiKey && connectionKey) { headers.Authorization = `Bearer ${apiKey}`; headers["X-Connection-Api-Key"] = connectionKey; }
  try {
    const response = await fetch(directKey ? "https://api.brevo.com/v3/smtp/email" : "https://connector-gateway.lovable.dev/brevo/smtp/email", {
      method: "POST",
      headers,
      body: JSON.stringify({
        sender: { name: "Melchizedeck Kakese", email: OWNER_EMAIL },
        to: [{ email: to }],
        replyTo: { email: OWNER_EMAIL, name: "Melchizedeck Kakese" },
        subject,
        htmlContent: html,
        textContent: text,
        headers: { "List-Unsubscribe": `<${unsubUrl}>` },
      }),
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) return { ok: false, error: `[${response.status}] ${(await response.text()).slice(0, 200)}` };
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Network error" };
  }
}
