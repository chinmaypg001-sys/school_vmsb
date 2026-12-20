import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import type { Session } from "@supabase/supabase-js";
import QRCode from "qrcode";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  Camera,
  Check,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Download,
  FileDown,
  GraduationCap,
  Home,
  Languages,
  LogOut,
  PencilLine,
  Plus,
  Printer,
  QrCode,
  RefreshCw,
  School,
  Settings,
  Speaker,
  Trash2,
  Users,
  Wifi,
  WifiOff,
} from "lucide-react";
import {
  broadcastHomeworkUpdate,
  broadcastSubmissionUpdate,
  clearSupabaseRuntimeConfig,
  formatBackendError,
  formatLocalDate,
  formatLocalMonth,
  getSupabaseClient,
  getSupabaseConfig,
  hasSupabaseConfig,
  preconnectSupabase,
  saveSupabaseRuntimeConfig,
  testSupabaseConnection,
  withAuthTimeout,
} from "@/lib/supabase";
import { downloadQrCardsPdf } from "@/lib/qr-pdf";
import { LiveQrScanner } from "@/components/live-qr-scanner";
import { StudyHub } from "@/components/study-hub";
import { checkHomeworkWithAI, compressHomeworkPhoto } from "@/lib/ai-homework-checker";
import {
  ClassScoreboardCard,
  StudentDailyMarathiQuiz,
  TeacherDailyQuizManager,
} from "@/components/daily-marathi-quiz";
import { tr, useAppLanguage } from "@/lib/i18n";

const SCHOOL_NAME = "Vidya Mandir Shinoli Budruk";
const SCHOOL_NAME_MR = "विद्या मंदिर शिनोली बुद्रुक";
const ALLOWED_TEACHER_EMAIL = "gavadepralhad38@gmail.com";
const QUEUE_KEY = "school_attendance_queue_v1";
const STUDENT_SESSION_KEY = "school_student_qr_token";

type PageKey = "portal" | "home" | "attendance" | "cards" | "homework" | "daily-quiz" | "study" | "reports" | "student";
type RoutePath =
  | "/"
  | "/teacher"
  | "/teacher/attendance"
  | "/teacher/cards"
  | "/teacher/homework"
  | "/teacher/daily-quiz"
  | "/teacher/study"
  | "/teacher/reports"
  | "/student"
  | "/parent";

type NavItem = {
  label: string;
  labelMr: string;
  to: RoutePath;
  icon: typeof Home;
  key: PageKey;
};

type SchoolClass = {
  id: number;
  name: string;
};

type StudentRow = {
  id: number;
  token: string;
  name: string;
  roll_no: number;
  class_id: number;
  photo_data?: string | null;
  parent_name?: string | null;
  phone?: string | null;
  dob?: string | null;
  blood_group?: string | null;
  address?: string | null;
  extra_info?: string | null;
};

type AttendanceRow = {
  id: number;
  student_id: number;
  day: string;
  status: "present" | "absent";
  scanned_at: string;
};

type HomeworkRow = {
  id: number;
  class_id: number;
  title: string;
  details: string | null;
  due_date: string | null;
  created_at: string;
};

type ParentHomeworkRow = {
  homework_id?: number | null;
  student_name: string;
  class_name: string;
  title: string | null;
  details: string | null;
  due_date: string | null;
  created_at: string | null;
};

type HomeworkSubmissionRow = {
  id?: number;
  homework_id: number;
  student_id?: number;
  photo_data: string | null;
  ai_status: "submitted" | "checked" | "needs_review";
  ai_score: number | null;
  ai_feedback: string | null;
  submitted_at: string;
};

type QueuedScan = {
  token: string;
  day: string;
  at: string;
};

type StudentQrCard = {
  id: number;
  token: string;
  name: string;
  roll_no: number;
  class_id: number;
  class_name: string;
  url: string;
  qrDataUrl: string;
  photo_data?: string | null;
  parent_name?: string | null;
  phone?: string | null;
  dob?: string | null;
  blood_group?: string | null;
  address?: string | null;
  extra_info?: string | null;
};

const teacherNavigation: NavItem[] = [
  { label: "Dashboard", labelMr: "डॅशबोर्ड", to: "/teacher", icon: Home, key: "home" },
  { label: "Attendance", labelMr: "हजेरी", to: "/teacher/attendance", icon: Users, key: "attendance" },
  { label: "QR Cards", labelMr: "QR कार्ड्स", to: "/teacher/cards", icon: QrCode, key: "cards" },
  { label: "Homework", labelMr: "गृहपाठ", to: "/teacher/homework", icon: BookOpen, key: "homework" },
  { label: "Daily Quiz", labelMr: "दैनिक प्रश्नमंजुषा", to: "/teacher/daily-quiz", icon: CheckCircle2, key: "daily-quiz" },
  { label: "Study Material", labelMr: "अभ्यास साहित्य", to: "/teacher/study", icon: GraduationCap, key: "study" },
  { label: "Reports", labelMr: "अहवाल", to: "/teacher/reports", icon: ClipboardList, key: "reports" },
];

function LanguageSwitch({ compact = false }: { compact?: boolean }) {
  const { lang, setLang } = useAppLanguage();
  return (
    <div
      className={`language-switch${compact ? " is-compact" : ""}`}
      role="group"
      aria-label="Choose website language"
    >
      <Languages size={16} />
      <button
        type="button"
        className={lang === "en" ? "language-active" : ""}
        aria-pressed={lang === "en"}
        onClick={() => setLang("en")}
      >
        English
      </button>
      <span className="language-divider">|</span>
      <button
        type="button"
        className={lang === "mr" ? "language-active" : ""}
        aria-pressed={lang === "mr"}
        onClick={() => setLang("mr")}
      >
        मराठी
      </button>
    </div>
  );
}

function readQueue(): QueuedScan[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem(QUEUE_KEY) || "[]");
  } catch {
    return [];
  }
}

function writeQueue(items: QueuedScan[]): void {
  if (typeof window === "undefined") return;
  if (items.length === 0) {
    localStorage.removeItem(QUEUE_KEY);
  } else {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(items));
  }
}

function extractToken(rawText: string): string | null {
  try {
    const url = new URL(rawText);
    return url.searchParams.get("t");
  } catch {
    const match = rawText.match(/[?&]t=([^&]+)/);
    return match?.[1] ? decodeURIComponent(match[1]) : rawText.trim() || null;
  }
}

function generateToken(length = 16): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = "";
  for (let i = 0; i < length; i++) {
    out += alphabet[bytes[i]! % alphabet.length];
  }
  return out;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return (
    parts
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? "")
      .join("") || "ST"
  );
}

function useSupabaseConnection() {
  const [configured, setConfigured] = useState(false);

  const refresh = useCallback(() => {
    setConfigured(hasSupabaseConfig());
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { configured, refresh };
}

let sharedSession: Session | null = null;
let sharedSessionLoaded = false;
let sharedSessionStarted = false;
let sharedRecoveryMode = false;
let sharedConfigSig = "";
const sessionListeners = new Set<
  (session: Session | null, loaded: boolean, recovery: boolean) => void
>();

function notifySessionListeners() {
  for (const listener of sessionListeners) {
    listener(sharedSession, sharedSessionLoaded, sharedRecoveryMode);
  }
}

function setSharedSession(nextSession: Session | null) {
  sharedSession = nextSession;
  sharedSessionLoaded = true;
  notifySessionListeners();
}

function setSharedRecoveryMode(active: boolean) {
  sharedRecoveryMode = active;
  notifySessionListeners();
}

function ensureSharedSessionInit() {
  const cfg = getSupabaseConfig();
  const sig = `${cfg.url}|${cfg.anonKey}`;
  if (sharedSessionStarted && sharedConfigSig === sig) return;

  sharedConfigSig = sig;
  const db = getSupabaseClient();
  if (!db) {
    sharedSession = null;
    sharedSessionLoaded = true;
    sharedSessionStarted = true;
    notifySessionListeners();
    return;
  }

  sharedSessionStarted = true;
  if (typeof window !== "undefined") {
    const params = new URLSearchParams(window.location.search);
    const isRecoveryParam =
      window.location.hash.includes("type=recovery") ||
      params.get("type") === "recovery";
    if (isRecoveryParam) {
      sharedRecoveryMode = true;
    }

    const tokenHash = params.get("token_hash");
    const typeParam = params.get("type");
    if (tokenHash && typeParam === "recovery") {
      sharedRecoveryMode = true;
      db.auth
        .verifyOtp({ token_hash: tokenHash, type: "recovery" })
        .then(({ data }) => {
          if (data.session) setSharedSession(data.session);
        })
        .catch(() => {});
    } else if (params.get("code")) {
      db.auth
        .exchangeCodeForSession(params.get("code")!)
        .then(({ data }) => {
          if (data.session) setSharedSession(data.session);
        })
        .catch(() => {});
    }
  }

  preconnectSupabase();
  db.auth.getSession().then(async ({ data }) => {
    if (data.session) {
      const sessionEmail = data.session.user?.email?.toLowerCase() ?? "";
      if (sessionEmail !== ALLOWED_TEACHER_EMAIL) {
        await db.auth.signOut();
        setSharedSession(null);
        return;
      }
      const { data: allowed, error: rpcErr } = await db.rpc("is_teacher");
      if (!rpcErr && allowed === false) {
        await db.auth.signOut();
        setSharedSession(null);
        return;
      }
    }
    setSharedSession(data.session);
  });

  db.auth.onAuthStateChange((event, nextSession) => {
    if (event === "PASSWORD_RECOVERY") {
      sharedRecoveryMode = true;
    }
    if (nextSession) {
      const sessionEmail = nextSession.user?.email?.toLowerCase() ?? "";
      if (sessionEmail !== ALLOWED_TEACHER_EMAIL) {
        db.auth.signOut();
        setSharedSession(null);
        return;
      }
      db.rpc("is_teacher").then(({ data: allowed, error: rpcErr }) => {
        if (!rpcErr && allowed === false) {
          db.auth.signOut();
          setSharedSession(null);
        } else {
          setSharedSession(nextSession);
        }
      });
    } else {
      setSharedSession(null);
    }
  });
}

function useTeacherSession(configTick = 0) {
  const [session, setSession] = useState<Session | null>(() => sharedSession);
  const [loading, setLoading] = useState<boolean>(() => !sharedSessionLoaded);
  const [recoveryMode, setRecoveryMode] = useState<boolean>(() => sharedRecoveryMode);

  useEffect(() => {
    const listener = (nextSession: Session | null, loaded: boolean, recovery: boolean) => {
      setSession(nextSession);
      setLoading(!loaded);
      setRecoveryMode(recovery);
    };
    sessionListeners.add(listener);
    ensureSharedSessionInit();
    setSession(sharedSession);
    setLoading(!sharedSessionLoaded);
    setRecoveryMode(sharedRecoveryMode);

    return () => {
      sessionListeners.delete(listener);
    };
  }, [configTick]);

  return { session, loading, recoveryMode };
}

function useOnlineStatus() {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    setOnline(navigator.onLine);
    const onUp = () => setOnline(true);
    const onDown = () => setOnline(false);
    window.addEventListener("online", onUp);
    window.addEventListener("offline", onDown);
    return () => {
      window.removeEventListener("online", onUp);
      window.removeEventListener("offline", onDown);
    };
  }, []);
  return online;
}

function useSupabaseRealtime(
  tables: readonly string[],
  enabled: boolean,
  onChange: () => void
) {
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const tableKey = tables.join(",");

  useEffect(() => {
    if (!enabled) return;
    const db = getSupabaseClient();
    if (!db) return;

    const channel = db.channel(`live-${tableKey}-${Math.random().toString(36).slice(2, 8)}`);
    for (const table of tables) {
      channel.on(
        "postgres_changes",
        { event: "*", schema: "public", table },
        () => {
          onChangeRef.current();
        }
      );
    }
    channel.subscribe();

    const handleWake = () => onChangeRef.current();
    window.addEventListener("online", handleWake);
    window.addEventListener("focus", handleWake);

    return () => {
      window.removeEventListener("online", handleWake);
      window.removeEventListener("focus", handleWake);
      db.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, tableKey]);
}

function SchoolMark() {
  return (
    <span className="school-mark" aria-hidden="true">
      <School size={23} strokeWidth={2.2} />
    </span>
  );
}

function NavLink({ item, active }: { item: NavItem; active: boolean }) {
  const Icon = item.icon;
  const { isMarathi } = useAppLanguage();
  return (
    <Link
      to={item.to}
      className={`school-nav-link${active ? " is-active" : ""}`}
      aria-current={active ? "page" : undefined}
    >
      <span className="nav-link-icon">
        <Icon size={20} strokeWidth={2.1} />
      </span>
      <span>{isMarathi ? item.labelMr : item.label}</span>
      {active ? <span className="nav-active-dot" aria-hidden="true" /> : null}
    </Link>
  );
}

function SupabaseConnectBox({
  onSaved,
  compact = false,
}: {
  onSaved: () => void;
  compact?: boolean;
}) {
  const { lang } = useAppLanguage();
  const [mounted, setMounted] = useState(false);
  const [source, setSource] = useState<"env" | "local" | "none">("none");
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [anonKey, setAnonKey] = useState("");
  const [saving, setSaving] = useState(false);
  const [connError, setConnError] = useState("");

  useEffect(() => {
    const cfg = getSupabaseConfig();
    setSource(cfg.source);
    setUrl(cfg.url);
    setAnonKey(cfg.anonKey);
    setOpen(cfg.source === "none");
    setMounted(true);
  }, []);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    const cleanUrl = url.trim();
    const cleanKey = anonKey.trim();
    if (!cleanUrl || !cleanKey) return;

    setConnError("");
    setSaving(true);
    const check = await testSupabaseConnection(cleanUrl, cleanKey);
    if (!check.ok) {
      setSaving(false);
      setConnError(check.message ?? "Connection test failed.");
      return;
    }

    const normalizedUrl = saveSupabaseRuntimeConfig(check.normalizedUrl, cleanKey);
    setUrl(normalizedUrl);
    // Also persist to frontend/.env in local dev so every browser & phone connects automatically
    await fetch("/__local/supabase-config", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: normalizedUrl, anonKey: cleanKey }),
    }).catch(() => {});

    setSaving(false);
    setSource("local");
    setOpen(false);
    onSaved();
  }

  function handleDisconnect() {
    clearSupabaseRuntimeConfig();
    setSource("none");
    setUrl("");
    setAnonKey("");
    setOpen(true);
    onSaved();
  }

  if (!mounted) return null;
  if (compact && source === "env") return null;
  if (compact && source === "local" && !open) {
    return (
      <div style={{ display: "flex", justifyContent: "flex-end" }}>
        <button
          type="button"
          className="text-link"
          style={{ background: "none", border: "none", fontSize: 12 }}
          onClick={() => setOpen(true)}
        >
          <Settings size={13} /> {tr(lang, "Change Supabase connection", "Supabase कनेक्शन बदला")}
        </button>
      </div>
    );
  }

  return (
    <section className="paper-card supabase-setup-card">
      <div className="card-heading-row" style={{ marginBottom: open ? 12 : 0 }}>
        <div>
          <p className="eyebrow">{tr(lang, "ONE-TIME DATABASE SETUP", "एकदाच डेटाबेस सेटअप")}</p>
          <h2 style={{ fontSize: 17 }}>
            {source === "none"
              ? tr(lang, "Connect your Supabase project", "तुमचा Supabase प्रकल्प जोडा")
              : tr(lang, "Supabase connected", "Supabase जोडलेले आहे")}
          </h2>
        </div>
        <div className="scanner-btn-group">
          {source === "local" ? (
            <button type="button" className="soft-button" onClick={handleDisconnect}>
              {tr(lang, "Disconnect", "डिस्कनेक्ट करा")}
            </button>
          ) : null}
          {source !== "none" ? (
            <button type="button" className="soft-button" onClick={() => setOpen((v) => !v)}>
              <Settings size={15} /> {open ? tr(lang, "Hide", "लपवा") : tr(lang, "Configure", "सेटअप")}
            </button>
          ) : null}
        </div>
      </div>

      {open ? (
        <form className="auth-form" style={{ maxWidth: "100%" }} onSubmit={handleSave}>
          <p className="page-description">
            {tr(
              lang,
              "Enter this once — it saves automatically to your browser and frontend/.env so you won’t be asked again.",
              "हे एकदाच भरा — हे तुमच्या ब्राउझरमध्ये आणि frontend/.env मध्ये आपोआप जतन होते, त्यामुळे पुन्हा विचारले जाणार नाही."
            )}
          </p>
          <div className="form-two-columns">
            <label className="form-field">
              <span>{tr(lang, "Supabase URL", "Supabase URL")}</span>
              <input
                type="url"
                required
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://xxxxx.supabase.co"
              />
            </label>
            <label className="form-field">
              <span>{tr(lang, "Supabase Anon Key", "Supabase Anon की")}</span>
              <input
                type="text"
                required
                value={anonKey}
                onChange={(e) => setAnonKey(e.target.value)}
                placeholder="eyJhbGci..."
              />
            </label>
          </div>
          {connError ? <p className="auth-error">{connError}</p> : null}
          <button
            type="submit"
            className="save-homework-button"
            style={{ alignSelf: "flex-start" }}
            disabled={saving}
          >
            {saving ? tr(lang, "Saving...", "जतन करत आहे...") : tr(lang, "Save Supabase connection", "Supabase कनेक्शन जतन करा")}
          </button>
        </form>
      ) : null}
    </section>
  );
}

function SetNewPasswordForm({
  fullWidth = false,
  onDone,
}: {
  fullWidth?: boolean;
  onDone?: (() => void) | undefined;
}) {
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleUpdate(e: FormEvent) {
    e.preventDefault();
    const db = getSupabaseClient();
    if (!db) return;
    if (newPassword.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setError("");
    setSaving(true);
    try {
      const { data, error: updErr } = await withAuthTimeout(
        db.auth.updateUser({ password: newPassword }),
        15000
      );
      setSaving(false);
      if (updErr) {
        setError(formatBackendError(updErr));
        return;
      }
      setSharedRecoveryMode(false);
      if (data.user) {
        onDone?.();
      }
    } catch (err) {
      setSaving(false);
      setError(formatBackendError(err));
    }
  }

  return (
    <form
      className="auth-form"
      style={fullWidth ? { maxWidth: "100%" } : undefined}
      onSubmit={handleUpdate}
    >
      <div className="homework-success" role="status">
        <span className="success-check"><Check size={18} /></span>
        <span>
          <strong>Set your new password</strong>
          <span>Choose a new password (at least 6 characters) to finish resetting your account.</span>
        </span>
      </div>
      <label className="form-field">
        <span>New Password</span>
        <input
          type="password"
          required
          minLength={6}
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          autoComplete="new-password"
        />
      </label>
      <label className="form-field">
        <span>Confirm New Password</span>
        <input
          type="password"
          required
          minLength={6}
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          autoComplete="new-password"
        />
      </label>
      {error ? <p className="auth-error">{error}</p> : null}
      <div className="scanner-btn-group">
        <button type="submit" className="save-homework-button" disabled={saving}>
          {saving ? "Saving password..." : "Save New Password"} <ArrowRight size={18} />
        </button>
        <button
          type="button"
          className="soft-button"
          onClick={() => setSharedRecoveryMode(false)}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

function TeacherAuthForm({
  disabled = false,
  fullWidth = false,
  onSuccess,
}: {
  disabled?: boolean;
  fullWidth?: boolean;
  onSuccess?: (() => void) | undefined;
}) {
  const { lang } = useAppLanguage();
  const [mode, setMode] = useState<"signin" | "setup" | "forgot" | "magic">("signin");
  const [slotOpen, setSlotOpen] = useState(false);
  const [teacherName, setTeacherName] = useState("Pralhad Gavade");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [needsConfirmEmail, setNeedsConfirmEmail] = useState(false);
  const [resending, setResending] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (disabled) return;
    const db = getSupabaseClient();
    if (!db) return;
    db.rpc("is_teacher_slot_open").then(({ data, error: slotErr }) => {
      if (!slotErr && data === true) {
        setSlotOpen(true);
      } else {
        setSlotOpen(false);
      }
    });
  }, [disabled]);

  async function handleResendConfirm() {
    const db = getSupabaseClient();
    if (!db || !email.trim()) return;
    setResending(true);
    setError("");
    try {
      const { error: resendErr } = await withAuthTimeout(
        db.auth.resend({
          type: "signup",
          email: email.trim(),
          options: { emailRedirectTo: `${window.location.origin}/teacher` },
        }),
        15000
      );
      setResending(false);
      if (resendErr) {
        setError(formatBackendError(resendErr));
        return;
      }
      setNotice(`Confirmation email re-sent to ${email.trim()}. Check Inbox & Spam.`);
      setNeedsConfirmEmail(false);
    } catch (err) {
      setResending(false);
      setError(formatBackendError(err));
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const db = getSupabaseClient();
    if (!db) {
      setError("Connect Supabase first.");
      return;
    }

    setError("");
    setNotice("");
    setNeedsConfirmEmail(false);

    if (email.trim().toLowerCase() !== ALLOWED_TEACHER_EMAIL) {
      setError(
        tr(
          lang,
          `Access denied: only ${ALLOWED_TEACHER_EMAIL} is allowed for Teacher Portal sign-in and password reset.`,
          `प्रवेश नाकारला: शिक्षक पोर्टल लॉगिन आणि पासवर्ड रीसेटसाठी फक्त ${ALLOWED_TEACHER_EMAIL} लाच परवानगी आहे.`
        )
      );
      return;
    }

    setSubmitting(true);
    try {
      if (mode === "signin") {
        const { data, error: authErr } = await withAuthTimeout(
          db.auth.signInWithPassword({
            email: email.trim(),
            password,
          }),
          15000
        );
        setSubmitting(false);
        if (authErr) {
          if (/email not confirmed/i.test(authErr.message)) {
            setNeedsConfirmEmail(true);
            setError(
              "Your email is not confirmed yet. Click the link in your inbox/spam, or resend confirmation below."
            );
          } else if (/invalid login credentials/i.test(authErr.message)) {
            setError(
              tr(
                lang,
                "Incorrect email or password. Use Forgot password or 1-Click Email Link.",
                "ईमेल किंवा पासवर्ड चुकीचा आहे. पासवर्ड विसरलात किंवा १-क्लिक ईमेल लिंक वापरा."
              )
            );
          } else {
            setError(formatBackendError(authErr));
          }
          return;
        }
        if (data.session) {
          const { data: allowed, error: rpcErr } = await db.rpc("is_teacher");
          if (!rpcErr && allowed === false) {
            const { data: isOpen } = await db.rpc("is_teacher_slot_open");
            if (isOpen === true) {
              const { error: claimErr } = await db.rpc("claim_first_teacher", {
                p_full_name: teacherName.trim() || "Pralhad Gavade",
              });
              if (!claimErr) {
                setSlotOpen(false);
                setSharedSession(data.session);
                onSuccess?.();
                return;
              }
            }
            await db.auth.signOut();
            setSharedSession(null);
            setError(
              tr(
                lang,
                "Access denied: only the registered school teacher email is allowed.",
                "प्रवेश नाकारला: फक्त नोंदणीकृत शिक्षक ईमेललाच परवानगी आहे."
              )
            );
            return;
          }
          setSharedSession(data.session);
        }
        onSuccess?.();
      } else if (mode === "setup") {
        const trimmedEmail = email.trim();
        const trimmedName = teacherName.trim() || "Pralhad Gavade";
        let activeSession: Session | null = null;

        // Try signUp first; if user already exists in auth.users, fall back to signInWithPassword
        const { data: signUpData, error: signUpErr } = await withAuthTimeout(
          db.auth.signUp({
            email: trimmedEmail,
            password,
            options: {
              emailRedirectTo: `${window.location.origin}/teacher`,
              data: { full_name: trimmedName },
            },
          }),
          15000
        );

        if (signUpErr && /already registered|already exists/i.test(signUpErr.message)) {
          const { data: signInData, error: signInErr } = await withAuthTimeout(
            db.auth.signInWithPassword({ email: trimmedEmail, password }),
            15000
          );
          if (signInErr) {
            setSubmitting(false);
            setError(formatBackendError(signInErr));
            return;
          }
          activeSession = signInData.session;
        } else if (signUpErr) {
          setSubmitting(false);
          setError(formatBackendError(signUpErr));
          return;
        } else {
          activeSession = signUpData.session;
        }

        if (!activeSession) {
          setSubmitting(false);
          setNotice(
            tr(
              lang,
              `Check ${trimmedEmail} to confirm your email, then sign in once to lock this account.`,
              `${trimmedEmail} वर पुष्टीकरण ईमेल तपासा आणि खाते लॉक करण्यासाठी एकदा साइन इन करा.`
            )
          );
          setMode("signin");
          return;
        }

        const { error: claimErr } = await db.rpc("claim_first_teacher", {
          p_full_name: trimmedName,
        });
        setSubmitting(false);
        if (claimErr) {
          await db.auth.signOut();
          setSharedSession(null);
          setError(formatBackendError(claimErr));
          return;
        }

        setSlotOpen(false);
        setSharedSession(activeSession);
        onSuccess?.();
      } else if (mode === "forgot") {
        const { error: resetErr } = await withAuthTimeout(
          db.auth.resetPasswordForEmail(email.trim(), {
            redirectTo: `${window.location.origin}/teacher`,
          }),
          15000
        );
        setSubmitting(false);
        if (resetErr) {
          setError(formatBackendError(resetErr));
          return;
        }
        setNotice(
          `Password reset link sent to ${email.trim()}! Click the link in your email (check Spam too) to set a new password.`
        );
      } else if (mode === "magic") {
        const { error: otpErr } = await withAuthTimeout(
          db.auth.signInWithOtp({
            email: email.trim(),
            options: { emailRedirectTo: `${window.location.origin}/teacher` },
          }),
          15000
        );
        setSubmitting(false);
        if (otpErr) {
          setError(formatBackendError(otpErr));
          return;
        }
        setNotice(
          `1-click login link sent to ${email.trim()}! Open the email link on this device to sign in without a password.`
        );
      }
    } catch (err) {
      setSubmitting(false);
      setError(formatBackendError(err));
    }
  }

  return (
    <div className="pathway-login-body">
      <div className="filter-pills" role="tablist" aria-label="Teacher authentication mode">
        <button
          type="button"
          role="tab"
          aria-selected={mode === "signin"}
          className={`filter-pill${mode === "signin" ? " is-selected" : ""}`}
          onClick={() => {
            setMode("signin");
            setError("");
            setNeedsConfirmEmail(false);
          }}
        >
          {tr(lang, "Sign in", "साइन इन")}
        </button>
        {slotOpen ? (
          <button
            type="button"
            role="tab"
            aria-selected={mode === "setup"}
            className={`filter-pill${mode === "setup" ? " is-selected" : ""}`}
            onClick={() => {
              setMode("setup");
              setError("");
              setNotice("");
              setNeedsConfirmEmail(false);
            }}
          >
            {tr(lang, "One-time setup", "एकदाच सेटअप")}
          </button>
        ) : null}
        <button
          type="button"
          role="tab"
          aria-selected={mode === "forgot"}
          className={`filter-pill${mode === "forgot" ? " is-selected" : ""}`}
          onClick={() => {
            setMode("forgot");
            setError("");
            setNotice("");
            setNeedsConfirmEmail(false);
          }}
        >
          {tr(lang, "Forgot password", "पासवर्ड विसरलात?")}
        </button>
      </div>

      {notice ? (
        <div className="homework-success" role="status">
          <span className="success-check"><Check size={18} /></span>
          <span><strong>{notice}</strong></span>
        </div>
      ) : null}

      <form
        className="auth-form"
        style={fullWidth ? { maxWidth: "100%" } : undefined}
        onSubmit={handleSubmit}
      >
        {mode === "setup" ? (
          <label className="form-field">
            <span>{tr(lang, "Teacher Name", "शिक्षकाचे नाव")}</span>
            <input
              type="text"
              required
              value={teacherName}
              onChange={(e) => setTeacherName(e.target.value)}
              placeholder="Pralhad Gavade"
              autoComplete="name"
            />
          </label>
        ) : null}

        <label className="form-field">
          <span>{tr(lang, "Teacher Email", "शिक्षक ईमेल")}</span>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="teacher@school.org"
            autoComplete="username"
          />
        </label>

        {mode === "signin" || mode === "setup" ? (
          <label className="form-field">
            <span>{tr(lang, "Password", "पासवर्ड")}</span>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === "setup" ? "new-password" : "current-password"}
            />
          </label>
        ) : null}

        {error ? <p className="auth-error">{error}</p> : null}

        {needsConfirmEmail ? (
          <button
            type="button"
            className="soft-button"
            onClick={handleResendConfirm}
            disabled={resending}
          >
            {resending
              ? tr(lang, "Resending...", "पुन्हा पाठवत आहे...")
              : tr(lang, "Resend confirmation email", "पुष्टीकरण ईमेल पुन्हा पाठवा")}
          </button>
        ) : null}

        <button
          type="submit"
          className="save-homework-button"
          disabled={submitting || disabled}
        >
          {submitting
            ? mode === "setup"
              ? tr(lang, "Locking teacher account...", "शिक्षक खाते लॉक करत आहे...")
              : mode === "forgot"
                ? tr(lang, "Sending reset link...", "रीसेट लिंक पाठवत आहे...")
                : mode === "magic"
                  ? tr(lang, "Sending login link...", "लॉगिन लिंक पाठवत आहे...")
                  : tr(lang, "Signing in...", "साइन इन करत आहे...")
            : mode === "setup"
              ? tr(lang, "Save & Lock Teacher Account", "शिक्षक खाते जतन व लॉक करा")
              : mode === "forgot"
                ? tr(lang, "Send Password Reset Link", "पासवर्ड रीसेट लिंक पाठवा")
                : mode === "magic"
                  ? tr(lang, "Send 1-Click Login Link", "१-क्लिक लॉगिन लिंक पाठवा")
                  : tr(lang, "Sign in to Teacher Portal", "शिक्षक पोर्टलमध्ये साइन इन करा")}{" "}
          <ArrowRight size={18} />
        </button>

        <div className="auth-helper-links">
          {mode === "signin" ? (
            <>
              <button
                type="button"
                className="text-link"
                style={{ background: "none", border: "none", padding: 0 }}
                onClick={() => {
                  setMode("forgot");
                  setError("");
                  setNotice("");
                }}
              >
                {tr(lang, "Forgot password?", "पासवर्ड विसरलात?")}
              </button>
              <button
                type="button"
                className="text-link"
                style={{ background: "none", border: "none", padding: 0 }}
                onClick={() => {
                  setMode("magic");
                  setError("");
                  setNotice("");
                }}
              >
                {tr(lang, "Email me a 1-click sign-in link", "ईमेलवर १-क्लिक लॉगिन लिंक पाठवा")}
              </button>
            </>
          ) : null}
          {mode === "forgot" || mode === "magic" ? (
            <button
              type="button"
              className="text-link"
              style={{ background: "none", border: "none", padding: 0 }}
              onClick={() => {
                setMode("signin");
                setError("");
              }}
            >
              {tr(lang, "Back to password sign in", "पासवर्ड लॉगिनवर परत जा")}
            </button>
          ) : null}
        </div>
      </form>
    </div>
  );
}

/* ---------- Landing Hub: Separated Login Pathways at Login Itself ---------- */
export function PortalSelectorPage() {
  const navigate = useNavigate();
  const { lang, isMarathi } = useAppLanguage();
  const [configTick, setConfigTick] = useState(0);
  const { configured, refresh } = useSupabaseConnection();
  const { session, recoveryMode } = useTeacherSession(configTick);

  // Student QR Login state
  const [studentTokenInput, setStudentTokenInput] = useState("");
  const [studentScannerOpen, setStudentScannerOpen] = useState(false);
  const [studentLoginError, setStudentLoginError] = useState("");
  const [checkingStudent, setCheckingStudent] = useState(false);

  const verifyAndEnterStudentPathway = useCallback(
    async (rawTokenOrUrl: string) => {
      const token = extractToken(rawTokenOrUrl);
      if (!token) {
        setStudentLoginError("Enter or scan a valid student QR code.");
        return;
      }
      const db = getSupabaseClient();
      if (!db) {
        setStudentLoginError("Connect Supabase above first so student QR tokens can be verified.");
        return;
      }

      setStudentLoginError("");
      setCheckingStudent(true);
      try {
        const { data, error } = await db.rpc("get_homework", { p_token: token });
        setCheckingStudent(false);

        if (error) {
          setStudentLoginError(formatBackendError(error));
          return;
        }
        if (!data || !data.length) {
          setStudentLoginError("No student found for this QR code. Check with your teacher.");
          return;
        }

        if (typeof window !== "undefined") {
          sessionStorage.setItem(STUDENT_SESSION_KEY, token);
        }
        setStudentScannerOpen(false);
        navigate({ to: "/student", search: { t: token } as never });
      } catch (err) {
        setCheckingStudent(false);
        setStudentLoginError(formatBackendError(err));
      }
    },
    [navigate]
  );

  return (
    <div className="portal-hub-page">
      <header className="portal-hub-header">
        <div className="portal-hub-brand">
          <SchoolMark />
          <div>
            <strong>{isMarathi ? SCHOOL_NAME_MR : SCHOOL_NAME}</strong>
            <span>{tr(lang, "ATTENDANCE & HOMEWORK PORTAL", "हजेरी व गृहपाठ पोर्टल")}</span>
          </div>
        </div>
        <LanguageSwitch />
      </header>

      <main className="portal-hub-main">
        <div className="portal-hub-intro">
          <p className="eyebrow">{tr(lang, "SIGN IN BY ROLE", "भूमिकेनुसार लॉगिन करा")}</p>
          <h1>{isMarathi ? SCHOOL_NAME_MR : SCHOOL_NAME}</h1>
          <p className="page-description">
            {tr(
              lang,
              "Students sign in by scanning their personal QR card. Teachers sign in with their email & password to manage classes, QR cards, attendance, and homework.",
              "विद्यार्थी त्यांचे वैयक्तिक QR कार्ड स्कॅन करून प्रवेश करतात. शिक्षक वर्ग, QR कार्ड्स, हजेरी आणि गृहपाठ व्यवस्थापित करण्यासाठी ईमेल व पासवर्डने साइन इन करतात."
            )}
          </p>
        </div>

        <SupabaseConnectBox
          compact
          onSaved={() => {
            refresh();
            setConfigTick((t) => t + 1);
          }}
        />

        <div className="portal-pathway-grid">
          {/* Pathway 1: Student QR Login */}
          <section className="portal-pathway-card pathway-student">
            <span className="pathway-badge">{tr(lang, "PATHWAY 1 · STUDENT QR LOGIN", "मार्ग १ · विद्यार्थी QR लॉगिन")}</span>
            <div className="pathway-head-row">
              <div className="pathway-icon pathway-icon-student">
                <QrCode size={30} />
              </div>
              <div>
                <h2>{tr(lang, "Student / Parent Login", "विद्यार्थी / पालक लॉगिन")}</h2>
                <p>{tr(lang, "Scan your student QR card to enter your class homework portal.", "तुमच्या वर्गाच्या गृहपाठ पोर्टलमध्ये जाण्यासाठी विद्यार्थी QR कार्ड स्कॅन करा.")}</p>
              </div>
            </div>

            <div className="pathway-login-body">
              <button
                type="button"
                className="scan-demo-button"
                style={{ width: "100%", justifyContent: "center" }}
                onClick={() => setStudentScannerOpen((v) => !v)}
              >
                <Camera size={18} />{" "}
                {studentScannerOpen
                  ? tr(lang, "Close QR Camera", "QR कॅमेरा बंद करा")
                  : tr(lang, "Scan Student QR Card", "विद्यार्थी QR कार्ड स्कॅन करा")}
              </button>

              {studentScannerOpen ? (
                <LiveQrScanner
                  continuous={false}
                  hint={tr(lang, "Hold student QR card inside the frame", "विद्यार्थी QR कार्ड कॅमेरा फ्रेममध्ये धरा")}
                  onScan={(decodedText) => verifyAndEnterStudentPathway(decodedText)}
                />
              ) : null}

              <form
                className="auth-form"
                style={{ maxWidth: "100%" }}
                onSubmit={(e) => {
                  e.preventDefault();
                  verifyAndEnterStudentPathway(studentTokenInput);
                }}
              >
                <label className="form-field">
                  <span>{tr(lang, "Or enter your QR Card Token / Link", "किंवा तुमचा QR कार्ड टोकन / लिंक टाका")}</span>
                  <input
                    type="text"
                    value={studentTokenInput}
                    onChange={(e) => setStudentTokenInput(e.target.value)}
                    placeholder={tr(lang, "Paste token or ?t=... link", "टोकन किंवा ?t=... लिंक पेस्ट करा")}
                    required
                  />
                </label>
                {studentLoginError ? <p className="auth-error">{studentLoginError}</p> : null}
                <button
                  type="submit"
                  className="soft-button"
                  style={{ width: "100%" }}
                  disabled={checkingStudent || !configured}
                >
                  {checkingStudent
                    ? tr(lang, "Checking QR...", "QR तपासत आहे...")
                    : tr(lang, "Enter Student Portal", "विद्यार्थी पोर्टल उघडा")}{" "}
                  <ArrowRight size={17} />
                </button>
              </form>
            </div>
          </section>

          {/* Pathway 2: Teacher Portal Login */}
          <section className="portal-pathway-card pathway-teacher">
            <span className="pathway-badge">{tr(lang, "PATHWAY 2 · TEACHER PORTAL", "मार्ग २ · शिक्षक पोर्टल")}</span>
            <div className="pathway-head-row">
              <div className="pathway-icon pathway-icon-teacher">
                <GraduationCap size={30} />
              </div>
              <div>
                <h2>{tr(lang, "Teacher Portal", "शिक्षक पोर्टल")}</h2>
                <p>{tr(lang, "Sign in with your school teacher account to manage QRs, attendance, homework, and reports.", "QR कार्ड्स, हजेरी, गृहपाठ आणि अहवाल व्यवस्थापित करण्यासाठी तुमच्या शाळेच्या शिक्षक खात्याने साइन इन करा.")}</p>
              </div>
            </div>

            {recoveryMode ? (
              <SetNewPasswordForm fullWidth onDone={() => navigate({ to: "/teacher" })} />
            ) : session ? (
              <div className="pathway-login-body">
                <div className="homework-success" role="status">
                  <span className="success-check"><Check size={18} /></span>
                  <span>
                    <strong>{tr(lang, "Signed in as", "साइन इन केलेले खाते:")} {session.user.email}</strong>
                    <span>{tr(lang, "Your Teacher Portal session is active.", "तुमचे शिक्षक पोर्टल सत्र सक्रिय आहे.")}</span>
                  </span>
                </div>
                <div className="scanner-btn-group">
                  <Link
                    to="/teacher"
                    className="save-homework-button"
                    style={{ flex: 1, textAlign: "center" }}
                  >
                    {tr(lang, "Open Teacher Portal", "शिक्षक पोर्टल उघडा")} <ArrowRight size={18} />
                  </Link>
                  <button
                    type="button"
                    className="soft-button"
                    onClick={() => getSupabaseClient()?.auth.signOut()}
                  >
                    <LogOut size={16} /> {tr(lang, "Sign out", "साइन आउट")}
                  </button>
                </div>
              </div>
            ) : (
              <TeacherAuthForm
                fullWidth
                disabled={!configured}
                onSuccess={() => navigate({ to: "/teacher" })}
              />
            )}
          </section>
        </div>
      </main>
    </div>
  );
}

/* ---------- Teacher Portal Shell ---------- */
export function SchoolLayout({
  active,
  session,
  onSignOut,
  children,
}: {
  active: PageKey;
  session?: Session | null;
  onSignOut?: () => void;
  children: ReactNode;
}) {
  const online = useOnlineStatus();
  const { lang, isMarathi } = useAppLanguage();
  const teacherEmail = session?.user?.email;

  // Auto-logout teacher after 30 minutes of inactivity on shared/school devices
  useEffect(() => {
    if (!session || !onSignOut) return;
    const IDLE_MS = 30 * 60 * 1000;
    let timer = window.setTimeout(onSignOut, IDLE_MS);
    const reset = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(onSignOut, IDLE_MS);
    };
    const events = ["pointerdown", "keydown", "scroll", "touchstart"] as const;
    events.forEach((ev) => window.addEventListener(ev, reset, { passive: true }));
    return () => {
      window.clearTimeout(timer);
      events.forEach((ev) => window.removeEventListener(ev, reset));
    };
  }, [session, onSignOut]);

  return (
    <div className="school-app">
      <aside className="school-sidebar">
        <Link to="/" className="school-brand" aria-label={`${SCHOOL_NAME} login`}>
          <SchoolMark />
          <span className="school-brand-copy">
            <strong>{isMarathi ? SCHOOL_NAME_MR : SCHOOL_NAME}</strong>
            <span>{tr(lang, "TEACHER PORTAL", "शिक्षक पोर्टल")}</span>
          </span>
        </Link>

        <p className="sidebar-label">{tr(lang, "TEACHER MENU", "शिक्षक मेनू")}</p>
        <nav className="school-nav" aria-label="Teacher menu">
          {teacherNavigation.map((item) => (
            <NavLink key={item.key} item={item} active={active === item.key} />
          ))}
        </nav>

        <div className="sidebar-parent">
          <p className="sidebar-label">{tr(lang, "ROLE SWITCH", "भूमिका बदला")}</p>
          <Link to="/" className="parent-nav-link">
            <span className="parent-nav-emoji" aria-hidden="true">🔐</span>
            <span>{tr(lang, "Login Pathways", "लॉगिन मार्ग")}</span>
            <ArrowUpRight size={17} />
          </Link>
        </div>

        <div className="sidebar-footer">
          <span className="sidebar-teacher-avatar">
            {teacherEmail ? getInitials(teacherEmail) : "TR"}
          </span>
          <span className="sidebar-teacher-copy">
            <strong>{teacherEmail ?? tr(lang, "Teacher account", "शिक्षक खाते")}</strong>
            <span>{session ? tr(lang, "Signed in", "साइन इन") : tr(lang, "Not signed in", "साइन इन नाही")}</span>
          </span>
          {session && onSignOut ? (
            <button
              type="button"
              className="sidebar-signout-btn"
              onClick={onSignOut}
              title={tr(lang, "Sign out", "साइन आउट")}
              aria-label={tr(lang, "Sign out", "साइन आउट")}
            >
              <LogOut size={16} />
            </button>
          ) : null}
        </div>
      </aside>

      <main className="school-main">
        <header className="school-topbar">
          <div className="mobile-brand">
            <SchoolMark />
            <strong>{isMarathi ? SCHOOL_NAME_MR : SCHOOL_NAME}</strong>
          </div>
          <div className="topbar-right-group">
            <LanguageSwitch compact />
            <div className={`topbar-demo-label ${online ? "is-online" : "is-offline"}`}>
              {online ? <Wifi size={14} /> : <WifiOff size={14} />}
              <span>{online ? tr(lang, "Online", "ऑनलाइन") : tr(lang, "Offline", "ऑफलाइन")}</span>
            </div>
            <Link to="/" className="topbar-parent-link">
              <span>{tr(lang, "Switch role", "भूमिका बदला")}</span>
              <ArrowUpRight size={18} />
            </Link>
          </div>
        </header>
        <div className="school-content">{children}</div>
      </main>

      <nav className="mobile-bottom-nav" aria-label="Main menu">
        {[
          { label: tr(lang, "Home", "मुख्य"), to: "/teacher" as const, icon: Home, key: "home" as PageKey },
          { label: tr(lang, "Scan", "स्कॅन"), to: "/teacher/attendance" as const, icon: Users, key: "attendance" as PageKey },
          { label: tr(lang, "QR PDF", "QR PDF"), to: "/teacher/cards" as const, icon: QrCode, key: "cards" as PageKey },
          { label: tr(lang, "Homework", "गृहपाठ"), to: "/teacher/homework" as const, icon: BookOpen, key: "homework" as PageKey },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.key}
              to={item.to}
              className={`mobile-nav-link${active === item.key ? " is-active" : ""}`}
              aria-current={active === item.key ? "page" : undefined}
            >
              <Icon size={20} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

/* ---------- Dedicated Isolated Student QR Shell ---------- */
function StudentLayout({
  onExit,
  children,
}: {
  onExit?: (() => void) | undefined;
  children: ReactNode;
}) {
  const { lang, isMarathi } = useAppLanguage();
  return (
    <div className="student-pathway-shell">
      <header className="school-topbar">
        <Link to="/" className="mobile-brand student-shell-brand">
          <SchoolMark />
          <strong>{isMarathi ? SCHOOL_NAME_MR : SCHOOL_NAME}</strong>
        </Link>
        <div className="topbar-right-group">
          <LanguageSwitch compact />
          {onExit ? (
            <button type="button" className="topbar-parent-link" onClick={onExit}>
              <LogOut size={16} />
              <span>{tr(lang, "Switch student", "विद्यार्थी बदला")}</span>
            </button>
          ) : (
            <Link to="/" className="topbar-parent-link">
              <span>{tr(lang, "Login screen", "लॉगिन स्क्रीन")}</span>
              <ArrowUpRight size={18} />
            </Link>
          )}
        </div>
      </header>
      <main className="school-content">{children}</main>
    </div>
  );
}

function PageHeading({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string;
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <div className="page-heading-row">
      <div className="page-heading-copy">
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p className="page-description">{description}</p>
      </div>
      {children ? <div className="page-heading-action">{children}</div> : null}
    </div>
  );
}

function StudentAvatar({ name, small = false }: { name: string; small?: boolean }) {
  return (
    <span className={`student-initials-avatar${small ? " is-small" : ""}`} aria-hidden="true">
      {getInitials(name)}
    </span>
  );
}

function StatusTag({ status }: { status: "present" | "absent" | "unmarked" }) {
  const { lang } = useAppLanguage();
  if (status === "present") {
    return (
      <span className="status-tag status-present">
        <Check size={15} strokeWidth={3} />
        {tr(lang, "Present", "उपस्थित")}
      </span>
    );
  }
  if (status === "absent") {
    return <span className="status-tag status-absent">{tr(lang, "Absent", "अनुपस्थित")}</span>;
  }
  return (
    <span className="status-tag status-pending">
      <span className="status-empty-dot" />
      {tr(lang, "Not marked", "नोंद नाही")}
    </span>
  );
}

function TeacherAuthGate({
  loading,
  session,
  recoveryMode,
  onConfigSaved,
}: {
  loading: boolean;
  session: Session | null;
  recoveryMode?: boolean;
  onConfigSaved: () => void;
}) {
  const { lang } = useAppLanguage();
  if (!hasSupabaseConfig()) {
    return <SupabaseConnectBox onSaved={onConfigSaved} />;
  }

  if (loading) {
    return (
      <section className="paper-card auth-panel">
        <p className="page-description">{tr(lang, "Checking teacher session...", "शिक्षक सत्र तपासत आहे...")}</p>
      </section>
    );
  }

  if (recoveryMode) {
    return (
      <section className="paper-card auth-panel">
        <p className="eyebrow">{tr(lang, "PASSWORD RESET", "पासवर्ड रीसेट")}</p>
        <h2>{tr(lang, "Set your new teacher password", "नवीन शिक्षक पासवर्ड सेट करा")}</h2>
        <SetNewPasswordForm />
      </section>
    );
  }

  if (session) return null;

  return (
    <section className="paper-card auth-panel">
      <p className="eyebrow">{tr(lang, "TEACHER PORTAL ACCESS", "शिक्षक पोर्टल प्रवेश")}</p>
      <h2>{tr(lang, "Teacher Portal Sign In", "शिक्षक पोर्टल साइन इन")}</h2>
      <p className="page-description">
        {tr(lang, "Teacher access is separated from the Student QR Portal.", "शिक्षक प्रवेश विद्यार्थी QR पोर्टलपासून वेगळा आहे.")}
      </p>
      <TeacherAuthForm />
    </section>
  );
}

/* ---------- Inline Class Creator Helper ---------- */
function QuickClassAdder({
  onCreated,
}: {
  onCreated: (newClass: SchoolClass) => void;
}) {
  const { lang } = useAppLanguage();
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");

  async function createClass(e: FormEvent) {
    e.preventDefault();
    const db = getSupabaseClient();
    const trimmed = name.trim();
    if (!db || !trimmed) return;
    setSaving(true);
    setErr("");
    const { data, error } = await db
      .from("classes")
      .insert({ name: trimmed })
      .select("id,name")
      .single();
    setSaving(false);
    if (error) {
      setErr(error.message);
      return;
    }
    setName("");
    onCreated(data as SchoolClass);
  }

  return (
    <form className="quick-class-form" onSubmit={createClass}>
      <input
        type="text"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder={tr(lang, "New class (e.g. Class 3A)", "नवीन वर्ग (उदा. इयत्ता ३ री)")}
        required
      />
      <button type="submit" className="soft-button" disabled={saving}>
        <Plus size={16} /> {saving ? tr(lang, "Adding...", "जोडत आहे...") : tr(lang, "Add class", "वर्ग जोडा")}
      </button>
      {err ? <span className="auth-error">{err}</span> : null}
    </form>
  );
}

function GeminiAiSetupBox() {
  const { lang } = useAppLanguage();
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [open, setOpen] = useState(false);
  const [apiKey, setApiKey] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    fetch("/__local/gemini-config")
      .then((r) => r.json())
      .then((d: { configured?: boolean }) => {
        setConfigured(Boolean(d.configured));
      })
      .catch(() => setConfigured(false));
  }, []);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!apiKey.trim()) return;
    setSaving(true);
    setMsg("");
    setErr("");
    const res = await fetch("/__local/gemini-config", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ apiKey: apiKey.trim() }),
    }).catch(() => null);
    setSaving(false);
    if (res?.ok) {
      setConfigured(true);
      setOpen(false);
      setApiKey("");
      setMsg("Gemini AI Subject Checker enabled! All homework photos will now be verified for handwriting and subject relevance.");
    } else {
      const data = (await res?.json().catch(() => ({}))) as { message?: string };
      setErr(data?.message ?? "Invalid Gemini API key. Check your key and try again.");
    }
  }

  if (configured === null) return null;

  return (
    <section className="paper-card supabase-setup-card">
      <div className="card-heading-row" style={{ marginBottom: open ? 12 : 0 }}>
        <div>
          <p className="eyebrow">{tr(lang, "AI HOMEWORK VERIFICATION", "AI गृहपाठ तपासणी")}</p>
          <h2 style={{ fontSize: 17 }}>
            {configured
              ? tr(lang, "Gemini AI Subject & Handwriting Checker: Active", "Gemini AI विषय व हस्ताक्षर तपासणी: सक्रिय")
              : tr(lang, "Enable Gemini AI Subject Checker (Optional)", "Gemini AI विषय तपासणी सुरू करा (ऐच्छिक)")}
          </h2>
          {msg ? <p className="page-description">{msg}</p> : null}
        </div>
        <button type="button" className="soft-button" onClick={() => setOpen((v) => !v)}>
          <Settings size={15} />{" "}
          {open
            ? tr(lang, "Hide", "लपवा")
            : configured
              ? tr(lang, "Update key", "की बदला")
              : tr(lang, "Configure", "सेटअप")}
        </button>
      </div>
      {open ? (
        <form className="auth-form" style={{ maxWidth: "100%" }} onSubmit={handleSave}>
          <p className="page-description">
            {tr(
              lang,
              "Paste a free Gemini API key from Google AI Studio to verify whether uploaded photos are real handwritten homework and match the assigned subject. Saved securely in frontend/.env (never sent to students).",
              "अपलोड केलेले फोटो खरे हस्तलिखित गृहपाठ आहेत आणि दिलेल्या विषयाशी जुळतात का हे तपासण्यासाठी Google AI Studio मधून मोफत Gemini API की पेस्ट करा."
            )}
          </p>
          <div className="token-lookup-form" style={{ marginTop: 4 }}>
            <input
              type="password"
              required
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="AIza..."
            />
            <button type="submit" className="save-homework-button" disabled={saving}>
              {saving ? tr(lang, "Validating...", "तपासत आहे...") : tr(lang, "Save Gemini Key", "Gemini की जतन करा")}
            </button>
          </div>
          {err ? <p className="auth-error">{err}</p> : null}
        </form>
      ) : null}
    </section>
  );
}

/* ---------- Teacher Dashboard (/teacher) ---------- */
export function TeacherDashboard() {
  const { lang } = useAppLanguage();
  const [configTick, setConfigTick] = useState(0);
  const { session, loading, recoveryMode } = useTeacherSession(configTick);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<number | null>(null);
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRow[]>([]);
  const [homework, setHomework] = useState<HomeworkRow[]>([]);
  const [selectedHwId, setSelectedHwId] = useState<number | null>(null);
  const [submissions, setSubmissions] = useState<HomeworkSubmissionRow[]>([]);
  const [previewPhoto, setPreviewPhoto] = useState<{ name: string; src: string; feedback: string | null } | null>(null);
  const [queuedCount, setQueuedCount] = useState(0);
  const [todayLabel, setTodayLabel] = useState("");

  useEffect(() => {
    setTodayLabel(
      new Date().toLocaleDateString(undefined, {
        weekday: "long",
        day: "numeric",
        month: "short",
      })
    );
    setQueuedCount(readQueue().length);
  }, []);

  const selectedClassIdRef = useRef<number | null>(selectedClassId);
  selectedClassIdRef.current = selectedClassId;
  const selectedHwIdRef = useRef<number | null>(selectedHwId);
  selectedHwIdRef.current = selectedHwId;

  const loadData = useCallback(async (classIdOverride?: number) => {
    const db = getSupabaseClient();
    if (!db || !session) return;

    const { data: clsData } = await db.from("classes").select("id,name").order("name");
    const classList = (clsData ?? []) as SchoolClass[];
    setClasses(classList);

    const activeClassId = classIdOverride ?? selectedClassIdRef.current ?? classList[0]?.id ?? null;
    if (activeClassId !== selectedClassIdRef.current) {
      setSelectedClassId(activeClassId);
    }
    if (!activeClassId) {
      setStudents([]);
      setAttendance([]);
      setHomework([]);
      setSubmissions([]);
      return;
    }

    const today = formatLocalDate();
    const [{ data: stData }, { data: hwData }, { data: attData }] = await Promise.all([
      db
        .from("students")
        .select("id,token,name,roll_no,class_id")
        .eq("class_id", activeClassId)
        .order("roll_no"),
      db
        .from("homework")
        .select("id,class_id,title,details,due_date,created_at")
        .eq("class_id", activeClassId)
        .order("created_at", { ascending: false })
        .limit(10),
      db
        .from("attendance")
        .select("id,student_id,day,status,scanned_at")
        .eq("day", today),
    ]);

    const studentRows = (stData ?? []) as StudentRow[];
    const hwRows = (hwData ?? []) as HomeworkRow[];
    const studentIdSet = new Set(studentRows.map((s) => s.id));
    setStudents(studentRows);
    setHomework(hwRows);
    setAttendance(((attData ?? []) as AttendanceRow[]).filter((a) => studentIdSet.has(a.student_id)));

    const activeHwId =
      hwRows.find((h) => h.id === selectedHwIdRef.current)?.id ?? hwRows[0]?.id ?? null;
    if (activeHwId !== selectedHwIdRef.current) {
      setSelectedHwId(activeHwId);
    }

    if (activeHwId && studentRows.length) {
      const { data: subData, error: subErr } = await db
        .from("homework_submissions")
        .select("id,homework_id,student_id,photo_data,ai_status,ai_score,ai_feedback,submitted_at")
        .eq("homework_id", activeHwId);
      if (!subErr) {
        setSubmissions((subData ?? []) as HomeworkSubmissionRow[]);
      } else {
        setSubmissions([]);
      }
    } else {
      setSubmissions([]);
    }
  }, [session]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useSupabaseRealtime(
    ["classes", "students", "attendance", "homework", "homework_submissions"],
    Boolean(session),
    loadData
  );

  // Also listen for broadcast pings from students submitting homework
  useEffect(() => {
    if (!session) return;
    const db = getSupabaseClient();
    if (!db) return;
    const ch = db
      .channel("homework-live-all")
      .on("broadcast", { event: "submission_updated" }, () => {
        loadData();
      })
      .subscribe();
    return () => {
      db.removeChannel(ch);
    };
  }, [session, loadData]);

  const submissionByStudent = useMemo(() => {
    const map = new Map<number, HomeworkSubmissionRow>();
    for (const sub of submissions) {
      if (sub.student_id != null) map.set(sub.student_id, sub);
    }
    return map;
  }, [submissions]);

  const notSubmittedStudents = useMemo(
    () => students.filter((s) => !submissionByStudent.has(s.id)),
    [students, submissionByStudent]
  );

  const submittedStudents = useMemo(
    () => students.filter((s) => submissionByStudent.has(s.id)),
    [students, submissionByStudent]
  );

  const statusByStudent = useMemo(() => {
    const map = new Map<number, "present" | "absent">();
    for (const a of attendance) map.set(a.student_id, a.status);
    return map;
  }, [attendance]);

  const presentCount = useMemo(
    () => students.filter((s) => statusByStudent.get(s.id) === "present").length,
    [students, statusByStudent]
  );
  const pct = students.length > 0 ? Math.round((presentCount / students.length) * 100) : 0;
  const activeClassName = classes.find((c) => c.id === selectedClassId)?.name ?? "No class selected";

  return (
    <SchoolLayout
      active="home"
      session={session}
      onSignOut={() => getSupabaseClient()?.auth.signOut()}
    >
      <div className="dashboard-page">
        <PageHeading
          eyebrow={todayLabel ? todayLabel.toUpperCase() : tr(lang, "TODAY", "आज")}
          title={tr(lang, "Teacher Portal", "शिक्षक पोर्टल")}
          description={tr(
            lang,
            "Connected to Supabase: manage classes, generate PDF QR cards, scan attendance, and post homework.",
            "Supabase शी जोडलेले: वर्ग व्यवस्थापित करा, PDF QR कार्ड्स तयार करा, हजेरी स्कॅन करा आणि गृहपाठ द्या."
          )}
        >
          {classes.length > 0 ? (
            <select
              aria-label="Select class"
              className="header-class-select"
              value={selectedClassId ?? ""}
              onChange={(e) => {
                const nextId = Number(e.target.value);
                setSelectedClassId(nextId);
                loadData(nextId);
              }}
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          ) : null}
        </PageHeading>

        <TeacherAuthGate
          loading={loading}
          session={session}
          recoveryMode={recoveryMode}
          onConfigSaved={() => setConfigTick((t) => t + 1)}
        />

        {session && !recoveryMode ? (
          <>
            {classes.length === 0 ? (
              <section className="paper-card">
                <p className="eyebrow">{tr(lang, "STEP 1 · CREATE A CLASS", "पायरी १ · वर्ग तयार करा")}</p>
                <h2>{tr(lang, "Add your first class to begin", "सुरुवात करण्यासाठी तुमचा पहिला वर्ग जोडा")}</h2>
                <p className="page-description" style={{ marginBottom: 12 }}>
                  {tr(
                    lang,
                    "Create a class below, then add your students and download their printable QR PDF in QR Cards.",
                    "खाली वर्ग तयार करा, नंतर तुमचे विद्यार्थी जोडा आणि QR कार्ड्समधून प्रिंट करण्यायोग्य PDF डाउनलोड करा."
                  )}
                </p>
                <QuickClassAdder
                  onCreated={(cls) => {
                    setSelectedClassId(cls.id);
                    loadData();
                  }}
                />
              </section>
            ) : null}

            <section className="welcome-card" aria-label="Today's attendance summary">
              <div className="welcome-copy">
                <span className="welcome-kicker">{activeClassName}</span>
                <h2>
                  {students.length === 0
                    ? tr(lang, "Generate QR cards to register students.", "विद्यार्थ्यांची नोंदणी करण्यासाठी QR कार्ड्स तयार करा.")
                    : tr(
                        lang,
                        `${presentCount} of ${students.length} students marked present today.`,
                        `आज ${students.length} पैकी ${presentCount} विद्यार्थी उपस्थित नोंदवले आहेत.`
                      )}
                </h2>
                <p>
                  {queuedCount > 0
                    ? tr(lang, `${queuedCount} offline scan(s) waiting to sync.`, `${queuedCount} ऑफलाइन स्कॅन सिंक होण्याच्या प्रतीक्षेत आहेत.`)
                    : tr(
                        lang,
                        "All QR cards sync directly with attendance, homework, and reports.",
                        "सर्व QR कार्ड्स थेट हजेरी, गृहपाठ आणि अहवालांशी जोडलेले आहेत."
                      )}
                </p>
                <div className="scanner-btn-group">
                  <Link to="/teacher/attendance" className="welcome-button">
                    {tr(lang, "Scan attendance", "हजेरी स्कॅन करा")} <ArrowRight size={18} />
                  </Link>
                  <Link to="/teacher/cards" className="welcome-button welcome-button-secondary">
                    {tr(lang, "QR Cards & PDF", "QR कार्ड्स व PDF")} <QrCode size={18} />
                  </Link>
                </div>
              </div>
              <div className="welcome-attendance">
                <div className="attendance-circle">
                  <strong>{presentCount}</strong>
                  <span>{tr(lang, `of ${students.length} here`, `${students.length} पैकी उपस्थित`)}</span>
                </div>
                <span className="welcome-streak">{pct}% {tr(lang, "attendance today", "आजची हजेरी")}</span>
              </div>
            </section>

            <section className="section-block" aria-labelledby="quick-actions-title">
              <div className="section-title-row">
                <div>
                  <p className="eyebrow">{tr(lang, "CONNECTED WORKFLOW", "जोडलेली कार्यप्रणाली")}</p>
                  <h2 id="quick-actions-title">{tr(lang, "All Teacher Tools", "सर्व शिक्षक साधने")}</h2>
                </div>
              </div>
              <div className="quick-action-grid">
                <Link to="/teacher/cards" className="quick-action-card action-yellow">
                  <span className="action-icon"><QrCode size={27} /></span>
                  <span className="action-text">
                    <strong>{tr(lang, "QR Cards & PDF", "QR कार्ड्स व PDF")}</strong>
                    <span>{tr(lang, "Add students & download PDF", "विद्यार्थी जोडा व PDF डाउनलोड करा")}</span>
                  </span>
                  <ChevronRight className="action-arrow" size={21} />
                </Link>
                <Link to="/teacher/attendance" className="quick-action-card action-green">
                  <span className="action-icon"><Camera size={27} /></span>
                  <span className="action-text">
                    <strong>{tr(lang, "Scan attendance", "हजेरी स्कॅन करा")}</strong>
                    <span>{tr(lang, "QR camera & roster", "QR कॅमेरा व हजेरी यादी")}</span>
                  </span>
                  <ChevronRight className="action-arrow" size={21} />
                </Link>
                <Link to="/teacher/homework" className="quick-action-card action-cream">
                  <span className="action-icon"><BookOpen size={27} /></span>
                  <span className="action-text">
                    <strong>{tr(lang, "Give homework", "गृहपाठ द्या")}</strong>
                    <span>{tr(lang, `Post for ${activeClassName}`, `${activeClassName} साठी पोस्ट करा`)}</span>
                  </span>
                  <ChevronRight className="action-arrow" size={21} />
                </Link>
              </div>
            </section>

            <div className="dashboard-lower-grid">
              <section className="paper-card attendance-card">
                <div className="card-heading-row">
                  <div>
                    <p className="eyebrow">{tr(lang, "CLASS ROSTER", "वर्ग यादी")}</p>
                    <h2>{tr(lang, "Today’s attendance", "आजची हजेरी")}</h2>
                  </div>
                  <Link to="/teacher/attendance" className="text-link">
                    {tr(lang, "View all", "सर्व पहा")} <ArrowRight size={17} />
                  </Link>
                </div>
                <div className="attendance-progress-head">
                  <span>
                    <strong>{presentCount}</strong> / {students.length} {tr(lang, "present", "उपस्थित")}
                  </span>
                  <span>{pct}%</span>
                </div>
                <div
                  className="progress-track"
                  role="progressbar"
                  aria-label="Today's attendance"
                  aria-valuenow={presentCount}
                  aria-valuemin={0}
                  aria-valuemax={Math.max(students.length, 1)}
                >
                  <span style={{ width: `${pct}%` }} />
                </div>
                <div className="student-mini-list">
                  {students.length === 0 ? (
                    <p className="empty-state-text">{tr(lang, "No students in this class yet.", "या वर्गात अद्याप विद्यार्थी नाहीत.")}</p>
                  ) : (
                    students.slice(0, 4).map((student) => (
                      <div className="student-mini-row" key={student.id}>
                        <StudentAvatar name={student.name} small />
                        <span className="student-mini-name">
                          {student.roll_no}. {student.name}
                        </span>
                        <StatusTag status={statusByStudent.get(student.id) ?? "unmarked"} />
                      </div>
                    ))
                  )}
                </div>
                <Link to="/teacher/attendance" className="soft-button attendance-view-button">
                  <Users size={18} /> {tr(lang, "Open attendance list", "हजेरी यादी उघडा")}
                </Link>
              </section>

              <section className="paper-card homework-overview-card">
                <div className="card-heading-row">
                  <div>
                    <p className="eyebrow">{tr(lang, "RECENTLY POSTED", "अलीकडे दिलेला")}</p>
                    <h2>{tr(lang, "Homework shared", "दिलेला गृहपाठ")}</h2>
                  </div>
                  <span className="new-count-badge">{homework.length}</span>
                </div>
                <div className="homework-preview-list">
                  {homework.length === 0 ? (
                    <p className="empty-state-text">{tr(lang, "No homework posted for this class yet.", "या वर्गासाठी अद्याप गृहपाठ दिलेला नाही.")}</p>
                  ) : (
                    homework.map((item) => (
                      <div className="homework-preview-item" key={item.id}>
                        <span className="subject-emoji subject-reading">📘</span>
                        <div>
                          <strong>{item.title}</strong>
                          <span>
                            {item.due_date
                              ? `${tr(lang, "Due", "अंतिम दिनांक")} ${item.due_date}`
                              : tr(lang, "No due date", "अंतिम दिनांक नाही")}
                          </span>
                        </div>
                        <CheckCircle2 size={19} className="homework-check" />
                      </div>
                    ))
                  )}
                </div>
                <Link to="/teacher/homework" className="soft-button homework-add-button">
                  <PencilLine size={18} /> {tr(lang, "Post homework", "गृहपाठ द्या")}
                </Link>
              </section>
            </div>

            {/* Live Homework Submissions & Not-Submitted List */}
            <GeminiAiSetupBox />
            <section className="paper-card hw-tracker-card">
              <div className="card-heading-row">
                <div>
                  <p className="eyebrow">{tr(lang, "AI HOMEWORK CHECKER · LIVE", "AI गृहपाठ तपासणी · थेट")}</p>
                  <h2>{tr(lang, "Homework Submission Status", "गृहपाठ सादरीकरण स्थिती")}</h2>
                </div>
                {homework.length > 0 ? (
                  <select
                    aria-label="Select homework assignment"
                    className="header-class-select"
                    value={selectedHwId ?? ""}
                    onChange={(e) => {
                      const nextHwId = Number(e.target.value);
                      selectedHwIdRef.current = nextHwId;
                      setSelectedHwId(nextHwId);
                      loadData();
                    }}
                  >
                    {homework.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.title}
                      </option>
                    ))}
                  </select>
                ) : null}
              </div>

              {homework.length === 0 ? (
                <p className="empty-state-text">
                  {tr(lang, "Post homework first to track submissions and see who has not submitted.", "सादरीकरण पाहण्यासाठी आणि कोणी गृहपाठ केला नाही हे पाहण्यासाठी प्रथम गृहपाठ द्या.")}
                </p>
              ) : students.length === 0 ? (
                <p className="empty-state-text">
                  {tr(lang, "No students in this class yet. Add students in QR Cards.", "या वर्गात अद्याप विद्यार्थी नाहीत. QR कार्ड्समध्ये विद्यार्थी जोडा.")}
                </p>
              ) : (
                <>
                  <div className="hw-summary-pills">
                    <span className="status-tag status-present">
                      <Check size={14} strokeWidth={3} /> {tr(lang, "Submitted", "सादर केले")}: {submittedStudents.length}
                    </span>
                    <span className="status-tag status-absent">
                      {tr(lang, "Not submitted", "सादर नाही")}: {notSubmittedStudents.length}
                    </span>
                  </div>

                  <div className="study-two-col" style={{ marginTop: 14 }}>
                    <div className="hw-status-box is-pending">
                      <h3>{tr(lang, `Not Submitted (${notSubmittedStudents.length})`, `सादर न केलेले (${notSubmittedStudents.length})`)}</h3>
                      {notSubmittedStudents.length === 0 ? (
                        <p className="empty-state-text">{tr(lang, "Every student has submitted this homework!", "प्रत्येक विद्यार्थ्याने हा गृहपाठ सादर केला आहे!")}</p>
                      ) : (
                        <div className="student-mini-list">
                          {notSubmittedStudents.map((s) => (
                            <div className="student-mini-row" key={s.id}>
                              <StudentAvatar name={s.name} small />
                              <span className="student-mini-name">
                                {s.roll_no}. {s.name}
                              </span>
                              <span className="status-tag status-absent">{tr(lang, "Pending", "बाकी")}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="hw-status-box is-done">
                      <h3>{tr(lang, `Submitted & AI Checked (${submittedStudents.length})`, `सादर व AI तपासलेले (${submittedStudents.length})`)}</h3>
                      {submittedStudents.length === 0 ? (
                        <p className="empty-state-text">{tr(lang, "No submissions uploaded yet.", "अद्याप कोणताही गृहपाठ अपलोड केलेला नाही.")}</p>
                      ) : (
                        <div className="student-mini-list">
                          {submittedStudents.map((s) => {
                            const sub = submissionByStudent.get(s.id)!;
                            const isNeedsReview = sub.ai_status === "needs_review";
                            return (
                              <div className="hw-submitted-row" key={s.id}>
                                {sub.photo_data ? (
                                  <button
                                    type="button"
                                    className="hw-thumb-btn"
                                    onClick={() =>
                                      setPreviewPhoto({
                                        name: `${s.roll_no}. ${s.name}`,
                                        src: sub.photo_data!,
                                        feedback: sub.ai_feedback,
                                      })
                                    }
                                    title={tr(lang, "View uploaded photo", "अपलोड केलेला फोटो पहा")}
                                  >
                                    <img src={sub.photo_data} alt={`${s.name} homework`} />
                                  </button>
                                ) : (
                                  <StudentAvatar name={s.name} small />
                                )}
                                <div className="hw-submitted-copy">
                                  <strong>
                                    {s.roll_no}. {s.name}
                                  </strong>
                                  <span className="muted-sm">
                                    {sub.ai_feedback || tr(lang, "Submitted", "सादर")}
                                  </span>
                                </div>
                                <span
                                  className={`status-tag ${
                                    isNeedsReview ? "status-review" : "status-present"
                                  }`}
                                >
                                  {isNeedsReview
                                    ? tr(lang, "Needs review", "तपासणी आवश्यक")
                                    : tr(lang, "AI checked", "AI तपासलेले")}
                                  {sub.ai_score != null ? ` ${sub.ai_score}%` : ""}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}
            </section>

            {previewPhoto ? (
              <div
                className="hw-modal-backdrop"
                role="dialog"
                aria-modal="true"
                onClick={() => setPreviewPhoto(null)}
              >
                <div className="hw-modal-card" onClick={(e) => e.stopPropagation()}>
                  <div className="card-heading-row">
                    <h3>{previewPhoto.name}</h3>
                    <button
                      type="button"
                      className="soft-button"
                      onClick={() => setPreviewPhoto(null)}
                    >
                      {tr(lang, "Close", "बंद करा")}
                    </button>
                  </div>
                  <img src={previewPhoto.src} alt={previewPhoto.name} className="hw-modal-img" />
                  {previewPhoto.feedback ? (
                    <p className="hw-ai-feedback-text">{previewPhoto.feedback}</p>
                  ) : null}
                </div>
              </div>
            ) : null}
          </>
        ) : null}
      </div>
    </SchoolLayout>
  );
}

/* ---------- Teacher QR Card Generator Connected to Supabase + PDF Download (/teacher/cards) ---------- */
export function CardsGeneratorPage() {
  const { lang } = useAppLanguage();
  const [configTick, setConfigTick] = useState(0);
  const { session, loading, recoveryMode } = useTeacherSession(configTick);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<number | null>(null);
  const [baseUrl, setBaseUrl] = useState("");
  const [addMode, setAddMode] = useState<"single" | "bulk">("single");
  const [namesText, setNamesText] = useState("");

  // Single-student full ID card fields
  const [sName, setSName] = useState("");
  const [sRoll, setSRoll] = useState("");
  const [sPhoto, setSPhoto] = useState<string | null>(null);
  const [sParent, setSParent] = useState("");
  const [sPhone, setSPhone] = useState("");
  const [sDob, setSDob] = useState("");
  const [sBlood, setSBlood] = useState("");
  const [sAddress, setSAddress] = useState("");
  const [sExtra, setSExtra] = useState("");

  const [cards, setCards] = useState<StudentQrCard[]>([]);
  const [loadingCards, setLoadingCards] = useState(false);
  const [saving, setSaving] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    setBaseUrl(`${window.location.origin}/student?t=`);
  }, []);

  const selectedClassIdRef = useRef<number | null>(selectedClassId);
  selectedClassIdRef.current = selectedClassId;

  const loadClassAndCards = useCallback(
    async (classIdOverride?: number) => {
      const db = getSupabaseClient();
      if (!db || !session || !baseUrl) return;

      setLoadingCards(true);
      const { data: clsData, error: clsErr } = await db
        .from("classes")
        .select("id,name")
        .order("name");

      if (clsErr) {
        setErrorMsg(clsErr.message);
        setLoadingCards(false);
        return;
      }

      const classList = (clsData ?? []) as SchoolClass[];
      setClasses(classList);

      const activeId = classIdOverride ?? selectedClassIdRef.current ?? classList[0]?.id ?? null;
      if (activeId !== selectedClassIdRef.current) setSelectedClassId(activeId);

      if (!activeId) {
        setCards([]);
        setLoadingCards(false);
        return;
      }

      const activeClass = classList.find((c) => c.id === activeId);
      let { data: stData, error: stErr } = await db
        .from("students")
        .select("id,token,name,roll_no,class_id,photo_data,parent_name,phone,dob,blood_group,address,extra_info")
        .eq("class_id", activeId)
        .order("roll_no");

      // Graceful fallback if user hasn't run the new ALTER TABLE in schema.sql yet
      if (stErr && /column.*does not exist/i.test(stErr.message)) {
        const basic = await db
          .from("students")
          .select("id,token,name,roll_no,class_id")
          .eq("class_id", activeId)
          .order("roll_no");
        stData = basic.data as typeof stData;
        stErr = basic.error;
      }

      if (stErr) {
        setErrorMsg(stErr.message);
        setLoadingCards(false);
        return;
      }

      const studentRows = (stData ?? []) as StudentRow[];
      const rendered: StudentQrCard[] = await Promise.all(
        studentRows.map(async (s) => {
          const url = `${baseUrl}${s.token}`;
          const qrDataUrl = await QRCode.toDataURL(url, { width: 320, margin: 2 });
          return {
            id: s.id,
            token: s.token,
            name: s.name,
            roll_no: s.roll_no,
            class_id: s.class_id,
            class_name: activeClass?.name ?? `Class ${s.class_id}`,
            url,
            qrDataUrl,
            photo_data: s.photo_data ?? null,
            parent_name: s.parent_name ?? null,
            phone: s.phone ?? null,
            dob: s.dob ?? null,
            blood_group: s.blood_group ?? null,
            address: s.address ?? null,
            extra_info: s.extra_info ?? null,
          };
        })
      );

      setCards(rendered);
      setLoadingCards(false);
    },
    [baseUrl, session]
  );

  useEffect(() => {
    loadClassAndCards();
  }, [loadClassAndCards]);

  useSupabaseRealtime(["classes", "students"], Boolean(session), () => {
    loadClassAndCards();
  });

  async function handleSingleStudentAdd(e: FormEvent) {
    e.preventDefault();
    const db = getSupabaseClient();
    if (!db || !selectedClassId) return;
    if (!sName.trim()) {
      setErrorMsg("Enter student name.");
      return;
    }

    setErrorMsg("");
    setStatusMsg("");
    const maxRoll = cards.reduce((m, c) => Math.max(m, c.roll_no), 0);
    const usedRolls = new Set(cards.map((c) => c.roll_no));
    let roll = sRoll.trim() && !Number.isNaN(Number(sRoll)) ? Number(sRoll) : maxRoll + 1;
    while (usedRolls.has(roll)) roll++;

    const payload = {
      token: generateToken(12),
      name: sName.trim(),
      roll_no: roll,
      class_id: selectedClassId,
      photo_data: sPhoto,
      parent_name: sParent.trim() || null,
      phone: sPhone.trim() || null,
      dob: sDob.trim() || null,
      blood_group: sBlood.trim() || null,
      address: sAddress.trim() || null,
      extra_info: sExtra.trim() || null,
    };

    setSaving(true);
    const { error } = await db.from("students").insert(payload);
    setSaving(false);

    if (error) {
      if (/column.*does not exist/i.test(error.message)) {
        setErrorMsg("Run the latest supabase/schema.sql in Supabase SQL Editor first to enable child photo & full ID card columns.");
      } else {
        setErrorMsg(error.message);
      }
      return;
    }

    setSName("");
    setSRoll("");
    setSPhoto(null);
    setSParent("");
    setSPhone("");
    setSDob("");
    setSBlood("");
    setSAddress("");
    setSExtra("");
    setStatusMsg(`Created QR ID card for ${payload.name} (Roll #${payload.roll_no})!`);
    await loadClassAndCards(selectedClassId);
  }

  async function updateCardPhoto(studentId: number, file: File | null) {
    if (!file) return;
    const db = getSupabaseClient();
    if (!db) return;
    setErrorMsg("");
    try {
      const compressed = await compressHomeworkPhoto(file, 800, 0.88);
      const { error } = await db
        .from("students")
        .update({ photo_data: compressed })
        .eq("id", studentId);
      if (error) {
        if (/column.*does not exist/i.test(error.message)) {
          setErrorMsg("Run the latest supabase/schema.sql in Supabase SQL Editor first to save student photos.");
        } else {
          setErrorMsg(error.message);
        }
        return;
      }
      await loadClassAndCards(selectedClassId ?? undefined);
    } catch (err) {
      setErrorMsg(formatBackendError(err));
    }
  }

  async function handleAddAndGenerate(e: FormEvent) {
    e.preventDefault();
    const db = getSupabaseClient();
    if (!db || !selectedClassId) return;

    setErrorMsg("");
    setStatusMsg("");

    const lines = namesText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (!lines.length) {
      setErrorMsg("Enter at least one student name.");
      return;
    }

    const maxRoll = cards.reduce((m, c) => Math.max(m, c.roll_no), 0);
    const usedRolls = new Set(cards.map((c) => c.roll_no));
    let nextAutoRoll = maxRoll + 1;

    const payload = lines.map((line) => {
      const parts = line.split(",").map((p) => p.trim());
      const name = parts[0] || "Student";
      let roll = parts[1] && !Number.isNaN(Number(parts[1])) ? Number(parts[1]) : nextAutoRoll;
      while (usedRolls.has(roll)) {
        roll++;
      }
      usedRolls.add(roll);
      nextAutoRoll = Math.max(nextAutoRoll, roll + 1);

      return {
        token: generateToken(12),
        name,
        roll_no: roll,
        class_id: selectedClassId,
      };
    });

    setSaving(true);
    const { error } = await db.from("students").insert(payload);
    setSaving(false);

    if (error) {
      setErrorMsg(error.message);
      return;
    }

    setNamesText("");
    setStatusMsg(`Saved ${payload.length} student(s) & generated their QR codes in Supabase!`);
    await loadClassAndCards(selectedClassId);
  }

  async function deleteStudentCard(studentId: number, studentName: string) {
    const db = getSupabaseClient();
    if (!db) return;
    if (!confirm(tr(lang, `Remove ${studentName} and deactivate their QR card?`, `${studentName} यांना काढायचे का आणि त्यांचे QR कार्ड बंद करायचे का?`))) return;
    const { error } = await db.from("students").delete().eq("id", studentId);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    await loadClassAndCards(selectedClassId ?? undefined);
  }

  async function regenerateCardToken(studentId: number, studentName: string) {
    const db = getSupabaseClient();
    if (!db) return;
    if (
      !confirm(
        tr(
          lang,
          `Regenerate QR card for ${studentName}? Their old QR card will stop working immediately.`,
          `${studentName} साठी नवीन QR कार्ड तयार करायचे का? जुने QR कार्ड लगेच बंद होईल.`
        )
      )
    ) {
      return;
    }
    setErrorMsg("");
    setStatusMsg("");
    const { data, error } = await db.rpc("regenerate_student_token", {
      p_student_id: studentId,
    });
    if (error) {
      setErrorMsg(formatBackendError(error));
      return;
    }
    setStatusMsg(
      tr(
        lang,
        `Generated new QR token for ${studentName} (${String(data)}). Print a new card!`,
        `${studentName} साठी नवीन QR टोकन तयार केले (${String(data)}). नवीन कार्ड प्रिंट करा!`
      )
    );
    await loadClassAndCards(selectedClassId ?? undefined);
  }

  async function handleDownloadPdf() {
    if (!cards.length) return;
    setDownloadingPdf(true);
    const activeName = classes.find((c) => c.id === selectedClassId)?.name ?? "class";
    const safeFile = activeName.toLowerCase().replace(/[^a-z0-9]+/g, "_");
    await downloadQrCardsPdf(cards, SCHOOL_NAME, `${safeFile}_qr_cards.pdf`);
    setDownloadingPdf(false);
  }

  function downloadCsv() {
    if (!cards.length) return;
    const lines = ["token,name,roll_no,class_id"];
    for (const c of cards) {
      const escapedName = `"${c.name.replaceAll('"', '""')}"`;
      lines.push(`${c.token},${escapedName},${c.roll_no},${c.class_id}`);
    }
    const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "students_with_tokens.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <SchoolLayout
      active="cards"
      session={session}
      onSignOut={() => getSupabaseClient()?.auth.signOut()}
    >
      <div className="cards-page">
        <PageHeading
          eyebrow={tr(lang, "SUPABASE-CONNECTED QR CARDS", "SUPABASE-जोडलेली QR कार्ड्स")}
          title={tr(lang, "Student QR Cards & PDF", "विद्यार्थी QR कार्ड्स व PDF")}
          description={tr(
            lang,
            "Every student saved here gets a unique Supabase QR token used across Attendance, Homework, and the Student QR Portal.",
            "येथे जतन केलेल्या प्रत्येक विद्यार्थ्याला हजेरी, गृहपाठ आणि विद्यार्थी QR पोर्टलसाठी एक स्वतंत्र QR टोकन मिळते."
          )}
        >
          {cards.length > 0 ? (
            <div className="scanner-btn-group">
              <button
                type="button"
                className="save-homework-button"
                onClick={handleDownloadPdf}
                disabled={downloadingPdf}
              >
                <FileDown size={18} /> {downloadingPdf ? tr(lang, "Building PDF...", "PDF तयार करत आहे...") : tr(lang, "Download PDF", "PDF डाउनलोड")}
              </button>
              <button type="button" className="soft-button" onClick={downloadCsv}>
                <Download size={17} /> CSV
              </button>
              <button type="button" className="soft-button" onClick={() => window.print()}>
                <Printer size={17} /> {tr(lang, "Print", "प्रिंट")}
              </button>
            </div>
          ) : null}
        </PageHeading>

        <TeacherAuthGate
          loading={loading}
          session={session}
          recoveryMode={recoveryMode}
          onConfigSaved={() => setConfigTick((t) => t + 1)}
        />

        {session && !recoveryMode ? (
          <>
            <section className="paper-card no-print">
              <div className="card-heading-row">
                <div>
                  <p className="eyebrow">{tr(lang, "CLASSES", "वर्ग")}</p>
                  <h2>{tr(lang, "Select or create a class", "वर्ग निवडा किंवा तयार करा")}</h2>
                </div>
              </div>
              <div className="class-manager-row">
                {classes.length > 0 ? (
                  <select
                    aria-label="Select class"
                    className="header-class-select"
                    value={selectedClassId ?? ""}
                    onChange={(e) => {
                      const nextId = Number(e.target.value);
                      setSelectedClassId(nextId);
                      loadClassAndCards(nextId);
                    }}
                  >
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                ) : null}
                <QuickClassAdder
                  onCreated={(cls) => {
                    setSelectedClassId(cls.id);
                    loadClassAndCards(cls.id);
                  }}
                />
              </div>
            </section>

            {selectedClassId ? (
              <div className="paper-card homework-form no-print">
                <div className="form-card-heading">
                  <span className="form-heading-icon"><QrCode size={22} /></span>
                  <div>
                    <p className="eyebrow">{tr(lang, "ADD STUDENT ID CARD", "विद्यार्थी ओळखपत्र जोडा")}</p>
                    <h2>{tr(lang, "Create Student QR ID Card", "विद्यार्थी QR ओळखपत्र तयार करा")}</h2>
                  </div>
                </div>

                <div className="filter-pills" role="tablist" style={{ alignSelf: "flex-start" }}>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={addMode === "single"}
                    className={`filter-pill${addMode === "single" ? " is-selected" : ""}`}
                    onClick={() => setAddMode("single")}
                  >
                    {tr(lang, "Single Student (Photo + Full Info)", "एक विद्यार्थी (फोटो + संपूर्ण माहिती)")}
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={addMode === "bulk"}
                    className={`filter-pill${addMode === "bulk" ? " is-selected" : ""}`}
                    onClick={() => setAddMode("bulk")}
                  >
                    {tr(lang, "Bulk Paste Names", "अनेक नावे एकत्र पेस्ट करा")}
                  </button>
                </div>

                <label className="form-field">
                  <span>{tr(lang, "QR Link Prefix (hosted URL ending with ?t=)", "QR लिंक उपसर्ग (?t= ने संपणारा URL)")}</span>
                  <input
                    type="text"
                    value={baseUrl}
                    onChange={(e) => setBaseUrl(e.target.value)}
                    required
                  />
                </label>

                {addMode === "single" ? (
                  <form className="homework-form" onSubmit={handleSingleStudentAdd}>
                    <div className="form-two-columns">
                      <label className="form-field">
                        <span>{tr(lang, "Student Full Name *", "विद्यार्थ्याचे पूर्ण नाव *")}</span>
                        <input
                          type="text"
                          required
                          value={sName}
                          onChange={(e) => setSName(e.target.value)}
                          placeholder={tr(lang, "e.g. Aarav Patil", "उदा. आरव पाटील")}
                        />
                      </label>
                      <label className="form-field">
                        <span>{tr(lang, "Roll No (auto if blank)", "हजेरी क्र. (रिकामे ठेवल्यास आपोआप)")}</span>
                        <input
                          type="number"
                          min={1}
                          value={sRoll}
                          onChange={(e) => setSRoll(e.target.value)}
                          placeholder={tr(lang, "e.g. 1", "उदा. 1")}
                        />
                      </label>
                    </div>

                    <div className="id-photo-upload-row">
                      {sPhoto ? (
                        <img src={sPhoto} alt="Child preview" className="id-photo-preview" />
                      ) : (
                        <div className="id-photo-placeholder">{tr(lang, "No photo", "फोटो नाही")}</div>
                      )}
                      <div className="scanner-btn-group">
                        <label className="soft-button" style={{ cursor: "pointer" }}>
                          <Camera size={16} />{" "}
                          {sPhoto
                            ? tr(lang, "Change Child Photo", "फोटो बदला")
                            : tr(lang, "Upload Child Photo", "विद्यार्थ्याचा फोटो अपलोड करा")}
                          <input
                            type="file"
                            accept="image/*"
                            style={{ display: "none" }}
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              e.target.value = "";
                              if (!file) return;
                              const compressed = await compressHomeworkPhoto(file, 800, 0.88);
                              setSPhoto(compressed);
                            }}
                          />
                        </label>
                        {sPhoto ? (
                          <button type="button" className="soft-button" onClick={() => setSPhoto(null)}>
                            {tr(lang, "Remove", "काढा")}
                          </button>
                        ) : null}
                      </div>
                    </div>

                    <div className="form-two-columns">
                      <label className="form-field">
                        <span>{tr(lang, "Parent / Guardian Name", "पालकांचे नाव")}</span>
                        <input
                          type="text"
                          value={sParent}
                          onChange={(e) => setSParent(e.target.value)}
                          placeholder={tr(lang, "e.g. Ramesh Patil", "उदा. रमेश पाटील")}
                        />
                      </label>
                      <label className="form-field">
                        <span>{tr(lang, "Parent Phone", "पालकांचा मोबाईल")}</span>
                        <input
                          type="tel"
                          value={sPhone}
                          onChange={(e) => setSPhone(e.target.value)}
                          placeholder={tr(lang, "e.g. 9876543210", "उदा. 9876543210")}
                        />
                      </label>
                    </div>

                    <div className="form-two-columns">
                      <label className="form-field">
                        <span>{tr(lang, "Date of Birth", "जन्मतारीख")}</span>
                        <input
                          type="text"
                          value={sDob}
                          onChange={(e) => setSDob(e.target.value)}
                          placeholder={tr(lang, "e.g. 12/06/2018", "उदा. 12/06/2018")}
                        />
                      </label>
                      <label className="form-field">
                        <span>{tr(lang, "Blood Group", "रक्तगट")}</span>
                        <input
                          type="text"
                          value={sBlood}
                          onChange={(e) => setSBlood(e.target.value)}
                          placeholder={tr(lang, "e.g. O+", "उदा. O+")}
                        />
                      </label>
                    </div>

                    <label className="form-field">
                      <span>{tr(lang, "Address / Village", "पत्ता / गाव")}</span>
                      <input
                        type="text"
                        value={sAddress}
                        onChange={(e) => setSAddress(e.target.value)}
                        placeholder={tr(lang, "e.g. Shinoli Budruk, Tal. Chandgad", "उदा. शिनोली बुद्रुक, ता. चंदगड")}
                      />
                    </label>

                    <label className="form-field">
                      <span>{tr(lang, "Additional Info (printed on ID card)", "अतिरिक्त माहिती (ओळखपत्रावर दिसेल)")}</span>
                      <input
                        type="text"
                        value={sExtra}
                        onChange={(e) => setSExtra(e.target.value)}
                        placeholder={tr(lang, "e.g. Bus Route 2 / Emergency note / House", "उदा. बस मार्ग / आपत्कालीन नोंद")}
                      />
                    </label>

                    {errorMsg ? <p className="auth-error">{errorMsg}</p> : null}
                    {statusMsg ? (
                      <div className="homework-success" role="status">
                        <span className="success-check"><Check size={18} /></span>
                        <span><strong>{statusMsg}</strong></span>
                      </div>
                    ) : null}

                    <button type="submit" className="save-homework-button" disabled={saving}>
                      <QrCode size={19} />{" "}
                      {saving
                        ? tr(lang, "Saving to Supabase...", "Supabase मध्ये जतन करत आहे...")
                        : tr(lang, "Create ID Card & Save", "ओळखपत्र तयार करा व जतन करा")}
                    </button>
                  </form>
                ) : (
                  <form className="homework-form" onSubmit={handleAddAndGenerate}>
                    <label className="form-field">
                      <span>{tr(lang, "Student Names (one per line, or Name, Roll No)", "विद्यार्थ्यांची नावे (एका ओळीत एक, किंवा नाव, क्र.)")}</span>
                      <textarea
                        rows={5}
                        value={namesText}
                        onChange={(e) => setNamesText(e.target.value)}
                        placeholder={tr(
                          lang,
                          "Paste all student names, one per line...\nRoll numbers auto-assign, or write: Student Name, 1",
                          "सर्व विद्यार्थ्यांची नावे एका ओळीत एक पेस्ट करा...\nहजेरी क्रमांक आपोआप येतील किंवा असे लिहा: नाव, 1"
                        )}
                        required
                      />
                    </label>

                    {errorMsg ? <p className="auth-error">{errorMsg}</p> : null}
                    {statusMsg ? (
                      <div className="homework-success" role="status">
                        <span className="success-check"><Check size={18} /></span>
                        <span><strong>{statusMsg}</strong></span>
                      </div>
                    ) : null}

                    <button type="submit" className="save-homework-button" disabled={saving}>
                      <QrCode size={19} />{" "}
                      {saving
                        ? tr(lang, "Saving to Supabase...", "Supabase मध्ये जतन करत आहे...")
                        : tr(lang, "Save to Supabase & Generate QRs", "Supabase मध्ये जतन करा व QR तयार करा")}
                    </button>
                  </form>
                )}
              </div>
            ) : null}

            {loadingCards ? (
              <section className="paper-card">
                <p className="empty-state-text">{tr(lang, "Loading QR cards from Supabase...", "Supabase मधून QR कार्ड्स लोड करत आहे...")}</p>
              </section>
            ) : cards.length > 0 ? (
              <section className="qr-cards-grid">
                {cards.map((c) => (
                  <article className="qr-student-card" key={c.token}>
                    <div className="qr-card-top">
                      <strong>{SCHOOL_NAME}</strong>
                      <span>{c.class_name}</span>
                    </div>
                    <div className="qr-card-body qr-card-body-3col">
                      <div className="qr-card-photo-col">
                        {c.photo_data ? (
                          <img src={c.photo_data} alt={c.name} className="qr-child-photo" />
                        ) : (
                          <div className="qr-child-photo-fallback">{getInitials(c.name)}</div>
                        )}
                      </div>
                      <div className="qr-card-info">
                        <h3>{c.name}</h3>
                        <p>{tr(lang, "Roll No:", "हजेरी क्र.")} <strong>{c.roll_no}</strong> • {c.class_name}</p>
                        <p className="qr-card-hint">
                          {tr(
                            lang,
                            `If found, return to ${SCHOOL_NAME}`,
                            `सापडल्यास ${SCHOOL_NAME_MR} येथे परत करा`
                          )}
                        </p>
                        <p className="qr-card-hint">
                          Scan with phone camera for homework • गृहपाठासाठी स्कॅन करा
                        </p>
                        <div className="qr-card-actions no-print">
                          <label className="text-link" style={{ cursor: "pointer" }}>
                            <Camera size={13} /> {c.photo_data ? tr(lang, "Change Photo", "फोटो बदला") : tr(lang, "Add Photo", "फोटो जोडा")}
                            <input
                              type="file"
                              accept="image/*"
                              style={{ display: "none" }}
                              onChange={(e) => {
                                const file = e.target.files?.[0] ?? null;
                                e.target.value = "";
                                updateCardPhoto(c.id, file);
                              }}
                            />
                          </label>
                          <button
                            type="button"
                            className="text-link"
                            style={{ background: "none", border: "none", padding: 0 }}
                            onClick={() => regenerateCardToken(c.id, c.name)}
                            title={tr(lang, "Invalidate lost card & issue new QR", "हरवलेले कार्ड बंद करा आणि नवीन QR तयार करा")}
                          >
                            <RefreshCw size={13} /> {tr(lang, "Regenerate QR", "नवीन QR")}
                          </button>
                          <Link
                            to="/student"
                            search={{ t: c.token } as never}
                            className="text-link"
                          >
                            {tr(lang, "Student View", "विद्यार्थी दृश्य")} <ArrowUpRight size={14} />
                          </Link>
                          <button
                            type="button"
                            className="delete-hw-btn"
                            onClick={() => deleteStudentCard(c.id, c.name)}
                            aria-label={`Remove ${c.name}`}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                      <div className="qr-card-qr-col">
                        <img className="qr-card-img" src={c.qrDataUrl} alt={`QR code for ${c.name}`} />
                        <p className="qr-card-token"><code>{c.token}</code></p>
                      </div>
                    </div>
                  </article>
                ))}
              </section>
            ) : selectedClassId ? (
              <section className="paper-card">
                <p className="empty-state-text">
                  {tr(lang, "No students in this class yet. Paste student names above to generate their QR cards and PDF.", "या वर्गात अद्याप विद्यार्थी नाहीत. QR कार्ड्स आणि PDF तयार करण्यासाठी वर विद्यार्थ्यांची माहिती भरा.")}
                </p>
              </section>
            ) : null}
          </>
        ) : null}
      </div>
    </SchoolLayout>
  );
}

/* ---------- Teacher Attendance (/teacher/attendance) ---------- */
export function AttendancePage() {
  const { lang } = useAppLanguage();
  const [configTick, setConfigTick] = useState(0);
  const { session, loading, recoveryMode } = useTeacherSession(configTick);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<number | null>(null);
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRow[]>([]);
  const [filter, setFilter] = useState<"all" | "present" | "unmarked">("all");
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scanMessage, setScanMessage] = useState<{ text: string; kind: "ok" | "warn" | "err" } | null>(null);
  const [queueCount, setQueueCount] = useState(0);
  const [syncing, setSyncing] = useState(false);

  const selectedClassIdRef = useRef<number | null>(selectedClassId);
  selectedClassIdRef.current = selectedClassId;

  const loadAttendance = useCallback(async (classIdOverride?: number) => {
    const db = getSupabaseClient();
    if (!db || !session) return;

    const { data: clsData } = await db.from("classes").select("id,name").order("name");
    const classList = (clsData ?? []) as SchoolClass[];
    setClasses(classList);

    const activeClassId = classIdOverride ?? selectedClassIdRef.current ?? classList[0]?.id ?? null;
    if (activeClassId !== selectedClassIdRef.current) {
      setSelectedClassId(activeClassId);
    }
    if (!activeClassId) {
      setStudents([]);
      setAttendance([]);
      return;
    }

    const today = formatLocalDate();
    const [{ data: stData }, { data: attData }] = await Promise.all([
      db
        .from("students")
        .select("id,token,name,roll_no,class_id")
        .eq("class_id", activeClassId)
        .order("roll_no"),
      db
        .from("attendance")
        .select("id,student_id,day,status,scanned_at")
        .eq("day", today),
    ]);

    const studentRows = (stData ?? []) as StudentRow[];
    const studentIdSet = new Set(studentRows.map((s) => s.id));
    setStudents(studentRows);
    setAttendance(((attData ?? []) as AttendanceRow[]).filter((a) => studentIdSet.has(a.student_id)));
  }, [session]);

  useEffect(() => {
    setQueueCount(readQueue().length);
    loadAttendance();
  }, [loadAttendance]);

  useSupabaseRealtime(
    ["classes", "students", "attendance"],
    Boolean(session),
    loadAttendance
  );

  const syncQueue = useCallback(async () => {
    const db = getSupabaseClient();
    if (!db || !session || !navigator.onLine) return;
    const queue = readQueue();
    if (!queue.length) return;

    setSyncing(true);
    const remaining: QueuedScan[] = [];
    for (const item of queue) {
      // Prefer server-side RPC (computes Asia/Kolkata day & scanned_at = now() on the server)
      const { error: rpcErr } = await db.rpc("record_attendance_scan", {
        p_token: item.token,
      });

      if (!rpcErr) continue;

      // Fallback only if record_attendance_scan RPC hasn't been applied yet
      if (/could not find the function|record_attendance_scan/i.test(rpcErr.message)) {
        const { data: st, error: lookupErr } = await db
          .from("students")
          .select("id")
          .eq("token", item.token)
          .maybeSingle();

        if (lookupErr) {
          remaining.push(item);
          continue;
        }
        if (!st) continue;

        const { error: upsertErr } = await db.from("attendance").upsert(
          {
            student_id: st.id,
            day: item.day,
            status: "present",
            scanned_at: item.at,
          },
          { onConflict: "student_id,day" }
        );
        if (upsertErr) remaining.push(item);
      } else if (!/invalid student card token/i.test(rpcErr.message)) {
        remaining.push(item);
      }
    }

    writeQueue(remaining);
    setQueueCount(remaining.length);
    setSyncing(false);
    await loadAttendance();
  }, [loadAttendance, session]);

  useEffect(() => {
    if (session) syncQueue();
    window.addEventListener("online", syncQueue);
    return () => window.removeEventListener("online", syncQueue);
  }, [session, syncQueue]);

  const handleAttendanceScan = useCallback(
    (decodedText: string) => {
      const token = extractToken(decodedText);
      if (!token) {
        setScanMessage({ text: "Invalid QR code.", kind: "err" });
        return;
      }
      const today = formatLocalDate();
      const current = readQueue();
      if (current.some((x) => x.token === token && x.day === today)) {
        const matched = students.find((s) => s.token === token);
        setScanMessage({
          text: matched ? `Already marked today: ${matched.name}` : "Already queued today.",
          kind: "warn",
        });
        return;
      }
      current.push({ token, day: today, at: new Date().toISOString() });
      writeQueue(current);
      setQueueCount(current.length);
      const matched = students.find((s) => s.token === token);
      setScanMessage({
        text: matched ? `Marked present: ${matched.name}` : "Scan queued for sync.",
        kind: "ok",
      });
      syncQueue();
    },
    [students, syncQueue]
  );

  const statusMap = useMemo(() => {
    const map = new Map<number, "present" | "absent">();
    for (const a of attendance) map.set(a.student_id, a.status);
    return map;
  }, [attendance]);

  const presentCount = useMemo(
    () => students.filter((s) => statusMap.get(s.id) === "present").length,
    [students, statusMap]
  );

  const filteredStudents = useMemo(() => {
    return students.filter((s) => {
      const st = statusMap.get(s.id);
      if (filter === "present") return st === "present";
      if (filter === "unmarked") return st !== "present";
      return true;
    });
  }, [students, statusMap, filter]);

  async function toggleStudent(student: StudentRow) {
    const db = getSupabaseClient();
    if (!db) return;
    const today = formatLocalDate();
    const currentStatus = statusMap.get(student.id);
    const nextStatus = currentStatus === "present" ? "absent" : "present";

    await db.from("attendance").upsert(
      {
        student_id: student.id,
        day: today,
        status: nextStatus,
        scanned_at: new Date().toISOString(),
      },
      { onConflict: "student_id,day" }
    );
    await loadAttendance();
  }

  async function markRemainingAbsent() {
    const db = getSupabaseClient();
    if (!db) return;
    const today = formatLocalDate();
    const unmarked = students.filter((s) => !statusMap.has(s.id));
    if (!unmarked.length) return;

    await db.from("attendance").upsert(
      unmarked.map((s) => ({
        student_id: s.id,
        day: today,
        status: "absent",
        scanned_at: new Date().toISOString(),
      })),
      { onConflict: "student_id,day" }
    );
    await loadAttendance();
  }

  return (
    <SchoolLayout
      active="attendance"
      session={session}
      onSignOut={() => getSupabaseClient()?.auth.signOut()}
    >
      <div className="attendance-page">
        <PageHeading
          eyebrow={formatLocalDate()}
          title={tr(lang, "Today’s attendance", "आजची हजेरी")}
          description={tr(
            lang,
            "Scan student QR cards or tap any student tile to mark present or absent.",
            "विद्यार्थी QR कार्ड स्कॅन करा किंवा उपस्थित/अनुपस्थित नोंदवण्यासाठी विद्यार्थ्याच्या कार्डवर टॅप करा."
          )}
        >
          <div className="present-counter">
            <span className="present-counter-icon"><Check size={20} /></span>
            <strong>{tr(lang, `${presentCount} of ${students.length}`, `${students.length} पैकी ${presentCount}`)}</strong>
            <span>{tr(lang, "present", "उपस्थित")}</span>
          </div>
        </PageHeading>

        <TeacherAuthGate
          loading={loading}
          session={session}
          recoveryMode={recoveryMode}
          onConfigSaved={() => setConfigTick((t) => t + 1)}
        />

        {session && !recoveryMode ? (
          <>
            <section className="scan-demo-card">
              <div className="scan-demo-icon"><Camera size={27} /></div>
              <div className="scan-demo-copy">
                <span className="scan-demo-eyebrow">{tr(lang, "QR CARD SCANNER", "QR कार्ड स्कॅनर")}</span>
                <h2>{tr(lang, "Scan student QR cards", "विद्यार्थी QR कार्ड स्कॅन करा")}</h2>
                <p>
                  {queueCount > 0
                    ? tr(lang, `${queueCount} scan(s) queued locally.`, `${queueCount} स्कॅन स्थानिक पातळीवर रांगेत आहेत.`)
                    : tr(lang, "Scans save offline first and sync automatically.", "स्कॅन प्रथम ऑफलाइन जतन होतात आणि आपोआप सिंक होतात.")}
                </p>
              </div>
              <div className="scanner-btn-group">
                {queueCount > 0 ? (
                  <button type="button" className="soft-button" onClick={syncQueue} disabled={syncing}>
                    <RefreshCw size={16} /> {syncing ? tr(lang, "Syncing...", "सिंक होत आहे...") : tr(lang, "Sync now", "आता सिंक करा")}
                  </button>
                ) : null}
                <button
                  type="button"
                  className="scan-demo-button"
                  onClick={() => setScannerOpen((v) => !v)}
                >
                  <Camera size={19} />{" "}
                  {scannerOpen ? tr(lang, "Close camera", "कॅमेरा बंद करा") : tr(lang, "Open QR scanner", "QR स्कॅनर उघडा")}
                </button>
              </div>
            </section>

            {scannerOpen ? (
              <div className="paper-card">
                <LiveQrScanner
                  continuous
                  hint={tr(lang, "Scanning student QR cards continuously", "विद्यार्थी QR कार्ड्स सतत स्कॅन करत आहे")}
                  onScan={handleAttendanceScan}
                />
              </div>
            ) : null}

            {scanMessage ? (
              <div className={`scan-result-note scan-${scanMessage.kind}`} role="status">
                <span>
                  <strong>{scanMessage.text}</strong>
                </span>
                <CheckCircle2 size={21} />
              </div>
            ) : null}

            <div className="attendance-list-heading">
              <div className="attendance-controls-left">
                <p className="eyebrow">{tr(lang, "CLASS ROSTER", "वर्ग यादी")}</p>
                <div className="attendance-class-row">
                  <h2>{tr(lang, "Students", "विद्यार्थी")}</h2>
                  {classes.length > 0 ? (
                    <select
                      aria-label="Select class"
                      className="header-class-select"
                      value={selectedClassId ?? ""}
                      onChange={(e) => {
                        const nextId = Number(e.target.value);
                        setSelectedClassId(nextId);
                        loadAttendance(nextId);
                      }}
                    >
                      {classes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  ) : null}
                </div>
              </div>

              <div className="attendance-controls-right">
                <div className="filter-pills" aria-label="Filter students">
                  {([
                    ["all", `${tr(lang, "All", "सर्व")} ${students.length}`],
                    ["present", `✓ ${tr(lang, "Present", "उपस्थित")} (${presentCount})`],
                    ["unmarked", tr(lang, "Away / Unmarked", "गैरहजर / नोंद नाही")],
                  ] as const).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      className={`filter-pill${filter === key ? " is-selected" : ""}`}
                      aria-pressed={filter === key}
                      onClick={() => setFilter(key)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {students.some((s) => !statusMap.has(s.id)) ? (
                  <button type="button" className="soft-button" onClick={markRemainingAbsent}>
                    {tr(lang, "Mark unmarked absent", "उर्वरित अनुपस्थित नोंदवा")}
                  </button>
                ) : null}
              </div>
            </div>

            {filteredStudents.length === 0 ? (
              <div className="paper-card">
                <p className="empty-state-text">
                  {students.length === 0
                    ? tr(lang, "No students found in this class. Add students in QR Cards first.", "या वर्गात विद्यार्थी आढळले नाहीत. प्रथम QR कार्ड्समध्ये विद्यार्थी जोडा.")
                    : tr(lang, "No students match this filter.", "या फिल्टरशी जुळणारे विद्यार्थी नाहीत.")}
                </p>
              </div>
            ) : (
              <div className="student-grid">
                {filteredStudents.map((student) => {
                  const st = statusMap.get(student.id);
                  const isPresent = st === "present";
                  const isAbsent = st === "absent";
                  return (
                    <button
                      key={student.id}
                      type="button"
                      className={`student-tile${isPresent ? " is-present" : " is-unmarked"}`}
                      onClick={() => toggleStudent(student)}
                      aria-pressed={isPresent}
                    >
                      <span className="student-tile-photo-wrap">
                        <StudentAvatar name={student.name} />
                        <span className={`tile-check${isPresent ? " shown" : ""}`} aria-hidden="true">
                          {isPresent ? <Check size={17} strokeWidth={3} /> : null}
                        </span>
                      </span>
                      <span className="student-tile-name">{student.name}</span>
                      <span className="student-tile-roll">Roll no. {student.roll_no}</span>
                      <span
                        className={`tile-status ${
                          isPresent
                            ? "tile-status-present"
                            : isAbsent
                              ? "tile-status-absent"
                              : "tile-status-pending"
                        }`}
                      >
                        {isPresent
                          ? `✓ ${tr(lang, "Present", "उपस्थित")}`
                          : isAbsent
                            ? tr(lang, "Absent", "अनुपस्थित")
                            : tr(lang, "Tap to mark", "नोंदवण्यासाठी टॅप करा")}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </>
        ) : null}
      </div>
    </SchoolLayout>
  );
}

/* ---------- Teacher Homework (/teacher/homework) ---------- */
export function HomeworkPage() {
  const { lang } = useAppLanguage();
  const [configTick, setConfigTick] = useState(0);
  const { session, loading, recoveryMode } = useTeacherSession(configTick);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<number | null>(null);
  const [recentHomework, setRecentHomework] = useState<HomeworkRow[]>([]);
  const [savedTitle, setSavedTitle] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const selectedClassIdRef = useRef<number | null>(selectedClassId);
  selectedClassIdRef.current = selectedClassId;

  const loadHomework = useCallback(
    async (classIdOverride?: number) => {
      const db = getSupabaseClient();
      if (!db || !session) return;

      const { data: clsData } = await db.from("classes").select("id,name").order("name");
      const classList = (clsData ?? []) as SchoolClass[];
      setClasses(classList);

      const activeId = classIdOverride ?? selectedClassIdRef.current ?? classList[0]?.id ?? null;
      if (activeId !== selectedClassIdRef.current) setSelectedClassId(activeId);
      if (!activeId) {
        setRecentHomework([]);
        return;
      }

      const { data: hwData } = await db
        .from("homework")
        .select("id,class_id,title,details,due_date,created_at")
        .eq("class_id", activeId)
        .order("created_at", { ascending: false })
        .limit(15);

      setRecentHomework((hwData ?? []) as HomeworkRow[]);
    },
    [session]
  );

  useEffect(() => {
    loadHomework();
  }, [loadHomework]);

  useSupabaseRealtime(["classes", "homework"], Boolean(session), () => {
    loadHomework();
  });

  async function saveHomework(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const db = getSupabaseClient();
    if (!db || !selectedClassId) return;

    const formEl = event.currentTarget;
    const data = new FormData(formEl);
    const title = String(data.get("title") ?? "").trim();
    const details = String(data.get("details") ?? "").trim() || null;
    const dueDate = String(data.get("dueDate") ?? "").trim() || null;

    setError("");
    setSubmitting(true);
    const { error: insErr } = await db.from("homework").insert({
      class_id: selectedClassId,
      title,
      details,
      due_date: dueDate,
    });
    setSubmitting(false);

    if (insErr) {
      setError(formatBackendError(insErr));
      return;
    }

    setSavedTitle(title);
    formEl.reset();
    await loadHomework(selectedClassId);
    await broadcastHomeworkUpdate(db, selectedClassId);
  }

  async function deleteHomework(id: number) {
    const db = getSupabaseClient();
    if (!db) return;
    await db.from("homework").delete().eq("id", id);
    await loadHomework(selectedClassId ?? undefined);
    if (selectedClassId) {
      await broadcastHomeworkUpdate(db, selectedClassId);
    }
  }

  return (
    <SchoolLayout
      active="homework"
      session={session}
      onSignOut={() => getSupabaseClient()?.auth.signOut()}
    >
      <div className="homework-page">
        <PageHeading
          eyebrow={tr(lang, "FOR STUDENTS & FAMILIES", "विद्यार्थी व पालकांसाठी")}
          title={tr(lang, "Give homework", "गृहपाठ द्या")}
          description={tr(
            lang,
            "Post homework to Supabase. Students see it immediately when scanning their QR card.",
            "Supabase वर गृहपाठ पोस्ट करा. विद्यार्थ्यांना QR कार्ड स्कॅन करताच तो लगेच दिसतो."
          )}
        />

        <TeacherAuthGate
          loading={loading}
          session={session}
          recoveryMode={recoveryMode}
          onConfigSaved={() => setConfigTick((t) => t + 1)}
        />

        {session && !recoveryMode ? (
          <>
            {savedTitle ? (
              <div className="homework-success" role="status">
                <span className="success-check"><Check size={20} /></span>
                <span>
                  <strong>
                    {tr(lang, `“${savedTitle}” posted!`, `“${savedTitle}” पोस्ट केला!`)}
                  </strong>
                  <span>
                    {tr(
                      lang,
                      "Visible now on the Student QR Portal for this class.",
                      "या वर्गासाठी विद्यार्थी QR पोर्टलवर आता लगेच दिसेल."
                    )}
                  </span>
                </span>
                <button
                  type="button"
                  className="success-dismiss"
                  aria-label="Dismiss message"
                  onClick={() => setSavedTitle("")}
                >
                  ×
                </button>
              </div>
            ) : null}

            <div className="homework-form-layout">
              <form className="paper-card homework-form" onSubmit={saveHomework}>
                <div className="form-card-heading">
                  <span className="form-heading-icon"><PencilLine size={22} /></span>
                  <div>
                    <p className="eyebrow">{tr(lang, "NEW HOMEWORK", "नवीन गृहपाठ")}</p>
                    <h2>{tr(lang, "Post class homework", "वर्गाचा गृहपाठ द्या")}</h2>
                  </div>
                </div>

                <div className="form-two-columns">
                  <label className="form-field">
                    <span>{tr(lang, "Class", "वर्ग")}</span>
                    <select
                      name="classId"
                      value={selectedClassId ?? ""}
                      onChange={(e) => {
                        const nextId = Number(e.target.value);
                        setSelectedClassId(nextId);
                        loadHomework(nextId);
                      }}
                      required
                    >
                      {classes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="form-field">
                    <span>
                      {tr(lang, "Due date", "अंतिम दिनांक")} <em>{tr(lang, "optional", "ऐच्छिक")}</em>
                    </span>
                    <input name="dueDate" type="date" />
                  </label>
                </div>

                <label className="form-field">
                  <span>{tr(lang, "Subject / Homework title", "विषय / गृहपाठ शीर्षक")}</span>
                  <input
                    name="title"
                    type="text"
                    placeholder={tr(lang, "e.g. Maths: Exercise 4.2", "उदा. गणित: सराव ४.२")}
                    required
                  />
                </label>

                <label className="form-field">
                  <span>
                    {tr(lang, "Details", "तपशील")} <em>{tr(lang, "optional", "ऐच्छिक")}</em>
                  </span>
                  <textarea
                    name="details"
                    rows={4}
                    placeholder={tr(
                      lang,
                      "Write page numbers, questions, or instructions...",
                      "पान क्रमांक, प्रश्न किंवा सूचना लिहा..."
                    )}
                  />
                </label>

                {error ? <p className="auth-error">{error}</p> : null}

                <button
                  type="submit"
                  className="save-homework-button"
                  disabled={submitting || !selectedClassId}
                >
                  <BookOpen size={20} />{" "}
                  {submitting
                    ? tr(lang, "Posting...", "पोस्ट करत आहे...")
                    : tr(lang, "Post homework", "गृहपाठ पोस्ट करा")}{" "}
                  <ArrowRight size={19} />
                </button>
              </form>

              <aside className="homework-side-column">
                <section className="homework-side-list paper-card">
                  <div className="card-heading-row">
                    <div>
                      <p className="eyebrow">{tr(lang, "POSTED", "पोस्ट केलेले")}</p>
                      <h2>{tr(lang, "Recent homework", "अलीकडील गृहपाठ")}</h2>
                    </div>
                    <span className="homework-list-count">{recentHomework.length}</span>
                  </div>
                  {recentHomework.length === 0 ? (
                    <p className="empty-state-text">
                      {tr(lang, "No homework posted for this class yet.", "या वर्गासाठी अद्याप गृहपाठ दिलेला नाही.")}
                    </p>
                  ) : (
                    recentHomework.map((hw) => (
                      <div className="recent-note" key={hw.id}>
                        <span className="subject-emoji subject-reading">📘</span>
                        <div className="recent-note-copy">
                          <strong>{hw.title}</strong>
                          <span>
                            {hw.due_date
                              ? `${tr(lang, "Due", "अंतिम दिनांक")} ${hw.due_date}`
                              : tr(lang, "No due date", "अंतिम दिनांक नाही")}
                          </span>
                        </div>
                        <button
                          type="button"
                          className="delete-hw-btn"
                          onClick={() => deleteHomework(hw.id)}
                          aria-label={`Delete ${hw.title}`}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    ))
                  )}
                </section>
              </aside>
            </div>
          </>
        ) : null}
      </div>
    </SchoolLayout>
  );
}

/* ---------- Teacher Reports: Daily Absent List & Monthly Report (/teacher/reports) ---------- */
export function ReportsPage() {
  const { lang } = useAppLanguage();
  const [configTick, setConfigTick] = useState(0);
  const { session, loading, recoveryMode } = useTeacherSession(configTick);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<number | null>(null);
  const [day, setDay] = useState(() => formatLocalDate());
  const [month, setMonth] = useState(() => formatLocalMonth());
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [dailyRows, setDailyRows] = useState<AttendanceRow[]>([]);
  const [monthlyRows, setMonthlyRows] = useState<AttendanceRow[]>([]);
  const [homeworkCount, setHomeworkCount] = useState(0);

  const selectedClassIdRef = useRef<number | null>(selectedClassId);
  selectedClassIdRef.current = selectedClassId;

  const loadReports = useCallback(async (classIdOverride?: number) => {
    const db = getSupabaseClient();
    if (!db || !session) return;

    const { data: clsData } = await db.from("classes").select("id,name").order("name");
    const classList = (clsData ?? []) as SchoolClass[];
    setClasses(classList);

    const activeId = classIdOverride ?? selectedClassIdRef.current ?? classList[0]?.id ?? null;
    if (activeId !== selectedClassIdRef.current) setSelectedClassId(activeId);
    if (!activeId) {
      setStudents([]);
      setDailyRows([]);
      setMonthlyRows([]);
      setHomeworkCount(0);
      return;
    }

    const [yStr, mStr] = month.split("-");
    const startDay = `${yStr}-${mStr}-01`;
    const nextStart = formatLocalDate(new Date(Number(yStr), Number(mStr), 1));

    const [{ data: stData }, { count: hwCount }] = await Promise.all([
      db.from("students").select("id,token,name,roll_no,class_id").eq("class_id", activeId).order("roll_no"),
      db
        .from("homework")
        .select("id", { count: "exact", head: true })
        .eq("class_id", activeId)
        .gte("created_at", startDay)
        .lt("created_at", nextStart),
    ]);

    const studentRows = (stData ?? []) as StudentRow[];
    setStudents(studentRows);
    setHomeworkCount(hwCount ?? 0);

    if (!studentRows.length) {
      setDailyRows([]);
      setMonthlyRows([]);
      return;
    }

    const ids = studentRows.map((s) => s.id);
    const [{ data: dayData }, { data: monData }] = await Promise.all([
      db
        .from("attendance")
        .select("id,student_id,day,status,scanned_at")
        .eq("day", day)
        .in("student_id", ids),
      db
        .from("attendance")
        .select("id,student_id,day,status,scanned_at")
        .gte("day", startDay)
        .lt("day", nextStart)
        .in("student_id", ids),
    ]);

    setDailyRows((dayData ?? []) as AttendanceRow[]);
    setMonthlyRows((monData ?? []) as AttendanceRow[]);
  }, [day, month, session]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  useSupabaseRealtime(
    ["classes", "students", "attendance", "homework"],
    Boolean(session),
    loadReports
  );

  const dailyMap = useMemo(() => {
    const map = new Map<number, "present" | "absent">();
    for (const r of dailyRows) map.set(r.student_id, r.status);
    return map;
  }, [dailyRows]);

  const absentOrUnmarked = useMemo(
    () => students.filter((s) => dailyMap.get(s.id) !== "present"),
    [students, dailyMap]
  );

  const studentSummary = useMemo(() => {
    const counts = new Map<number, { present: number; absent: number }>();
    for (const s of students) counts.set(s.id, { present: 0, absent: 0 });
    for (const r of monthlyRows) {
      const c = counts.get(r.student_id);
      if (!c) continue;
      if (r.status === "present") c.present++;
      else if (r.status === "absent") c.absent++;
    }
    return students.map((s) => {
      const c = counts.get(s.id)!;
      const total = c.present + c.absent;
      const rate = total > 0 ? Math.round((c.present / total) * 100) : 0;
      return { ...s, present: c.present, absent: c.absent, rate };
    });
  }, [students, monthlyRows]);

  const overallRate = useMemo(() => {
    let p = 0;
    let total = 0;
    for (const r of studentSummary) {
      p += r.present;
      total += r.present + r.absent;
    }
    return total > 0 ? Math.round((p / total) * 100) : 0;
  }, [studentSummary]);

  const activeClassName = classes.find((c) => c.id === selectedClassId)?.name ?? "";

  async function markUnmarkedAbsent() {
    const db = getSupabaseClient();
    if (!db) return;
    const unmarked = students.filter((s) => !dailyMap.has(s.id));
    if (!unmarked.length) return;
    await db.from("attendance").upsert(
      unmarked.map((s) => ({
        student_id: s.id,
        day,
        status: "absent",
        scanned_at: new Date().toISOString(),
      })),
      { onConflict: "student_id,day" }
    );
    await loadReports();
  }

  function exportCsv() {
    const lines = ["Roll No,Student,Present,Absent,Attendance %"];
    for (const r of studentSummary) {
      const name = `"${r.name.replaceAll('"', '""')}"`;
      lines.push(`${r.roll_no},${name},${r.present},${r.absent},${r.rate}%`);
    }
    const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `attendance_${activeClassName || "class"}_${month}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <SchoolLayout
      active="reports"
      session={session}
      onSignOut={() => getSupabaseClient()?.auth.signOut()}
    >
      <div className="reports-page">
        <PageHeading
          eyebrow={tr(lang, "DAILY ABSENT & MONTHLY REPORT", "दैनिक अनुपस्थित व मासिक अहवाल")}
          title={tr(lang, "Attendance & homework reports", "हजेरी व गृहपाठ अहवाल")}
          description={tr(
            lang,
            "View daily absent students and live monthly totals.",
            "दैनिक अनुपस्थित विद्यार्थी आणि थेट मासिक हजेरी तपशील पहा."
          )}
        >
          <div className="scanner-btn-group">
            <button type="button" className="soft-button" onClick={exportCsv} disabled={!studentSummary.length}>
              <Download size={18} /> {tr(lang, "Export CSV", "CSV डाउनलोड")}
            </button>
            <button type="button" className="soft-button report-download" onClick={() => window.print()}>
              {tr(lang, "Print", "प्रिंट")}
            </button>
          </div>
        </PageHeading>

        <TeacherAuthGate
          loading={loading}
          session={session}
          recoveryMode={recoveryMode}
          onConfigSaved={() => setConfigTick((t) => t + 1)}
        />

        {session && !recoveryMode ? (
          <>
            <section className="paper-card reports-filter-bar-3">
              <label className="form-field">
                <span>{tr(lang, "Class", "वर्ग")}</span>
                <select
                  value={selectedClassId ?? ""}
                  onChange={(e) => {
                    const nextId = Number(e.target.value);
                    setSelectedClassId(nextId);
                    loadReports(nextId);
                  }}
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="form-field">
                <span>{tr(lang, "Absent List Date", "अनुपस्थित यादी दिनांक")}</span>
                <input type="date" value={day} onChange={(e) => setDay(e.target.value)} />
              </label>
              <label className="form-field">
                <span>{tr(lang, "Monthly Report", "मासिक अहवाल")}</span>
                <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
              </label>
            </section>

            <section className="report-highlight-grid">
              <div className="report-highlight report-highlight-green">
                <span className="report-highlight-icon"><Users size={24} /></span>
                <span className="report-highlight-label">{tr(lang, "Monthly attendance", "मासिक हजेरी")}</span>
                <strong>{overallRate}%</strong>
                <span className="report-highlight-foot">
                  {monthlyRows.length} {tr(lang, "attendance record(s)", "हजेरी नोंदी")}
                </span>
              </div>
              <div className="report-highlight report-highlight-yellow">
                <span className="report-highlight-icon"><BookOpen size={24} /></span>
                <span className="report-highlight-label">{tr(lang, "Homework posted", "दिलेला गृहपाठ")}</span>
                <strong>{homeworkCount}</strong>
                <span className="report-highlight-foot">{tr(lang, `In ${month}`, `${month} मध्ये`)}</span>
              </div>
              <div className="report-highlight report-highlight-cream">
                <span className="report-highlight-icon"><ClipboardList size={24} /></span>
                <span className="report-highlight-label">
                  {tr(lang, `Absent / Not scanned (${day})`, `अनुपस्थित / स्कॅन नाही (${day})`)}
                </span>
                <strong>{absentOrUnmarked.length}</strong>
                <span className="report-highlight-foot">
                  {tr(lang, `of ${students.length} students`, `${students.length} विद्यार्थ्यांमधून`)}
                </span>
              </div>
            </section>

            <section className="paper-card">
              <div className="card-heading-row">
                <div>
                  <p className="eyebrow">{day}</p>
                  <h2>{tr(lang, "Daily Absent / Not Scanned List", "दैनिक अनुपस्थित / स्कॅन न झालेली यादी")}</h2>
                </div>
                {students.some((s) => !dailyMap.has(s.id)) ? (
                  <button type="button" className="soft-button no-print" onClick={markUnmarkedAbsent}>
                    {tr(lang, "Mark unmarked absent", "उर्वरित अनुपस्थित नोंदवा")}
                  </button>
                ) : null}
              </div>
              {absentOrUnmarked.length === 0 ? (
                <p className="empty-state-text">
                  {students.length === 0
                    ? tr(lang, "No students in this class yet.", "या वर्गात अद्याप विद्यार्थी नाहीत.")
                    : tr(lang, "All students are marked present for this date!", "या तारखेला सर्व विद्यार्थी उपस्थित नोंदवले आहेत!")}
                </p>
              ) : (
                <div className="student-mini-list">
                  {absentOrUnmarked.map((s) => (
                    <div className="student-mini-row" key={s.id}>
                      <StudentAvatar name={s.name} small />
                      <span className="student-mini-name">
                        {s.roll_no}. {s.name}
                      </span>
                      <StatusTag status={dailyMap.get(s.id) ?? "unmarked"} />
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="paper-card">
              <div className="card-heading-row">
                <div>
                  <p className="eyebrow">{month}</p>
                  <h2>{tr(lang, "Monthly Student Breakdown", "मासिक विद्यार्थीनिहाय तपशील")}</h2>
                </div>
              </div>
              {studentSummary.length === 0 ? (
                <p className="empty-state-text">{tr(lang, "No students in this class yet.", "या वर्गात अद्याप विद्यार्थी नाहीत.")}</p>
              ) : (
                <div className="report-table-wrap">
                  <table className="report-table">
                    <thead>
                      <tr>
                        <th>{tr(lang, "Roll", "क्र.")}</th>
                        <th>{tr(lang, "Student", "विद्यार्थी")}</th>
                        <th>{tr(lang, "Present", "उपस्थित")}</th>
                        <th>{tr(lang, "Absent", "अनुपस्थित")}</th>
                        <th>{tr(lang, "Attendance %", "हजेरी %")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {studentSummary.map((r) => (
                        <tr key={r.id}>
                          <td>{r.roll_no}</td>
                          <td>{r.name}</td>
                          <td>{r.present}</td>
                          <td>{r.absent}</td>
                          <td>{r.rate}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        ) : null}
      </div>
    </SchoolLayout>
  );
}

/* ---------- Teacher Daily Marathi Quiz (/teacher/daily-quiz) ---------- */
export function TeacherDailyQuizPage() {
  const { lang } = useAppLanguage();
  const [configTick, setConfigTick] = useState(0);
  const { session, loading, recoveryMode } = useTeacherSession(configTick);

  return (
    <SchoolLayout
      active="daily-quiz"
      session={session}
      onSignOut={() => getSupabaseClient()?.auth.signOut()}
    >
      <div className="reports-page">
        <PageHeading
          eyebrow={tr(lang, "TEACHER-UNLOCKED DAILY CHALLENGE", "शिक्षकांनी अनलॉक केलेले दैनिक आव्हान")}
          title={tr(lang, "Daily Marathi Quiz & Leaderboard", "दैनिक मराठी प्रश्नमंजुषा व गुणतालिका")}
          description={tr(
            lang,
            "Unlock non-ending day-wise Marathi questions for your class. All parents can see the live class leaderboard.",
            "तुमच्या वर्गासाठी दिवसनिहाय अमर्याद मराठी प्रश्न अनलॉक करा. सर्व पालकांना थेट वर्ग गुणतालिका दिसते."
          )}
        />

        <TeacherAuthGate
          loading={loading}
          session={session}
          recoveryMode={recoveryMode}
          onConfigSaved={() => setConfigTick((t) => t + 1)}
        />

        {session && !recoveryMode ? (
          <TeacherDailyQuizManager sessionActive={Boolean(session)} />
        ) : null}
      </div>
    </SchoolLayout>
  );
}

/* ---------- Teacher Study Material (/teacher/study) ---------- */
export function TeacherStudyPage() {
  const { lang, isMarathi, setLang } = useAppLanguage();
  const [configTick, setConfigTick] = useState(0);
  const { session, loading, recoveryMode } = useTeacherSession(configTick);

  return (
    <SchoolLayout
      active="study"
      session={session}
      onSignOut={() => getSupabaseClient()?.auth.signOut()}
    >
      <div className="reports-page">
        <PageHeading
          eyebrow={tr(lang, "MAHARASHTRA STATE BOARD", "महाराष्ट्र राज्य मंडळ")}
          title={tr(lang, "Study Material (Classes 1–5)", "अभ्यास साहित्य (इयत्ता १ ते ५)")}
          description={tr(
            lang,
            "Bilingual English & मराठी syllabus topics, quick revision notes, activities, and interactive quizzes.",
            "इंग्रजी व मराठी द्विभाषिक अभ्यासक्रम, उजळणी नोट्स, उपक्रम आणि प्रश्नमंजुषा."
          )}
        />

        <TeacherAuthGate
          loading={loading}
          session={session}
          recoveryMode={recoveryMode}
          onConfigSaved={() => setConfigTick((t) => t + 1)}
        />

        {session && !recoveryMode ? (
          <StudyHub marathi={isMarathi} onToggleLanguage={(mr) => setLang(mr ? "mr" : "en")} />
        ) : null}
      </div>
    </SchoolLayout>
  );
}

/* ---------- Student QR Pathway (/student and /parent) ---------- */
export function ParentPage() {
  const navigate = useNavigate();
  const { isMarathi: marathi, setLang } = useAppLanguage();
  const setMarathi = (mr: boolean) => setLang(mr ? "mr" : "en");
  const [studentTab, setStudentTab] = useState<"homework" | "quiz" | "study">("homework");
  const [token, setToken] = useState("");
  const [tokenInput, setTokenInput] = useState("");
  const [rows, setRows] = useState<ParentHomeworkRow[] | null>(null);
  const [submissions, setSubmissions] = useState<Record<number, HomeworkSubmissionRow>>({});
  const [checkingHwId, setCheckingHwId] = useState<number | null>(null);
  const [uploadMsg, setUploadMsg] = useState<{ hwId: number; text: string; kind: "ok" | "warn" | "err" } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [scannerOpen, setScannerOpen] = useState(false);

  useEffect(() => {
    const paramToken = new URLSearchParams(window.location.search).get("t")?.trim() ?? "";
    const sessionToken = sessionStorage.getItem(STUDENT_SESSION_KEY)?.trim() ?? "";
    const active = paramToken || sessionToken;
    if (active) {
      sessionStorage.setItem(STUDENT_SESSION_KEY, active);
      setToken(active);
      setTokenInput(active);
    }
  }, []);

  const loadStudentHomework = useCallback(async (silent = false) => {
    if (!token) {
      setRows(null);
      return;
    }
    const db = getSupabaseClient();
    if (!db) {
      setError("Supabase is not configured yet.");
      return;
    }
    if (!silent) setLoading(true);
    setError("");
    try {
      // Try get_homework_with_ids first (supports camera homework upload); fall back cleanly if older schema
      let { data, error: rpcErr } = await db.rpc("get_homework_with_ids", { p_token: token });
      if (rpcErr && /get_homework_with_ids|could not find the function/i.test(rpcErr.message)) {
        const fallback = await db.rpc("get_homework", { p_token: token });
        data = fallback.data;
        rpcErr = fallback.error;
      }
      if (!silent) setLoading(false);
      if (rpcErr) {
        setError(formatBackendError(rpcErr));
        return;
      }
      setRows((data ?? []) as ParentHomeworkRow[]);

      // Load this student's own uploaded homework submissions
      const { data: subData, error: subErr } = await db.rpc("get_student_submissions", {
        p_token: token,
      });
      if (!subErr && Array.isArray(subData)) {
        const map: Record<number, HomeworkSubmissionRow> = {};
        for (const s of subData as HomeworkSubmissionRow[]) {
          map[s.homework_id] = s;
        }
        setSubmissions(map);
      }
    } catch (err) {
      if (!silent) setLoading(false);
      setError(formatBackendError(err));
    }
  }, [token]);

  useEffect(() => {
    loadStudentHomework(false);
  }, [loadStudentHomework]);

  useEffect(() => {
    if (!token) return;
    const db = getSupabaseClient();
    if (!db) return;

    const channel = db
      .channel("homework-live-all")
      .on("broadcast", { event: "homework_updated" }, () => {
        loadStudentHomework(true);
      })
      .subscribe();

    const refreshSilent = () => loadStudentHomework(true);
    window.addEventListener("online", refreshSilent);
    window.addEventListener("focus", refreshSilent);
    const interval = setInterval(refreshSilent, 20000);

    return () => {
      clearInterval(interval);
      window.removeEventListener("online", refreshSilent);
      window.removeEventListener("focus", refreshSilent);
      db.removeChannel(channel);
    };
  }, [token, loadStudentHomework]);

  const studentName = rows?.[0]?.student_name ?? "";
  const className = rows?.[0]?.class_name ?? "";
  const homeworkItems = useMemo(() => (rows ?? []).filter((r) => r.title), [rows]);

  async function handleHomeworkUpload(hw: ParentHomeworkRow, file: File | null) {
    if (!file || !token) return;
    if (!hw.homework_id) {
      setUploadMsg({
        hwId: -1,
        kind: "err",
        text: marathi
          ? "कृपया प्रथम Supabase मध्ये नवीन schema.sql चालवा."
          : "Please run the updated schema.sql in Supabase SQL Editor first to enable uploads.",
      });
      return;
    }

    const db = getSupabaseClient();
    if (!db) return;

    setCheckingHwId(hw.homework_id);
    setUploadMsg(null);
    try {
      const photoDataUrl = await compressHomeworkPhoto(file);

      // Prefer server-side Edge Function (ai-check-homework) so status & score are computed on the server
      const edgeRes = await db.functions
        .invoke("ai-check-homework", {
          body: { token, homeworkId: hw.homework_id, photoDataUrl, marathi },
        })
        .catch(() => null);

      const edgeData = edgeRes?.data as {
        ok?: boolean;
        error?: string;
        submission?: HomeworkSubmissionRow;
      } | null;

      if (!edgeRes?.error && edgeData?.ok && edgeData.submission) {
        const sub = edgeData.submission;
        setSubmissions((prev) => ({
          ...prev,
          [hw.homework_id!]: { ...sub, photo_data: photoDataUrl },
        }));
        setUploadMsg({
          hwId: hw.homework_id,
          kind: sub.ai_status === "needs_review" ? "warn" : "ok",
          text: sub.ai_feedback ?? "",
        });
        await broadcastSubmissionUpdate(db);
        setCheckingHwId(null);
        return;
      }

      if (edgeData?.error && /maximum 3 uploads/i.test(edgeData.error)) {
        setUploadMsg({ hwId: hw.homework_id, kind: "err", text: edgeData.error });
        setCheckingHwId(null);
        return;
      }

      // Local dev fallback when Edge Function is not deployed yet
      const aiResult = await checkHomeworkWithAI({
        photoDataUrl,
        className,
        title: hw.title ?? "",
        details: hw.details,
        marathi,
      });

      const { error: subErr } = await db.rpc("submit_homework", {
        p_token: token,
        p_homework_id: hw.homework_id,
        p_photo_data: photoDataUrl,
        p_ai_status: aiResult.status,
        p_ai_score: aiResult.score,
        p_ai_feedback: aiResult.feedback,
      });

      if (subErr) {
        setUploadMsg({
          hwId: hw.homework_id,
          kind: "err",
          text: formatBackendError(subErr),
        });
        setCheckingHwId(null);
        return;
      }

      setSubmissions((prev) => ({
        ...prev,
        [hw.homework_id!]: {
          homework_id: hw.homework_id!,
          photo_data: photoDataUrl,
          ai_status: aiResult.status,
          ai_score: aiResult.score,
          ai_feedback: aiResult.feedback,
          submitted_at: new Date().toISOString(),
        },
      }));
      setUploadMsg({
        hwId: hw.homework_id,
        kind: aiResult.status === "needs_review" ? "warn" : "ok",
        text: aiResult.feedback,
      });
      await broadcastSubmissionUpdate(db);
    } catch (err) {
      setUploadMsg({
        hwId: hw.homework_id,
        kind: "err",
        text: formatBackendError(err),
      });
    } finally {
      setCheckingHwId(null);
    }
  }

  function readHomework() {
    if (typeof window === "undefined" || !("speechSynthesis" in window) || !homeworkItems.length) return;
    const text = homeworkItems
      .map((item) => `${item.title}. ${item.details ?? ""} ${item.due_date ? `Due ${item.due_date}` : ""}`)
      .join(" ");
    const speech = new SpeechSynthesisUtterance(text);
    speech.lang = marathi ? "mr-IN" : "en-IN";
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(speech);
  }

  function submitToken(e: FormEvent) {
    e.preventDefault();
    const cleaned = extractToken(tokenInput) ?? "";
    if (cleaned) {
      sessionStorage.setItem(STUDENT_SESSION_KEY, cleaned);
    }
    setToken(cleaned);
  }

  function handleExitStudent() {
    sessionStorage.removeItem(STUDENT_SESSION_KEY);
    setToken("");
    setTokenInput("");
    setRows(null);
    navigate({ to: "/" });
  }

  return (
    <StudentLayout onExit={token ? handleExitStudent : undefined}>
      <div className="parent-page">
        <div className="parent-controls-row">
          <div className="parent-school-label">
            <SchoolMark />
            <span>
              <strong>{marathi ? SCHOOL_NAME_MR : SCHOOL_NAME}</strong>
              <small>{marathi ? "विद्यार्थी QR पोर्टल" : "STUDENT QR PORTAL"}</small>
            </span>
          </div>
          <div className="language-switch" role="group" aria-label="Choose language">
            <Languages size={18} />
            <button
              type="button"
              className={!marathi ? "language-active" : ""}
              aria-pressed={!marathi}
              onClick={() => setMarathi(false)}
            >
              English
            </button>
            <span className="language-divider">|</span>
            <button
              type="button"
              className={marathi ? "language-active" : ""}
              aria-pressed={marathi}
              onClick={() => setMarathi(true)}
            >
              मराठी
            </button>
          </div>
        </div>

        <div className="filter-pills student-mode-tabs" role="tablist" aria-label="Student portal tabs">
          <button
            type="button"
            role="tab"
            aria-selected={studentTab === "homework"}
            className={`filter-pill${studentTab === "homework" ? " is-selected" : ""}`}
            onClick={() => setStudentTab("homework")}
          >
            {marathi ? "दैनिक गृहपाठ" : "Daily Homework"}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={studentTab === "quiz"}
            className={`filter-pill${studentTab === "quiz" ? " is-selected" : ""}`}
            onClick={() => setStudentTab("quiz")}
          >
            {marathi ? "दैनिक प्रश्नमंजुषा व गुण" : "Daily Quiz & Scores"}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={studentTab === "study"}
            className={`filter-pill${studentTab === "study" ? " is-selected" : ""}`}
            onClick={() => setStudentTab("study")}
          >
            {marathi ? "अभ्यास साहित्य (१ ते ५)" : "Study Material (1st–5th)"}
          </button>
        </div>

        {studentTab === "quiz" ? (
          token ? (
            <StudentDailyMarathiQuiz token={token} marathi={marathi} />
          ) : (
            <section className="paper-card">
              <p className="empty-state-text">
                {marathi
                  ? "दैनिक प्रश्नमंजुषा व गुणतक्ता पाहण्यासाठी प्रथम तुमचे QR कार्ड स्कॅन करा."
                  : "Scan your student QR card under Daily Homework first to unlock your class quiz and leaderboard."}
              </p>
            </section>
          )
        ) : studentTab === "study" ? (
          <StudyHub
            marathi={marathi}
            onToggleLanguage={setMarathi}
            defaultClassName={className}
          />
        ) : (
          <>
        {!token ? (
          <section className="paper-card">
            <div className="card-heading-row">
              <div>
                <p className="eyebrow">{marathi ? "QR कार्ड स्कॅन" : "STUDENT QR CARD"}</p>
                <h2>{marathi ? "तुमचे QR कार्ड स्कॅन करा" : "Scan student QR card"}</h2>
              </div>
              <button
                type="button"
                className="scan-demo-button"
                onClick={() => setScannerOpen((v) => !v)}
              >
                <Camera size={18} />{" "}
                {scannerOpen
                  ? marathi
                    ? "कॅमेरा बंद करा"
                    : "Close camera"
                  : marathi
                    ? "QR स्कॅन करा"
                    : "Scan QR"}
              </button>
            </div>

            {scannerOpen ? (
              <LiveQrScanner
                continuous={false}
                hint={marathi ? "QR कार्ड कॅमेऱ्यासमोर धरा" : "Point camera at student QR card"}
                onScan={(decodedText) => {
                  const scanned = extractToken(decodedText);
                  if (scanned) {
                    sessionStorage.setItem(STUDENT_SESSION_KEY, scanned);
                    setToken(scanned);
                    setTokenInput(scanned);
                    setScannerOpen(false);
                  }
                }}
              />
            ) : null}

            <form className="token-lookup-form" onSubmit={submitToken}>
              <input
                type="text"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                placeholder={marathi ? "किंवा कार्ड टोकन टाका" : "Or paste student QR token / link"}
                required
              />
              <button type="submit" className="save-homework-button">
                {marathi ? "गृहपाठ पहा" : "View homework"}
              </button>
            </form>
          </section>
        ) : null}

        {loading ? (
          <section className="paper-card">
            <p className="empty-state-text">
              {marathi ? "गृहपाठ लोड होत आहे..." : "Loading homework..."}
            </p>
          </section>
        ) : null}

        {error ? (
          <section className="paper-card">
            <p className="auth-error">{error}</p>
          </section>
        ) : null}

        {!loading && token && rows && rows.length === 0 ? (
          <section className="paper-card">
            <p className="empty-state-text">
              {marathi ? "अवैध कार्ड टोकन. कृपया शाळेशी संपर्क साधा." : "Invalid card token. Please check with the school."}
            </p>
          </section>
        ) : null}

        {!loading && rows && rows.length > 0 ? (
          <>
            <section className="parent-welcome-card">
              <div className="parent-welcome-copy">
                <p className="eyebrow">{marathi ? "शाळेकडून संदेश" : "DAILY HOMEWORK"}</p>
                <h1>{marathi ? `नमस्कार, ${studentName}` : `Hello, ${studentName}`}</h1>
                <p>{className}</p>
              </div>
              <div className="parent-child-profile">
                <StudentAvatar name={studentName} />
                <span className="parent-child-name">{studentName}</span>
                <span className="parent-child-grade">{className}</span>
              </div>
            </section>

            <div className="parent-homework-heading">
              <div>
                <p className="eyebrow">{className}</p>
                <h2>{marathi ? "आजचा गृहपाठ" : "Homework"}</h2>
              </div>
              {homeworkItems.length > 0 ? (
                <button type="button" className="read-aloud-button" onClick={readHomework}>
                  <Speaker size={20} /> {marathi ? "ऐका" : "Read aloud"}
                </button>
              ) : null}
            </div>

            {homeworkItems.length === 0 ? (
              <section className="paper-card">
                <p className="empty-state-text">
                  {marathi ? "या इयत्तेसाठी अद्याप कोणताही गृहपाठ दिलेला नाही." : "No homework posted for this class yet."}
                </p>
              </section>
            ) : (
              <div className="parent-homework-list">
                {homeworkItems.map((item, idx) => {
                  const hwId = item.homework_id ?? null;
                  const sub = hwId != null ? submissions[hwId] : undefined;
                  const isBusy = hwId != null && checkingHwId === hwId;
                  const msg = uploadMsg && (uploadMsg.hwId === hwId || uploadMsg.hwId === -1) ? uploadMsg : null;

                  return (
                    <article className="parent-homework-card is-uploadable" key={`${hwId ?? item.title}-${idx}`}>
                      <div className="parent-hw-main-row">
                        <span className="parent-subject-icon subject-reading" aria-hidden="true">📘</span>
                        <div className="parent-homework-copy">
                          <h3>{item.title}</h3>
                          {item.details ? <p>{item.details}</p> : null}
                        </div>
                        <span className="homework-due">
                          <CalendarDays size={16} />
                          {item.due_date
                            ? `${marathi ? "अंतिम तारीख:" : "Due"} ${item.due_date}`
                            : marathi
                              ? "अंतिम तारीख नाही"
                              : "No due date"}
                        </span>
                      </div>

                      <div className="hw-upload-bar">
                        {sub ? (
                          <div className="hw-student-sub-info">
                            {sub.photo_data ? (
                              <img src={sub.photo_data} alt="Uploaded homework" className="hw-mini-preview" />
                            ) : null}
                            <div>
                              <span
                                className={`status-tag ${
                                  sub.ai_status === "needs_review" ? "status-review" : "status-present"
                                }`}
                              >
                                {sub.ai_status === "needs_review"
                                  ? marathi
                                    ? "पुन्हा तपासा"
                                    : "Needs review"
                                  : marathi
                                    ? "AI तपासणी पूर्ण"
                                    : "AI checked"}
                                {sub.ai_score != null ? ` · ${sub.ai_score}/100` : ""}
                              </span>
                              {sub.ai_feedback ? (
                                <p className="hw-ai-feedback-text">{sub.ai_feedback}</p>
                              ) : null}
                            </div>
                          </div>
                        ) : null}

                        <label className={`scan-demo-button hw-camera-label${isBusy ? " is-busy" : ""}`}>
                          <Camera size={17} />
                          <span>
                            {isBusy
                              ? marathi
                                ? "AI तपासणी सुरू आहे..."
                                : "AI checking homework..."
                              : sub
                                ? marathi
                                  ? "पुन्हा फोटो काढा"
                                  : "Retake / Re-upload"
                                : marathi
                                  ? "कॅमेरा उघडून गृहपाठ अपलोड करा"
                                  : "Open Camera & Upload Homework"}
                          </span>
                          <input
                            type="file"
                            accept="image/*"
                            capture="environment"
                            disabled={isBusy}
                            style={{ display: "none" }}
                            onChange={(e) => {
                              const file = e.target.files?.[0] ?? null;
                              e.target.value = "";
                              handleHomeworkUpload(item, file);
                            }}
                          />
                        </label>
                      </div>

                      {msg && msg.kind === "err" ? (
                        <p className="auth-error">{msg.text}</p>
                      ) : null}
                    </article>
                  );
                })}
              </div>
            )}

            {/* Live Class Scoreboard visible directly to all parents */}
            <ClassScoreboardCard
              token={token}
              classNameLabel={className}
              marathi={marathi}
            />
          </>
        ) : null}
          </>
        )}
      </div>
    </StudentLayout>
  );
}
