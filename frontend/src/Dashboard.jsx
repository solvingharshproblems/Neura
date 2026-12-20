import { useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  BookOpen,
  Braces,
  Clock3,
  CodeXml,
  Cpu,
  Database,
  GitPullRequest,
  Layers3,
  Network,
  Plus,
  Search,
  Terminal,
  WifiOff,
  X,
} from "lucide-react";
import {
  AiNote,
  completedTopics,
  ContinueLink,
  ErrorMessage,
  Loading,
  subjectLink,
  syllabus,
} from "./workspace";
const disciplines = [
  {
    name: "Data Structures & Algorithms",
    description: "Organize data and solve problems efficiently.",
    key: /data structures|algorithms/i,
    icon: CodeXml,
    color: "lavender",
  },
  {
    name: "Operating Systems",
    description: "Understand how software manages hardware and processes.",
    key: /operating systems/i,
    icon: Terminal,
    color: "sage",
  },
  {
    name: "Database Management Systems (DBMS)",
    description: "Model information and learn how databases work.",
    key: /database|dbms/i,
    icon: Database,
    color: "sand",
  },
  {
    name: "Computer Networks",
    description: "Explore how computers communicate and exchange data.",
    key: /network/i,
    icon: Network,
    color: "blue",
  },
  {
    name: "Computer Organization & Architecture",
    description: "Look inside processors, memory, and digital systems.",
    key: /organization|architecture/i,
    icon: Cpu,
    color: "rose",
  },
  {
    name: "Object-Oriented Programming (OOP)",
    description: "Design programs around objects and their behavior.",
    key: /object.oriented|oop/i,
    icon: Braces,
    color: "lavender",
  },
  {
    name: "Software Engineering",
    description: "Explore how teams design, build, and maintain software.",
    key: /software engineering/i,
    icon: GitPullRequest,
    color: "sage",
  },
];
export function CourseIcon({ name }) {
  const discipline = disciplines.find(({ key }) => key.test(name));
  const Icon = discipline?.icon ?? Layers3;
  return (
    <span className={`course-icon ${discipline?.color ?? "lavender"}`}>
      <Icon size={23} strokeWidth={1.7} />
    </span>
  );
}
function HeroArt() {
  return (
    <svg
      className="hero-art"
      viewBox="0 0 450 276"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <pattern
          id="studio-grid"
          width="19"
          height="19"
          patternUnits="userSpaceOnUse"
        >
          <path d="M19 0H0V19" stroke="#cec5f1" strokeWidth=".7" />
        </pattern>
        <linearGradient
          id="grid-fade"
          x1="0"
          x2="450"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="black" />
          <stop offset=".39" stopColor="white" />
          <stop offset="1" stopColor="white" />
        </linearGradient>
        <mask id="studio-mask">
          <rect width="450" height="276" fill="url(#grid-fade)" />
        </mask>
        <linearGradient
          id="tile-top"
          x1="191"
          y1="63"
          x2="326"
          y2="182"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#faf8ff" />
          <stop offset="1" stopColor="#ddd4ff" />
        </linearGradient>
        <linearGradient
          id="tile-front"
          x1="140"
          y1="131"
          x2="357"
          y2="195"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#a398e9" />
          <stop offset="1" stopColor="#7666cd" />
        </linearGradient>
        <linearGradient
          id="tile-base"
          x1="141"
          y1="162"
          x2="359"
          y2="217"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#f6f2ff" />
          <stop offset="1" stopColor="#d5cbfc" />
        </linearGradient>
      </defs>
      <rect
        width="450"
        height="276"
        fill="url(#studio-grid)"
        mask="url(#studio-mask)"
        opacity=".65"
      />
      <path
        d="M126 183v38h55m135-165h54v61m-113 105v21h77m-180-143h-47V67h-30"
        stroke="#b5a9e5"
        strokeDasharray="3 5"
        strokeLinecap="round"
      />
      <path
        d="M130 171L241 111a14 14 0 0 1 13 0l111 60a7 7 0 0 1 0 12l-111 60a14 14 0 0 1-13 0l-111-60a7 7 0 0 1 0-12Z"
        fill="#c7bbf5"
        opacity=".45"
        transform="translate(0 7)"
      />
      <path
        d="M130 159l111-59a14 14 0 0 1 13 0l111 59c5 3 5 14 0 17l-111 60a14 14 0 0 1-13 0l-111-60c-5-3-5-14 0-17Z"
        fill="#c5b8f0"
        stroke="#9f90df"
      />
      <path
        d="M130 153l111-59a14 14 0 0 1 13 0l111 59a7 7 0 0 1 0 12l-111 60a14 14 0 0 1-13 0l-111-60a7 7 0 0 1 0-12Z"
        fill="url(#tile-base)"
        stroke="#a99ae6"
      />
      <path
        d="M143 134l98-53a14 14 0 0 1 13 0l98 53c6 3 6 16 0 19l-98 53a14 14 0 0 1-13 0l-98-53c-6-3-6-16 0-19Z"
        fill="url(#tile-front)"
        stroke="#8676d0"
      />
      <path
        d="M143 126l98-53a14 14 0 0 1 13 0l98 53a7 7 0 0 1 0 12l-98 53a14 14 0 0 1-13 0l-98-53a7 7 0 0 1 0-12Z"
        fill="#e9e2ff"
        stroke="#9582d9"
      />
      <path
        d="M143 107l98-53a14 14 0 0 1 13 0l98 53c6 3 6 15 0 18l-98 53a14 14 0 0 1-13 0l-98-53c-6-3-6-15 0-18Z"
        fill="url(#tile-front)"
        stroke="#8877d1"
      />
      <path
        d="M143 99l98-53a14 14 0 0 1 13 0l98 53a7 7 0 0 1 0 12l-98 53a14 14 0 0 1-13 0l-98-53a7 7 0 0 1 0-12Z"
        fill="url(#tile-top)"
        stroke="#9a89dc"
      />
      <path
        d="m225 95-21 9 21 10m45-19 21 9-21 10m-11-27-23 35"
        stroke="#6552ba"
        strokeWidth="3.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M340 61v14m-7-7h14M100 136v16m-8-8h16m271 28v12m-6-6h12"
        stroke="#8775cf"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <circle cx="185" cy="59" r="3.4" fill="#a294df" />
      <circle cx="348" cy="222" r="3.4" fill="#9b8cdb" />
      <circle cx="110" cy="215" r="4.3" stroke="#a093db" strokeWidth="1.2" />
      <circle cx="375" cy="113" r="3" fill="#b6a8e6" />
    </svg>
  );
}
function CourseCard({ subject, progress }) {
  const total = syllabus(subject).length;
  const done = progress && completedTopics(subject, progress).size;
  return (
    <a className="course-card" href={subjectLink(subject.id)}>
      <div className="course-card-top">
        <CourseIcon name={subject.name} />
        <span className="card-arrow">
          <ArrowRight size={19} />
        </span>
      </div>
      <h3>{subject.name}</h3>
      <p>{subject.description}</p>
      <div className="course-meta">
        <span>
          <BookOpen size={15} />
          {total} {total === 1 ? "topic" : "topics"}
        </span>
        <span>
          <Clock3 size={15} />
          {subject.estimatedHours}{" "}
          {subject.estimatedHours === 1 ? "hour" : "hours"}
        </span>
        <span className="level-label">{subject.level}</span>
      </div>
      <div className="course-progress">
        <progress
          max={total || 1}
          value={done ?? void 0}
          aria-label={`${subject.name} completion`}
          hidden={done === null}
        />
        <span>
          {done === null
            ? "Progress unavailable"
            : `${done} of ${total} completed`}
        </span>
      </div>
    </a>
  );
}
export default function Dashboard({
  learner,
  libraryOnly,
  next,
  subjects,
  results,
  busy,
  error,
  query,
  onSearch,
  onCreate,
  retry,
  available,
  progress,
  progressError,
  retryProgress,
}) {
  const [draft, setDraft] = useState(query);
  const references = disciplines.filter(({ name }) =>
    name.toLowerCase().includes(query.toLowerCase()),
  );
  function search(event) {
    event.preventDefault();
    onSearch(draft.trim());
  }
  return (
    <>
      {!libraryOnly && (
        <section className="hero" aria-labelledby="hero-title">
          <HeroArt />
          <div className="hero-copy">
            <h1 id="hero-title">
              Learn computer science,
              <br />
              <em>one topic at a time.</em>
            </h1>
            <p>
              {next ? (
                <>
                  Welcome back, {learner?.name}. Up next:{" "}
                  <strong>{next.topic.title}</strong>.
                </>
              ) : (
                "Follow a clear path through core CS subjects, from your first lesson to your final test."
              )}
            </p>
            {next ? (
              <ContinueLink {...next} />
            ) : (
              <a className="button primary" href="#/library">
                Explore subjects <ArrowDown size={16} />
              </a>
            )}
          </div>
        </section>
      )}
      {progressError && (
        <ErrorMessage message={progressError} retry={retryProgress} />
      )}
      <section
        className="library"
        id="subject-library"
        aria-labelledby="library-title"
      >
        <div className="section-heading">
          <div>
            <h2 id="library-title" tabIndex={-1}>
              Subject library
            </h2>
            <p>Choose a subject to see its syllabus and start learning.</p>
          </div>
          <div className="section-actions">
            <button
              className="button secondary"
              onClick={onCreate}
              disabled={available === false || (!!error && !subjects)}
            >
              <Plus size={18} /> Create a subject
            </button>
            <AiNote available={available} />
          </div>
        </div>
        <div className="library-toolbar">
          <form className="search" role="search" onSubmit={search}>
            <Search size={19} />
            <input
              type="search"
              aria-label="Search subjects"
              placeholder="Search subjects…"
              value={draft}
              onChange={(event) => {
                const value = event.target.value;
                setDraft(value);
                onSearch(value.trim());
              }}
            />
            {draft && (
              <button
                className="icon-button"
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setDraft("");
                  onSearch("");
                }}
              >
                <X size={16} />
              </button>
            )}
          </form>
          {results ? (
            <span className="catalog-count">
              {results.length} {results.length === 1 ? "subject" : "subjects"}
            </span>
          ) : null}
          {error && !subjects && (
            <span className="catalog-count">BUILT-IN SUBJECTS · REFERENCE</span>
          )}
        </div>
        {busy && <Loading>Loading subjects…</Loading>}
        {error && !subjects ? (
          <>
            <div className="offline-message" role="alert">
              <span className="offline-icon">
                <WifiOff size={19} />
              </span>
              <div>
                <strong>Unable to load the subject library</strong>
                <p>{error} These subjects are listed for reference only.</p>
              </div>
              <button className="button secondary small" onClick={retry}>
                Retry connection
              </button>
            </div>
            <div className="course-grid">
              {references.map(({ name, description }) => (
                <article className="course-card reference-card" key={name}>
                  <div className="course-card-top">
                    <CourseIcon name={name} />
                  </div>
                  <h3>{name}</h3>
                  <p>{description}</p>
                  <div className="reference-caption">
                    <BookOpen size={15} /> Syllabus available when connected
                  </div>
                </article>
              ))}
            </div>
            {!references.length && (
              <div className="empty-state">
                No reference subjects match that search.
              </div>
            )}
          </>
        ) : (
          <>
            {error && <ErrorMessage message={error} retry={retry} />}
            {results &&
              !busy &&
              !error &&
              (results.length ? (
                <div className="course-grid">
                  {results.map((subject) => (
                    <CourseCard
                      key={subject.id}
                      subject={subject}
                      progress={progress}
                    />
                  ))}
                </div>
              ) : (
                <div className="empty-state">
                  {query
                    ? "No subjects match that search."
                    : "The API hasn\u2019t returned any subjects yet."}
                </div>
              ))}
          </>
        )}
      </section>
    </>
  );
}
