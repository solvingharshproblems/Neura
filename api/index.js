import { BlobPreconditionFailedError, get, put } from "@vercel/blob";
import { handleRequest } from "../backend/src/server.js";

const file = "neura.json";

// Each invocation edits its own snapshot. Reject stale writes across instances.
async function openStore(emptyStore, HttpError) {
  const current = await get(file, { access: "private", useCache: false });
  const store = current ? await new Response(current.stream).json() : emptyStore();
  async function persist() {
    try {
      await put(file, JSON.stringify(store), {
        access: "private",
        contentType: "application/json",
        addRandomSuffix: false,
        ifMatch: current?.blob.etag,
      });
    } catch (error) {
      if (error instanceof BlobPreconditionFailedError || (!current && /already exists/i.test(error.message))) {
        throw new HttpError(409, "Another update just finished. Please retry.");
      }
      throw error;
    }
  }
  return { store, persist };
}

export default function handler(req, res) {
  return handleRequest(req, res, openStore);
}
