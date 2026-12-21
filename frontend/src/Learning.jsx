import { useCallback, useState } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  ArrowRight,
  Check,
  ChevronRight,
  ExternalLink,
  LockKeyhole,
  Sparkles,
} from "lucide-react";
import { api } from "./api";
import { CourseIcon } from "./Dashboard";
import {
  AiNote,
  completedTopics,
  ContinueLink,
  ErrorMessage,
  errorText,
  finalLink,
  Loading,
  readStorage,
  safeLink,
  sameId,
  saveStorage,
  subjectLink,
  syllabus,
  topicLink,
  useRequest,
} from "./workspace";

function Breadcrumb({ subject }) {
  return (
    <nav className="breadcrumbs" aria-label="Breadcrumb">
      <a href="/library">Subject library</a>
      {subject && (
        <>
          <ChevronRight size={14} />
          <a href={subjectLink(subject.id)}>{subject.name}</a>
        </>
      )}
    </nav>
  );
}
function useSubject(id) {
  return useRequest(useCallback(() => api.subject(id), [id]));
}
function Pending({ request }) {
  return request.error ? (
    <ErrorMessage message={request.error} retry={request.retry} />
  ) : (
    <Loading>Opening course…</Loading>
  );
}
function FinalAccess({ subject, progress }) {
  const total = syllabus(subject).length;
  const remaining = total - completedTopics(subject, progress).size;
  const open = progress && total > 0 && remaining === 0;
  return (
    <section className="test-banner">
      <span className="section-icon">{open ? <Check /> : <LockKeyhole />}</span>
      <div>
        <h2>Final assessment</h2>
        <p>
          {open
            ? "Your final test is ready."
            : !progress
              ? "Loading learning progress…"
              : remaining + " topics remaining before the final test."}
        </p>
      </div>
      {open && (
        <a className="button primary" href={finalLink(subject.id)}>
          Open final test
        </a>
      )}
    </section>
  );
}
export function SubjectPage({
  subjectId,
  progress,
  progressError,
  retryProgress,
}) {
  const request = useSubject(subjectId);
  if (!request.data) return <Pending request={request} />;
  const { subject } = request.data;
  const topics = syllabus(subject),
    done = completedTopics(subject, progress);
  const next = topics.find((t) => !done.has(String(t.id)));
  return (
    <>
      <Breadcrumb />
      <header className="study-header">
        <CourseIcon name={subject.name} />
        <h1>{subject.name}</h1>
        <p className="study-description">{subject.description}</p>
        <p className="course-meta">
          {subject.level} · {subject.estimatedHours} hours
        </p>
        {next && <ContinueLink subject={subject} topic={next} />}
      </header>
      <div className="simple-heading">
        <h2>Course syllabus</h2>
        <span>{topics.length} topics</span>
      </div>
      {progressError && (
        <ErrorMessage message={progressError} retry={retryProgress} />
      )}
      <ol className="topic-list">
        {topics.map((topic, index) => (
          <li key={topic.id}>
            <a href={topicLink(subject.id, topic.id)}>
              <span
                className={
                  "topic-number " + (done.has(String(topic.id)) ? "done" : "")
                }
              >
                {done.has(String(topic.id)) ? (
                  <Check size={17} aria-label="Completed" />
                ) : (
                  index + 1
                )}
              </span>
              <div>
                <h3>{topic.title}</h3>
                <p>{topic.description}</p>
              </div>
              <ChevronRight size={17} />
            </a>
          </li>
        ))}
      </ol>
      <FinalAccess subject={subject} progress={progress} />
    </>
  );
}

function RichText({ children }) {
  return (
    <div className="markdown">
      <Markdown
        remarkPlugins={[remarkGfm]}
        skipHtml
        components={{
          img: () => null,
          a: ({ href, children }) => (
            <a
              href={safeLink(href) || undefined}
              target="_blank"
              rel="noreferrer"
            >
              {children}
            </a>
          ),
        }}
      >
        {children}
      </Markdown>
    </div>
  );
}
function Resources({ items }) {
  const groups = new Map();
  for (const item of items || []) {
    const url = safeLink(item.url);
    if (!url) continue;
    const kind = item.kind || item.type || "article";
    if (!groups.has(kind)) groups.set(kind, []);
    groups.get(kind).push({ ...item, url });
  }
  return (
    <section className="study-panel">
      <div className="panel-heading">
        <h2>Study resources</h2>
      </div>
      {!groups.size && <p>No resources listed for this topic.</p>}
      {[...groups].map(([kind, items]) => (
        <div className="resource-group" key={kind}>
          <h3>
            {{
              book: "Books",
              video: "Videos",
              article: "Articles",
              course: "Courses",
            }[kind] || "Reading"}
          </h3>
          {items.map((item, index) => (
            <a key={index} href={item.url} target="_blank" rel="noreferrer">
              <span>
                {item.title}
                {kind === "video" && <small>Watch on YouTube</small>}
              </span>
              <ExternalLink size={14} />
            </a>
          ))}
        </div>
      ))}
    </section>
  );
}
function QuestionPanel({ topic, lesson, available }) {
  const [draft, setDraft] = useState(""),
    [replies, setReplies] = useState([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function ask(event) {
    event.preventDefault();
    if (!draft.trim() || busy) return;
    setBusy(true);
    setError("");
    try {
      const question = draft.trim();
      const recentDiscussion = replies
        .slice(-2)
        .map(
          (turn) =>
            "Student: " +
            turn.question.slice(0, 400) +
            "\nMentor: " +
            turn.answer.slice(0, 1000),
        )
        .join("\n");
      const context = [lesson?.slice(0, 3000), recentDiscussion]
        .filter(Boolean)
        .join("\n\n");
      const { answer } = await api.doubt(topic.id, question, context);
      setReplies((previous) => [...previous, { question, answer }]);
      setDraft("");
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="study-panel">
      <div className="panel-heading">
        <h2>Ask your mentor</h2>
      </div>
      <form className="stack-form" onSubmit={ask}>
        <label htmlFor="question">What would you like clarified?</label>
        <textarea
          id="question"
          rows={3}
          maxLength={5000}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          readOnly={busy}
        />
        <button
          className="button secondary"
          disabled={!draft.trim() || busy || available === false}
        >
          {busy ? "Thinking…" : "Ask a doubt"}
        </button>
      </form>
      <AiNote available={available} />
      {error && <ErrorMessage message={error} />}{" "}
      <div aria-live="polite">
        {replies.map((reply, index) => (
          <article className="answer" key={index}>
            <h3>{reply.question}</h3>
            <RichText>{reply.answer}</RichText>
          </article>
        ))}
      </div>
    </section>
  );
}
export function MentorPage({ topicId, available }) {
  const request = useRequest(useCallback(() => api.topic(topicId), [topicId]));
  if (!request.data) return <Pending request={request} />;
  const { topic, subject } = request.data;
  return (
    <div className="mentor-room">
      <Breadcrumb subject={subject} />
      <header className="study-header">
        <h1>Mentor notebook</h1>
        <p>{topic.title}</p>
      </header>
      <QuestionPanel
        topic={topic}
        lesson={readStorage("lesson:" + topicId)?.lesson}
        available={available}
      />
    </div>
  );
}
function QuickCheck({ question, index }) {
  const [answer, setAnswer] = useState(null),
    [shown, setShown] = useState(false);
  return (
    <fieldset className="quiz-question">
      <legend>{question.prompt}</legend>
      {question.options.map((option, i) => (
        <label className="quiz-option" key={i}>
          <input
            name={"quick" + index}
            type="radio"
            checked={answer === i}
            onChange={() => {
              setAnswer(i);
              setShown(false);
            }}
          />
          {option}
        </label>
      ))}
      <button
        className="button secondary small"
        disabled={answer === null}
        onClick={() => setShown(true)}
      >
        Show correct answer
      </button>
      {shown && (
        <div
          className={
            "feedback " + (answer === question.answer ? "" : "incorrect")
          }
          role="status"
        >
          <strong>
            {answer === question.answer ? "Correct." : "Incorrect."}{" "}
            {question.options[question.answer]}
          </strong>
          <p>{question.explanation}</p>
        </div>
      )}
    </fieldset>
  );
}
function Quiz({ subject, topic, available, getLearner, learnerId }) {
  const storageKey =
    "quiz:" +
    (learnerId || "guest") +
    ":" +
    (topic?.id || "final:" + subject.id);
  const [session, setSession] = useState(() => readStorage(storageKey));
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  function update(next) {
    setSession(next);
    saveStorage(storageKey, next);
  }
  async function generate() {
    setBusy(true);
    setError("");
    try {
      const data = topic
        ? await api.practice(topic.id)
        : await api.final(subject.id);
      update({
        ...data,
        answers: Array(data.assessment.questions.length).fill(null),
        result: null,
      });
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  async function submit() {
    if (busy || session.answers.some((value) => value === null)) return;
    setBusy(true);
    setError("");
    try {
      const user = topic
        ? learnerId
          ? { id: learnerId }
          : null
        : await getLearner();
      if (!topic && !user) return;
      const { result } = await api.submit(
        session.assessment.id,
        session.answers,
        user?.id,
      );
      const next = { ...session, result };
      update(next);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="study-panel">
      <div className="panel-heading">
        <h2>{topic ? "Scored practice" : "Final test"}</h2>
      </div>
      {topic && !session && (
        <p className="paper-description">
          {topic.practice?.length
            ? "Start with this topic, then review questions from the same subject. Submit your answers for a score and explanations."
            : "Generate questions for this topic and submit your answers for a score and explanations."}
        </p>
      )}
      {!session || session.result ? (
        <>
          <button
            className="button secondary"
            disabled={busy || (!topic?.practice?.length && available === false)}
            onClick={generate}
          >
            {busy
              ? "Preparing questions…"
              : session
                ? "Start another attempt"
                : topic
                  ? "Generate practice paper"
                  : "Generate final test"}
          </button>
          {!topic?.practice?.length && <AiNote available={available} />}
        </>
      ) : null}
      {error && <ErrorMessage message={error} />}
      {session && !session.result && (
        <button
          className="text-link"
          disabled={busy}
          onClick={() => update(null)}
        >
          Discard attempt
        </button>
      )}
      {session && (
        <div className="quiz">
          {session.result && (
            <div className="score-banner" role="status">
              <strong>
                {session.result.score}% · {session.result.correct} of{" "}
                {session.result.total} correct
              </strong>
              {!topic && (
                <p>
                  {session.result.passed
                    ? "Passed"
                    : "Try again after reviewing the topics."}
                </p>
              )}
            </div>
          )}
          {session.assessment.questions.map((q, i) => (
            <fieldset
              className="quiz-question"
              key={session.assessment.id + ":" + i}
              disabled={busy || !!session.result}
            >
              <legend>
                {i + 1}. {q.prompt}
              </legend>
              {q.options.map((option, j) => (
                <label
                  className={
                    "quiz-option " +
                    (session.answers[i] === j ? "selected" : "")
                  }
                  key={j}
                >
                  <input
                    type="radio"
                    name={"q" + i}
                    checked={session.answers[i] === j}
                    onChange={() =>
                      update({
                        ...session,
                        answers: session.answers.map((v, k) =>
                          k === i ? j : v,
                        ),
                      })
                    }
                  />
                  {option}
                </label>
              ))}
              {session.result && (
                <div
                  className={
                    "feedback " +
                    (session.result.details[i].isCorrect ? "" : "incorrect")
                  }
                >
                  <strong>
                    {session.result.details[i].isCorrect
                      ? "Correct"
                      : "Correct answer: " +
                        q.options[session.result.details[i].correctAnswer]}
                  </strong>
                  <p>{session.result.details[i].explanation}</p>
                </div>
              )}
            </fieldset>
          ))}
          {!session.result && (
            <button
              className="button primary"
              disabled={busy || session.answers.some((value) => value === null)}
              onClick={submit}
            >
              {busy ? "Submitting…" : "Submit answers"}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
export function TopicPage({
  learnerId,
  subjectId,
  topicId,
  onComplete,
  available,
  progress,
  getLearner,
  progressError,
  retryProgress,
}) {
  const request = useRequest(
    useCallback(async () => {
      const [{ subject }, { topic }] = await Promise.all([
        api.subject(subjectId),
        api.topic(topicId),
      ]);
      if (!subject.topics.some((t) => sameId(t.id, topic.id)))
        throw new Error("This topic does not belong to this subject.");
      return { subject, topic };
    }, [subjectId, topicId]),
  );
  const [lesson, setLesson] = useState(() => readStorage("lesson:" + topicId)),
    [level, setLevel] = useState("beginner"),
    [generating, setGenerating] = useState(false),
    [saving, setSaving] = useState(false),
    [completedHere, setCompletedHere] = useState(false),
    [error, setError] = useState(""),
    [saveError, setSaveError] = useState("");
  if (!request.data) return <Pending request={request} />;
  const { subject, topic } = request.data;
  const done = completedHere || completedTopics(subject, progress).has(String(topic.id));
  const index = subject.topics.findIndex((t) => sameId(t.id, topic.id)),
    next = subject.topics[index + 1];
  async function generate() {
    setGenerating(true);
    setError("");
    try {
      const data = await api.lesson(topic.id, level);
      const saved = { ...data, level };
      setLesson(saved);
      saveStorage("lesson:" + topicId, saved);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setGenerating(false);
    }
  }
  async function complete() {
    setSaving(true);
    setSaveError("");
    try {
      const user = await getLearner();
      if (user) {
        await onComplete(user, subject, topic);
        setCompletedHere(true);
      }
    } catch (e) {
      setSaveError(errorText(e));
    } finally {
      setSaving(false);
    }
  }
  return (
    <>
      <Breadcrumb subject={subject} />
      <header className="study-header">
        <p className="eyebrow">
          Topic {index + 1} of {subject.topics.length}
        </p>
        <h1>{topic.title}</h1>
        <p className="study-description">{topic.description}</p>
      </header>
      <div className="study-layout">
        <div className="reading-column">
          <section className="study-panel">
            <div className="panel-heading">
              <h2>Lesson</h2>
            </div>
            <div className="lesson-objectives">
              <h3>Learning objectives</h3>
              <ul>
                {topic.objectives.map((v) => (
                  <li key={v}>{v}</li>
                ))}
              </ul>
            </div>
            {lesson && <RichText>{lesson.lesson}</RichText>}
            <div className="lesson-controls">
              <label>
                Lesson level{" "}
                <select
                  value={level}
                  onChange={(e) => setLevel(e.target.value)}
                  disabled={generating}
                >
                  <option value="beginner">Beginner</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="advanced">Advanced</option>
                </select>
              </label>
              <button
                className="button primary"
                onClick={generate}
                disabled={generating || available === false}
              >
                <Sparkles size={16} />
                {generating
                  ? "Preparing lesson…"
                  : lesson
                    ? "Regenerate lesson"
                    : "Generate lesson"}
              </button>
            </div>
            <AiNote available={available} />
            {error && <ErrorMessage message={error} />}
          </section>
          {topic.practice?.length > 0 && (
            <section className="study-panel">
              <div className="panel-heading">
                <h2>Check your understanding</h2>
              </div>
              {topic.practice.map((q, i) => (
                <QuickCheck key={i} question={q} index={i} />
              ))}
            </section>
          )}
          <Quiz
            learnerId={learnerId}
            subject={subject}
            topic={topic}
            available={available}
            getLearner={getLearner}
          />
          <section className="study-panel completion-panel">
            <div className="button-row">
              <button
                className="button primary"
                disabled={saving || done}
                onClick={complete}
              >
                {done
                  ? "Topic completed"
                  : saving
                    ? "Saving…"
                    : "Mark topic complete"}
              </button>
              <a
                className="text-link"
                aria-disabled={saving}
                href={
                  saving
                    ? undefined
                    : next
                      ? topicLink(subject.id, next.id)
                      : subjectLink(subject.id)
                }
              >
                {next ? "Next topic" : "Back to syllabus"}{" "}
                <ArrowRight size={16} />
              </a>
            </div>
            {saveError && <ErrorMessage message={saveError} />}{" "}
            {progressError && (
              <ErrorMessage message={progressError} retry={retryProgress} />
            )}
          </section>
        </div>
        <aside className="context-column">
          <Resources items={topic.resources} />
          <a
            className="mentor-launch study-panel"
            href={"/mentor/" + encodeURIComponent(topic.id)}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Sparkles />
            <strong>Ask your mentor</strong>
            <span>
              Discuss this lesson in a new tab <ExternalLink size={14} />
            </span>
          </a>
        </aside>
      </div>
    </>
  );
}
export function FinalPage({
  learnerId,
  subjectId,
  available,
  progress,
  progressError,
  retryProgress,
  getLearner,
}) {
  const request = useSubject(subjectId);
  if (!request.data) return <Pending request={request} />;
  const { subject } = request.data;
  return (
    <>
      <Breadcrumb subject={subject} />
      <header className="study-header">
        <h1>{subject.name} final assessment</h1>
      </header>
      {progressError ? (
        <ErrorMessage message={progressError} retry={retryProgress} />
      ) : progress &&
        subject.topics.length > 0 &&
        completedTopics(subject, progress).size === syllabus(subject).length ? (
        <Quiz
          learnerId={learnerId}
          subject={subject}
          available={available}
          getLearner={getLearner}
        />
      ) : (
        <FinalAccess subject={subject} progress={progress} />
      )}
    </>
  );
}
