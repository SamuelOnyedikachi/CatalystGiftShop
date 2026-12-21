import { createContext } from "react";
import type { Session } from "@supabase/supabase-js";

export type AuthContextValue = {
  session: Session | null;
  isAdmin: boolean;
  loading: boolean;
  error: string | null;
};

export const AuthContext = createContext<AuthContextValue | null>(null);
