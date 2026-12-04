import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { getBookDownload } from "@/lib/downloads.functions";

export function DownloadButton({ itemId, email }: { itemId: string; email: string }) {
  const get = useServerFn(getBookDownload);
  const [busy, setBusy] = useState(false);
  async function go() {
    setBusy(true);
    try {
      const { url } = await get({ data: { itemId, email } });
      window.location.href = url;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Download failed");
    } finally { setBusy(false); }
  }
  return (
    <button type="button" onClick={go} disabled={busy} className="inline-flex items-center rounded-md bg-gold px-3 py-1.5 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-60">
      {busy ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <Download className="mr-1 h-3.5 w-3.5" />} Download PDF
    </button>
  );
}
