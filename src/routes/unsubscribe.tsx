import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { SiteLayout } from "@/components/site/SiteLayout";
import { Button } from "@/components/ui/button";
import { unsubscribeNewsletter } from "@/lib/newsletter.functions";

export const Route = createFileRoute("/unsubscribe")({
  validateSearch: (s: Record<string, unknown>) => ({ e: typeof s.e === "string" ? s.e : "", t: typeof s.t === "string" ? s.t : "" }),
  head: () => ({ meta: [{ title: "Unsubscribe | Melchizedeck Kakese" }, { name: "robots", content: "noindex, nofollow" }] }),
  component: Unsubscribe,
});

function Unsubscribe() {
  const { e, t } = Route.useSearch();
  const run = useServerFn(unsubscribeNewsletter);
  const [state, setState] = useState<"idle" | "busy" | "removed" | "requested" | "error">("idle");
  const [msg, setMsg] = useState("");

  async function go() {
    setState("busy");
    try {
      const r = await run({ data: { email: e, token: t } });
      setState(r.status);
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Something went wrong.");
      setState("error");
    }
  }

  return (
    <SiteLayout>
      <section className="mx-auto max-w-xl px-4 py-20 text-center sm:px-6">
        <h1 className="font-serif text-3xl text-cream">Unsubscribe</h1>
        {!e || !t ? (
          <p className="mt-6 text-muted-foreground">This link is incomplete. Please use the unsubscribe link from the email.</p>
        ) : state === "removed" ? (
          <p className="mt-6 text-muted-foreground">Done. {e} will not receive any more newsletters.</p>
        ) : state === "requested" ? (
          <p className="mt-6 text-muted-foreground">Request received. {e} will be removed from the list shortly.</p>
        ) : (
          <>
            <p className="mt-6 text-muted-foreground">Stop sending newsletters to <strong className="text-foreground">{e}</strong>?</p>
            {state === "error" && <p className="mt-3 text-sm text-destructive">{msg}</p>}
            <Button className="mt-6 bg-gold text-primary-foreground hover:opacity-90" disabled={state === "busy"} onClick={go}>
              {state === "busy" ? "Working…" : "Yes, unsubscribe me"}
            </Button>
          </>
        )}
      </section>
    </SiteLayout>
  );
}
