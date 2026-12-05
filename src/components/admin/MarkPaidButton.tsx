import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { markOrderPaid } from "@/lib/mark-paid.functions";

export function MarkPaidButton({ kind, id, onDone }: { kind: "purchase" | "donation"; id: string; onDone: () => void }) {
  const mark = useServerFn(markOrderPaid);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  async function go() {
    setBusy(true);
    try {
      const { data } = await supabase.auth.getSession();
      const accessToken = data.session?.access_token;
      if (!accessToken) throw new Error("Please sign in again.");
      await mark({ data: { accessToken, kind, id } });
      toast.success(kind === "purchase" ? "Marked as paid. The buyer can now access the work." : "Marked as paid.");
      onDone();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
    finally { setBusy(false); setConfirming(false); }
  }
  if (!confirming) return <button type="button" className="rounded-md border border-gold/50 px-2 py-0.5 text-xs text-gold hover:bg-gold/10" onClick={() => setConfirming(true)}>Mark as paid</button>;
  return (
    <span className="inline-flex items-center gap-2 text-xs">
      <span className="text-muted-foreground">I received this payment:</span>
      <button type="button" disabled={busy} className="rounded-md bg-gold px-2 py-0.5 text-primary-foreground" onClick={go}>{busy ? <Loader2 className="h-3 w-3 animate-spin" /> : "Yes, confirm"}</button>
      <button type="button" disabled={busy} className="text-muted-foreground underline" onClick={() => setConfirming(false)}>Cancel</button>
    </span>
  );
}
