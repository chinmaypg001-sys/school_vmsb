import { useEffect, useMemo, useState } from "react";
import { BookOpen, CheckCircle2, ExternalLink, HelpCircle, Lightbulb, Speaker, XCircle } from "lucide-react";
import {
  EBALBHARATI_URL,
  MAHARASHTRA_STUDY_DATA,
  detectGradeFromClassName,
  type StudySubject,
} from "@/lib/maharashtra-study-data";

type StudyHubProps = {
  marathi: boolean;
  onToggleLanguage?: (useMarathi: boolean) => void;
  defaultClassName?: string;
};

export function StudyHub({
  marathi,
  onToggleLanguage,
  defaultClassName = "",
}: StudyHubProps) {
  const detectedGrade = useMemo(
    () => detectGradeFromClassName(defaultClassName) ?? 1,
    [defaultClassName]
  );
  const [selectedGrade, setSelectedGrade] = useState<number>(detectedGrade);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>("");
  const [answers, setAnswers] = useState<Record<string, number>>({});

  useEffect(() => {
    setSelectedGrade(detectedGrade);
  }, [detectedGrade]);

  const gradeData = useMemo(
    () => MAHARASHTRA_STUDY_DATA.find((g) => g.grade === selectedGrade) ?? MAHARASHTRA_STUDY_DATA[0]!,
    [selectedGrade]
  );

  useEffect(() => {
    if (gradeData.subjects[0]) {
      setSelectedSubjectId(gradeData.subjects[0].id);
    }
  }, [gradeData]);

  const activeSubject: StudySubject = useMemo(
    () => gradeData.subjects.find((s) => s.id === selectedSubjectId) ?? gradeData.subjects[0]!,
    [gradeData, selectedSubjectId]
  );

  function speakSubject(subject: StudySubject) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const points = marathi ? subject.keyPointsMr : subject.keyPointsEn;
    const text = marathi
      ? `${gradeData.labelMr}. ${subject.nameMr}. ${subject.summaryMr} ${points.join(" ")}`
      : `${gradeData.labelEn}. ${subject.nameEn}. ${subject.summaryEn} ${points.join(" ")}`;
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = marathi ? "mr-IN" : "en-IN";
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utter);
  }

  return (
    <div className="study-hub">
      <div className="study-hub-header">
        <div>
          <p className="eyebrow">
            {marathi ? "महाराष्ट्र राज्य मंडळ (बालभारती)" : "MAHARASHTRA STATE BOARD (BALBHARATI)"}
          </p>
          <h2>{marathi ? "इयत्ता १ ली ते ५ वी अभ्यास साहित्य" : "Classes 1 to 5 Study Material"}</h2>
          <p className="page-description">
            {marathi ? gradeData.taglineMr : gradeData.taglineEn}
          </p>
        </div>

        <div className="scanner-btn-group">
          {onToggleLanguage ? (
            <div className="filter-pills" role="group" aria-label="Study language">
              <button
                type="button"
                className={`filter-pill${!marathi ? " is-selected" : ""}`}
                onClick={() => onToggleLanguage(false)}
              >
                English
              </button>
              <button
                type="button"
                className={`filter-pill${marathi ? " is-selected" : ""}`}
                onClick={() => onToggleLanguage(true)}
              >
                मराठी
              </button>
            </div>
          ) : null}
          <a
            href={EBALBHARATI_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="soft-button"
          >
            <BookOpen size={16} />
            {marathi ? "बालभारती पुस्तके" : "eBalbharati Books"}
            <ExternalLink size={14} />
          </a>
        </div>
      </div>

      {/* Class 1 - 5 Selector */}
      <div className="study-grade-strip" role="tablist" aria-label="Select class">
        {MAHARASHTRA_STUDY_DATA.map((g) => (
          <button
            key={g.grade}
            type="button"
            role="tab"
            aria-selected={g.grade === selectedGrade}
            className={`study-grade-pill${g.grade === selectedGrade ? " is-active" : ""}`}
            onClick={() => setSelectedGrade(g.grade)}
          >
            {marathi ? g.labelMr : g.labelEn}
          </button>
        ))}
      </div>

      {/* Subject Cards */}
      <div className="study-subject-grid">
        {gradeData.subjects.map((sub) => (
          <button
            key={sub.id}
            type="button"
            className={`study-subject-card${sub.id === activeSubject.id ? " is-active" : ""}`}
            onClick={() => setSelectedSubjectId(sub.id)}
          >
            <span className={`study-subject-emoji ${sub.colorClass}`}>{sub.emoji}</span>
            <span className="study-subject-name">{marathi ? sub.nameMr : sub.nameEn}</span>
          </button>
        ))}
      </div>

      {/* Active Subject Lesson View */}
      <article className="paper-card study-lesson-card">
        <div className="card-heading-row">
          <div>
            <p className="eyebrow">
              {marathi ? gradeData.labelMr : gradeData.labelEn}
            </p>
            <h3>{marathi ? activeSubject.nameMr : activeSubject.nameEn}</h3>
            <p className="page-description">
              {marathi ? activeSubject.summaryMr : activeSubject.summaryEn}
            </p>
          </div>
          <button
            type="button"
            className="read-aloud-button"
            onClick={() => speakSubject(activeSubject)}
          >
            <Speaker size={18} /> {marathi ? "ऐका" : "Read aloud"}
          </button>
        </div>

        <div className="study-two-col">
          <div className="study-section-box">
            <h4>{marathi ? "मुख्य पाठ / घटक" : "Key Syllabus Topics"}</h4>
            <ul>
              {(marathi ? activeSubject.topicsMr : activeSubject.topicsEn).map((topic, i) => (
                <li key={i}>{topic}</li>
              ))}
            </ul>
          </div>

          <div className="study-section-box is-highlight">
            <h4>{marathi ? "महत्त्वाचे मुद्दे (Quick Notes)" : "Quick Revision Notes"}</h4>
            <ul>
              {(marathi ? activeSubject.keyPointsMr : activeSubject.keyPointsEn).map((pt, i) => (
                <li key={i}>{pt}</li>
              ))}
            </ul>
          </div>
        </div>

        <div className="study-activity-banner">
          <Lightbulb size={20} />
          <span>
            <strong>{marathi ? "आजचा सराव: " : "Try this activity: "}</strong>
            {marathi ? activeSubject.activityMr : activeSubject.activityEn}
          </span>
        </div>

        {/* Interactive Mini Quiz */}
        <div className="study-quiz-section">
          <h4>
            <HelpCircle size={18} />{" "}
            {marathi ? "स्वयं-चाचणी (Quick Practice Quiz)" : "Quick Practice Quiz"}
          </h4>
          {activeSubject.quiz.map((q, qIdx) => {
            const qKey = `${activeSubject.id}-${qIdx}`;
            const chosen = answers[qKey];
            const answered = chosen !== undefined;
            const correct = chosen === q.answerIndex;
            const options = marathi ? q.optionsMr : q.optionsEn;

            return (
              <div className="study-quiz-card" key={qKey}>
                <p className="study-quiz-question">
                  {qIdx + 1}. {marathi ? q.questionMr : q.questionEn}
                </p>
                <div className="study-quiz-options">
                  {options.map((opt, oIdx) => {
                    const isPicked = chosen === oIdx;
                    const isRightOpt = oIdx === q.answerIndex;
                    let cls = "study-quiz-opt";
                    if (answered && isRightOpt) cls += " is-correct";
                    else if (answered && isPicked && !isRightOpt) cls += " is-wrong";

                    return (
                      <button
                        key={oIdx}
                        type="button"
                        className={cls}
                        onClick={() =>
                          setAnswers((prev) => ({
                            ...prev,
                            [qKey]: oIdx,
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
                      <strong>
                        {correct
                          ? marathi
                            ? "शाब्बास! बरोबर उत्तर! "
                            : "Great job! Correct! "
                          : marathi
                            ? "पुन्हा प्रयत्न करा: "
                            : "Try again: "}
                      </strong>
                      {marathi ? q.explanationMr : q.explanationEn}
                    </span>
                  </p>
                ) : null}
              </div>
            );
          })}
        </div>
      </article>
    </div>
  );
}
