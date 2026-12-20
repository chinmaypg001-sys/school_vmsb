import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const ENV_URL = (import.meta.env["VITE_SUPABASE_URL"] as string | undefined)?.trim() ?? "";
const ENV_ANON_KEY =
  (import.meta.env["VITE_SUPABASE_ANON_KEY"] as string | undefined)?.trim() ?? "";

const LS_URL_KEY = "school_supabase_url";
const LS_ANON_KEY = "school_supabase_anon_key";

export function normalizeSupabaseUrl(raw: string): string {
  let trimmed = raw.trim().replace(/\/+$/, "");
  if (!trimmed) return "";

  // Convert Supabase dashboard URL (e.g. https://supabase.com/dashboard/project/abcdefg)
  // to the project's API URL (https://abcdefg.supabase.co).
  const dashMatch = trimmed.match(/supabase\.com\/dashboard\/project\/([a-z0-9-]+)/i);
  if (dashMatch?.[1]) {
    return `https://${dashMatch[1]}.supabase.co`;
  }

  if (!/^https?:\/\//i.test(trimmed)) {
    trimmed = `https://${trimmed}`;
  }
  return trimmed.replace(/\/+$/, "");
}

function isValidConfig(url: string, key: string): boolean {
  return (
    Boolean(url) &&
    Boolean(key) &&
    !url.includes("YOUR_SUPABASE_URL") &&
    !url.includes("YOUR-PROJECT") &&
    !url.includes("xxxxx") &&
    !key.includes("YOUR_SUPABASE_ANON_KEY")
  );
}

export function getSupabaseConfig(): { url: string; anonKey: string; source: "env" | "local" | "none" } {
  const normEnvUrl = normalizeSupabaseUrl(ENV_URL);
  if (isValidConfig(normEnvUrl, ENV_ANON_KEY)) {
    return { url: normEnvUrl, anonKey: ENV_ANON_KEY, source: "env" };
  }
  if (typeof window !== "undefined") {
    const lsUrl = normalizeSupabaseUrl(localStorage.getItem(LS_URL_KEY) ?? "");
    const lsKey = localStorage.getItem(LS_ANON_KEY)?.trim() ?? "";
    if (isValidConfig(lsUrl, lsKey)) {
      return { url: lsUrl, anonKey: lsKey, source: "local" };
    }
  }
  return { url: "", anonKey: "", source: "none" };
}

export function hasSupabaseConfig(): boolean {
  return getSupabaseConfig().source !== "none";
}

let client: SupabaseClient | null = null;
let clientKeySignature = "";
let preconnectedUrl = "";

export function preconnectSupabase(): void {
  if (typeof document === "undefined") return;
  const cfg = getSupabaseConfig();
  if (cfg.source === "none" || preconnectedUrl === cfg.url) return;
  preconnectedUrl = cfg.url;
  const link = document.createElement("link");
  link.rel = "preconnect";
  link.href = cfg.url;
  link.crossOrigin = "anonymous";
  document.head.appendChild(link);
}

export function getSupabaseClient(): SupabaseClient | null {
  const cfg = getSupabaseConfig();
  if (cfg.source === "none") return null;
  const sig = `${cfg.url}|${cfg.anonKey}`;
  if (!client || clientKeySignature !== sig) {
    client = createClient(cfg.url, cfg.anonKey, {
      auth: {
        detectSessionInUrl: true,
        persistSession: true,
        autoRefreshToken: true,
      },
      realtime: {
        params: { eventsPerSecond: 10 },
      },
    });
    clientKeySignature = sig;
    preconnectSupabase();
  }
  return client;
}

export async function withAuthTimeout<T>(promise: Promise<T>, ms = 15000): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error("Sign-in timed out contacting Supabase. Please check your internet connection and try again."));
    }, ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

export function saveSupabaseRuntimeConfig(url: string, anonKey: string): string {
  const normalizedUrl = normalizeSupabaseUrl(url);
  if (typeof window !== "undefined") {
    localStorage.setItem(LS_URL_KEY, normalizedUrl);
    localStorage.setItem(LS_ANON_KEY, anonKey.trim());
    client = null;
    clientKeySignature = "";
  }
  return normalizedUrl;
}

export function clearSupabaseRuntimeConfig(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(LS_URL_KEY);
  localStorage.removeItem(LS_ANON_KEY);
  client = null;
  clientKeySignature = "";
}

export async function testSupabaseConnection(
  rawUrl: string,
  rawKey: string
): Promise<{ ok: boolean; normalizedUrl: string; message?: string }> {
  const normalizedUrl = normalizeSupabaseUrl(rawUrl);
  const key = rawKey.trim();

  if (!normalizedUrl || !key) {
    return { ok: false, normalizedUrl, message: "Enter both Supabase URL and Anon Key." };
  }

  try {
    const res = await fetch(`${normalizedUrl}/auth/v1/settings`, {
      headers: { apikey: key },
    });
    if (res.status === 401 || res.status === 403) {
      return {
        ok: false,
        normalizedUrl,
        message: "Supabase URL reached, but the Anon Key was rejected. Copy the anon/public key from Project Settings → API.",
      };
    }
    if (!res.ok) {
      return {
        ok: false,
        normalizedUrl,
        message: `Supabase returned HTTP ${res.status}. Verify your Project URL (${normalizedUrl}).`,
      };
    }
    return { ok: true, normalizedUrl };
  } catch {
    return {
      ok: false,
      normalizedUrl,
      message: `Cannot reach ${normalizedUrl}. Check that the Project URL is https://<project-id>.supabase.co, your Supabase project is not paused, and you are online.`,
    };
  }
}

export function formatBackendError(err: unknown): string {
  let msg = "";
  if (err instanceof Error) {
    msg = err.message;
  } else if (err && typeof err === "object") {
    const obj = err as { message?: unknown; details?: unknown; hint?: unknown; error_description?: unknown };
    if (typeof obj.message === "string" && obj.message) {
      msg = obj.message;
    } else if (typeof obj.error_description === "string" && obj.error_description) {
      msg = obj.error_description;
    } else {
      msg = JSON.stringify(err);
    }
    if (typeof obj.hint === "string" && obj.hint) {
      msg += ` (${obj.hint})`;
    }
  } else {
    msg = String(err ?? "");
  }

  if (/could not find the function.*(submit_homework|get_homework_with_ids|get_student_submissions|daily_quiz)/i.test(msg)) {
    return "Database update needed: run the latest supabase/schema.sql in your Supabase SQL Editor, then try again.";
  }
  if (/email rate limit exceeded|over_email_send_rate_limit/i.test(msg)) {
    return "Supabase free email limit reached (2 emails/hour). Fix in 10 seconds: go to Supabase Dashboard → Authentication → Providers → Email and turn OFF 'Confirm email', then try again (or create/confirm the user under Authentication → Users).";
  }
  if (/failed to fetch|networkerror|load failed/i.test(msg)) {
    const cfg = getSupabaseConfig();
    const hintUrl = cfg.url || "(not configured)";
    return `Cannot connect to Supabase (${hintUrl}). Check your internet connection, make sure your Supabase project is active (not paused), and verify the Project URL under Change Supabase connection.`;
  }
  return msg || "Unexpected error contacting backend.";
}

export async function broadcastHomeworkUpdate(db: SupabaseClient, classId: number): Promise<void> {
  try {
    const ch = db.channel("homework-live-all");
    await new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, 1200);
      ch.subscribe((status) => {
        if (status === "SUBSCRIBED") {
          clearTimeout(timer);
          resolve();
        }
      });
    });
    await ch.send({
      type: "broadcast",
      event: "homework_updated",
      payload: { class_id: classId, at: Date.now() },
    });
    await db.removeChannel(ch);
  } catch {
    // Best-effort live notification
  }
}

export async function broadcastSubmissionUpdate(db: SupabaseClient): Promise<void> {
  try {
    const ch = db.channel("homework-live-all");
    await new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, 1200);
      ch.subscribe((status) => {
        if (status === "SUBSCRIBED") {
          clearTimeout(timer);
          resolve();
        }
      });
    });
    await ch.send({
      type: "broadcast",
      event: "submission_updated",
      payload: { at: Date.now() },
    });
    await db.removeChannel(ch);
  } catch {
    // Best-effort live notification
  }
}

export function formatLocalDate(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatLocalMonth(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}
