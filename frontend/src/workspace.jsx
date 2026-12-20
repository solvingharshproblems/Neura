import { useEffect, useRef, useState } from "react";
import { AlertCircle, ArrowRight, LoaderCircle, X } from "lucide-react";

export function readStorage(key) {
  try {
    return JSON.parse(localStorage.getItem("neura:" + key));
  } catch {
    return null;
  }
}
export function saveStorage(key, value) {
  try {
    localStorage.setItem("neura:" + key, JSON.stringify(value));
  } catch {
    /* Storage may be disabled. */
  }
}
export const errorText = (e) =>
  e?.message || "Something went wrong. Try again.";
export const sameId = (a, b) => String(a) === String(b);
export const subjectLink = (id) => "/subjects/" + encodeURIComponent(id);
export const topicLink = (id, topic) =>
  subjectLink(id) + "/topics/" + encodeURIComponent(topic);
export const finalLink = (id) => subjectLink(id) + "/final";
export const syllabus = (subject) => [
  ...new Map(subject.topics.map((t) => [String(t.id), t])).values(),
];
export function completedTopics(subject, progress) {
  const valid = new Set(syllabus(subject).map((t) => String(t.id)));
  return new Set(
    (progress || [])
      .filter(
        (row) =>
          row.topicId != null &&
          row.status === "completed" &&
          sameId(row.subjectId, subject.id) &&
          valid.has(String(row.topicId)),
      )
      .map((row) => String(row.topicId)),
  );
}
export function safeLink(value) {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}
export function AiNote({ available }) {
  return (
    available === false && (
      <p className="ai-note">
        AI tutoring is offline. Course resources are still available.
      </p>
    )
  );
}
export function ErrorMessage({ message, retry }) {
  return (
    <div className="message error" role="alert">
      <AlertCircle size={18} />
      <span>{message}</span>
      {retry && (
        <button className="button secondary small" onClick={retry}>
          Retry
        </button>
      )}
    </div>
  );
}
export function Loading({ children }) {
  return (
    <div className="loading" role="status">
      <LoaderCircle size={18} className="spinner" />
      {children}
    </div>
  );
}
export function Modal({ title, onClose, children, className = "" }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={"modal " + className}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div className="modal-heading">
        <h2>{title}</h2>
        <button className="icon-button" aria-label="Close" onClick={onClose}>
          <X size={20} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function useRequest(load) {
  const [version, setVersion] = useState(0);
  const [state, setState] = useState({});
  useEffect(() => {
    let active = true;
    setState({});
    load().then(
      (data) => active && setState({ data }),
      (error) => active && setState({ error: errorText(error) }),
    );
    return () => {
      active = false;
    };
  }, [load, version]);
  return { ...state, retry: () => setVersion((v) => v + 1) };
}
export function ContinueLink({ subject, topic }) {
  return (
    <a className="button primary" href={topicLink(subject.id, topic.id)}>
      Continue learning <ArrowRight size={17} />
    </a>
  );
}
