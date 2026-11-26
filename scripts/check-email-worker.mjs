import assert from "node:assert/strict";
import { classifyProviderStatus } from "../lib/email-worker-policy.ts";

assert.equal(classifyProviderStatus(200), "sent");
assert.equal(classifyProviderStatus(429), "retryable");
assert.equal(classifyProviderStatus(503), "retryable");
assert.equal(classifyProviderStatus(400), "permanent");
assert.equal(classifyProviderStatus(404), "permanent");
console.log("Email worker provider classification checks passed.");
