import { createAuthClient } from "@neon/auth";
const origin = "https://pathforge-one.vercel.app";
import { endpoint, validLesson } from "./profile.mjs";
const api =
  "https://br-summer-voice-br2igyng-lessonprogress.compute.c-6.ap-southeast-1.aws.neon.tech/";
const $ = (id) => document.getElementById(id);
export function learner(update) {
  let auth, user, completed, key;
  let revision = 0;
  function persist() {
    try {
      localStorage.setItem(key, JSON.stringify([...completed]));
    } catch {
      $("loginNote").textContent =
        "Browser storage unavailable. Keep this tab open until sync completes.";
    }
    update(completed);
  }
  async function sync() {
    if (!user) return;
    const account = user.id,
      ticket = ++revision;
    $("syncState").textContent = "Syncing…";
    try {
      const { data } = await auth.token();
      if (ticket !== revision) return;
      if (!data?.token) throw Error();
      const response = await fetch(api, {
        method: "POST",
        credentials: "omit",
        headers: {
          Authorization: "Bearer " + data.token,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ account, completed: [...completed] }),
        signal: AbortSignal.timeout(20000),
      });
      if (!response.ok) throw Error();
      const result = await response.json();
      if (ticket !== revision) return;
      if (
        !Array.isArray(result.completed) ||
        !result.completed.every(validLesson)
      )
        throw Error();
      for (const n of result.completed) completed.add(n);
      persist();
      $("syncState").textContent = "Cloud synced";
    } catch {
      if (ticket === revision)
        $("syncState").textContent = "Sync pending · Retry";
    }
  }
  $("syncState").onclick = sync;
  window.addEventListener("online", sync);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) sync();
  });
  function scope(account) {
    revision++;
    user = account;
    $("syncState").hidden = !user;
    $("loginNote").textContent = "";
    key = "pf:lessons:v1:" + (user?.id ?? "guest");
    try {
      completed = new Set(
        JSON.parse(localStorage.getItem(key) || "[]").filter(validLesson),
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
    sync();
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
    persist();
    sync();
  };
}
