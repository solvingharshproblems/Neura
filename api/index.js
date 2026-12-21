import { BlobPreconditionFailedError, get, put } from "@vercel/blob";
import { handleRequest, StoreConflictError } from "../backend/src/server.js";

const file = "neura.json";

export function createHandler(blob) {
  async function openStore(emptyStore, HttpError) {
    let current, store;
    try {
      // Compression can turn the version into a weak HTTP ETag. Request the
      // original bytes so ifMatch uses the strong tag of this exact snapshot.
      current = await blob.get(file, {
        access: "private",
        useCache: false,
        headers: { "accept-encoding": "identity" },
      });
      store = current ? await new Response(current.stream).json() : emptyStore();
    } catch (error) {
      console.error("Storage read failed", error.name);
      throw new HttpError(503, "Couldn’t load your workspace. Please try again.");
    }

    async function persist() {
      const etag = current?.blob?.etag;
      if (current && (!etag || etag.startsWith("W/"))) {
        console.error("Storage returned no strong version tag");
        throw new HttpError(503, "Couldn’t verify the saved version. Refresh and try again.");
      }
      try {
        await blob.put(file, JSON.stringify(store), {
          access: "private",
          contentType: "application/json",
          addRandomSuffix: false,
          ...(current ? { ifMatch: etag } : { allowOverwrite: false }),
        });
      } catch (error) {
        if (error instanceof BlobPreconditionFailedError || (!current && /already exists/i.test(error.message))) {
          throw new StoreConflictError();
        }
        console.error("Storage write failed", error.name);
        throw new HttpError(503, "Couldn’t confirm the save. Refresh to check your progress.");
      }
    }
    return { store, persist };
  }

  return (req, res) => handleRequest(req, res, openStore);
}

export default createHandler({ get, put });
