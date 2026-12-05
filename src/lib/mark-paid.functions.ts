import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

/** Admin only: confirm a manual payment (till, QR or pay link) so the buyer's access is unlocked. */
export const markOrderPaid = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ accessToken: z.string().min(20), kind: z.enum(["purchase", "donation"]), id: z.string().uuid() }).parse(input))
  .handler(async ({ data }) => {
    const { adminClient } = await import("@/lib/newsletter.server");
    const client = await adminClient(data.accessToken); // acts as the signed-in admin, so database rules still apply
    const now = new Date().toISOString();

    if (data.kind === "donation") {
      const { getAdminDb } = await import("@/lib/admin-db.server");
    const supabaseAdmin = await getAdminDb();
      const { error } = await supabaseAdmin.from("donations").update({ status: "paid", provider_ref: "manual", paid_at: now }).eq("id", data.id).neq("status", "paid");
      if (error) throw new Error(`Could not mark the contribution as paid (${error.message}).`);
      return { ok: true };
    }

    const { data: purchase, error: pErr } = await client.from("purchases").select("id, email, item_id, amount, status").eq("id", data.id).maybeSingle();
    if (pErr || !purchase) throw new Error("Purchase not found.");
    if (purchase.status === "paid") return { ok: true };

    const { data: settings } = await client.from("site_settings").select("value").eq("key", "payments").maybeSingle();
    const pay = (settings?.value ?? {}) as { bundle_minutes?: number; standard_price?: number };
    const standard = Number(pay.standard_price ?? 0);
    const qualifies = standard > 0 && Number(purchase.amount) >= standard;
    const bundleMs = Math.max(1, Number(pay.bundle_minutes ?? 60)) * 60 * 1000;
    const bundleExpires = qualifies ? new Date(Date.now() + bundleMs).toISOString() : null;

    const { error: uErr } = await client.from("purchases").update({ status: "paid", provider_ref: "manual", paid_at: now, bundle_expires_at: bundleExpires }).eq("id", purchase.id);
    if (uErr) throw new Error(`Could not mark the purchase as paid (${uErr.message}).`);

    if (purchase.item_id) {
      const { error: lErr } = await client.from("unlocks").upsert({ email: purchase.email, item_id: purchase.item_id, source: "purchase" }, { onConflict: "email,item_id" });
      if (lErr) throw new Error(`Marked as paid, but the unlock failed (${lErr.message}). Press the button again.`);
    }
    return { ok: true };
  });
