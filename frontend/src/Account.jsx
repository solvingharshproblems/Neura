import { useEffect, useState } from "react";
import { Github, ArrowRight, Check } from "lucide-react";
import { api } from "./api";
import { ErrorMessage, saveStorage } from "./workspace";

const providers = ["Google", "GitHub"];
const configured = new Set(
  (import.meta.env.VITE_SOCIAL_PROVIDERS || "")
    .toLowerCase()
    .split(",")
    .map((v) => v.trim()),
);
const project = import.meta.env.VITE_SUPABASE_URL;
const publicKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
let client;
async function broker() {
  if (!client) {
    const { createClient } = await import("@supabase/supabase-js");
    client = createClient(project, publicKey, {
      auth: {
        flowType: "pkce",
        detectSessionInUrl: false,
        autoRefreshToken: false,
        storage: sessionStorage,
      },
    });
  }
  return client;
}
function enter(user) {
  saveStorage("learner", user);
  const target = sessionStorage.getItem("neura:return");
  sessionStorage.removeItem("neura:return");
  location.assign(
    target && /^\/(subjects\/|progress$|dashboard$)/.test(target)
      ? target
      : "/dashboard",
  );
}
export default function Account({ signup = false }) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [enabled, setEnabled] = useState(null);
  useEffect(() => {
    if (!project || !publicKey) return;
    const signal = AbortSignal.timeout(10000);
    fetch(project.replace(/\/$/, "") + "/auth/v1/settings", {
      headers: { apikey: publicKey },
      signal,
    })
      .then(async (response) => {
        if (!response.ok) throw new Error("Provider settings unavailable");
        const { external } = await response.json();
        setEnabled(new Set(providers.filter((name) => {
          const id = name.toLowerCase();
          return configured.has(id) && external?.[id] === true;
        })));
      })
      .catch(() => setEnabled(new Set()));
  }, []);
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.has("error") || new URLSearchParams(location.hash.slice(1)).has("error")) {
      history.replaceState(null, "", "/login");
      setError("Social sign-in was cancelled or declined.");
      return;
    }
    const code = params.get("code");
    if (!code) return;
    history.replaceState(null, "", "/login");
    setBusy(true);
    (async () => {
      const auth = (await broker()).auth;
      const { data, error } = await auth.exchangeCodeForSession(code);
      if (error) throw error;
      const { user } = await api.account("social", {
        accessToken: data.session.access_token,
      });
      await auth.signOut({ scope: "local" });
      enter(user);
    })().catch((e) => {
      setError(e.message);
      setBusy(false);
    });
  }, []);
  async function email(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const fields = Object.fromEntries(new FormData(event.currentTarget));
      const { user } = await api.account(signup ? "signup" : "login", fields);
      enter(user);
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }
  async function social(name) {
    setBusy(true);
    setError("");
    try {
      const { error } = await (
        await broker()
      ).auth.signInWithOAuth({
        provider: name.toLowerCase(),
        options: { redirectTo: location.origin + "/login" },
      });
      if (error) throw error;
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }
  return (
    <section className="auth-layout">
      <div className="auth-form">
        <h1>{signup ? "Create an account" : "Welcome back"}</h1>
        <p>
          {signup
            ? "Save your progress across devices."
            : "Sign in to your study workspace."}
        </p>
        <form className="stack-form" onSubmit={email}>
          {signup && (
            <label>
              Display name
              <input
                name="name"
                autoComplete="nickname"
                maxLength={80}
                required
              />
            </label>
          )}
          <label>
            Email address
            <input
              type="email"
              name="email"
              autoComplete="email"
              maxLength={254}
              required
            />
          </label>
          <label>
            Password
            <input
              type="password"
              name="password"
              autoComplete={signup ? "new-password" : "current-password"}
              minLength={signup ? 10 : 1}
              maxLength={256}
              placeholder={signup ? "At least 10 characters" : undefined}
              required
            />
          </label>
          <button className="button primary" disabled={busy}>
            {busy ? "Please wait…" : signup ? "Create account" : "Sign in"}{" "}
            <ArrowRight size={16} />
          </button>
        </form>
        {error && <ErrorMessage message={error} />}
        <div className="or">or continue with</div>
        <div className="providers">
          {providers.map((name) => (
            <button
              key={name}
              type="button"
              disabled={busy || !enabled?.has(name)}
              onClick={() => social(name)}
            >
              {name === "Google" ? <b aria-hidden="true">G</b> : <Github size={16} />} {name}
            </button>
          ))}
        </div>
        {(!project || !publicKey || (enabled && enabled.size < providers.length)) && (
          <small className="muted">
            Unavailable providers haven’t been connected yet.
          </small>
        )}
      </div>
      <aside>
        <div className="auth-symbol">
          <Check size={42} />
        </div>
        <h2>{signup ? "Already studying here?" : "New to Neura?"}</h2>
        <p>
          {signup
            ? "Pick up your next lesson where you left off."
            : "Create your personal workspace for lessons, practice papers and final assessments."}
        </p>
        <a className="button" href={signup ? "/login" : "/signup"}>
          {signup ? "Sign in" : "Sign up"}
        </a>
      </aside>
    </section>
  );
}
