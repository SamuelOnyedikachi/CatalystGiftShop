import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { KeyRound, Mail } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/use-auth";
import { getAuthErrorMessage } from "@/lib/auth-error-message";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { authRedirectUrl } from "@/lib/seo";

export const Route = createFileRoute("/reset-password")({
  head: () => ({ meta: [{ title: "Reset your password — Catalyst Gift Shop" }, { name: "robots", content: "noindex,nofollow" }] }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const { session, loading } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const sendRecovery = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    setMessage("");
    const { error: recoveryError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: authRedirectUrl("/reset-password"),
    });
    if (recoveryError) {
      setError(getAuthErrorMessage(recoveryError.message, "sign-in"));
    } else {
      setMessage("If an account exists for that address, Supabase will send a secure password reset email.");
    }
    setSubmitting(false);
  };

  const savePassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    setMessage("");
    if (password.length < 8) {
      setError("Use at least 8 characters for your new password.");
      setSubmitting(false);
      return;
    }
    if (password !== confirmPassword) {
      setError("Your passwords do not match.");
      setSubmitting(false);
      return;
    }
    const { error: updateError } = await supabase.auth.updateUser({ password });
    if (updateError) {
      setError(getAuthErrorMessage(updateError.message, "sign-in"));
    } else {
      setMessage("Your password has been updated. You can now sign in with it.");
      setPassword("");
      setConfirmPassword("");
      await supabase.auth.signOut();
    }
    setSubmitting(false);
  };

  return (
    <section className="mx-auto flex min-h-[70dvh] max-w-lg items-center px-5 py-10">
      <div className="w-full rounded-3xl border border-border/70 bg-card p-6 shadow-soft sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-gold">Account security</p>
        <h1 className="mt-2 font-display text-3xl font-semibold sm:text-4xl">
          {session ? "Choose a new password" : "Reset your password"}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {session
            ? "Enter a new password for your Catalyst Gift Shop account."
            : "We’ll send a secure reset link if an account exists for the email address you enter."}
        </p>

        {loading ? (
          <p className="mt-6 text-sm text-muted-foreground">Checking your secure reset session…</p>
        ) : session ? (
          <form onSubmit={savePassword} className="mt-6 space-y-4">
            <label className="block space-y-1.5 text-sm font-medium">
              New password
              <span className="relative block">
                <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input type="password" autoComplete="new-password" required minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} className="h-11 bg-background pl-10" />
              </span>
            </label>
            <label className="block space-y-1.5 text-sm font-medium">
              Confirm new password
              <Input type="password" autoComplete="new-password" required minLength={8} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className="h-11 bg-background" />
            </label>
            {(error || message) && <p role={error ? "alert" : "status"} className={`text-sm ${error ? "text-destructive" : "text-foreground"}`}>{error || message}</p>}
            <Button type="submit" disabled={submitting} className="h-11 w-full rounded-full">{submitting ? "Updating…" : "Update password"}</Button>
          </form>
        ) : (
          <form onSubmit={sendRecovery} className="mt-6 space-y-4">
            <label className="block space-y-1.5 text-sm font-medium">
              Email address
              <span className="relative block">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input type="email" autoComplete="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} className="h-11 bg-background pl-10" />
              </span>
            </label>
            {(error || message) && <p role={error ? "alert" : "status"} className={`text-sm ${error ? "text-destructive" : "text-foreground"}`}>{error || message}</p>}
            <Button type="submit" disabled={submitting} className="h-11 w-full rounded-full">{submitting ? "Sending…" : "Send reset link"}</Button>
          </form>
        )}
        <p className="mt-5 text-center text-sm text-muted-foreground">
          <Link to="/sign-in" className="font-semibold text-foreground underline underline-offset-4">Back to sign in</Link>
        </p>
      </div>
    </section>
  );
}
