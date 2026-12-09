import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

/** Public: returns a short-lived download link for a book's softcopy, only if the reader has unlocked it (or it is free). */
export const getBookDownload = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ itemId: z.string().uuid(), email: z.string().max(255).optional() }).parse(input))
  .handler(async ({ data }) => {
    const { getAdminDb } = await import("@/lib/admin-db.server");
    const supabaseAdmin = await getAdminDb();
    const { data: item, error: itemError } = await supabaseAdmin.from("content_items").select("id, title, meta, published").eq("id", data.itemId).maybeSingle();
    if (itemError) {
      console.error("[download] lookup failed:", itemError.message);
      throw new Error(`Could not read the book from the database: ${itemError.message}. Check SUPABASE_SERVICE_ROLE_KEY on Vercel.`);
    }
    if (!item) throw new Error("This book was not found in the database this server is connected to.");
    if (!item.published) throw new Error("This book is not published.");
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
    if (error || !signed?.signedUrl) {
      console.error("[download] signed url failed:", error?.message);
      throw new Error(`Could not prepare the download${error?.message ? `: ${error.message}` : ""}. Please try again.`);
    }
    return { url: signed.signedUrl };
  });
