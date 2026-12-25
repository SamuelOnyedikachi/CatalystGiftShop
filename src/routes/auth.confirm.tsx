import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { CheckCircle2, CircleAlert, LoaderCircle } from "lucide-react";
import type { EmailOtpType } from "@supabase/supabase-js";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

const allowedTypes = new Set<EmailOtpType>([
  "signup",
  "invite",
  "magiclink",
  "recovery",
  "email_change",
  "email",
]);

export const Route = createFileRoute("/auth/confirm")({
  validateSearch: (search: Record<string, unknown>) => ({
    tokenHash: typeof search.token_hash === "string" ? search.token_hash : "",
    type: typeof search.type === "string" && allowedTypes.has(search.type as EmailOtpType)
      ? (search.type as EmailOtpType)
      : null,
  }),
  head: () => ({
    meta: [
      { title: "Confirm your email — Catalyst Gift Shop" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: ConfirmEmailPage,
});

function ConfirmEmailPage() {
  const { tokenHash, type } = Route.useSearch();
  const [state, setState] = useState<"loading" | "success" | "error">("loading");

  useEffect(() => {
    let active = true;

    const confirm = async () => {
      if (!tokenHash || !type) {
        setState("error");
        return;
      }

      const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
      if (!active) return;
      if (error) {
        setState("error");
        return;
      }

      if (type === "signup") {
        void supabase.functions
          .invoke("account-notifications", { body: { event: "welcome" } })
          .then(({ error: notificationError }) => {
            if (notificationError) console.warn("Could not send welcome email.", notificationError);
          });
      }

      setState("success");
      window.history.replaceState({}, "", "/auth/confirm");
    };

    void confirm();
    return () => {
      active = false;
    };
  }, [tokenHash, type]);

  return (
    <main className="mx-auto flex min-h-[65vh] max-w-xl items-center justify-center px-4 py-12">
      <section className="w-full rounded-3xl border bg-card p-6 text-center shadow-soft sm:p-10">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-gold/10 text-gold">
          {state === "loading" ? (
            <LoaderCircle className="h-6 w-6 animate-spin" />
          ) : state === "success" ? (
            <CheckCircle2 className="h-6 w-6" />
          ) : (
            <CircleAlert className="h-6 w-6" />
          )}
        </span>
        <p className="mt-5 text-xs font-semibold uppercase tracking-[0.16em] text-gold">
          Catalyst Gift Shop
        </p>
        <h1 className="mt-2 font-display text-2xl font-semibold">
          {state === "loading"
            ? "Confirming your email…"
            : state === "success"
              ? "Your email is confirmed"
              : "This confirmation link has expired"}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          {state === "loading"
            ? "We’re securely finishing your account setup."
            : state === "success"
              ? "Your Catalyst account is ready. You can now sign in."
              : "Request a new confirmation email from the sign-up page and try again."}
        </p>
        {state !== "loading" && (
          <Button asChild className="mt-6 rounded-full">
            <Link to={state === "success" ? "/sign-in" : "/sign-up"}>
              {state === "success" ? "Continue to sign in" : "Return to sign up"}
            </Link>
          </Button>
        )}
      </section>
    </main>
  );
}
