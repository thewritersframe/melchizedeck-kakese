import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

/** Public: returns a short-lived download link for a book's softcopy, only if the reader has unlocked it (or it is free). */
export const getBookDownload = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ itemId: z.string().uuid(), email: z.string().max(255).optional() }).parse(input))
  .handler(async ({ data }) => {
    const { prepareBookDownload, KeyRejectedError, DOWNLOAD_ORIGIN } = await import("@/lib/book-download.server");
    try {
      return await prepareBookDownload(data.itemId, data.email);
    } catch (e) {
      const missingKey = e instanceof Error && e.message.includes("SUPABASE_SERVICE_ROLE_KEY");
      if (!(e instanceof KeyRejectedError) && !missingKey) throw e;
    }
    // This host's server key is missing or rejected: let the Lovable-hosted site prepare the link instead.
    const res = await fetch(`${DOWNLOAD_ORIGIN}/api/public/book-download`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(data),
    }).catch(() => null);
    const body = (await res?.json().catch(() => null)) as { url?: string; error?: string } | null;
    if (!res?.ok || !body?.url) throw new Error(body?.error ?? "Could not prepare the download. Please try again.");
    return { url: body.url };
  });
