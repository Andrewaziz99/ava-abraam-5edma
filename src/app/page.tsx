import { redirect } from "next/navigation";

// "/" has no content: go to the app. The (app) guard sends logged-out users on to /login.
export default function Home() {
  redirect("/classes");
}
