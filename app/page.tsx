import { redirect } from "next/navigation";

// La page d'accueil n'a pas de contenu propre : le middleware envoie les
// visiteurs non connectés vers la connexion, les autres vont au tableau de bord.
export default function Home() {
  redirect("/dashboard");
}
