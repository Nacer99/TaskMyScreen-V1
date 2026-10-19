
import { useEffect, useRef, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { SocialLogin } from "@capgo/capacitor-social-login";
import { useClerk } from "@clerk/react";
import { useLocation } from "wouter";

const googleWebClientId = import.meta.env.VITE_GOOGLE_WEB_CLIENT_ID as
  | string
  | undefined;

export function NativeGoogleSignIn() {
  const clerk = useClerk();
  const [, setLocation] = useLocation();
  const initPromise = useRef<Promise<void> | null>(null);
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    if (!googleWebClientId) {
      setError("Configuration Google absente.");
      return;
    }

    initPromise.current = SocialLogin.initialize({
      google: {
        webClientId: googleWebClientId,
        mode: "online",
      },
    });

    initPromise.current
      .then(() => setReady(true))
      .catch(() => setError("Impossible d'initialiser Google."));
  }, []);

  async function signInWithGoogle() {
    if (!Capacitor.isNativePlatform() || loading || !ready) return;

    setLoading(true);
    setError("");

    try {
      const response = await SocialLogin.login({
        provider: "google",
        options: {
          scopes: ["email", "profile"],
        },
      });

      const token =
        "idToken" in response.result ? response.result.idToken : null;

      if (!token) {
        throw new Error("Google n'a fourni aucun jeton d'identité.");
      }

      const signInOrUp = await clerk.authenticateWithGoogleOneTap({
        token,
      });

      await clerk.handleGoogleOneTapCallback(
        signInOrUp,
        {
          signInUrl: "/sign-in",
          signUpUrl: "/sign-up",
        },
        async (to) => {
          setLocation(to);
        },
      );
    } catch (err) {
      console.error("Native Google sign-in failed:", err);
      setError(
        err instanceof Error
          ? err.message
          : "La connexion Google a échoué.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full">
      <button
        type="button"
        onClick={signInWithGoogle}
        disabled={!ready || loading}
        className="w-full rounded-md border px-4 py-2.5 text-sm font-medium disabled:opacity-50"
      >
        {loading ? "Connexion en cours…" : "Continuer avec Google"}
      </button>

      {error && (
        <p role="alert" className="mt-2 text-sm text-red-500">
          {error}
        </p>
      )}
    </div>
  );
}
