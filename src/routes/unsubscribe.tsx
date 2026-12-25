import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { CheckCircle2, MailX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/unsubscribe")({
  validateSearch: (search: Record<string, unknown>) => ({
    token: typeof search.token === "string" ? search.token : "",
  }),
  head: () => ({
    meta: [
      { title: "Email preferences — Catalyst Gift Shop" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: UnsubscribePage,
});

function UnsubscribePage() {
  const { token } = Route.useSearch();
  const [submitting, setSubmitting] = useState(false);
  const [complete, setComplete] = useState(false);
  const [message, setMessage] = useState("");

  const unsubscribe = async () => {
    if (!token) {
      setMessage("This unsubscribe link is missing or invalid.");
      return;
    }
    setSubmitting(true);
    setMessage("");
    const { data, error } = await supabase.rpc("unsubscribe_from_marketing", { _token: token });
    if (error) {
      setMessage("We couldn’t update your email preferences. Please try again later.");
    } else {
      setComplete(true);
      setMessage(data ? "You have been unsubscribed from marketing emails." : "This email address is already unsubscribed.");
    }
    setSubmitting(false);
  };

  return (
    <main className="mx-auto flex min-h-[65vh] max-w-xl items-center justify-center px-4 py-12">
      <section className="w-full rounded-3xl border bg-card p-6 text-center shadow-soft sm:p-10">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-gold/10 text-gold">
          {complete ? <CheckCircle2 className="h-6 w-6" /> : <MailX className="h-6 w-6" />}
        </span>
        <p className="mt-5 text-xs font-semibold uppercase tracking-[0.16em] text-gold">Email preferences</p>
        <h1 className="mt-2 font-display text-2xl font-semibold">{complete ? "Preference updated" : "Unsubscribe from offers?"}</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          {message || "You’ll stop receiving Catalyst Gift Shop promotions. This won’t affect account or order-related messages."}
        </p>
        {!complete && (
          <Button onClick={() => void unsubscribe()} disabled={submitting || !token} className="mt-6 rounded-full">
            {submitting ? "Updating preferences…" : "Unsubscribe"}
          </Button>
        )}
      </section>
    </main>
  );
}
