type FormEnvironment = {
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
  SUPABASE_PUBLISHABLE_KEY?: string;
  VITE_SUPABASE_URL?: string;
  VITE_SUPABASE_PUBLISHABLE_KEY?: string;
  VITE_SUPABASE_ANON_KEY?: string;
};

/**
 * Picks the Supabase project the server talks to. The values the site was built with come first, so the server always
 * reads and writes the same database the visitor's browser (and the admin page) uses. Hosting variables are only a fallback.
 */
export function formStorageConfig(env: FormEnvironment, bundled: FormEnvironment) {
  const bundledUrl = bundled.VITE_SUPABASE_URL;
  const bundledKey = bundled.VITE_SUPABASE_PUBLISHABLE_KEY || bundled.VITE_SUPABASE_ANON_KEY;
  if (bundledUrl && bundledKey) return { url: bundledUrl, key: bundledKey };
  const url = env.VITE_SUPABASE_URL || env.SUPABASE_URL || bundledUrl;
  const key = env.VITE_SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_ANON_KEY || env.SUPABASE_PUBLISHABLE_KEY || env.SUPABASE_ANON_KEY || bundledKey;
  if (!url || !key) throw new Error("Submission storage is not configured");
  return { url, key };
}
