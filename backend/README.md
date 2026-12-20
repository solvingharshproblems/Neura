# Neura Node.js backend

This is a dependency-free Node.js API for Neura. It lives beside the existing Python prototype and does not replace it. Node.js 20 or later is required.

The built-in catalog includes Data Structures & Algorithms, Operating Systems, Database Management Systems (DBMS), Computer Networks, Computer Organization & Architecture, Object-Oriented Programming (OOP), and Software Engineering. Each course has an ordered topic outline, learning objectives, free book/course/video links, and starter practice questions. Lessons and generated assessments are created by Gemini on request.

## Start

```sh
cd backend
cp .env.example .env
# Add a Gemini API key to .env to enable generated lessons, courses, quizzes, exams, and chat.
npm start
```

The API listens on port 3001 by default. Data is saved to `backend/data/neura.json`; set `DATA_FILE` to change it. Set `CORS_ORIGIN` to a comma-separated list of frontend origins. The example allows Vite at `http://localhost:5173`.

## Main endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Health and AI configuration status |
| GET | `/api/subjects` | Browse the included CS catalog; supports `?q=` |
| GET | `/api/subjects/:id` | Get a subject and its ordered topics |
| POST | `/api/subjects` | Generate and save a custom subject outline |
| GET | `/api/topics/:id` | Read topic objectives, links, and starter practice questions |
| POST | `/api/topics/:id/lesson` | Generate a full AI lesson |
| POST | `/api/topics/:id/practice` | Generate a topic practice assessment |
| POST | `/api/doubts` | Ask a topic-aware question |
| POST | `/api/assessments/final` | Generate a subject final assessment |
| GET | `/api/assessments/:id` | Retrieve an assessment without answers |
| POST | `/api/assessments/:id/submit` | Score answers and return explanations |
| POST | `/api/users` | Create a learner profile |
| GET/PUT | `/api/users/:id/progress` | Read or update topic progress |
| POST | `/api/conversations` | Create a mentor conversation |
| POST | `/api/conversations/:id/messages` | Continue an AI mentor conversation |

Assessment answers are omitted until submission. Use the `answer` indexes returned in `result.details` only after the learner submits.

## Examples

```sh
curl http://localhost:3001/api/subjects
curl http://localhost:3001/api/topics/complexity
curl -X POST http://localhost:3001/api/doubts \
  -H 'Content-Type: application/json' \
  -d '{"topicId":"complexity","question":"How do I analyze nested loops?"}'
```

The JSON file store is intended for local development and a single API process. For multi-instance production use, replace it with a transactional database and add authentication/authorization before exposing learner data publicly. AI routes require `GEMINI_API_KEY`; without it, catalog and progress routes remain available and AI routes return HTTP 503 with setup instructions.
