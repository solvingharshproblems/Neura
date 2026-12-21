import { authentication } from "./auth.js";
import { randomInt, randomUUID } from "node:crypto";
import http from "node:http";
import { setTimeout as delay } from "node:timers/promises";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { subjects as catalog, topicById } from "./catalog.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const backendDir = path.resolve(here, "..");
if (!process.env.VERCEL) {
  await loadEnv(path.join(backendDir, ".env.local"));
  await loadEnv(path.join(backendDir, ".env"));
}
const PORT = Number(process.env.PORT || 3001);
const HOST = process.env.HOST || "0.0.0.0";
const MODEL = !process.env.GEMINI_MODEL || process.env.GEMINI_MODEL === "gemini-2.0-flash"
  ? "gemini-3.8-flash" : process.env.GEMINI_MODEL;
const fallbackModel = process.env.GEMINI_FALLBACK_MODEL ?? "gemini-flash-lite-latest";
const DATA_FILE = path.resolve(backendDir, process.env.DATA_FILE || "./data/neura.json");
const corsOrigins = (process.env.CORS_ORIGIN || "http://localhost:5173").split(",").map((s) => s.trim());

function loadEnv(filename) {
  return readFile(filename, "utf8").then((contents) => {
    for (const line of contents.split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
      if (match && process.env[match[1]] === undefined) process.env[match[1]] = match[2].replace(/^(['"])(.*)\1$/, "$2");
    }
  }).catch(() => {});
}

const emptyStore = () => ({ users: [], progress: [], conversations: [], messages: [], assessments: [] });
let store = emptyStore();
let writeQueue = Promise.resolve();

async function initStore() {
  await mkdir(path.dirname(DATA_FILE), { recursive: true });
  try { store = { ...emptyStore(), ...JSON.parse(await readFile(DATA_FILE, "utf8")) }; }
  catch (error) { if (error.code !== "ENOENT") throw error; await persist(); }
}

function persist() {
  writeQueue = writeQueue.then(() => writeFile(DATA_FILE, JSON.stringify(store, null, 2)));
  return writeQueue;
}

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

// Raised only when storage definitively rejected a stale snapshot.
export class StoreConflictError extends Error {}

function send(res, status, payload) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(payload));
}

async function readBody(req) {
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 1_000_000) throw new HttpError(413, "Request body is too large");
  }
  if (!raw) return {};
  try { return JSON.parse(raw); }
  catch { throw new HttpError(400, "Request body must be valid JSON"); }
}

const requiredString = (value, name, max = 8000) => {
  if (typeof value !== "string" || !value.trim()) throw new HttpError(400, `${name} is required`);
  if (value.length > max) throw new HttpError(400, `${name} must be ${max} characters or fewer`);
  return value.trim();
};

function linkedResources(items) {
  return items.filter(item=>!/(?:youtube\.com)\/results[?]/i.test(item.url));
}
function safeTopic(topic) {
  return { id: topic.id, title: topic.title, description: topic.description, objectives: topic.objectives, resources: linkedResources(topic.resources) };
}
function safeSubject(subject) {
  return { id: subject.id, slug: subject.slug, name: subject.name, category: subject.category, level: subject.level, estimatedHours: subject.estimatedHours, description: subject.description, topics: subject.topics.map(safeTopic) };
}
function publicQuestion(item) { return { prompt: item.prompt, options: item.options, difficulty: item.difficulty || "intermediate" }; }

async function requestGeneration(prompt, { json = false, temperature = 0.4 } = {}) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new HttpError(503, "AI is not configured. Add GEMINI_API_KEY to backend/.env and restart the server.");
  const payload = JSON.stringify({
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    generationConfig: { temperature, ...(json ? { responseMimeType: "application/json" } : {}) }
  });
  const models = [...new Set([MODEL, fallbackModel].filter(Boolean))];
  let result;
  for (const model of models) {
    let response;
    try {
      response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: payload,
        signal: AbortSignal.timeout(45_000)
      });
      result = await response.json();
    } catch {
      if (model !== models.at(-1)) continue;
      throw new HttpError(503, "The mentor service did not respond. Please try again.");
    }
    if (response.ok) break;
    if ([404, 500, 502, 503, 504].includes(response.status) && model !== models.at(-1)) continue;
    const busy = [429, 503].includes(response.status);
    throw new HttpError(busy ? 503 : 502, busy
      ? "The mentor service is busy. Your question is still here; please retry shortly."
      : "The AI provider could not complete the request. Check the backend model and key.");
  }
  const text = result?.candidates?.[0]?.content?.parts?.map((part) => part.text || "").join("").trim();
  if (!text) throw new HttpError(502, "The AI provider returned an empty response");
  if (!json) return text;
  try { return JSON.parse(text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "")); }
  catch { throw new HttpError(502, "The AI returned invalid structured data. Please retry."); }
}

function subjectFor(id) { return catalog.find((subject) => subject.id === id || subject.slug === id); }

function cleanAssessment(assessment) {
  return { id: assessment.id, type: assessment.type, subjectId: assessment.subjectId, topicId: assessment.topicId, title: assessment.title, questions: assessment.questions.map(publicQuestion), createdAt: assessment.createdAt };
}

async function route(req, res, { store, persist }, body, generate, retry) {
  const auth = authentication({store, persist, send, HttpError});
  const userFor = id => store.users.find(user => user.id === id);
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  const method = req.method;
  const pathname = url.pathname.replace(/\/$/, "") || "/";
  if (pathname.startsWith("/api/auth/")) return auth.route(req,res,pathname,body,retry);
  if (body?.userId) auth.guard(req,String(body.userId));
  if (method === "GET" && pathname === "/") return send(res, 200, { name: "Neura API", version: "1.0.0", docs: "/api", health: "/api/health" });
  if (method === "GET" && pathname === "/api/health") return send(res, 200, { status: "ok", service: "neura-api", aiConfigured: Boolean(process.env.GEMINI_API_KEY), subjects: catalog.length });
  if (method === "GET" && pathname === "/api") return send(res, 200, { endpoints: ["GET /api/subjects", "GET /api/subjects/:subjectId", "POST /api/subjects", "GET /api/topics/:topicId", "POST /api/topics/:topicId/lesson", "POST /api/topics/:topicId/practice", "POST /api/doubts", "POST /api/assessments/final", "GET /api/assessments/:id", "POST /api/assessments/:id/submit", "POST /api/users", "GET /api/users/:id/progress", "PUT /api/users/:id/progress", "POST /api/conversations", "POST /api/conversations/:id/messages"] });

  if (method === "GET" && pathname === "/api/subjects") {
    const q = (url.searchParams.get("q") || "").toLowerCase();
    const all = [...catalog, ...(store.customSubjects || [])];
    return send(res, 200, { subjects: all.filter((s) => !q || `${s.name} ${s.description}`.toLowerCase().includes(q)).map(safeSubject) });
  }
  if (method === "POST" && pathname === "/api/subjects") {
    const name = requiredString(body.name, "name", 120);
    const level = typeof body.level === "string" ? body.level.slice(0, 80) : "Beginner";
    const syllabus = await generate(`You are a computer science curriculum designer. Create a rigorous, beginner-friendly course plan for the subject: ${name}. Learner level: ${level}. Return valid JSON only in this schema: {"description":"string","estimatedHours":number,"topics":[{"title":"string","description":"string","objectives":["string"],"resources":[{"title":"string","kind":"book|course|article|video","url":"https://..."}]}]}. Include 6-10 ordered topics. Include only URLs you are confident are real, authoritative, free resources; use direct YouTube watch URLs only for known videos and omit uncertain video links. No extra keys.` , { json: true });
    if (!Array.isArray(syllabus.topics) || !syllabus.topics.length) throw new HttpError(502, "AI did not produce a usable course outline");
    const id = `custom-${randomUUID()}`;
    const subject = { id, slug: id, name, category: "Custom course", level, estimatedHours: Number(syllabus.estimatedHours) || 20, description: syllabus.description || `A structured course in ${name}.`, topics: syllabus.topics.slice(0, 12).map((t, i) => ({ id: `${id}-topic-${i + 1}`, title: String(t.title || `Topic ${i + 1}`).slice(0, 160), description: String(t.description || "").slice(0, 500), objectives: Array.isArray(t.objectives) ? t.objectives.slice(0, 8).map(String) : [], resources: Array.isArray(t.resources) ? t.resources.slice(0, 8).filter((r) => typeof r.url === "string" && /^https:\/\//.test(r.url)).map((r) => ({ title: String(r.title || "Resource"), kind: String(r.kind || "article"), url: r.url })) : [], practice: [] })) };
    store.customSubjects ||= []; store.customSubjects.push(subject); await persist();
    return send(res, 201, { subject: safeSubject(subject) });
  }
  const allSubjects = [...catalog, ...(store.customSubjects || [])];
  const subjectMatch = pathname.match(/^\/api\/subjects\/([^/]+)$/);
  if (method === "GET" && subjectMatch) {
    const subject = allSubjects.find((s) => s.id === subjectMatch[1] || s.slug === subjectMatch[1]);
    if (!subject) throw new HttpError(404, "Subject not found");
    return send(res, 200, { subject: safeSubject(subject) });
  }

  const topicMatch = pathname.match(/^\/api\/topics\/([^/]+)$/);
  if (method === "GET" && topicMatch) {
    const found = topicById(topicMatch[1]) || findCustomTopic(store, topicMatch[1]);
    if (!found) throw new HttpError(404, "Topic not found");
    return send(res, 200, { subject: { id: found.subject.id, name: found.subject.name }, topic: { ...safeTopic(found.topic), practice: found.topic.practice.map(q=>({...publicQuestion(q),answer:q.answer,explanation:q.explanation})) } });
  }
  const lessonMatch = pathname.match(/^\/api\/topics\/([^/]+)\/lesson$/);
  if (method === "POST" && lessonMatch) {
    const found = topicById(lessonMatch[1]) || findCustomTopic(store, lessonMatch[1]);
    if (!found) throw new HttpError(404, "Topic not found");
    const learnerLevel = typeof body.learnerLevel === "string" ? body.learnerLevel.slice(0, 100) : "beginner";
    const lesson = await generate(`You are Neura, a patient CSE mentor. Teach ${found.topic.title} within the subject ${found.subject.name}. Learner level: ${learnerLevel}. Course goals: ${found.topic.objectives.join("; ")}. Write a self-contained, accurate lesson with clear sections: intuition, core concepts, worked example, common misconceptions, summary. Use a small code example only if useful and identify its language. Do not claim to quote books. Keep it focused, about 700-1000 words.`);
    return send(res, 200, { topicId: found.topic.id, lesson, resources: linkedResources(found.topic.resources) });
  }
  const practiceMatch = pathname.match(/^\/api\/topics\/([^/]+)\/practice$/);
  if (method === "POST" && practiceMatch) {
    const found = topicById(practiceMatch[1]) || findCustomTopic(store, practiceMatch[1]);
    if (!found) throw new HttpError(404, "Topic not found");
    const count = Math.min(10, Math.max(1, Number(body.count) || 5));
    const level = typeof body.difficulty === "string" ? body.difficulty.slice(0, 30) : "mixed";
    // Combine the current topic with review questions from the same syllabus.
    const review=found.subject.topics.filter(t=>t.id!==found.topic.id).flatMap(t=>t.practice);
    for(let i=review.length-1;i>0;i--){const j=randomInt(i+1);[review[i],review[j]]=[review[j],review[i]];}
    let questions=[...found.topic.practice,...review].slice(0,count);
    if(!questions.length){
    const generated = await generate(`Create ${count} distinct multiple-choice practice questions on ${found.topic.title} (${found.subject.name}) at ${level} difficulty. Test understanding, not trivia. Return JSON only: {"questions":[{"prompt":"string","options":["A","B","C","D"],"answer":0,"explanation":"string","difficulty":"beginner|intermediate|advanced"}]}. Answer is a zero-based option index. No other keys.`, { json: true, temperature: 0.55 });
    questions = normalizeQuestions(generated.questions, count);
    }
    const assessment = { id: randomUUID(), type: "practice", subjectId: found.subject.id, topicId: found.topic.id, title: `${found.topic.title} practice`, questions, createdAt: new Date().toISOString() };
    store.assessments.push(assessment); await persist();
    return send(res, 201, { assessment: cleanAssessment(assessment) });
  }

  if (method === "POST" && pathname === "/api/doubts") {
    const questionText = requiredString(body.question, "question", 5000);
    const context = typeof body.context === "string" ? body.context.slice(0, 6000) : "";
    const found = body.topicId ? (topicById(String(body.topicId)) || findCustomTopic(store, String(body.topicId))) : null;
    const subject = found?.subject.name || (body.subject ? String(body.subject).slice(0, 120) : "computer science");
    const topic = found?.topic.title || (body.topic ? String(body.topic).slice(0, 160) : "");
    const answer = await generate(`You are Neura, a careful and encouraging computer science mentor. Answer the learner's doubt${topic ? ` about ${topic}` : ""} in ${subject}. Explain the intuition first, then steps or an example where helpful. Correct misconceptions gently. If the question has ambiguity, state your assumption. Do not invent citations. Learner context: ${context || "none"}\n\nLearner question: ${questionText}`);
    return send(res, 200, { answer, topicId: found?.topic.id || null, subject: found?.subject.name || subject });
  }

  if (method === "POST" && pathname === "/api/assessments/final") {
    const subjectId = requiredString(body.subjectId, "subjectId", 160);
    const subject = allSubjects.find((s) => s.id === subjectId || s.slug === subjectId);
    if (!subject) throw new HttpError(404, "Subject not found");
    const count = Math.min(30, Math.max(5, Number(body.count) || 15));
    const questions = await generate(`Create a comprehensive final exam for the course ${subject.name}. Cover all these topics evenly: ${subject.topics.map((t) => t.title).join(", ")}. Create exactly ${count} multiple-choice questions, mixed difficulty. Return JSON only: {"questions":[{"prompt":"string","options":["A","B","C","D"],"answer":0,"explanation":"string","difficulty":"beginner|intermediate|advanced"}]}. Answers are zero-based indices. Avoid duplicate questions. No other keys.`, { json: true, temperature: 0.45 });
    const normalized = normalizeQuestions(questions.questions, count);
    const assessment = { id: randomUUID(), type: "final", subjectId: subject.id, topicId: null, title: `${subject.name} final assessment`, questions: normalized, createdAt: new Date().toISOString() };
    store.assessments.push(assessment); await persist();
    return send(res, 201, { assessment: cleanAssessment(assessment), passingScore: 70 });
  }
  const assessmentMatch = pathname.match(/^\/api\/assessments\/([^/]+)$/);
  if (method === "GET" && assessmentMatch) {
    const assessment = store.assessments.find((item) => item.id === assessmentMatch[1]);
    if (!assessment) throw new HttpError(404, "Assessment not found");
    return send(res, 200, { assessment: cleanAssessment(assessment) });
  }
  const submitMatch = pathname.match(/^\/api\/assessments\/([^/]+)\/submit$/);
  if (method === "POST" && submitMatch) {
    const assessment = store.assessments.find((item) => item.id === submitMatch[1]);
    if (!assessment) throw new HttpError(404, "Assessment not found");
    if (!Array.isArray(body.answers) || body.answers.length !== assessment.questions.length) throw new HttpError(400, `answers must contain ${assessment.questions.length} items`);
    const details = assessment.questions.map((item, index) => ({ question: item.prompt, selected: Number.isInteger(body.answers[index]) ? body.answers[index] : null, correctAnswer: item.answer, isCorrect: body.answers[index] === item.answer, explanation: item.explanation }));
    const correct = details.filter((item) => item.isCorrect).length;
    const score = Math.round((correct / assessment.questions.length) * 100);
    const result = { assessmentId: assessment.id, score, correct, total: assessment.questions.length, passed: assessment.type !== "final" || score >= 70, details, submittedAt: new Date().toISOString() };
    store.assessmentResults ||= []; store.assessmentResults.push(result);
    const user = body.userId && userFor(String(body.userId));
    if (user) {
      // A practice score must never undo an explicit topic completion.
      const entry = progressEntry(store, user.id, assessment.subjectId, assessment.topicId);
      const passedFinal = assessment.type === "final" && result.passed;
      if (passedFinal || !entry.status || entry.status === "not_started") {
        entry.status = passedFinal ? "completed" : "in_progress";
      }
      entry.score = score;
      entry.updatedAt = result.submittedAt;
    }
    await persist();
    return send(res, 200, { result });
  }

  if (method === "POST" && pathname === "/api/users") {
    const name = requiredString(body.name || body.username, "name", 80);
    const user = { id: randomUUID(), name, preferredLanguage: typeof body.preferredLanguage === "string" ? body.preferredLanguage.slice(0, 40) : "Python", createdAt: new Date().toISOString() };
    store.users.push(user); await persist(); return send(res, 201, { user });
  }
  const progressMatch = pathname.match(/^\/api\/users\/([^/]+)\/progress$/);
  if(progressMatch) auth.guard(req,progressMatch[1]);
  if (method === "GET" && progressMatch) {
    const user = userFor(progressMatch[1]); if (!user) throw new HttpError(404, "User not found");
    return send(res, 200, { userId: user.id, progress: store.progress.filter((item) => item.userId === user.id) });
  }
  if (method === "PUT" && progressMatch) {
    const user = userFor(progressMatch[1]); if (!user) throw new HttpError(404, "User not found");
    const subject = allSubjects.find((s) => s.id === body.subjectId); if (!subject) throw new HttpError(404, "Subject not found");
    const topic = subject.topics.find((item) => item.id === body.topicId); if (!topic) throw new HttpError(404, "Topic not found");
    if (!["not_started", "in_progress", "completed", "weak"].includes(body.status)) throw new HttpError(400, "status must be not_started, in_progress, completed, or weak");
    const entry = progressEntry(store, user.id, subject.id, topic.id);
    if (entry.status === body.status) return send(res, 200, { progress: entry });
    Object.assign(entry, { status: body.status, updatedAt: new Date().toISOString() }); await persist(); return send(res, 200, { progress: entry });
  }

  if (method === "POST" && pathname === "/api/conversations") {
    const userId = requiredString(body.userId, "userId", 100); if (!userFor(userId)) throw new HttpError(404, "User not found");
    const conversation = { id: randomUUID(), userId, title: typeof body.title === "string" ? body.title.slice(0, 120) : "New conversation", createdAt: new Date().toISOString() };
    store.conversations.push(conversation); await persist(); return send(res, 201, { conversation });
  }
  const messagesMatch = pathname.match(/^\/api\/conversations\/([^/]+)\/messages$/);
  if (method === "POST" && messagesMatch) {
    const conversation = store.conversations.find((item) => item.id === messagesMatch[1]); if (!conversation) throw new HttpError(404, "Conversation not found");
    auth.guard(req,conversation.userId);
    const message = requiredString(body.message, "message", 5000);
    const history = store.messages.filter((item) => item.conversationId === conversation.id).slice(-12);
    const subject = body.subject ? String(body.subject).slice(0, 100) : "computer science";
    const answer = await generate(`You are Neura, an encouraging computer science mentor. Answer the learner clearly, adapt to their level, and use examples where useful. Subject context: ${subject}. Conversation so far:\n${history.map((m) => `${m.role}: ${m.content}`).join("\n")}\nuser: ${message}`);
    const userMessage = { id: randomUUID(), conversationId: conversation.id, role: "user", content: message, createdAt: new Date().toISOString() };
    const assistantMessage = { id: randomUUID(), conversationId: conversation.id, role: "assistant", content: answer, createdAt: new Date().toISOString() };
    store.messages.push(userMessage, assistantMessage); await persist(); return send(res, 200, { messages: [userMessage, assistantMessage] });
  }
  throw new HttpError(404, "Route not found");
}

function progressEntry(store, userId, subjectId, topicId) {
  const matches = store.progress.filter(item =>
    item.userId === userId && item.subjectId === subjectId && item.topicId === topicId);
  // Older practice submissions created extra rows for the same topic.
  if (matches.length) return matches.find(item => item.status === "completed") || matches[0];
  const entry = { id: randomUUID(), userId, subjectId, topicId };
  store.progress.push(entry);
  return entry;
}

function findCustomTopic(store, id) {
  for (const subject of store.customSubjects || []) {
    const topic = subject.topics.find((item) => item.id === id);
    if (topic) return { subject, topic };
  }
  return null;
}

function normalizeQuestions(items, count) {
  if (!Array.isArray(items) || !items.length) throw new HttpError(502, "AI did not return any questions");
  return items.slice(0, count).map((item) => {
    if (typeof item.prompt !== "string" || !Array.isArray(item.options) || item.options.length < 2 || !Number.isInteger(item.answer) || item.answer < 0 || item.answer >= item.options.length) throw new HttpError(502, "AI returned a malformed question. Please retry.");
    return { prompt: item.prompt.slice(0, 1200), options: item.options.slice(0, 6).map((o) => String(o).slice(0, 500)), answer: item.answer, explanation: String(item.explanation || "").slice(0, 1200), difficulty: ["beginner", "intermediate", "advanced"].includes(item.difficulty) ? item.difficulty : "intermediate" };
  });
}

export async function handleRequest(req, res, openStore) {
  const origin = req.headers.origin;
  if (origin && (corsOrigins.includes("*") || corsOrigins.includes(origin))) {
    res.setHeader("Access-Control-Allow-Origin", corsOrigins.includes("*") ? "*" : origin);
    res.setHeader("Vary", "Origin");
    if(corsOrigins.includes(origin)) {res.setHeader("Access-Control-Allow-Origin",origin);res.setHeader("Access-Control-Allow-Credentials","true");}
  }
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  if (req.method === "OPTIONS") { res.writeHead(204); return res.end(); }
  try {
    const body = ["POST", "PUT", "PATCH"].includes(req.method) ? await readBody(req) : {};
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      throw new HttpError(400, "Request body must be a JSON object");
    }
    // Reuse generated questions within this request if only the save conflicted.
    const generations = new Map();
    const generate = (prompt, options) => {
      const key = JSON.stringify([prompt, options]);
      if (!generations.has(key)) generations.set(key, requestGeneration(prompt, options));
      return generations.get(key);
    };
    for (let attempt = 0; ; attempt++) {
      const state = openStore ? await openStore(emptyStore, HttpError) : {store, persist};
      try {
        // Recheck permissions and apply the action to fresh data on every retry.
        return await route(req, res, state, body, generate, attempt > 0);
      } catch (error) {
        if (!(error instanceof StoreConflictError) || res.headersSent) throw error;
        if (attempt >= 4) throw new HttpError(409, "Several changes arrived together. Your update was not saved. Please try again.");
        await delay(randomInt(25, 80 * 2 ** attempt));
      }
    }
  }
  catch (error) {
    const status = error instanceof HttpError ? error.status : 500;
    if (status === 500) console.error("Request failed:", error);
    if (!res.headersSent) send(res, status, { error: error instanceof HttpError ? error.message : "Internal server error" });
  }
}

if (!process.env.VERCEL) {
  await initStore();
  const server = http.createServer(handleRequest);
  server.listen(PORT, HOST, () => console.log(`Neura API listening at http://${HOST}:${PORT}`));
  process.on("SIGINT", () => server.close(() => process.exit(0)));
  process.on("SIGTERM", () => server.close(() => process.exit(0)));
}
