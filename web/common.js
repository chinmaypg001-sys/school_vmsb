// Shared helpers for Supabase client, teacher auth, local dates, and PWA registration
(function () {
  function isConfigured() {
    const cfg = window.APP_CONFIG;
    return (
      cfg &&
      cfg.SUPABASE_URL &&
      cfg.SUPABASE_ANON_KEY &&
      !cfg.SUPABASE_URL.includes("YOUR_SUPABASE_URL") &&
      !cfg.SUPABASE_ANON_KEY.includes("YOUR_SUPABASE_ANON_KEY")
    );
  }

  function getClient() {
    if (!isConfigured() || !window.supabase) return null;
    if (!window._sbClient) {
      window._sbClient = window.supabase.createClient(
        window.APP_CONFIG.SUPABASE_URL,
        window.APP_CONFIG.SUPABASE_ANON_KEY
      );
    }
    return window._sbClient;
  }

  // Local YYYY-MM-DD so midnight..05:30 IST does not shift to yesterday's UTC date
  function formatLocalDate(date = new Date()) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function formatLocalMonth(date = new Date()) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    return `${y}-${m}`;
  }

  function showSetupBannerIfNeeded(targetId = "setup-banner") {
    const el = document.getElementById(targetId);
    if (!el) return !isConfigured();
    if (isConfigured()) {
      el.hidden = true;
      return false;
    }
    el.hidden = false;
    el.innerHTML = "";
    const title = document.createElement("strong");
    title.textContent = window.I18N.t("setupRequiredTitle");
    const body = document.createElement("p");
    body.textContent = window.I18N.t("setupRequiredBody");
    el.append(title, body);
    return true;
  }

  function updateNetworkBadge(badgeId = "net-badge") {
    const el = document.getElementById(badgeId);
    if (!el) return;
    const online = navigator.onLine;
    el.textContent = online ? window.I18N.t("online") : window.I18N.t("offline");
    el.classList.toggle("badge-online", online);
    el.classList.toggle("badge-offline", !online);
  }

  function initNetworkBadge(badgeId = "net-badge") {
    updateNetworkBadge(badgeId);
    window.addEventListener("online", () => updateNetworkBadge(badgeId));
    window.addEventListener("offline", () => updateNetworkBadge(badgeId));
    window.addEventListener("app:langchange", () => updateNetworkBadge(badgeId));
  }

  // Mounts shared teacher authentication bar & login form
  async function initTeacherAuth({ onSignedIn, onSignedOut } = {}) {
    const db = getClient();
    const authCard = document.getElementById("auth-card");
    const authBar = document.getElementById("auth-bar");
    const appMain = document.getElementById("app-main");
    if (!db || !authCard) return null;

    const form = document.getElementById("login-form");
    const emailInput = document.getElementById("login-email");
    const passInput = document.getElementById("login-password");
    const loginErr = document.getElementById("login-error");
    const loginBtn = document.getElementById("login-btn");
    const userLabel = document.getElementById("auth-user-label");
    const logoutBtn = document.getElementById("logout-btn");

    function renderSession(session) {
      if (session?.user) {
        authCard.hidden = true;
        if (authBar) authBar.hidden = false;
        if (appMain) appMain.hidden = false;
        if (userLabel) {
          userLabel.textContent = window.I18N.t("loggedInAs", { email: session.user.email });
        }
        onSignedIn?.(session, db);
      } else {
        authCard.hidden = false;
        if (authBar) authBar.hidden = true;
        // Scanner page can still queue offline even before login; other pages stay hidden
        if (appMain && appMain.dataset.allowGuest !== "true") {
          appMain.hidden = true;
        }
        onSignedOut?.();
      }
    }

    form?.addEventListener("submit", async (e) => {
      e.preventDefault();
      loginErr.textContent = "";
      loginBtn.disabled = true;
      loginBtn.textContent = window.I18N.t("signingIn");
      const { data, error } = await db.auth.signInWithPassword({
        email: emailInput.value.trim(),
        password: passInput.value
      });
      loginBtn.disabled = false;
      loginBtn.textContent = window.I18N.t("signInBtn");
      if (error) {
        loginErr.textContent = window.I18N.t("authFailed");
        return;
      }
      passInput.value = "";
      renderSession(data.session);
    });

    logoutBtn?.addEventListener("click", async () => {
      await db.auth.signOut();
      renderSession(null);
    });

    const { data } = await db.auth.getSession();
    renderSession(data.session);

    window.addEventListener("app:langchange", async () => {
      const { data: latest } = await db.auth.getSession();
      if (latest.session?.user && userLabel) {
        userLabel.textContent = window.I18N.t("loggedInAs", { email: latest.session.user.email });
      }
    });

    return data.session;
  }

  function registerServiceWorker() {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    }
  }

  window.APP = {
    isConfigured,
    getClient,
    formatLocalDate,
    formatLocalMonth,
    showSetupBannerIfNeeded,
    initNetworkBadge,
    initTeacherAuth,
    registerServiceWorker
  };
})();
