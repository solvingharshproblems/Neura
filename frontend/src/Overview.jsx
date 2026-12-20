import { useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Layers,
  MessagesSquare,
  ListChecks,
  Binary,
  RotateCcw,
} from "lucide-react";
import { completedTopics, topicLink, subjectLink } from "./workspace";

const steps = [
  { lo: 0, hi: 6, mid: 3, note: "18 is smaller than 24. Search indexes 0–2." },
  { lo: 0, hi: 2, mid: 1, note: "10 is smaller than 18. Keep the right half." },
  { lo: 2, hi: 2, mid: 2, note: "Found 18 at index 2 in three comparisons." },
];
function Sample() {
  const [i, set] = useState(0);
  const step = steps[i];
  return (
    <div className="sample">
      <div className="sample-head">
        <Binary size={21} /> Algorithm notebook
      </div>
      <h2>Binary search</h2>
      <p>
        Find <b>18</b> in this sorted array.
      </p>
      <div className="array">
        {[3, 10, 18, 24, 35, 42, 56].map((v, j) => (
          <div
            className={
              j === step.mid ? "probe" : j < step.lo || j > step.hi ? "out" : ""
            }
            key={j}
          >
            <b>{v}</b>
            <small>{j}</small>
          </div>
        ))}
      </div>
      <p aria-live="polite">{step.note}</p>
      <button onClick={() => set((i + 1) % 3)}>
        {i === 2 ? "Replay" : "Next comparison"}{" "}
        {i === 2 ? <RotateCcw size={14} /> : <ArrowRight size={14} />}
      </button>
    </div>
  );
}
export function Home() {
  return (
    <div className="landing">
      <section className="intro">
        <div>
          <p className="overline">Computer science · Guided study</p>
          <h1>
            Understand the ideas
            <br />
            behind the <em>code.</em>
          </h1>
          <p className="lead">
            Neura is your computer science mentor. Work through a subject in
            order, study with books and lectures, and ask for help when a
            concept gets tricky.
          </p>
          <div className="button-row">
            <a className="button primary" href="/library">
              Explore the subjects <ArrowRight size={17} />
            </a>
            <a className="text-link" href="/dashboard">
              Open dashboard
            </a>
          </div>
        </div>
        <Sample />
      </section>
      <section className="study-method">
        <h2>How you’ll learn</h2>
        <div className="method-grid">
          {[
            [
              BookOpen,
              "Study a topic",
              "Follow a structured syllabus with lessons, readings and video lectures.",
            ],
            [
              MessagesSquare,
              "Work through a doubt",
              "Open a mentor notebook alongside your lesson and ask about a specific idea.",
            ],
            [
              ListChecks,
              "Check what stuck",
              "Review quick answers, try a scored paper and finish with a subject test.",
            ],
          ].map(([Icon, title, copy]) => (
            <article key={title}>
              <Icon />
              <h3>{title}</h3>
              <p>{copy}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
export function Overview({ learner, subjects, progress }) {
  const rows = subjects.map((subject) => ({
    subject,
    done: completedTopics(subject, progress),
  }));
  const preferred = localStorage.getItem("neura:last-subject");
  const row =
    rows.find(
      (r) =>
        JSON.stringify(r.subject.id) === preferred &&
        r.done.size < r.subject.topics.length,
    ) ||
    rows.find(
      (r) => r.done.size > 0 && r.done.size < r.subject.topics.length,
    ) ||
    rows.find((r) => r.done.size < r.subject.topics.length);
  const next = row?.subject.topics.find((t) => !row.done.has(String(t.id)));
  const stats = [
    [Layers, "Subjects available", rows.length],
    [BookOpen, "Topics completed", rows.reduce((n, r) => n + r.done.size, 0)],
    [
      ListChecks,
      "Syllabi completed",
      rows.filter((r) => r.done.size && r.done.size === r.subject.topics.length)
        .length,
    ],
  ];
  return (
    <>
      <h1>Dashboard</h1>
      <section className="welcome">
        <div>
          <h2>
            {learner ? "Welcome back, " + learner.name : "Your study workspace"}
          </h2>
          <p>
            {next
              ? row.subject.name + " · " + next.title
              : "Explore the library to choose your next subject."}
          </p>
        </div>
        <a
          className="button primary"
          href={next ? topicLink(row.subject.id, next.id) : "/library"}
        >
          {next ? "Open next lesson" : "Explore subjects"}{" "}
          <ArrowRight size={16} />
        </a>
      </section>
      <div className="method-grid metrics">
        {stats.map(([Icon, label, n]) => (
          <article key={label}>
            <Icon />
            <strong>{n}</strong>
            <p>{label}</p>
          </article>
        ))}
      </div>
      <div className="simple-heading">
        <h2>In progress</h2>
        <a className="text-link" href="/progress">
          My progress <ArrowRight size={15} />
        </a>
      </div>
      {rows
        .filter((r) => r.done.size && r.done.size < r.subject.topics.length)
        .map((r) => (
          <a
            className="progress-row"
            key={r.subject.id}
            href={subjectLink(r.subject.id)}
          >
            <strong>{r.subject.name}</strong>
            <span>
              {r.done.size} / {r.subject.topics.length} topics
            </span>
          </a>
        ))}
      {!rows.some(
        (r) => r.done.size && r.done.size < r.subject.topics.length,
      ) && (
        <div className="empty-state">
          {learner
            ? "Complete a topic to see the course here."
            : "Sign in to keep track of your courses."}
        </div>
      )}
    </>
  );
}
