import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { Eye, EyeOff } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { getAuthErrorMessage } from "@/lib/auth-error-message";
import { useAuth } from "@/lib/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { authRedirectUrl } from "@/lib/seo";

export const Route = createFileRoute("/sign-in")({
  head: () => ({ meta: [{ title: "Sign in — Catalyst Gift Shop" }, { name: "robots", content: "noindex,follow" }] }),
  component: SignInPage,
});

function SignInPage() {
  const { session, isAdmin, loading, error: authError } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
    if (signInError) setError(getAuthErrorMessage(signInError.message, "sign-in"));
    setSubmitting(false);
  };

  const continueWithGoogle = async () => {
    setSubmitting(true);
    setError("");
    try {
      const { error: googleError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: authRedirectUrl("/sign-in") },
      });
      if (googleError) setError(googleError.message);
    } catch (googleError) {
      console.error("Could not start Google sign-in", googleError);
      setError(
        googleError instanceof Error ? googleError.message : "Could not start Google sign-in.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const signOut = async () => {
    setError("");
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) setError(signOutError.message);
  };

  return (
    <section className="mx-auto flex min-h-[70dvh] max-w-lg items-center px-5 py-10 md:px-0">
      <div className="w-full rounded-3xl border border-border/70 bg-card p-6 shadow-soft sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-gold">Your account</p>
        <h1 className="mt-2 font-display text-3xl font-semibold sm:text-4xl">Welcome back</h1>
        {loading ? (
          <p className="mt-5 text-sm text-muted-foreground">Checking your account…</p>
        ) : session ? (
          <div className="mt-5 space-y-4">
            <p className="text-sm text-muted-foreground">Signed in as {session.user.email}</p>
            {authError && (
              <p role="alert" className="text-sm text-destructive">
                Could not verify admin access: {authError}
              </p>
            )}
            {isAdmin && (
              <Button asChild className="w-full rounded-full">
                <Link to="/admin">Open admin dashboard</Link>
              </Button>
            )}
            <Button asChild variant="outline" className="w-full rounded-full">
              <Link to="/email-preferences">Email preferences</Link>
            </Button>
            <Button variant="outline" className="w-full rounded-full" onClick={signOut}>
              Sign out
            </Button>
          </div>
        ) : (
          <div className="mt-6 space-y-4">
            <Button
              type="button"
              variant="outline"
              disabled={submitting}
              onClick={continueWithGoogle}
              className="h-11 w-full rounded-full"
            >
              <span aria-hidden="true" className="text-lg font-bold text-[#4285F4]">
                G
              </span>
              {submitting ? "Connecting…" : "Continue with Google"}
            </Button>
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <span className="h-px flex-1 bg-border" />
              or continue with email
              <span className="h-px flex-1 bg-border" />
            </div>
            <form onSubmit={submit} className="space-y-4">
              <label className="block space-y-1.5 text-sm font-medium">
                Email
                <Input
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="h-11 bg-background"
                />
              </label>
              <label className="block space-y-1.5 text-sm font-medium">
                Password
                <span className="relative block">
                  <Input
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    className="h-11 bg-background pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((visible) => !visible)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    aria-pressed={showPassword}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </span>
              </label>
              <div className="-mt-2 text-right">
                <Link to="/reset-password" className="text-xs font-medium text-muted-foreground underline underline-offset-4 hover:text-foreground">
                  Forgot password?
                </Link>
              </div>
              {(error || authError) && (
                <p role="alert" className="text-sm text-destructive">
                  {error || authError}
                </p>
              )}
              <Button type="submit" disabled={submitting} className="h-11 w-full rounded-full">
                {submitting ? "Signing in…" : "Sign in"}
              </Button>
              <p className="text-center text-sm text-muted-foreground">
                New to Catalyst?{" "}
                <Link
                  to="/sign-up"
                  search={{ adminInvite: false }}
                  className="font-semibold text-foreground underline underline-offset-4"
                >
                  Create an account
                </Link>
              </p>
            </form>
          </div>
        )}
        {!session && (
          <p className="mt-5 text-xs leading-relaxed text-muted-foreground">
            Admin accounts are invited privately; public sign-up does not grant admin access.
          </p>
        )}
      </div>
    </section>
  );
}
