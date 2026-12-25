import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { Eye, EyeOff, Gift, LockKeyhole, Mail, Phone, UserRound } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { getAuthErrorMessage } from "@/lib/auth-error-message";
import { useAuth } from "@/lib/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { authRedirectUrl } from "@/lib/seo";

export const Route = createFileRoute("/sign-up")({
  validateSearch: (search: Record<string, unknown>) => ({
    adminInvite: search["admin-invite"] === "true",
  }),
  head: () => ({ meta: [{ title: "Create an account — Catalyst Gift Shop" }, { name: "robots", content: "noindex,follow" }] }),
  component: SignUpPage,
});

function SignUpPage() {
  const { adminInvite } = Route.useSearch();
  const { session, isAdmin, loading: authLoading } = useAuth();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [marketingEmailOptIn, setMarketingEmailOptIn] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const continueWithGoogle = async () => {
    setSubmitting(true);
    setError("");
    try {
      const { error: googleError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: authRedirectUrl("/sign-up") },
      });
      if (googleError) setError(googleError.message);
    } catch (googleError) {
      console.error("Could not start Google sign-up", googleError);
      setError(
        googleError instanceof Error ? googleError.message : "Could not start Google sign-up.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setMessage("");
    if (password !== confirmPassword) {
      setError("Your passwords do not match.");
      return;
    }

    setSubmitting(true);
    if (adminInvite) {
      if (!session || !isAdmin) {
        setError(
          "Open the secure invitation link sent to your email before setting up this account.",
        );
        setSubmitting(false);
        return;
      }
      const { error: updateError } = await supabase.auth.updateUser({
        password,
        data: {
          first_name: firstName.trim(),
          last_name: lastName.trim(),
          full_name: `${firstName.trim()} ${lastName.trim()}`.trim(),
          phone_number: phone.trim(),
        },
      });
      if (updateError) {
        setError(updateError.message);
      } else {
        setMessage("Your admin account is ready. You can now open the dashboard.");
      }
    } else {
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: authRedirectUrl("/sign-in"),
          data: {
            first_name: firstName.trim(),
            last_name: lastName.trim(),
            full_name: `${firstName.trim()} ${lastName.trim()}`.trim(),
            phone_number: phone.trim(),
            marketing_email_opt_in: marketingEmailOptIn,
          },
        },
      });
      if (signUpError) {
        setError(getAuthErrorMessage(signUpError.message, "sign-up"));
      } else if (!data.session) {
        setMessage("Check your email for a confirmation link to finish creating your account.");
      } else {
        setMessage("Your account is ready. You can now sign in.");
      }
    }
    setSubmitting(false);
  };

  if (adminInvite && authLoading) {
    return (
      <p className="px-5 py-16 text-center text-muted-foreground">Verifying your invitation…</p>
    );
  }
  if (adminInvite && (!session || !isAdmin)) {
    return (
      <section className="mx-auto max-w-lg px-5 py-16 text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-gold">
          Admin invitation
        </p>
        <h1 className="mt-2 font-display text-3xl font-semibold">Secure invitation required</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          Use the invitation link sent by an existing admin to finish setting up your account.
          Admins cannot register themselves from the public sign-up page.
        </p>
        <Button asChild className="mt-6 rounded-full">
          <Link to="/sign-in">Go to sign in</Link>
        </Button>
      </section>
    );
  }
  if (!adminInvite && session) {
    return (
      <section className="mx-auto max-w-lg px-5 py-16 text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-gold">
          Account created
        </p>
        <h1 className="mt-2 font-display text-3xl font-semibold">You’re already signed in</h1>
        <p className="mt-3 text-sm text-muted-foreground">Your account is {session.user.email}.</p>
        <Button asChild className="mt-6 rounded-full">
          <Link to={isAdmin ? "/admin" : "/"}>
            {isAdmin ? "Open admin dashboard" : "Continue shopping"}
          </Link>
        </Button>
      </section>
    );
  }

  const inputClass = "h-11 bg-background pl-10";

  return (
    <section className="mx-auto grid min-h-[75dvh] max-w-5xl items-center gap-8 px-4 py-8 sm:px-5 sm:py-10 lg:grid-cols-[minmax(0,0.9fr)_minmax(24rem,1.1fr)] lg:px-6 xl:gap-12">
      <div className="hidden lg:block">
        <div className="grid h-16 w-16 place-items-center rounded-2xl bg-accent text-gold">
          <Gift className="h-8 w-8" />
        </div>
        <p className="mt-6 text-xs font-semibold uppercase tracking-[0.14em] text-gold">
          A little more personal
        </p>
        <h1 className="mt-2 max-w-md font-display text-4xl font-semibold leading-tight xl:text-5xl">
          Make every thoughtful moment yours.
        </h1>
        <p className="mt-4 max-w-md leading-relaxed text-muted-foreground">
          Create an account to keep your contact details together and make your next gift request
          simpler.
        </p>
      </div>

      <div className="w-full rounded-3xl border border-border/70 bg-card p-6 shadow-soft sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-gold">
          {adminInvite ? "Admin invitation" : "Join Catalyst"}
        </p>
        <h2 className="mt-2 font-display text-3xl font-semibold sm:text-4xl">
          {adminInvite ? "Finish setting up your account" : "Create your account"}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {adminInvite
            ? "Add your details and choose a password to access the admin dashboard."
            : "Add your details so we can make your gift requests feel more personal."}
        </p>

        {!adminInvite && (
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
          </div>
        )}

        <form onSubmit={submit} className="mt-6 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5 text-sm font-medium">
              First name
              <span className="relative block">
                <UserRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  required
                  autoComplete="given-name"
                  maxLength={80}
                  value={firstName}
                  onChange={(event) => setFirstName(event.target.value)}
                  className={inputClass}
                />
              </span>
            </label>
            <label className="block space-y-1.5 text-sm font-medium">
              Last name
              <Input
                required
                autoComplete="family-name"
                maxLength={80}
                value={lastName}
                onChange={(event) => setLastName(event.target.value)}
                className="h-11 bg-background"
              />
            </label>
          </div>

          {!adminInvite && (
            <label className="block space-y-1.5 text-sm font-medium">
              Email address
              <span className="relative block">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="email"
                  autoComplete="email"
                  required
                  maxLength={254}
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className={inputClass}
                />
              </span>
            </label>
          )}

          <label className="block space-y-1.5 text-sm font-medium">
            Phone number
            <span className="relative block">
              <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="tel"
                autoComplete="tel"
                required
                maxLength={30}
                placeholder="+234…"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                className={inputClass}
              />
            </span>
          </label>

          {adminInvite && session?.user.email && (
            <label className="block space-y-1.5 text-sm font-medium">
              Admin email
              <span className="relative block">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input value={session.user.email} readOnly className={inputClass} />
              </span>
            </label>
          )}

          <label className="block space-y-1.5 text-sm font-medium">
            Password
            <span className="relative block">
              <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                required
                minLength={8}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className={`${inputClass} pr-11`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((visible) => !visible)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </span>
            <span className="block text-xs font-normal text-muted-foreground">
              Use at least 8 characters.
            </span>
          </label>
          <label className="block space-y-1.5 text-sm font-medium">
            Confirm password
            <Input
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              className="h-11 bg-background"
            />
          </label>

          {!adminInvite && (
            <label className="flex items-start gap-3 rounded-xl border border-border/70 bg-muted/30 p-3 text-sm leading-relaxed">
              <input
                type="checkbox"
                checked={marketingEmailOptIn}
                onChange={(event) => setMarketingEmailOptIn(event.target.checked)}
                className="mt-1 h-4 w-4 shrink-0 accent-primary"
              />
              <span>
                Send me occasional gift ideas, new arrivals and seasonal offers by email. I can
                unsubscribe at any time.
              </span>
            </label>
          )}

          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          {message && (
            <p role="status" className="rounded-xl bg-success/10 px-3 py-2 text-sm text-success">
              {message}
            </p>
          )}
          {adminInvite && message ? (
            <Button asChild className="h-11 w-full rounded-full">
              <Link to="/admin">Open admin dashboard</Link>
            </Button>
          ) : (
            <Button type="submit" disabled={submitting} className="h-11 w-full rounded-full">
              {submitting
                ? "Creating account…"
                : adminInvite
                  ? "Finish admin setup"
                  : "Create account"}
            </Button>
          )}
          {!adminInvite && (
            <p className="text-center text-sm text-muted-foreground">
              Already have an account?{" "}
              <Link
                to="/sign-in"
                className="font-semibold text-foreground underline underline-offset-4"
              >
                Sign in
              </Link>
            </p>
          )}
        </form>
        {!adminInvite && (
          <p className="mt-5 text-xs leading-relaxed text-muted-foreground">
            This form creates customer accounts only. Admin accounts are created by an existing
            admin from the admin dashboard.
          </p>
        )}
      </div>
    </section>
  );
}
