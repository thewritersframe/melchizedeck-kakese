import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

/** Public: returns a short-lived download link for a book's softcopy, only if the reader has unlocked it (or it is free). */
export const getBookDownload = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ itemId: z.string().uuid(), email: z.string().max(255).optional() }).parse(input))
  .handler(async ({ data }) => {
    const { getAdminDb } = await import("@/lib/admin-db.server");
    const supabaseAdmin = await getAdminDb();
    const { data: item } = await supabaseAdmin.from("content_items").select("id, title, meta, published").eq("id", data.itemId).maybeSingle();
    if (!item || !item.published) throw new Error("This book is not available.");
    const meta = (item.meta ?? {}) as { pdf_path?: string; locked?: boolean };
    const path = typeof meta.pdf_path === "string" ? meta.pdf_path : "";
    if (!path || !path.startsWith("books/") || path.includes("..")) throw new Error("No download is available for this book yet.");

    if (meta.locked) {
      const email = (data.email ?? "").trim().toLowerCase();
      if (!email.includes("@")) throw new Error("Enter the email you used to unlock this book.");
      const { data: rows } = await supabaseAdmin.from("unlocks").select("expires_at").eq("email", email).eq("item_id", item.id);
      const ok = (rows ?? []).some((r) => !r.expires_at || new Date(r.expires_at).getTime() > Date.now());
      if (!ok) throw new Error("Unlock this book first to download it.");
    }

    const ext = (path.split(".").pop() || "pdf").toLowerCase();
    const filename = `${item.title.trim().replace(/[^\w\- ]+/g, "").replace(/\s+/g, "-").slice(0, 80) || "book"}.${ext}`;
    const { data: signed, error } = await supabaseAdmin.storage.from("media").createSignedUrl(path, 300, { download: filename });
    if (error || !signed?.signedUrl) throw new Error("Could not prepare the download. Please try again.");
    return { url: signed.signedUrl };
  });
