import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { getVisitorKey } from "@/lib/engagement";

const GEO_KEY = "mk-visit-geo";
const LAST_KEY = "mk-visit-last";
const SESSION_KEY = "mk-visit-session";

/** Crawlers, link-preview fetchers and automated browsers are not people, so they are never counted. */
export const BOT_UA =
  /bot|crawl|spider|slurp|facebookexternalhit|whatsapp|telegram|preview|lighthouse|headless|pingdom|uptime|monitor|screenshot|curl|wget|python|node-fetch|axios|go-http|java\//i;

async function fetchJson(url: string, ms: number) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctrl.signal });
    if (!r.ok) throw new Error(String(r.status));
    return await r.json();
  } finally {
    clearTimeout(timer);
  }
}

async function lookupGeo(): Promise<{ country?: string; city?: string }> {
  try {
    const j = await fetchJson("https://ipapi.co/json/", 2500);
    if (j?.country_name) return { country: j.country_name as string, city: j.city as string | undefined };
  } catch { /* fall through to the backup service */ }
  try {
    const j = await fetchJson("https://ipwho.is/", 2500);
    if (j?.success !== false && j?.country) return { country: j.country as string, city: j.city as string | undefined };
  } catch { /* no location this time */ }
  return {};
}

async function getGeo(): Promise<{ country?: string; city?: string }> {
  try {
    const cached = sessionStorage.getItem(GEO_KEY);
    if (cached) return JSON.parse(cached);
  } catch { /* storage unavailable */ }
  const g = await lookupGeo();
  if (g.country) { try { sessionStorage.setItem(GEO_KEY, JSON.stringify(g)); } catch { /* ignore */ } }
  return g;
}

/** A stable id for this browser. If storage is blocked, one id per tab session, so visitors are not merged into one. */
function visitorId(): string {
  const k = getVisitorKey();
  if (k) return k;
  try {
    let s = sessionStorage.getItem(SESSION_KEY);
    if (!s) { s = "s" + Math.random().toString(36).slice(2) + Date.now().toString(36); sessionStorage.setItem(SESSION_KEY, s); }
    return s;
  } catch {
    return "anon" + Math.random().toString(36).slice(2, 10);
  }
}

/** Logs one row per real page view. Skips admin/auth pages, signed-in users (you), bots, and double-fires. */
export function useTrackVisit(pathname: string) {
  useEffect(() => {
    if (pathname.startsWith("/admin") || pathname.startsWith("/auth")) return;
    const ua = navigator.userAgent || "";
    if (BOT_UA.test(ua) || (navigator as Navigator & { webdriver?: boolean }).webdriver) return;
    try {
      const last = JSON.parse(sessionStorage.getItem(LAST_KEY) || "null");
      if (last && last.p === pathname && Date.now() - last.t < 5000) return;
      sessionStorage.setItem(LAST_KEY, JSON.stringify({ p: pathname, t: Date.now() }));
    } catch { /* storage unavailable */ }
    (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (data.session) return; // the site owner or any signed-in user is not a visitor
      } catch { /* treat as signed out */ }
      // Not cancelled when the visitor moves on, so quick page changes are still counted.
      const geo = await getGeo();
      await supabase.from("site_visits").insert({
        visitor_key: visitorId(),
        path: pathname.slice(0, 300),
        referrer: document.referrer ? document.referrer.slice(0, 500) : null,
        user_agent: ua.slice(0, 400),
        country: geo.country ?? null,
        city: geo.city ?? null,
      });
    })();
  }, [pathname]);
}
