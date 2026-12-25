import { useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { AuthContext } from "@/lib/auth-context";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let membershipRequest = 0;

    const loadSession = async (nextSession: Session | null) => {
      const requestId = ++membershipRequest;
      if (!active) return;
      setSession(nextSession);
      setIsAdmin(false);
      setError(null);
      if (!nextSession) {
        setLoading(false);
        return;
      }
      const [membership, role] = await Promise.all([
        supabase.from("admin_users").select("user_id").eq("user_id", nextSession.user.id).maybeSingle(),
        supabase.rpc("has_role", { _user_id: nextSession.user.id, _role: "admin" }),
      ]);
      if (!active || requestId !== membershipRequest) return;
      if (membership.error && role.error) {
        setError(membership.error.message);
      } else {
        setIsAdmin(Boolean(membership.data || role.data));
      }
      setLoading(false);
    };

    void supabase.auth
      .getSession()
      .then(({ data, error: sessionError }) => {
        if (!active) return;
        if (sessionError) {
          setError(sessionError.message);
          setLoading(false);
          return;
        }
        void loadSession(data.session);
      })
      .catch((sessionError: unknown) => {
        if (!active) return;
        setError(
          sessionError instanceof Error ? sessionError.message : "Could not restore your session.",
        );
        setLoading(false);
      });

    const { data } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setTimeout(() => {
        void loadSession(nextSession);
        if (event !== "SIGNED_IN" || !nextSession) return;
        const createdAt = Date.parse(nextSession.user.created_at);
        const isNewAccount = Number.isFinite(createdAt) && Date.now() - createdAt < 10 * 60 * 1000;
        void supabase.functions
          .invoke("account-notifications", {
            body: { event: isNewAccount ? "welcome" : "sign_in_notice" },
          })
          .then(({ error: notificationError }) => {
            if (notificationError) console.warn("Could not send account notification.", notificationError);
          });
      }, 0);
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  return (
    <AuthContext.Provider value={{ session, isAdmin, loading, error }}>
      {children}
    </AuthContext.Provider>
  );
}
