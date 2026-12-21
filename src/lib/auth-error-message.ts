export type AuthAction = "sign-in" | "sign-up";

export function getAuthErrorMessage(message: string, action: AuthAction): string {
  const normalized = message.toLowerCase().replace(/[_-]+/g, " ");
  const disabledEmailProvider =
    normalized.includes("email logins are disabled") ||
    normalized.includes("email provider is disabled") ||
    normalized.includes("email auth is disabled");
  const disabledSignups = /sign ?ups? (?:are|is) disabled|sign ?ups? not allowed/.test(normalized);
  const disabledLogin = /(?:email )?(?:login|sign in)(?:s)? (?:are|is) disabled/.test(normalized);

  if (disabledEmailProvider || (action === "sign-in" && disabledLogin)) {
    return "Email sign-in is disabled for this Supabase project. Enable the Email provider in Supabase Dashboard → Authentication → Sign In / Providers → Email, then try again.";
  }
  if (action === "sign-up" && disabledSignups) {
    return "Customer sign-up is disabled for this Supabase project. Enable new user sign-ups in Supabase Dashboard → Authentication settings, and make sure the Email provider is enabled.";
  }

  return message;
}
