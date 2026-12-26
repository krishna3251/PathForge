import { createAuthClient } from "@neon/auth";
const origin = "https://pathforge-one.vercel.app";
const endpoint =
  "https://ep-spring-lake-brlsdols.neonauth.c-6.ap-southeast-1.aws.neon.tech/neondb/auth";
const $ = (id) => document.getElementById(id);
export function learner(update) {
  let auth, user, completed, key;
  function scope(account) {
    user = account;
    key = "pf:lessons:v1:" + (user?.id ?? "guest");
    try {
      completed = new Set(
        JSON.parse(localStorage.getItem(key) || "[]").filter(
          (n) => Number.isInteger(n) && n >= 0 && n < 4,
        ),
      );
    } catch {
      completed = new Set();
    }
    $("account").textContent = user ? "Profile" : "Sign in";
    $("member").textContent = user
      ? "Signed in as " + (user.name || user.email)
      : "Your learning profile";
    $("google").textContent = user ? "Sign out" : "Continue with Google";
    update(completed);
  }
  scope(null);
  $("account").onclick = () => $("profile").showModal();
  $("closeAccount").onclick = () => $("profile").close();
  async function restore() {
    if (location.origin !== origin) {
      $("loginNote").textContent =
        "Open the live PathForge site to sign in. Guest lessons work here.";
      $("google").disabled = true;
      return;
    }
    try {
      auth ??= createAuthClient(endpoint);
      const { data, error } = await auth.getSession();
      if (error) throw error;
      scope(data?.user);
    } catch {
      $("loginNote").textContent =
        "Could not restore your session. You can retry sign-in or continue as a guest.";
    }
  }
  $("google").onclick = async () => {
    $("google").disabled = true;
    try {
      if (user) {
        const { error } = await auth.signOut();
        if (error) throw error;
        scope(null);
        $("profile").close();
      } else {
        const { error } = await auth.signIn.social({
          provider: "google",
          callbackURL: origin + "/",
        });
        if (error) throw error;
        await restore();
        if (user) $("profile").close();
      }
    } catch {
      $("loginNote").textContent =
        "Sign-in service unavailable. Check your connection or try again.";
    } finally {
      $("google").disabled = false;
    }
  };
  restore();
  return (index) => {
    completed.add(index);
    try {
      localStorage.setItem(key, JSON.stringify([...completed]));
    } catch {
      $("loginNote").textContent =
        "Storage unavailable. This session’s progress is temporary.";
    }
    update(completed);
  };
}
