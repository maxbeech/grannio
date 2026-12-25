/**
 * No vitest here, so the shared browser-noise rules (lib/sentry-client-noise.ts,
 * generated from ProductFactory/_services, where the full contract lives) are
 * checked for the cases this product raised, and that the browser init uses them.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isClientNoiseEvent } from "../lib/sentry-client-noise.ts";

const value = "Non-Error promise rejection captured with value: Object Not Found Matching Id:1, MethodName:update, ParamCount:4";
assert.equal(isClientNoiseEvent({ exception: { values: [{ value }] } }, { translated: false }), true, value);
assert.equal(isClientNoiseEvent({ message: "Object not found" }, { translated: false }), false);

assert.match(
  readFileSync(new URL("../instrumentation-client.ts", import.meta.url), "utf8"),
  /beforeSend: dropClientNoise\(shared\.beforeSend\)/,
  "the browser init must drop client noise",
);
console.log("sentry-client-noise-wiring: ok");
