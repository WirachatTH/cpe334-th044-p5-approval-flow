import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

// Authentication state for the client (F-01 contract §1.2 "Client"). The browser holds only the HttpOnly session
// cookie; this context asks the server who the user is (GET /api/auth/me) and never decides anything itself.

export type Role = "REQUESTER" | "REVIEWER";

export interface SessionUser {
  id: number;
  name: string;
  email: string;
  role: Role;
}

export type ApiRequest = (path: string, init?: RequestInit) => Promise<Response>;

type Status = "checking" | "signedIn" | "signedOut";

export type LoginResult = { ok: true } | { ok: false; status: number; code?: string; retryAfterSeconds?: number };

interface AuthValue {
  status: Status;
  user: SessionUser | null;
  // True after a protected call found the session gone (shown on the Login screen).
  sessionEnded: boolean;
  login: (email: string, password: string) => Promise<LoginResult>;
  logout: () => Promise<boolean>;
  request: ApiRequest;
}

const AuthContext = createContext<AuthValue | null>(null);

const JSON_HEADERS = { "Content-Type": "application/json" };

// F-10 part F (contract §2.1, AC-F10-10): the tabs of this app tell each other when they sign in or out. The message
// carries no user data; a tab that receives it asks the server who is signed in.
const TAB_CHANNEL = "approval-flow-auth";

function openTabChannel(): BroadcastChannel | null {
  return typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel(TAB_CHANNEL);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ status: Status; user: SessionUser | null; sessionEnded: boolean }>({
    status: "checking",
    user: null,
    sessionEnded: false,
  });
  const channel = useRef<BroadcastChannel | null>(null);
  const tellOtherTabs = useCallback(() => channel.current?.postMessage("auth-changed"), []);
  // Counts the sign-ins and sign-outs of this tab. A check that was sent before one of them answers about a session
  // that has changed since, so its answer is ignored (review of PR #97: a late "still Ploy" must not undo Log out).
  const signInsAndOuts = useRef(0);

  // Who is signed in now, asked again when another tab signs in or out, when the window gets focus, and when the tab
  // becomes visible. The same user changes nothing; no session shows Login; another user replaces the earlier one,
  // and AppRoutes then builds every screen again. A failed check (no network) changes nothing, and so does the answer
  // to a check sent before this tab signed in or out.
  useEffect(() => {
    let active = true;
    const recheck = async () => {
      const sentAfter = signInsAndOuts.current;
      const stale = () => !active || sentAfter !== signInsAndOuts.current;
      try {
        const res = await fetch("/api/auth/me", { credentials: "include" });
        if (stale()) return;
        if (res.status === 401) {
          setState((s) => (s.status === "signedOut" ? s : { status: "signedOut", user: null, sessionEnded: false }));
        } else if (res.ok) {
          const user: SessionUser = (await res.json()).user;
          if (stale()) return;
          setState((s) =>
            s.status === "signedIn" && s.user?.id === user.id ? s : { status: "signedIn", user, sessionEnded: false },
          );
        }
      } catch {
        // Keep the current state; the next protected call or check decides.
      }
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") void recheck();
    };
    channel.current = openTabChannel();
    channel.current?.addEventListener("message", recheck);
    window.addEventListener("focus", recheck);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      channel.current?.close();
      channel.current = null;
      window.removeEventListener("focus", recheck);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  // On load: who am I? A 401 just means nobody is signed in.
  useEffect(() => {
    let active = true;
    fetch("/api/auth/me", { credentials: "include" })
      .then(async (res) => {
        if (!active) return;
        if (res.ok) setState({ status: "signedIn", user: (await res.json()).user, sessionEnded: false });
        else setState({ status: "signedOut", user: null, sessionEnded: false });
      })
      .catch(() => active && setState({ status: "signedOut", user: null, sessionEnded: false }));
    return () => {
      active = false;
    };
  }, []);

  // Every call to a protected endpoint goes through here, so a 401 anywhere ends the session in one place.
  const request = useCallback<ApiRequest>(async (path, init = {}) => {
    const res = await fetch(path, { ...init, credentials: "include", headers: { ...JSON_HEADERS, ...init.headers } });
    if (res.status === 401) {
      setState((s) => (s.status === "signedIn" ? { status: "signedOut", user: null, sessionEnded: true } : s));
    }
    return res;
  }, []);

  const login = useCallback(async (email: string, password: string): Promise<LoginResult> => {
    try {
      // Not through `request`: a 401 here means wrong credentials, not an ended session.
      const res = await fetch("/api/auth/login", {
        method: "POST",
        credentials: "include",
        headers: JSON_HEADERS,
        body: JSON.stringify({ email, password }),
      });
      if (res.ok) {
        signInsAndOuts.current += 1;
        setState({ status: "signedIn", user: (await res.json()).user, sessionEnded: false });
        tellOtherTabs();
        return { ok: true };
      }
      const body = await res.json().catch(() => null);
      const retryAfter = Number(res.headers.get("Retry-After"));
      return {
        ok: false,
        status: res.status,
        code: body?.error?.code,
        retryAfterSeconds: Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : undefined,
      };
    } catch {
      return { ok: false, status: 0 };
    }
  }, [tellOtherTabs]);

  // Signing out is complete only when the server has ended the session; on failure the user stays signed in.
  const logout = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
      if (!res.ok) return false;
      signInsAndOuts.current += 1;
      setState({ status: "signedOut", user: null, sessionEnded: false });
      tellOtherTabs();
      return true;
    } catch {
      return false;
    }
  }, [tellOtherTabs]);

  const value = useMemo<AuthValue>(
    () => ({ ...state, login, logout, request }),
    [state, login, logout, request],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider");
  return value;
}

// The function screens use to call protected endpoints.
export function useApi(): ApiRequest {
  return useAuth().request;
}

export function homeFor(role: Role): string {
  return role === "REVIEWER" ? "/reviews" : "/requests";
}
