import test from "node:test";
import assert from "node:assert/strict";
import { contractRequest } from "./contract_service.ts";

test("a contract requires a player asset, live event, and moderation queue", () => {
  const result = contractRequest.safeParse({ playerId: "p-7", assetIds: ["skin-2"], eventId: "event-9", moderationQueue: "queue-1", pdf: "JVBERi0x", certPem: "cert", keyPem: "key" });
  assert.equal(result.success, true);
  const missingQueue = contractRequest.safeParse({ playerId: "p-7", assetIds: ["skin-2"], eventId: "event-9", pdf: "JVBERi0x", certPem: "cert", keyPem: "key" });
  assert.equal(missingQueue.success, false);
});
