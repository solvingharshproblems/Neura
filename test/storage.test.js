import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { test } from "node:test";
import { BlobPreconditionFailedError } from "@vercel/blob";
import { subjects } from "../backend/src/catalog.js";

process.env.VERCEL = "1";
process.env.GEMINI_API_KEY = "test-only";
const { createHandler } = await import("../api/index.js");

// Simulate compressed HTTP responses and conditional writes without cloud access.
function storage() {
  return {
    data: null,
    version: 0,
    writes: 0,
    async get(path, options) {
      assert.equal(path, "neura.json");
      assert.equal(options.access, "private");
      assert.equal(options.useCache, false);
      if (!this.data) return null;
      const text = JSON.stringify(this.data);
      const weak = text.length > 1024 && options.headers?.["accept-encoding"] !== "identity";
      return { stream: new Response(text).body, blob: { etag: (weak ? "W/" : "") + this.version } };
    },
    async put(path, text, options) {
      this.writes++;
      await this.beforePut?.();
      if (this.data) {
        if (!options.ifMatch && options.allowOverwrite === false) throw Error("Blob already exists");
        if (options.ifMatch !== String(this.version)) throw new BlobPreconditionFailedError();
      } else {
        assert.equal(options.allowOverwrite, false);
      }
      this.data = JSON.parse(text);
      this.version++;
    },
  };
}

async function setup(t, blob = storage()) {
  const server = createServer(createHandler(blob)).listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const base = "http://127.0.0.1:" + server.address().port + "/api";
  const client = fetch;
  let cookie = "";
  async function request(url, method = "GET", body, status = 200) {
    const response = await client(base + url, {
      method, headers: { "Content-Type": "application/json", cookie },
      body: JSON.stringify(body),
    });
    const data = await response.json();
    assert.equal(response.status, status, method + " " + url + " " + (data.error || ""));
    const next = response.headers.get("set-cookie");
    if (next) cookie = next.split(";")[0];
    return data;
  }
  return { blob, request };
}

const signup = { name: "Test learner", email: "student@example.com", password: "example-password" };
const completion = (subjectId, topicId) => ({ subjectId, topicId, status: "completed" });

test("complete, generate, retrieve, grade and reload every core topic with a signed-in learner", async t => {
  const { request, blob } = await setup(t);
  const { user } = await request("/auth/signup", "POST", signup);
  const path = "/users/" + user.id + "/progress";
  let count = 0;
  for (const subject of subjects) {
    for (const topic of subject.topics) {
      const done = completion(subject.id, topic.id);
      await request(path, "PUT", done);
      const { assessment } = await request("/topics/" + topic.id + "/practice", "POST", {count:5}, 201);
      assert.equal(assessment.topicId, topic.id);
      assert.ok(assessment.questions.length > 0);
      assert.ok(assessment.questions.every(q => !("answer" in q)));
      const paper = "/assessments/" + assessment.id;
      assert.deepEqual((await request(paper)).assessment, assessment);
      const answers = assessment.questions.map(() => 0);
      const { result } = await request(paper + "/submit", "POST", { userId: user.id, answers });
      assert.equal(result.total, answers.length);
      const { progress } = await request(path);
      assert.equal(progress.length, ++count);
      assert.equal(progress.find(p => p.topicId === topic.id).status, "completed");
      const version = blob.version;
      await request(path, "PUT", done);
      assert.equal(blob.version, version);
    }
  }
  assert.equal(count, 33);
  await request("/auth/logout", "POST", {});
  await request(path, "GET", undefined, 403);
  await request("/auth/login", "POST", signup);
  assert.equal((await request(path)).progress.length, count);
  await request("/auth/signup", "POST", signup, 409);
  await request(path, "PUT", completion("os", "linked-lists"), 404);
  await request(path, "PUT", null, 400);
});

test("a concurrent first save and overlapping practice and progress writes all survive", async t => {
  const { request, blob } = await setup(t);
  // Hold both writes until they have read the same version.
  function overlap() {
    const gate = Promise.withResolvers();
    let waiting = 0;
    blob.beforePut = async () => {
      if (++waiting === 2) {
        blob.beforePut = null;
        gate.resolve();
      }
      await gate.promise;
    };
  }
  overlap();
  const [first] = await Promise.all(["A", "B"].map(name => request("/users", "POST", { name }, 201)));
  assert.equal(blob.data.users.length, 2);
  const path = "/users/" + first.user.id + "/progress";
  overlap();
  await Promise.all([
    request(path, "PUT", completion("dsa", "linked-lists")),
    request("/topics/linked-lists/practice", "POST", {}, 201),
  ]);
  assert.equal((await request(path)).progress.length, 1);
  assert.equal(blob.data.assessments.length, 1);
  assert.equal(blob.writes, 6);
});

test("a session revoked during a conflict cannot save on retry", async t => {
  const { request, blob } = await setup(t);
  const { user } = await request("/auth/signup", "POST", signup);
  blob.beforePut = () => { blob.data.sessions = []; blob.version++; };
  await request("/users/" + user.id + "/progress", "PUT", completion("dsa", "linked-lists"), 403);
  assert.equal(blob.data.progress.length, 0);
});

test("conflict retry reuses generated questions and preserves a concurrent update", async t => {
  const { request, blob } = await setup(t);
  await request("/users", "POST", { name: "Student" }, 201);
  const model = t.mock.method(globalThis, "fetch", async () => {
    const questions = [{prompt:"Example", options:["one","two"], answer:0}];
    return Response.json({candidates:[{content:{parts:[{text:JSON.stringify({questions})}]}}]});
  });
  blob.beforePut = () => {
    blob.beforePut = null;
    blob.data.users.push({id:"second"});
    blob.version++;
  };
  await request("/assessments/final", "POST", {subjectId:"dsa"}, 201);
  assert.equal(model.mock.callCount(), 1);
  assert.equal(blob.data.users.length, 2);
  assert.equal(blob.data.assessments.length, 1);
});

test("persistent conflicts are bounded, missing or weak tags never overwrite data", async t => {
  const { request, blob } = await setup(t);
  await request("/users", "POST", { name: "Existing" }, 201);
  blob.beforePut = () => { blob.version++; };
  await request("/topics/linked-lists/practice", "POST", {}, 409);
  assert.equal(blob.writes, 6);
  for (const etag of ["", 'W/"weak"']) {
    blob.get = async () => ({stream:Response.json(blob.data).body, blob:{etag}});
    await request("/topics/linked-lists/practice", "POST", {}, 503);
  }
  assert.equal(blob.writes, 6);
  assert.equal(blob.data.assessments.length, 0);
});
