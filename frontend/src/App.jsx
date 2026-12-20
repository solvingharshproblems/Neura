import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  ArrowRight,
  ChartNoAxesColumnIncreasing,
  ChevronDown,
  ChevronRight,
  LayoutDashboard,
  LibraryBig,
  Menu,
  Sparkles,
  UserRound,
} from "lucide-react";
import { Home as HomeIcon, Moon, Sun } from "lucide-react";
import Account from "./Account";
import { Home, Overview } from "./Overview";
import { api } from "./api";
import Dashboard, { CourseIcon } from "./Dashboard";
import {
  AiNote,
  completedTopics,
  ErrorMessage,
  errorText,
  Loading,
  Modal,
  readStorage,
  sameId,
  saveStorage,
  subjectLink,
  syllabus,
  useRequest,
} from "./workspace";
const loadLearning = () => import("./Learning");
const SubjectPage = lazy(() =>
  loadLearning().then(({ SubjectPage: SubjectPage2 }) => ({
    default: SubjectPage2,
  })),
);
const TopicPage = lazy(() =>
  loadLearning().then(({ TopicPage: TopicPage2 }) => ({ default: TopicPage2 })),
);
const FinalPage = lazy(() =>
  loadLearning().then(({ FinalPage: FinalPage2 }) => ({ default: FinalPage2 })),
);
const MentorPage = lazy(() =>
  loadLearning().then((m) => ({ default: m.MentorPage })),
);
function currentRoute() {
  try {
    const [first, subjectId, section, topicId, extra] = location.pathname
      .replace(/^\//, "")
      .split("/")
      .map(decodeURIComponent);
    if (!first) return { page: "home" };
    if (["dashboard", "login", "signup"].includes(first) && !subjectId)
      return { page: first };
    if (first === "mentor" && subjectId && !section)
      return { page: "mentor", topicId: subjectId };
    if (first === "library") return { page: "library" };
    if (first === "progress") return { page: "progress" };
    if (first === "subjects" && subjectId && !extra) {
      if (!section) return { page: "subject", subjectId };
      if (section === "topics" && topicId)
        return { page: "topic", subjectId, topicId };
      if (section === "final" && !topicId) return { page: "final", subjectId };
    }
  } catch {}
  return { page: "not-found" };
}
const links = [
  { page: "home", href: "/", label: "Home", icon: HomeIcon },
  {
    page: "dashboard",
    href: "/dashboard",
    label: "Dashboard",
    icon: LayoutDashboard,
  },
  {
    page: "library",
    href: "/library",
    label: "Subject library",
    icon: LibraryBig,
  },
  {
    page: "progress",
    href: "/progress",
    label: "My progress",
    icon: ChartNoAxesColumnIncreasing,
  },
];
function Brand({ onClick }) {
  return (
    <a className="brand" href="/" onClick={onClick} aria-label="Neura home">
      <span className="brand-mark">
        <svg viewBox="0 0 28 28" fill="none" aria-hidden="true">
          <path
            d="M6.8 20V8l14.4 12V8M7 8l7.1 6 7-6"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinejoin="round"
          />
          <circle cx="7" cy="8" r="1.8" fill="currentColor" />
          <circle cx="7" cy="20" r="1.8" fill="currentColor" />
          <circle cx="21" cy="8" r="1.8" fill="currentColor" />
          <circle cx="21" cy="20" r="1.8" fill="currentColor" />
          <circle cx="14" cy="14" r="1.65" fill="currentColor" />
        </svg>
      </span>
      <span>
        <strong>
          Neura<span>.</span>
        </strong>
        <small>STUDY WORKSPACE</small>
      </span>
    </a>
  );
}
function Navigation({ active, onSelect }) {
  return (
    <nav className="sidebar-nav" aria-label="Workspace">
      <p className="nav-label">WORKSPACE</p>
      {links.map(({ page, href, label, icon: Icon }) => {
        const selected =
          page === active ||
          (page === "library" &&
            ["subject", "topic", "final"].includes(active));
        return (
          <a
            key={page}
            href={href}
            onClick={onSelect}
            className={selected ? "active" : ""}
            aria-current={
              selected ? (active === page ? "page" : "location") : void 0
            }
          >
            <Icon size={19} strokeWidth={1.8} />
            {label}
          </a>
        );
      })}
    </nav>
  );
}
function CreateCourse({ available, onClose, onSave }) {
  const [name, setName] = useState("");
  const [level, setLevel] = useState("beginner");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function create(event) {
    event.preventDefault();
    if (!name.trim() || busy || available === false) return;
    setError("");
    setBusy(true);
    try {
      const { subject } = await api.createSubject(name.trim(), level);
      onSave(subject);
    } catch (failure) {
      setError(errorText(failure));
      setBusy(false);
    }
  }
  return (
    <Modal
      title="Create a subject"
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      <p className="muted">
        Enter a computer science subject and choose a level to generate an
        ordered syllabus.
      </p>
      <form className="stack-form" onSubmit={create}>
        <label htmlFor="new-subject">Subject name</label>
        <input
          id="new-subject"
          autoFocus
          required
          maxLength={120}
          readOnly={busy}
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="e.g. Distributed Systems"
        />
        <label htmlFor="new-level">Learner level</label>
        <select
          id="new-level"
          value={level}
          disabled={busy}
          onChange={(event) => setLevel(event.target.value)}
        >
          <option value="beginner">Beginner</option>
          <option value="intermediate">Intermediate</option>
          <option value="advanced">Advanced</option>
        </select>
        <AiNote available={available} />
        {error && <ErrorMessage message={error} />}
        <button
          className="button primary"
          disabled={!name.trim() || busy || available === false}
        >
          <Sparkles size={17} />{" "}
          {busy ? "Generating syllabus\u2026" : "Generate syllabus"}
        </button>
      </form>
    </Modal>
  );
}
function ProgressPage({ learner, subjects, progress, error, retry, profile }) {
  return (
    <>
      <header className="study-header">
        <span className="section-icon">
          <ChartNoAxesColumnIncreasing size={23} />
        </span>
        <p className="eyebrow">LEARNING ACTIVITY</p>
        <h1>My progress</h1>
        <p className="study-description">
          See what you’ve completed and where to pick up next.
        </p>
      </header>
      {!learner ? (
        <div className="empty-state">
          <p>Sign in to save your progress, or browse subjects as a guest.</p>
          <div className="button-row">
            <button className="button primary" onClick={profile}>
              Sign in
            </button>
            <a className="button secondary" href="/library">
              Explore subjects
            </a>
          </div>
        </div>
      ) : error ? (
        <ErrorMessage message={error} retry={retry} />
      ) : !subjects || !progress ? (
        <Loading>Loading your progress…</Loading>
      ) : !subjects.length ? (
        <div className="empty-state">No subjects are available yet.</div>
      ) : (
        <div className="progress-list">
          {subjects.map((subject) => {
            const total = syllabus(subject).length;
            const done = completedTopics(subject, progress).size;
            return (
              <a
                key={subject.id}
                href={subjectLink(subject.id)}
                className="progress-row"
              >
                <CourseIcon name={subject.name} />
                <div>
                  <h2>{subject.name}</h2>
                  <p>
                    {done} of {total} topics completed
                  </p>
                  <progress
                    max={total || 1}
                    value={done}
                    aria-label={`${subject.name} completion`}
                  />
                </div>
                <ArrowRight size={19} />
              </a>
            );
          })}
        </div>
      )}
    </>
  );
}
export default function App() {
  const route = currentRoute();
  const account = useRequest(api.me),
    catalog = useRequest(api.subjects),
    health = useRequest(api.health);
  const user = account.data?.user;
  const [query, setQuery] = useState(""),
    [create, setCreate] = useState(false),
    [drawer, setDrawer] = useState(false),
    [error, setError] = useState("");
  const [dark, setDark] = useState(() =>
    readStorage("theme")
      ? readStorage("theme") === "dark"
      : matchMedia("(prefers-color-scheme: dark)").matches,
  );
  const fetchProgress = useCallback(
    () => (user ? api.progress(user.id) : Promise.resolve({ progress: [] })),
    [user?.id],
  );
  const activity = useRequest(fetchProgress);
  const progress = activity.data?.progress;
  const subjects = catalog.data?.subjects;
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    saveStorage("theme", dark ? "dark" : "light");
  }, [dark]);
  useEffect(() => {
    if (account.data) saveStorage("learner", account.data.user);
  }, [account.data]);
  useEffect(() => {
    if (route.subjectId) saveStorage("last-subject", route.subjectId);
    document.title =
      (links.find((l) => l.page === route.page)?.label ||
        route.page[0].toUpperCase() + route.page.slice(1)) + " · Neura";
  }, [route.page, route.subjectId]);
  function signIn() {
    sessionStorage.setItem("neura:return", location.pathname);
    location.assign("/login");
    return null;
  }
  const learning = {
    available: health.data?.aiConfigured ?? null,
    progress,
    progressError: activity.error,
    retryProgress: activity.retry,
    getLearner: async () => user || signIn(),
  };
  async function complete(user, subject, topic) {
    await api.complete(user.id, subject.id, topic.id);
    activity.retry();
  }
  async function logout() {
    try {
      await api.account("logout", {});
      saveStorage("learner", null);
      location.assign("/");
    } catch (e) {
      setError(e.message);
    }
  }
  const commonError = catalog.error || activity.error;
  const linkTitle =
    links.find((l) => l.page === route.page)?.label ||
    {
      login: "Sign in",
      signup: "Create account",
      mentor: "Mentor notebook",
      subject: "Subject library",
      topic: "Lesson",
      final: "Final test",
    }[route.page] ||
    "Workspace";
  const isPublic = ["home", "login", "signup"].includes(route.page);
  return (
    <div className={"studio " + (isPublic ? "public-shell" : "study-shell")}>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      {!isPublic && (
        <aside className="sidebar">
          <Brand />
          <Navigation active={route.page} />
        </aside>
      )}
      <div className="workspace">
        <header className="topbar">
          <div className="topbar-inner">
            {isPublic ? <Brand /> : <strong>{linkTitle}</strong>}
            {isPublic && (
              <nav className="public-nav">
                {links.slice(1).map((l) => (
                  <a key={l.href} href={l.href}>
                    {l.label}
                  </a>
                ))}
              </nav>
            )}
            <div className="account-actions">
              <button
                className="icon-button menu-toggle"
                aria-label="Open navigation"
                onClick={() => setDrawer(true)}
              >
                <Menu size={19} />
              </button>
              <button
                className="theme-switch"
                aria-label={
                  dark ? "Switch to light theme" : "Switch to dark theme"
                }
                onClick={() => setDark(!dark)}
              >
                {dark ? <Sun size={18} /> : <Moon size={18} />}
              </button>
              {user ? (
                <button className="button secondary" onClick={logout}>
                  Sign out
                </button>
              ) : (
                <a className="button primary" href="/login">
                  Log in / Sign up
                </a>
              )}
            </div>
          </div>
        </header>
        <main className="content" id="main-content" tabIndex={-1}>
          {error && <ErrorMessage message={error} />}
          {route.page === "home" && <Home />}
          {["signup", "login"].includes(route.page) && (
            <Account signup={route.page === "signup"} />
          )}
          {route.page === "dashboard" &&
            (commonError ? (
              <ErrorMessage
                message={commonError}
                retry={() => {
                  catalog.retry();
                  activity.retry();
                }}
              />
            ) : subjects && progress ? (
              <Overview
                learner={user}
                subjects={subjects}
                progress={progress}
              />
            ) : (
              <Loading>Loading dashboard…</Loading>
            ))}
          {route.page === "library" && (
            <Dashboard
              libraryOnly
              subjects={subjects}
              results={subjects?.filter((s) =>
                (s.name + " " + s.description)
                  .toLowerCase()
                  .includes(query.toLowerCase()),
              )}
              query={query}
              onSearch={setQuery}
              onCreate={() => setCreate(true)}
              error={catalog.error}
              busy={!subjects && !catalog.error}
              retry={catalog.retry}
              available={learning.available}
              progress={progress ?? null}
            />
          )}
          {route.page === "progress" && (
            <ProgressPage
              learner={user}
              subjects={subjects}
              progress={progress}
              error={commonError}
              retry={() => {
                catalog.retry();
                activity.retry();
              }}
              profile={signIn}
            />
          )}
          <Suspense fallback={<Loading>Opening lesson…</Loading>}>
            {route.page === "subject" && (
              <SubjectPage {...route} {...learning} />
            )}
            {route.page === "topic" &&
              (account.error ? (
                <ErrorMessage message={account.error} retry={account.retry} />
              ) : account.data ? (
                <TopicPage
                  {...route}
                  {...learning}
                  learnerId={user?.id}
                  onComplete={complete}
                />
              ) : (
                <Loading>Opening lesson…</Loading>
              ))}
            {route.page === "mentor" && <MentorPage {...route} {...learning} />}
            {route.page === "final" && (
              <FinalPage {...route} {...learning} learnerId={user?.id} />
            )}
          </Suspense>
          {route.page === "not-found" && (
            <div className="empty-state">
              <h1>Page not found</h1>
              <a href="/library">Open subject library</a>
            </div>
          )}
        </main>
      </div>
      {drawer && (
        <Modal title="Navigation" onClose={() => setDrawer(false)}>
          <Navigation active={route.page} />
        </Modal>
      )}
      {create && (
        <CreateCourse
          available={learning.available}
          onClose={() => setCreate(false)}
          onSave={(s) => location.assign(subjectLink(s.id))}
        />
      )}
    </div>
  );
}
