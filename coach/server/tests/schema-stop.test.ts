// Opus 5.6 can answer 200 with stop_reason "schema_enforcement_failed": never parsed, sent once more.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { analyzeMeal, json } from "../lib/ai.ts";
import { HttpError } from "../lib/errors.ts";

const MEAL = { is_food: true, name: "Chicken", protein_g: 50, fiber_g: 3, calories: 350, tip: "Nice protein.", gentle: true, gentle_note: "",
  protein_low: 45, protein_high: 60, confidence: "high", question: "" };
let stops: string[] = [], calls = 0;
const srv = createServer((req, res) => {
  req.resume().on("end", () => {
    const stop = stops[calls++] ?? "end_turn";
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify({ id: "msg_1", type: "message", role: "assistant", model: "claude-opus-5-6", stop_sequence: null, stop_reason: stop,
      usage: { input_tokens: 10, output_tokens: 10 },
      content: [{ type: "text", text: stop === "end_turn" ? JSON.stringify(MEAL) : '{"is_food": tr' }] }));
  });
});
await new Promise<void>((r) => srv.listen(0, "127.0.0.1", r));
process.env.SATELY_EVAL_LOCAL = "1";
process.env.ANTHROPIC_API_KEY = "test";
process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${(srv.address() as AddressInfo).port}`;
after(() => { srv.closeAllConnections(); srv.close(); });

test("an answer that broke the schema is sent once more", async () => {
  stops = ["schema_enforcement_failed"]; calls = 0;
  const r = await analyzeMeal({ text: "grilled chicken" }, undefined, "claude-opus-5-6");
  assert.equal(calls, 2);
  assert.equal(r.protein_g, 50);
});

test("two broken answers give the short-break message, not a crash", async () => {
  stops = ["schema_enforcement_failed", "schema_enforcement_failed"]; calls = 0;
  await assert.rejects(analyzeMeal({ text: "grilled chicken" }, undefined, "claude-opus-5-6"), (e: unknown) => e instanceof HttpError && e.status === 503);
  assert.equal(calls, 2);
});

test("complete-looking JSON is still refused when the schema failed", () => {
  assert.throws(() => json({ stop_reason: "schema_enforcement_failed", content: [{ type: "text", text: "{}" }] } as never), (e: unknown) => e instanceof HttpError && e.status === 503);
});
