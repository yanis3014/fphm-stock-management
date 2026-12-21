"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { CircleAlert } from "lucide-react";
import { AuthLayout } from "@/components/AuthLayout";
import { PasswordField } from "@/components/PasswordField";
import { createClientComponentClient } from "@/lib/supabase-client";

/** N'accepte que les chemins internes (évite les redirections vers un autre site). */
function getSafeRedirect() {
  const target = new URLSearchParams(window.location.search).get(
    "redirectedFrom",
  );

  if (target && target.startsWith("/") && !target.startsWith("//")) {
    return target;
  }

  return "/dashboard";
}

export default function LoginPage() {
  const router = useRouter();
  const supabase = createClientComponentClient();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsLoading(true);

    const { error: signInError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    setIsLoading(false);

    if (signInError) {
      setError(
        "Identifiants invalides. Vérifiez votre email et votre mot de passe.",
      );
      return;
    }

    router.replace(getSafeRedirect());
    router.refresh();
  }

  return (
    <AuthLayout
      title="Connexion"
      subtitle="Entrez vos identifiants pour accéder au stock."
    >
      <form className="space-y-5" onSubmit={handleSubmit} noValidate={false}>
        <div>
          <label htmlFor="email" className="field-label">
            Email professionnel
          </label>
          <input
            id="email"
            className="w-full"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            inputMode="email"
            required
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "login-error" : undefined}
          />
        </div>

        <PasswordField
          id="password"
          label="Mot de passe"
          value={password}
          onChange={setPassword}
          autoComplete="current-password"
          invalid={Boolean(error)}
          describedBy={error ? "login-error" : undefined}
        />

        {error ? (
          <p id="login-error" role="alert" className="alert alert-error">
            <CircleAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            {error}
          </p>
        ) : null}

        <button
          className="btn btn-primary btn-lg w-full"
          type="submit"
          disabled={isLoading}
          aria-busy={isLoading}
        >
          {isLoading ? "Connexion en cours…" : "Se connecter"}
        </button>
      </form>

      <p className="text-center text-sm text-muted-foreground">
        Pas encore de compte ?{" "}
        <Link
          className="font-semibold text-primary underline underline-offset-4"
          href="/auth/register"
        >
          Créer un compte
        </Link>
      </p>
    </AuthLayout>
  );
}
