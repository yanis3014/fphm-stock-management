"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { CircleAlert, CircleCheck } from "lucide-react";
import { AuthLayout } from "@/components/AuthLayout";
import { PasswordField } from "@/components/PasswordField";
import { createClientComponentClient } from "@/lib/supabase-client";

type RegisterRole = "enseignant" | "technicien";

export default function RegisterPage() {
  const router = useRouter();
  const supabase = createClientComponentClient();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<RegisterRole>("enseignant");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setError("");
    setIsLoading(true);

    const origin = window.location.origin;
    const { data, error: signUpError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${origin}/dashboard`,
        data: {
          full_name: fullName,
          role,
        },
      },
    });

    if (signUpError) {
      setError(signUpError.message);
      setIsLoading(false);
      return;
    }

    if (data.user && data.session) {
      const { error: profileError } = await supabase
        .from("profiles")
        .update({ full_name: fullName, role, email })
        .eq("id", data.user.id);

      if (profileError) {
        setError("Compte créé, mais le profil n'a pas pu être mis à jour.");
        setIsLoading(false);
        return;
      }

      router.replace("/dashboard");
      router.refresh();
      return;
    }

    setMessage("Compte créé. Vérifiez votre email pour confirmer l'inscription.");
    setIsLoading(false);
  }

  return (
    <AuthLayout
      title="Créer un compte"
      subtitle="Demandez un accès au stock du laboratoire."
    >
      <form className="space-y-5" onSubmit={handleSubmit}>
        <div>
          <label htmlFor="full-name" className="field-label">
            Nom complet
          </label>
          <input
            id="full-name"
            className="w-full"
            type="text"
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
            autoComplete="name"
            required
          />
        </div>

        <div>
          <label htmlFor="register-email" className="field-label">
            Email professionnel
          </label>
          <input
            id="register-email"
            className="w-full"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            inputMode="email"
            required
          />
        </div>

        <PasswordField
          id="register-password"
          label="Mot de passe"
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
          minLength={6}
          hint="6 caractères minimum."
        />

        <div>
          <label htmlFor="register-role" className="field-label">
            Votre rôle
          </label>
          <select
            id="register-role"
            className="w-full"
            value={role}
            onChange={(event) => setRole(event.target.value as RegisterRole)}
          >
            <option value="enseignant">Enseignant</option>
            <option value="technicien">Technicien</option>
          </select>
        </div>

        {error ? (
          <p role="alert" className="alert alert-error">
            <CircleAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            {error}
          </p>
        ) : null}

        {message ? (
          <p role="status" className="alert alert-success">
            <CircleCheck className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            {message}
          </p>
        ) : null}

        <button
          className="btn btn-primary btn-lg w-full"
          type="submit"
          disabled={isLoading}
          aria-busy={isLoading}
        >
          {isLoading ? "Création en cours…" : "Créer mon compte"}
        </button>
      </form>

      <p className="text-center text-sm text-muted-foreground">
        Déjà inscrit ?{" "}
        <Link
          className="font-semibold text-primary underline underline-offset-4"
          href="/auth/login"
        >
          Se connecter
        </Link>
      </p>
    </AuthLayout>
  );
}
