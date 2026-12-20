import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, Lock, LockOpen, Trophy, XCircle } from "lucide-react";
import {
  formatBackendError,
  formatLocalDate,
  getSupabaseClient,
} from "@/lib/supabase";
import {
  generateDailyMarathiQuestions,
  toMarathiNum,
} from "@/lib/marathi-daily-quiz";
import { detectGradeFromClassName } from "@/lib/maharashtra-study-data";
import { tr, useAppLanguage } from "@/lib/i18n";

type QuizUnlockRow = {
  id?: number;
  class_id: number;
  day_date: string;
  day_number: number;
  unlocked_at?: string;
};

type QuizStatusRow = {
  student_id: number;
  student_name: string;
  class_id: number;
  class_name: string;
  day_date: string | null;
  day_number: number | null;
  my_score: number | null;
  my_total: number | null;
};

type LeaderboardRow = {
  student_id: number;
  student_name: string;
  roll_no: number;
  total_score: number;
  total_questions: number;
  days_completed: number;
  today_score: number | null;
  today_total: number | null;
};

async function broadcastQuizEvent(event: "daily_quiz_updated" | "daily_quiz_score_updated") {
  const db = getSupabaseClient();
  if (!db) return;
  try {
    const ch = db.channel("homework-live-all");
    await new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, 1000);
      ch.subscribe((status) => {
        if (status === "SUBSCRIBED") {
          clearTimeout(timer);
          resolve();
        }
      });
    });
    await ch.send({ type: "broadcast", event, payload: { at: Date.now() } });
    await db.removeChannel(ch);
  } catch {
    // Best effort
  }
}

function rankBadge(index: number): string {
  if (index === 0) return "🥇";
  if (index === 1) return "🥈";
  if (index === 2) return "🥉";
  return `${toMarathiNum(index + 1)}`;
}

function ScoreboardTable({
  leaderboard,
  classNameLabel,
  myStudentId,
  marathi,
}: {
  leaderboard: LeaderboardRow[];
  classNameLabel: string;
  myStudentId: number;
  marathi: boolean;
}) {
  return (
    <section className="paper-card">
      <div className="card-heading-row">
        <div>
          <p className="eyebrow">
            {marathi ? "इयत्तेचा निकाल (सर्व पालकांसाठी)" : "CLASS SCOREBOARD (VISIBLE TO ALL PARENTS)"}
          </p>
          <h3>
            {marathi
              ? `${classNameLabel} — सर्व विद्यार्थ्यांचे गुण`
              : `${classNameLabel} — All Students' Scores`}
          </h3>
        </div>
        <Trophy size={24} style={{ color: "#d97706" }} />
      </div>

      {leaderboard.length === 0 ? (
        <p className="empty-state-text">
          {marathi ? "अद्याप कोणाचेही गुण नोंदवलेले नाहीत." : "No quiz scores recorded yet."}
        </p>
      ) : (
        <div className="report-table-wrap">
          <table className="report-table">
            <thead>
              <tr>
                <th>{marathi ? "क्रम" : "Rank"}</th>
                <th>{marathi ? "विद्यार्थी" : "Student"}</th>
                <th>{marathi ? "आजचे गुण" : "Today"}</th>
                <th>{marathi ? "एकूण गुण" : "Total Score"}</th>
                <th>{marathi ? "दिवस" : "Days"}</th>
              </tr>
            </thead>
            <tbody>
              {leaderboard.map((row, idx) => (
                <tr
                  key={row.student_id}
                  className={row.student_id === myStudentId ? "leaderboard-me-row" : undefined}
                >
                  <td style={{ fontWeight: 800 }}>{rankBadge(idx)}</td>
                  <td>
                    <strong>{row.student_name}</strong>{" "}
                    <span className="muted-sm">(#{row.roll_no})</span>
                    {row.student_id === myStudentId ? (
                      <span className="status-tag status-present" style={{ marginLeft: 6 }}>
                        {marathi ? "तुम्ही" : "You"}
                      </span>
                    ) : null}
                  </td>
                  <td>
                    {row.today_score != null
                      ? `${row.today_score}/${row.today_total ?? 5}`
                      : "—"}
                  </td>
                  <td>
                    <strong>{row.total_score}</strong>/{row.total_questions}
                  </td>
                  <td>{row.days_completed}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

/* ---------- Standalone Live Class Scoreboard for Main Student/Parent Portal ---------- */
export function ClassScoreboardCard({
  token,
  classNameLabel,
  marathi,
}: {
  token: string;
  classNameLabel: string;
  marathi: boolean;
}) {
  const [leaderboard, setLeaderboard] = useState<LeaderboardRow[]>([]);
  const [myStudentId, setMyStudentId] = useState(-1);
  const [loaded, setLoaded] = useState(false);

  const loadBoard = useCallback(async () => {
    const db = getSupabaseClient();
    if (!db || !token) return;
    const today = formatLocalDate();
    const [statusRes, lbRes] = await Promise.all([
      db.rpc("get_daily_quiz_status", { p_token: token }),
      db.rpc("get_class_quiz_leaderboard", { p_token: token, p_today: today }),
    ]);
    if (!statusRes.error && Array.isArray(statusRes.data) && statusRes.data[0]) {
      setMyStudentId((statusRes.data[0] as QuizStatusRow).student_id);
    }
    if (!lbRes.error && Array.isArray(lbRes.data)) {
      setLeaderboard(lbRes.data as LeaderboardRow[]);
    }
    setLoaded(true);
  }, [token]);

  useEffect(() => {
    loadBoard();
  }, [loadBoard]);

  useEffect(() => {
    const db = getSupabaseClient();
    if (!db || !token) return;
    const ch = db
      .channel("homework-live-all")
      .on("broadcast", { event: "daily_quiz_score_updated" }, () => loadBoard())
      .subscribe();
    const timer = setInterval(loadBoard, 20000);
    return () => {
      clearInterval(timer);
      db.removeChannel(ch);
    };
  }, [token, loadBoard]);

  if (!loaded) return null;

  return (
    <ScoreboardTable
      leaderboard={leaderboard}
      classNameLabel={classNameLabel}
      myStudentId={myStudentId}
      marathi={marathi}
    />
  );
}

/* ---------- Student / Parent Daily Marathi Quiz + Public Class Leaderboard ---------- */
export function StudentDailyMarathiQuiz({
  token,
  marathi,
}: {
  token: string;
  marathi: boolean;
}) {
  const [statusRows, setStatusRows] = useState<QuizStatusRow[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeDayDate, setActiveDayDate] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [savingScore, setSavingScore] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");

  const today = formatLocalDate();

  const loadQuizData = useCallback(async (silent = false) => {
    const db = getSupabaseClient();
    if (!db || !token) return;
    if (!silent) setLoading(true);
    setError("");
    try {
      const [statusRes, lbRes] = await Promise.all([
        db.rpc("get_daily_quiz_status", { p_token: token }),
        db.rpc("get_class_quiz_leaderboard", { p_token: token, p_today: today }),
      ]);
      if (!silent) setLoading(false);
      if (statusRes.error) {
        setError(
          /could not find the function|get_daily_quiz_status/i.test(statusRes.error.message)
            ? marathi
              ? "कृपया प्रथम Supabase SQL Editor मध्ये नवीन schema.sql चालवा."
              : "Please run the updated schema.sql in Supabase SQL Editor first to enable the Daily Marathi Quiz."
            : formatBackendError(statusRes.error)
        );
        return;
      }
      const sRows = (statusRes.data ?? []) as QuizStatusRow[];
      setStatusRows(sRows);
      if (!lbRes.error) {
        setLeaderboard((lbRes.data ?? []) as LeaderboardRow[]);
      }
      const firstUnlocked = sRows.find((r) => r.day_date != null);
      if (firstUnlocked?.day_date && !activeDayDate) {
        setActiveDayDate(firstUnlocked.day_date);
      }
    } catch (err) {
      if (!silent) setLoading(false);
      setError(formatBackendError(err));
    }
  }, [activeDayDate, marathi, token, today]);

  useEffect(() => {
    loadQuizData(false);
  }, [loadQuizData]);

  // Live unlock & live leaderboard updates
  useEffect(() => {
    const db = getSupabaseClient();
    if (!db || !token) return;
    const ch = db
      .channel("homework-live-all")
      .on("broadcast", { event: "daily_quiz_updated" }, () => loadQuizData(true))
      .on("broadcast", { event: "daily_quiz_score_updated" }, () => loadQuizData(true))
      .subscribe();
    const timer = setInterval(() => loadQuizData(true), 20000);
    return () => {
      clearInterval(timer);
      db.removeChannel(ch);
    };
  }, [token, loadQuizData]);

  const classId = statusRows[0]?.class_id ?? 1;
  const className = statusRows[0]?.class_name ?? "";
  const myStudentId = statusRows[0]?.student_id ?? -1;
  const gradeLevel = detectGradeFromClassName(className) ?? 3;

  const unlockedDays = useMemo(
    () => statusRows.filter((r) => r.day_date != null && r.day_number != null),
    [statusRows]
  );

  const activeDay = useMemo(
    () =>
      unlockedDays.find((d) => d.day_date === activeDayDate) ?? unlockedDays[0] ?? null,
    [unlockedDays, activeDayDate]
  );

  const todayQuestions = useMemo(() => {
    if (!activeDay?.day_number) return [];
    return generateDailyMarathiQuestions(activeDay.day_number, classId, 5, gradeLevel);
  }, [activeDay, classId, gradeLevel]);

  const answeredCount = todayQuestions.filter((q) => answers[q.id] !== undefined).length;
  const currentScore = todayQuestions.filter(
    (q) => answers[q.id] === q.answerIndex
  ).length;

  async function saveQuizScore() {
    const db = getSupabaseClient();
    if (!db || !activeDay?.day_date || !activeDay?.day_number) return;
    setSavingScore(true);
    setSavedMsg("");
    const { error: subErr } = await db.rpc("submit_daily_quiz_score", {
      p_token: token,
      p_day_date: activeDay.day_date,
      p_day_number: activeDay.day_number,
      p_score: currentScore,
      p_total: todayQuestions.length,
    });
    setSavingScore(false);
    if (subErr) {
      setError(formatBackendError(subErr));
      return;
    }
    setSavedMsg(
      marathi
        ? `तुमचे गुण सेव्ह झाले: ${toMarathiNum(currentScore)} / ${toMarathiNum(todayQuestions.length)} 🎉`
        : `Score saved: ${currentScore} / ${todayQuestions.length}! Visible on the class leaderboard.`
    );
    await loadQuizData(true);
    await broadcastQuizEvent("daily_quiz_score_updated");
  }

  if (loading) {
    return (
      <section className="paper-card">
        <p className="empty-state-text">
          {marathi ? "दैनिक प्रश्नमंजुषा लोड होत आहे..." : "Loading daily Marathi quiz..."}
        </p>
      </section>
    );
  }

  if (error) {
    return (
      <section className="paper-card">
        <p className="auth-error">{error}</p>
      </section>
    );
  }

  return (
    <div className="study-hub">
      {/* Daily Marathi Quiz Section */}
      <section className="paper-card study-lesson-card">
        <div className="card-heading-row">
          <div>
            <p className="eyebrow">
              {marathi ? "अमर्यादित दैनिक मराठी प्रश्नमंजुषा" : "NON-ENDING DAILY MARATHI QUIZ"}
            </p>
            <h3>{marathi ? "आजची मराठी प्रश्नमंजुषा" : "Daily Marathi Questions"}</h3>
          </div>
          {activeDay?.day_number ? (
            <span className="status-tag status-present">
              <LockOpen size={14} />
              {marathi ? `दिवस ${toMarathiNum(activeDay.day_number)}` : `Day ${activeDay.day_number}`}
            </span>
          ) : (
            <span className="status-tag status-review">
              <Lock size={14} /> {marathi ? "लॉक आहे" : "Locked"}
            </span>
          )}
        </div>

        {unlockedDays.length === 0 ? (
          <div className="quiz-locked-banner">
            <Lock size={24} />
            <div>
              <strong>
                {marathi
                  ? "आजची प्रश्नमंजुषा अद्याप अनलॉक झालेली नाही."
                  : "No day is unlocked by the teacher yet."}
              </strong>
              <p className="empty-state-text">
                {marathi
                  ? "शिक्षकांनी आजचा दिवस अनलॉक करताच प्रश्न येथे आपोआप उघडतील!"
                  : "As soon as your teacher unlocks today's quiz, fresh Marathi questions will appear here live!"}
              </p>
            </div>
          </div>
        ) : (
          <>
            {/* Switch between unlocked days */}
            <div className="study-grade-strip" role="tablist">
              {unlockedDays.map((d) => {
                const isSel = d.day_date === activeDay?.day_date;
                const done = d.my_score != null;
                return (
                  <button
                    key={d.day_date}
                    type="button"
                    role="tab"
                    aria-selected={isSel}
                    className={`study-grade-pill${isSel ? " is-active" : ""}`}
                    onClick={() => {
                      setActiveDayDate(d.day_date);
                      setSavedMsg("");
                    }}
                  >
                    दिवस {toMarathiNum(d.day_number ?? 1)} {done ? `✓ (${toMarathiNum(d.my_score ?? 0)}/${toMarathiNum(d.my_total ?? 5)})` : ""}
                  </button>
                );
              })}
            </div>

            {activeDay?.my_score != null ? (
              <div className="homework-success" role="status">
                <span className="success-check"><Trophy size={18} /></span>
                <span>
                  <strong>
                    दिवस {toMarathiNum(activeDay.day_number ?? 1)} चे गुण: {toMarathiNum(activeDay.my_score)} / {toMarathiNum(activeDay.my_total ?? 5)}
                  </strong>
                  <span>तुम्ही पुन्हा सराव करू शकता (सर्वोच्च गुण नोंदवले जातात).</span>
                </span>
              </div>
            ) : null}

            <div className="study-quiz-section">
              {todayQuestions.map((q, qIdx) => {
                const chosen = answers[q.id];
                const answered = chosen !== undefined;
                const correct = chosen === q.answerIndex;
                return (
                  <div className="study-quiz-card" key={q.id}>
                    <div className="card-heading-row" style={{ marginBottom: 4 }}>
                      <span className="eyebrow">{q.category}</span>
                    </div>
                    <p className="study-quiz-question">
                      {toMarathiNum(qIdx + 1)}. {q.question}
                    </p>
                    <div className="study-quiz-options">
                      {q.options.map((opt, oIdx) => {
                        const isPicked = chosen === oIdx;
                        const isRight = oIdx === q.answerIndex;
                        let cls = "study-quiz-opt";
                        if (answered && isRight) cls += " is-correct";
                        else if (answered && isPicked && !isRight) cls += " is-wrong";
                        return (
                          <button
                            key={oIdx}
                            type="button"
                            className={cls}
                            onClick={() =>
                              setAnswers((prev) => ({
                                ...prev,
                                [q.id]: oIdx,
                              }))
                            }
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                    {answered ? (
                      <p className={`study-quiz-feedback ${correct ? "is-correct" : "is-wrong"}`}>
                        {correct ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
                        <span>
                          <strong>{correct ? "शाब्बास! बरोबर उत्तर! " : "बरोबर उत्तर पहा: "}</strong>
                          {q.explanation}
                        </span>
                      </p>
                    ) : null}
                  </div>
                );
              })}
            </div>

            {savedMsg ? (
              <div className="homework-success" role="status">
                <span className="success-check"><CheckCircle2 size={18} /></span>
                <span><strong>{savedMsg}</strong></span>
              </div>
            ) : null}

            <button
              type="button"
              className="save-homework-button"
              disabled={savingScore || answeredCount < todayQuestions.length}
              onClick={saveQuizScore}
            >
              <Trophy size={18} />
              {savingScore
                ? "गुण सेव्ह होत आहेत..."
                : answeredCount < todayQuestions.length
                  ? `सर्व प्रश्न सोडवा (${toMarathiNum(answeredCount)}/${toMarathiNum(todayQuestions.length)})`
                  : `गुण सबमिट करा (${toMarathiNum(currentScore)}/${toMarathiNum(todayQuestions.length)})`}
            </button>
          </>
        )}
      </section>

      {/* Public Class Leaderboard (All Parents See All Students' Scores) */}
      <ScoreboardTable
        leaderboard={leaderboard}
        classNameLabel={className}
        myStudentId={myStudentId}
        marathi={marathi}
      />
    </div>
  );
}

/* ---------- Teacher Daily Marathi Quiz Unlock & Live Scoreboard ---------- */
export function TeacherDailyQuizManager({
  sessionActive,
}: {
  sessionActive: boolean;
}) {
  const { lang } = useAppLanguage();
  const [classes, setClasses] = useState<{ id: number; name: string }[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<number | null>(null);
  const selectedClassRef = useRef<number | null>(null);
  selectedClassRef.current = selectedClassId;

  const [unlockDate, setUnlockDate] = useState(() => formatLocalDate());
  const [unlocks, setUnlocks] = useState<QuizUnlockRow[]>([]);
  const [students, setStudents] = useState<{ id: number; name: string; roll_no: number }[]>([]);
  const [scores, setScores] = useState<
    { student_id: number; day_date: string; score: number; total_questions: number }[]
  >([]);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const loadTeacherQuiz = useCallback(
    async (classIdOverride?: number) => {
      const db = getSupabaseClient();
      if (!db || !sessionActive) return;

      const { data: clsData } = await db.from("classes").select("id,name").order("name");
      const clsList = (clsData ?? []) as { id: number; name: string }[];
      setClasses(clsList);

      const activeId = classIdOverride ?? selectedClassRef.current ?? clsList[0]?.id ?? null;
      if (activeId !== selectedClassRef.current) setSelectedClassId(activeId);
      if (!activeId) return;

      const [uRes, stRes, scRes] = await Promise.all([
        db
          .from("daily_quiz_unlocks")
          .select("id,class_id,day_date,day_number,unlocked_at")
          .eq("class_id", activeId)
          .order("day_date", { ascending: false }),
        db
          .from("students")
          .select("id,name,roll_no")
          .eq("class_id", activeId)
          .order("roll_no"),
        db
          .from("daily_quiz_scores")
          .select("student_id,day_date,score,total_questions")
          .eq("class_id", activeId),
      ]);

      if (uRes.error && /could not find the table/i.test(uRes.error.message)) {
        setErr("Run the updated schema.sql in Supabase SQL Editor first to create daily_quiz_unlocks.");
        return;
      }

      setUnlocks((uRes.data ?? []) as QuizUnlockRow[]);
      setStudents((stRes.data ?? []) as { id: number; name: string; roll_no: number }[]);
      setScores(
        (scRes.data ?? []) as {
          student_id: number;
          day_date: string;
          score: number;
          total_questions: number;
        }[]
      );
    },
    [sessionActive]
  );

  useEffect(() => {
    loadTeacherQuiz();
  }, [loadTeacherQuiz]);

  useEffect(() => {
    if (!sessionActive) return;
    const db = getSupabaseClient();
    if (!db) return;
    const ch = db
      .channel("teacher-quiz-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "daily_quiz_unlocks" }, () =>
        loadTeacherQuiz()
      )
      .on("postgres_changes", { event: "*", schema: "public", table: "daily_quiz_scores" }, () =>
        loadTeacherQuiz()
      )
      .subscribe();
    return () => {
      db.removeChannel(ch);
    };
  }, [sessionActive, loadTeacherQuiz]);

  const nextDayNumber = useMemo(
    () => unlocks.reduce((max, u) => Math.max(max, u.day_number), 0) + 1,
    [unlocks]
  );

  const existingUnlockForDate = useMemo(
    () => unlocks.find((u) => u.day_date === unlockDate) ?? null,
    [unlocks, unlockDate]
  );

  const activeClassName = classes.find((c) => c.id === selectedClassId)?.name ?? "";
  const gradeLevel = detectGradeFromClassName(activeClassName) ?? 3;
  const previewDayNumber = existingUnlockForDate?.day_number ?? nextDayNumber;
  const previewQuestions = useMemo(
    () => generateDailyMarathiQuestions(previewDayNumber, selectedClassId ?? 1, 5, gradeLevel),
    [previewDayNumber, selectedClassId, gradeLevel]
  );

  const leaderboard = useMemo(() => {
    const today = formatLocalDate();
    return students
      .map((s) => {
        const myScores = scores.filter((sc) => sc.student_id === s.id);
        const totalScore = myScores.reduce((sum, sc) => sum + sc.score, 0);
        const totalQuestions = myScores.reduce((sum, sc) => sum + sc.total_questions, 0);
        const todayRec = myScores.find((sc) => sc.day_date === today);
        return {
          student_id: s.id,
          student_name: s.name,
          roll_no: s.roll_no,
          total_score: totalScore,
          total_questions: totalQuestions,
          days_completed: myScores.length,
          today_score: todayRec?.score ?? null,
          today_total: todayRec?.total_questions ?? null,
        };
      })
      .sort((a, b) => b.total_score - a.total_score || a.roll_no - b.roll_no);
  }, [students, scores]);

  async function handleUnlockDay() {
    const db = getSupabaseClient();
    if (!db || !selectedClassId) return;
    setBusy(true);
    setErr("");
    setMsg("");
    const { error } = await db.from("daily_quiz_unlocks").upsert(
      {
        class_id: selectedClassId,
        day_date: unlockDate,
        day_number: existingUnlockForDate?.day_number ?? nextDayNumber,
      },
      { onConflict: "class_id,day_date" }
    );
    setBusy(false);
    if (error) {
      setErr(formatBackendError(error));
      return;
    }
    setMsg(
      `Unlocked Day ${existingUnlockForDate?.day_number ?? nextDayNumber} Marathi Quiz for ${activeClassName} (${unlockDate})! Students can play live now.`
    );
    await loadTeacherQuiz(selectedClassId);
    await broadcastQuizEvent("daily_quiz_updated");
  }

  async function handleLockDay(id: number) {
    const db = getSupabaseClient();
    if (!db) return;
    await db.from("daily_quiz_unlocks").delete().eq("id", id);
    await loadTeacherQuiz(selectedClassId ?? undefined);
    await broadcastQuizEvent("daily_quiz_updated");
  }

  return (
    <div className="study-hub">
      <section className="paper-card">
        <div className="card-heading-row">
          <div>
            <p className="eyebrow">{tr(lang, "DAY-WISE UNLOCK CONTROL", "दिवसनिहाय अनलॉक नियंत्रण")}</p>
            <h2>{tr(lang, "Unlock Daily Marathi Quiz", "दैनिक मराठी प्रश्नमंजुषा अनलॉक करा")}</h2>
          </div>
          {classes.length > 0 ? (
            <select
              className="header-class-select"
              value={selectedClassId ?? ""}
              onChange={(e) => {
                const nextId = Number(e.target.value);
                setSelectedClassId(nextId);
                loadTeacherQuiz(nextId);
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

        <div className="class-manager-row">
          <label className="form-field" style={{ minWidth: 200 }}>
            <span>{tr(lang, "Quiz Date", "प्रश्नमंजुषा दिनांक")}</span>
            <input
              type="date"
              value={unlockDate}
              onChange={(e) => setUnlockDate(e.target.value)}
            />
          </label>
          <button
            type="button"
            className="save-homework-button"
            disabled={busy || !selectedClassId}
            onClick={handleUnlockDay}
            style={{ marginTop: 22 }}
          >
            <LockOpen size={18} />
            {existingUnlockForDate
              ? tr(
                  lang,
                  `Day ${existingUnlockForDate.day_number} Already Unlocked`,
                  `दिवस ${toMarathiNum(existingUnlockForDate.day_number)} आधीच अनलॉक आहे`
                )
              : tr(
                  lang,
                  `Unlock Day ${nextDayNumber} Marathi Quiz`,
                  `दिवस ${toMarathiNum(nextDayNumber)} मराठी प्रश्नमंजुषा अनलॉक करा`
                )}
          </button>
        </div>

        {err ? <p className="auth-error" style={{ marginTop: 10 }}>{err}</p> : null}
        {msg ? (
          <div className="homework-success" style={{ marginTop: 12 }} role="status">
            <span className="success-check"><LockOpen size={18} /></span>
            <span><strong>{msg}</strong></span>
          </div>
        ) : null}
      </section>

      {/* Preview of Day N Questions */}
      <section className="paper-card">
        <div className="card-heading-row">
          <div>
            <p className="eyebrow">
              दिवस {toMarathiNum(previewDayNumber)} — {activeClassName}
            </p>
            <h3>{tr(lang, "Today’s 5 Marathi Questions (Preview)", "आजचे ५ मराठी प्रश्न (पूर्वदृश्य)")}</h3>
          </div>
        </div>
        <div className="study-section-box">
          <ul>
            {previewQuestions.map((q, i) => (
              <li key={q.id}>
                <strong>
                  {toMarathiNum(i + 1)}. [{q.category}]
                </strong>{" "}
                {q.question} — <em>({q.options[q.answerIndex]})</em>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Unlocked Days History */}
      {unlocks.length > 0 ? (
        <section className="paper-card">
          <h3>{tr(lang, `Unlocked Days (${unlocks.length})`, `अनलॉक केलेले दिवस (${toMarathiNum(unlocks.length)})`)}</h3>
          <div className="student-mini-list" style={{ marginTop: 10 }}>
            {unlocks.map((u) => (
              <div className="student-mini-row" key={u.day_date}>
                <span className="status-tag status-present">
                  Day {u.day_number} (दिवस {toMarathiNum(u.day_number)})
                </span>
                <span className="student-mini-name">{u.day_date}</span>
                {u.id ? (
                  <button
                    type="button"
                    className="soft-button"
                    onClick={() => handleLockDay(u.id!)}
                  >
                    <Lock size={14} /> {tr(lang, "Lock", "लॉक करा")}
                  </button>
                ) : null}
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* Live Class Leaderboard */}
      <section className="paper-card">
        <div className="card-heading-row">
          <div>
            <p className="eyebrow">{tr(lang, "SHARED WITH ALL PARENTS", "सर्व पालकांसह सामायिक")}</p>
            <h3>{tr(lang, `Class Leaderboard (${activeClassName})`, `वर्ग गुणतालिका (${activeClassName})`)}</h3>
          </div>
          <Trophy size={22} style={{ color: "#d97706" }} />
        </div>
        {leaderboard.length === 0 ? (
          <p className="empty-state-text">{tr(lang, "No students in this class yet.", "या वर्गात अद्याप विद्यार्थी नाहीत.")}</p>
        ) : (
          <div className="report-table-wrap">
            <table className="report-table">
              <thead>
                <tr>
                  <th>{tr(lang, "Rank", "क्रमांक")}</th>
                  <th>{tr(lang, "Student", "विद्यार्थी")}</th>
                  <th>{tr(lang, "Today", "आज")}</th>
                  <th>{tr(lang, "Total Score", "एकूण गुण")}</th>
                  <th>{tr(lang, "Days Done", "पूर्ण दिवस")}</th>
                </tr>
              </thead>
              <tbody>
                {leaderboard.map((row, idx) => (
                  <tr key={row.student_id}>
                    <td style={{ fontWeight: 800 }}>{rankBadge(idx)}</td>
                    <td>
                      <strong>{row.student_name}</strong>{" "}
                      <span className="muted-sm">(#{row.roll_no})</span>
                    </td>
                    <td>
                      {row.today_score != null
                        ? `${row.today_score}/${row.today_total ?? 5}`
                        : "—"}
                    </td>
                    <td>
                      <strong>{row.total_score}</strong>/{row.total_questions}
                    </td>
                    <td>{row.days_completed}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
