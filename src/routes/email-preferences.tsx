import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { CheckCircle2, Mail, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/use-auth";

export const Route = createFileRoute("/email-preferences")({
  head: () => ({
    meta: [
      { title: "Email preferences — Catalyst Gift Shop" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: EmailPreferencesPage,
});

function EmailPreferencesPage() {
  const { session, loading: authLoading } = useAuth();
  const [optedIn, setOptedIn] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    if (!session) {
      setLoading(false);
      return () => { active = false; };
    }
    void supabase
      .from("users")
      .select("marketing_email_opt_in")
      .eq("id", session.user.id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!active) return;
        if (error) setMessage("Could not load your email preferences. Please try again.");
        else setOptedIn(Boolean(data?.marketing_email_opt_in));
        setLoading(false);
      });
    return () => { active = false; };
  }, [session]);

  const updatePreference = async (nextValue: boolean) => {
    setSaving(true);
    setMessage("");
    const { data, error } = await supabase.rpc("set_marketing_email_preference", { _opt_in: nextValue });
    if (error || !data) {
      setMessage("We couldn’t save this change. Please try again.");
    } else {
      setOptedIn(nextValue);
      setMessage(nextValue ? "You’re subscribed to Catalyst Gift Shop offers." : "You’re unsubscribed from marketing emails.");
    }
    setSaving(false);
  };

  return (
    <main className="mx-auto flex min-h-[65vh] max-w-xl items-center justify-center px-4 py-12">
      <section className="w-full rounded-3xl border bg-card p-6 text-center shadow-soft sm:p-10">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-gold/10 text-gold">
          {optedIn ? <MailCheck className="h-6 w-6" /> : <Mail className="h-6 w-6" />}
        </span>
        <p className="mt-5 text-xs font-semibold uppercase tracking-[0.16em] text-gold">Your account</p>
        <h1 className="mt-2 font-display text-2xl font-semibold">Email preferences</h1>
        {authLoading || loading ? (
          <p className="mt-3 text-sm text-muted-foreground">Loading your preferences…</p>
        ) : !session ? (
          <>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">Sign in to manage promotional email preferences.</p>
            <Button asChild className="mt-6 rounded-full"><Link to="/sign-in">Sign in</Link></Button>
          </>
        ) : (
          <>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              Choose whether Catalyst Gift Shop can email you store news, seasonal collections, and special offers. Order and account emails are not affected.
            </p>
            <p className="mt-4 text-sm text-foreground">{session.user.email}</p>
            {message && <p role="status" className="mt-4 text-sm text-muted-foreground">{message}</p>}
            <Button
              onClick={() => void updatePreference(!optedIn)}
              disabled={saving}
              variant={optedIn ? "outline" : "default"}
              className="mt-6 rounded-full"
            >
              {saving ? "Saving…" : optedIn ? "Unsubscribe from offers" : <><CheckCircle2 className="mr-2 h-4 w-4" />Subscribe to offers</>}
            </Button>
          </>
        )}
      </section>
    </main>
  );
}
