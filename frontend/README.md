# Neura frontend

This React application uses JavaScript and JSX. Use Node.js 22.12+ or 24. From this directory run `npm ci`, then `npm run api` in one terminal and `npm run dev` in another. Open the URL printed by Vite. The API defaults to port 3001. If your Neura API is already running there with a working model, just start Vite.

The API launcher loads the sibling backend's existing private configuration. The backend selects gemini-3.8-flash when the configured model is missing or is the retired gemini-2.0-flash. Other explicit model selections take precedence. If the primary model is unavailable, the backend retries once with GEMINI_FALLBACK_MODEL (default gemini-flash-lite-latest). Set that variable to an empty value to disable the fallback. The API needs a valid backend GEMINI_API_KEY with access to the configured model.

Vite proxies /api to http://127.0.0.1:3001 for development and local preview. For a static deployment, serve the API behind /api on the same origin or set VITE_API_BASE_URL before building and allow the frontend origin in the backend's CORS_ORIGIN. Run `npm run build` and serve dist. Never place provider credentials in VITE_ variables.

Learner profiles are remembered on this browser. Topic completion and grading go through the Node API. Lesson text and quiz drafts persist in browser storage. The final-test lock is enforced by the interface. The optional .figma/make scripts are for use inside Figma Make.

## Accounts and navigation

Email accounts work locally. The API stores salted password hashes and uses an HTTP-only session cookie. Use the same host for the frontend and API in production (proxy /api), enable HTTPS and set NODE_ENV=production. Configure static hosting to serve index.html for application routes such as /dashboard, /library, /progress, /login and /mentor/:topicId.

For social login, enable Google and GitHub in your Supabase project's Auth provider settings and supply each provider's credentials there. Register the Supabase callback URL with each provider. Add your frontend login URL (locally http://127.0.0.1:5173/login) to the Supabase redirect allowlist. Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY on the backend and the matching VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY on the frontend. Set VITE_SOCIAL_PROVIDERS=google,github for the enabled providers and restart both services. Only the publishable key belongs in the frontend. The backend verifies the returned identity before issuing a Neura session. Local password accounts and social identities are separate accounts.
