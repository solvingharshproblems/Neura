export const apiBase = (
  import.meta.env.VITE_API_BASE_URL?.trim() || "/api"
).replace(/\/+$/, "");
export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}
async function request(path, method = "GET", body) {
  let response;
  try {
    response = await fetch(apiBase + path, {
      method,
      credentials: "include",
      headers: body ? { "Content-Type": "application/json" } : {},
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(method === "POST" ? 120000 : 15000),
    });
  } catch (error) {
    throw new ApiError(
      error.name === "TimeoutError"
        ? "The request timed out. Try again."
        : "Couldn’t reach the learning service. Check your connection and retry.",
    );
  }
  const data = await response.json().catch(() => null);
  if (!response.ok)
    throw new ApiError(
      data?.error || "The learning service is unavailable. Please retry.",
      response.status,
    );
  if (!data) throw new ApiError("The API address did not return JSON.");
  return data;
}
const part = encodeURIComponent;
export const api = {
  me: () => request("/auth/me"),
  account: (action, fields) => request("/auth/" + action, "POST", fields),
  health: () => request("/health"),
  subjects: (query = "") =>
    request(
      "/subjects" + (query ? "?" + new URLSearchParams({ q: query }) : ""),
    ),
  subject: (id) => request(`/subjects/${part(id)}`),
  createSubject: (name, level) => request("/subjects", "POST", { name, level }),
  topic: (id) => request(`/topics/${part(id)}`),
  lesson: (id, learnerLevel) =>
    request(`/topics/${part(id)}/lesson`, "POST", { learnerLevel }),
  doubt: (topicId, question, context) =>
    request("/doubts", "POST", { topicId, question, context }),
  createLearner: (name) => request("/users", "POST", { name }),
  progress: (id) => request(`/users/${part(id)}/progress`),
  complete: (id, subjectId, topicId) =>
    request(`/users/${part(id)}/progress`, "PUT", {
      subjectId,
      topicId,
      status: "completed",
    }),
  practice: (id) =>
    request(`/topics/${part(id)}/practice`, "POST", {
      count: 5,
      difficulty: "mixed",
    }),
  final: (subjectId) =>
    request("/assessments/final", "POST", { subjectId, count: 15 }),
  assessment: (id) => request(`/assessments/${part(id)}`),
  submit: (id, answers, userId) =>
    request(`/assessments/${part(id)}/submit`, "POST", { answers, userId }),
};
