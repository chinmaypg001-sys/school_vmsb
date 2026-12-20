// Bilingual translations: English (en) and Marathi (mr)
(function () {
  const LANG_KEY = "school_app_lang";

  const DICT = {
    en: {
      appTitle: "School QR App",
      navScan: "Scan",
      navHomework: "Homework",
      navReports: "Reports",
      online: "Online",
      offline: "Offline",
      setupRequiredTitle: "Supabase Setup Required",
      setupRequiredBody:
        "Open web/config.js and set your SUPABASE_URL and SUPABASE_ANON_KEY from Supabase -> Project Settings -> API.",

      // Auth
      teacherLoginTitle: "Teacher Login",
      teacherLoginSubtitle: "Sign in with your school teacher account to sync attendance and manage homework.",
      emailLabel: "Email",
      passwordLabel: "Password",
      signInBtn: "Sign In",
      signingIn: "Signing in...",
      signOutBtn: "Sign Out",
      authFailed: "Login failed. Check your email and password.",
      loggedInAs: "Signed in as {email}",

      // Scanner (index.html)
      scanPageTitle: "Attendance Scanner",
      scanReady: "Point camera at a student's QR card",
      scanMarked: "Marked present: {label}",
      scanDuplicate: "Already scanned today: {label}",
      scanInvalid: "Invalid QR card",
      scanPendingSync: "Pending sync: {count}",
      scanAllSynced: "All scans synced",
      syncNowBtn: "Sync Now",
      syncing: "Syncing...",
      syncErrorAuth: "Queued locally. Sign in to sync to Supabase.",
      syncDone: "Synced {count} scan(s).",
      todayScannedTitle: "Scanned Today ({count})",
      noScansToday: "No cards scanned on this phone yet today.",
      rosterCached: "Offline roster ready ({count} students)",
      refreshRosterBtn: "Refresh Roster",
      manualMarkTitle: "Manual Attendance (if card is missing)",
      selectClass: "Select Class",
      selectStudent: "Select Student",
      markPresentBtn: "Mark Present",
      allClasses: "All Classes",
      installAppBtn: "Install App",

      // Parent page (p.html)
      parentHomeworkTitle: "Daily Homework",
      loadingHomework: "Loading homework...",
      invalidCard: "Invalid card. Please contact the school.",
      noHomeworkToday: "No homework posted yet!",
      dueLabel: "Due: {date}",
      noDueDate: "No due date",
      postedLabel: "Posted: {date}",
      rollLabel: "Roll No: {roll}",
      parentTip: "Save or bookmark this page? You can simply scan the QR card anytime.",

      // Homework page (homework.html)
      hwPageTitle: "Post Homework",
      hwClassLabel: "Class",
      hwTitleLabel: "Subject / Title",
      hwTitlePlaceholder: "e.g. Math: Fractions Exercise 4.2",
      hwDetailsLabel: "Homework Details",
      hwDetailsPlaceholder: "Write questions, page numbers, or instructions...",
      hwDueDateLabel: "Due Date (optional)",
      hwSubmitBtn: "Post Homework",
      hwPosting: "Posting...",
      hwPostedOk: "Homework posted!",
      hwRecentTitle: "Recent Homework",
      hwNone: "No homework posted for this class yet.",
      hwDeleteBtn: "Delete",
      hwDeleteConfirm: "Delete this homework?",

      // Reports page (reports.html)
      repPageTitle: "Absent List & Monthly Report",
      repDateLabel: "Date",
      repClassLabel: "Class",
      repLoadBtn: "Load",
      repAbsentTab: "Daily Absent List",
      repMonthlyTab: "Monthly Report",
      repSummary: "Present: {present} • Absent: {absent} • Unmarked: {unmarked} / {total}",
      repAbsentListTitle: "Not Scanned / Absent Students",
      repPresentListTitle: "Present Students",
      repMarkRemainingAbsentBtn: "Mark Unmarked Students Absent",
      repMarkedAbsentDone: "Marked {count} student(s) absent for {date}.",
      repConfirmMarkAbsent: "Mark {count} unmarked student(s) as absent for {date}?",
      repNoUnmarked: "Every student in this class already has attendance recorded for this date.",
      repTogglePresent: "Mark Present",
      repToggleAbsent: "Mark Absent",
      repMonthLabel: "Month",
      repExportCsvBtn: "Export CSV",
      repPrintBtn: "Print",
      repColRoll: "Roll",
      repColStudent: "Student",
      repColPresent: "Present",
      repColAbsent: "Absent",
      repColRate: "Attendance %",
      repStatusPresent: "Present",
      repStatusAbsent: "Absent",
      repStatusUnmarked: "Not scanned",
      repNoStudents: "No students found in this class."
    },
    mr: {
      appTitle: "शाळा QR अॅप",
      navScan: "स्कॅन",
      navHomework: "गृहपाठ",
      navReports: "अहवाल",
      online: "ऑनलाइन",
      offline: "ऑफलाइन",
      setupRequiredTitle: "Supabase सेटअप आवश्यक आहे",
      setupRequiredBody:
        "कृपया web/config.js उघडा आणि Supabase -> Project Settings -> API मधून SUPABASE_URL व SUPABASE_ANON_KEY भरा.",

      // Auth
      teacherLoginTitle: "शिक्षक लॉगिन",
      teacherLoginSubtitle: "हजेरी सिंक करण्यासाठी आणि गृहपाठ टाकण्यासाठी शिक्षक खात्याने लॉगिन करा.",
      emailLabel: "ईमेल",
      passwordLabel: "पासवर्ड",
      signInBtn: "लॉगिन करा",
      signingIn: "लॉगिन होत आहे...",
      signOutBtn: "लॉगआउट",
      authFailed: "लॉगिन अयशस्वी. ईमेल आणि पासवर्ड तपासा.",
      loggedInAs: "लॉगिन: {email}",

      // Scanner (index.html)
      scanPageTitle: "हजेरी स्कॅनर",
      scanReady: "विद्यार्थ्याच्या QR कार्डसमोर कॅमेरा धरा",
      scanMarked: "उपस्थित नोंदवले: {label}",
      scanDuplicate: "आज आधीच स्कॅन झाले: {label}",
      scanInvalid: "अवैध QR कार्ड",
      scanPendingSync: "सिंक बाकी: {count}",
      scanAllSynced: "सर्व हजेरी सिंक झाली",
      syncNowBtn: "आता सिंक करा",
      syncing: "सिंक होत आहे...",
      syncErrorAuth: "फोनवर सेव्ह झाले. सिंक करण्यासाठी लॉगिन करा.",
      syncDone: "{count} नोंद(णी) सिंक झाल्या.",
      todayScannedTitle: "आज स्कॅन झालेले ({count})",
      noScansToday: "आज या फोनवर अद्याप कोणतेही कार्ड स्कॅन केलेले नाही.",
      rosterCached: "ऑफलाइन यादी तयार ({count} विद्यार्थी)",
      refreshRosterBtn: "यादी अपडेट करा",
      manualMarkTitle: "हाताने हजेरी (कार्ड नसल्यास)",
      selectClass: "इयत्ता निवडा",
      selectStudent: "विद्यार्थी निवडा",
      markPresentBtn: "उपस्थित नोंदवा",
      allClasses: "सर्व इयत्ता",
      installAppBtn: "अॅप इन्स्टॉल करा",

      // Parent page (p.html)
      parentHomeworkTitle: "दैनिक गृहपाठ",
      loadingHomework: "गृहपाठ लोड होत आहे...",
      invalidCard: "अवैध कार्ड. कृपया शाळेशी संपर्क साधा.",
      noHomeworkToday: "आज कोणताही गृहपाठ नाही!",
      dueLabel: "अंतिम तारीख: {date}",
      noDueDate: "अंतिम तारीख नाही",
      postedLabel: "दिलेला दिनांक: {date}",
      rollLabel: "हजेरी क्र.: {roll}",
      parentTip: "गृहपाठ पाहण्यासाठी कधीही हे QR कार्ड कॅमेऱ्याने स्कॅन करा.",

      // Homework page (homework.html)
      hwPageTitle: "गृहपाठ द्या",
      hwClassLabel: "इयत्ता",
      hwTitleLabel: "विषय / शीर्षक",
      hwTitlePlaceholder: "उदा. गणित: अपूर्णांक सराव ४.२",
      hwDetailsLabel: "गृहपाठ तपशील",
      hwDetailsPlaceholder: "प्रश्न, पान क्रमांक किंवा सूचना लिहा...",
      hwDueDateLabel: "अंतिम तारीख (ऐच्छिक)",
      hwSubmitBtn: "गृहपाठ पाठवा",
      hwPosting: "पाठवत आहे...",
      hwPostedOk: "गृहपाठ यशस्वीरित्या सेव्ह झाला!",
      hwRecentTitle: "नुकताच दिलेला गृहपाठ",
      hwNone: "या इयत्तेसाठी अद्याप गृहपाठ दिलेला नाही.",
      hwDeleteBtn: "हटवा",
      hwDeleteConfirm: "हा गृहपाठ हटवायचा का?",

      // Reports page (reports.html)
      repPageTitle: "अनुपस्थित यादी व मासिक अहवाल",
      repDateLabel: "दिनांक",
      repClassLabel: "इयत्ता",
      repLoadBtn: "पहा",
      repAbsentTab: "दैनिक अनुपस्थित यादी",
      repMonthlyTab: "मासिक अहवाल",
      repSummary: "उपस्थित: {present} • अनुपस्थित: {absent} • स्कॅन बाकी: {unmarked} / {total}",
      repAbsentListTitle: "स्कॅन न झालेले / अनुपस्थित विद्यार्थी",
      repPresentListTitle: "उपस्थित विद्यार्थी",
      repMarkRemainingAbsentBtn: "उरलेले विद्यार्थी अनुपस्थित नोंदवा",
      repMarkedAbsentDone: "{date} साठी {count} विद्यार्थी अनुपस्थित नोंदवले.",
      repConfirmMarkAbsent: "{date} साठी {count} विद्यार्थ्यांना अनुपस्थित म्हणून नोंदवायचे का?",
      repNoUnmarked: "या तारखेची सर्व विद्यार्थ्यांची हजेरी आधीच नोंदवलेली आहे.",
      repTogglePresent: "उपस्थित करा",
      repToggleAbsent: "अनुपस्थित करा",
      repMonthLabel: "महिना",
      repExportCsvBtn: "CSV डाउनलोड",
      repPrintBtn: "प्रिंट",
      repColRoll: "क्र.",
      repColStudent: "विद्यार्थी",
      repColPresent: "उपस्थित",
      repColAbsent: "अनुपस्थित",
      repColRate: "हजेरी %",
      repStatusPresent: "उपस्थित",
      repStatusAbsent: "अनुपस्थित",
      repStatusUnmarked: "स्कॅन बाकी",
      repNoStudents: "या इयत्तेत विद्यार्थी सापडले नाहीत."
    }
  };

  function getInitialLang() {
    const param = new URLSearchParams(window.location.search).get("lang");
    if (param === "en" || param === "mr") {
      localStorage.setItem(LANG_KEY, param);
      return param;
    }
    const saved = localStorage.getItem(LANG_KEY);
    return saved === "mr" ? "mr" : "en";
  }

  let currentLang = getInitialLang();

  function getLang() {
    return currentLang;
  }

  function setLang(lang) {
    currentLang = lang === "mr" ? "mr" : "en";
    localStorage.setItem(LANG_KEY, currentLang);
    document.documentElement.lang = currentLang;
    applyTranslations();
    window.dispatchEvent(new CustomEvent("app:langchange", { detail: { lang: currentLang } }));
  }

  function t(key, vars = {}) {
    const table = DICT[currentLang] || DICT.en;
    let str = table[key] ?? DICT.en[key] ?? key;
    for (const [k, v] of Object.entries(vars)) {
      str = str.replaceAll(`{${k}}`, String(v ?? ""));
    }
    return str;
  }

  function applyTranslations() {
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      el.textContent = t(el.getAttribute("data-i18n"));
    });
    document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
      el.setAttribute("placeholder", t(el.getAttribute("data-i18n-placeholder")));
    });
    document.querySelectorAll("[data-lang-btn]").forEach((btn) => {
      const target = btn.getAttribute("data-lang-btn");
      btn.classList.toggle("active", target === currentLang);
    });
    const schoolEl = document.getElementById("school-name");
    if (schoolEl && window.APP_CONFIG?.SCHOOL_NAME) {
      schoolEl.textContent = window.APP_CONFIG.SCHOOL_NAME[currentLang] || window.APP_CONFIG.SCHOOL_NAME.en;
    }
  }

  function initLangToggle(containerId = "lang-toggle") {
    const el = document.getElementById(containerId);
    if (!el) return;
    el.innerHTML = "";
    const enBtn = document.createElement("button");
    enBtn.type = "button";
    enBtn.className = "lang-btn";
    enBtn.setAttribute("data-lang-btn", "en");
    enBtn.textContent = "EN";
    enBtn.addEventListener("click", () => setLang("en"));

    const mrBtn = document.createElement("button");
    mrBtn.type = "button";
    mrBtn.className = "lang-btn";
    mrBtn.setAttribute("data-lang-btn", "mr");
    mrBtn.textContent = "मराठी";
    mrBtn.addEventListener("click", () => setLang("mr"));

    el.append(enBtn, mrBtn);
    document.documentElement.lang = currentLang;
    applyTranslations();
  }

  window.I18N = { getLang, setLang, t, applyTranslations, initLangToggle };
})();
