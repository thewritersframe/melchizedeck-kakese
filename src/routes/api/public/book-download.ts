import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const Body = z.object({ itemId: z.string().uuid(), email: z.string().max(255).optional() });

/** Prepares a book download for other hosts of this site (e.g. Vercel) that have no valid server key. Same access checks as the in-app button. */
export const Route = createFileRoute("/api/public/book-download")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let input: z.infer<typeof Body>;
        try { input = Body.parse(await request.json()); } catch { return Response.json({ error: "Invalid request" }, { status: 400 }); }
        const { prepareBookDownload, KeyRejectedError } = await import("@/lib/book-download.server");
        try {
          return Response.json(await prepareBookDownload(input.itemId, input.email), { headers: { "cache-control": "no-store" } });
        } catch (e) {
          if (e instanceof KeyRejectedError) return Response.json({ error: "Download service unavailable" }, { status: 503 });
          return Response.json({ error: e instanceof Error ? e.message : "Download failed" }, { status: 403 });
        }
      },
    },
  },
});
