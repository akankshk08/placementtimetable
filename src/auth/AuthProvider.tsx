import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { backend, type AuthUser } from "../api/backend";

interface AuthState {
  user: AuthUser | null;
  loading: boolean;
  recovering: boolean; // arrived via a password-reset link
}
const Ctx = createContext<AuthState>({ user: null, loading: true, recovering: false });

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [state, setState] = useState<AuthState>({ user: null, loading: true, recovering: false });

  useEffect(() => {
    let alive = true;
    backend.auth
      .getUser()
      .then((user) => alive && setState((s) => ({ ...s, user, loading: false })))
      .catch(() => alive && setState((s) => ({ ...s, loading: false })));
    const off = backend.auth.onChange((user, event) => {
      if (!alive) return;
      if (event === "SIGNED_OUT") qc.clear(); // never show one user's cached data to the next
      setState((s) => ({
        user,
        loading: false,
        recovering: event === "PASSWORD_RECOVERY" ? true : event === "SIGNED_OUT" ? false : s.recovering,
      }));
    });
    return () => {
      alive = false;
      off();
    };
  }, [qc]);

  return <Ctx.Provider value={state}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
