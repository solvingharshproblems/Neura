// Start the sibling API with its own private configuration.
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const envFile = fileURLToPath(new URL("../../backend/.env", import.meta.url));
if (existsSync(envFile)) process.loadEnvFile(envFile);
process.env.HOST = "127.0.0.1";
await import("../../backend/src/server.js");
