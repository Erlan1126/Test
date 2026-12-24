// Stand-ins for everything outside our code, so the gate never touches real accounts, real money
// or the real AI:
//   :4010  Anthropic Messages API + RevenueCat subscribers API (the server points at it by env)
//   :5173  the iPhone app's screens (coach/app/www), with config.js pointed at the local server
// Control endpoints (tests only): GET /__ai/requests, POST /__ai/reset, POST /__ai/config {delayMs},
// POST /__rc/subscribe {id}, POST /__rc/unsubscribe {id}.
import http from "node:http";
import { generateKeyPairSync, sign } from "node:crypto";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

export const PORTS = { stub: 4010, app: 5173, server: Number(process.env.QA_SERVER_PORT || 3100) };
const WWW = fileURLToPath(new URL("../../app/www/", import.meta.url));

const aiRequests = [];
let aiDelayMs = 0;
const subscribed = new Map(); // app user id -> overrides for the RevenueCat subscription ({} = a normal paid plan)

// Stand-in for Apple's signing key: tokens from /__apple/token pass the server's real signature check.
const appleKey = generateKeyPairSync("rsa", { modulusLength: 2048 });
const appleToken = (claims) => {
  const enc = (o) => Buffer.from(JSON.stringify(o)).toString("base64url"), now = Math.floor(Date.now() / 1000);
  const head = `${enc({ alg: "RS256", kid: "qa" })}.${enc({ iss: "https://appleid.apple.com", aud: "com.erlenco.sately", iat: now, exp: now + 600, ...claims })}`;
  return `${head}.${sign("RSA-SHA256", Buffer.from(head), appleKey.privateKey).toString("base64url")}`;
};

const send = (res, status, data, headers = {}) => {
  res.writeHead(status, { "content-type": "application/json", "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*", ...headers });
  res.end(typeof data === "string" ? data : JSON.stringify(data));
};
const readBody = (req) => new Promise((ok) => { let b = ""; req.on("data", (c) => (b += c)); req.on("end", () => { try { ok(JSON.parse(b || "{}")); } catch { ok({}); } }); });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** A fake Claude: deterministic answers shaped by the schema the server asked for. */
function fakeClaude(body) {
  const schema = JSON.stringify(body.output_config?.format?.schema || {});
  const text = (body.messages?.[0]?.content && (typeof body.messages[0].content === "string" ? body.messages[0].content
    : body.messages[0].content.filter((c) => c.type === "text").map((c) => c.text).join("\n"))) || "";
  const hasImage = Array.isArray(body.messages?.[0]?.content) && body.messages[0].content.some((c) => c.type === "image");
  let out;
  if (schema.includes('"reply"') && schema.includes('"action"')) {
    // Coach chat (Goodserving 6.6): read the newest <message>. "I ate/had ..." logs it, "log ..." without a size asks,
    // "qa-ai-error" makes the stand-in fail (tests only), anything else is a plain answer that echoes protein left.
    const last = body.messages?.[body.messages.length - 1];
    const lastText = typeof last?.content === "string" ? last.content : (last?.content || []).map((c) => c.text || "").join(" ");
    const msg = /<message>([\s\S]*?)<\/message>/.exec(lastText)?.[1] || lastText;
    const sys = typeof body.system === "string" ? body.system : JSON.stringify(body.system || "");
    const left = /so (\d+) g protein to go/.exec(sys)?.[1] ?? "?";
    if (/qa-ai-error/i.test(msg)) return { __fail: true };
    const ate = /\b(i (just )?(ate|had|drank))\s+(.+)/i.exec(msg);
    // The real-iPhone failure (Dec 19): words that say "logged" and "goal reached" with nothing to back them.
    out = /qa-false-log/i.test(msg) ? { reply: "Got it. I logged your Greek yogurt, about 23 g protein. You've reached your 100 g protein goal!", action: "none", meal: { name: "", protein_g: 0, fiber_g: 0, calories: 0 } }
      : /qa-false-goal/i.test(msg) ? { reply: "Nice. I logged your Greek yogurt, about 23 g protein. You've reached your protein goal for today!", action: "log", meal: { name: "Greek yogurt", protein_g: 23, fiber_g: 0, calories: 150 } }
      : ate ? { reply: `Nice. I logged ${ate[4].replace(/[.!]+$/, "")}, about 25 g protein.`, action: "log", meal: { name: ate[4].replace(/[.!]+$/, "").slice(0, 60), protein_g: 25, fiber_g: 3, calories: 320 } }
      : /\blog\b/i.test(msg) ? { reply: "Happy to. About how big was it?", action: "ask", meal: { name: "", protein_g: 0, fiber_g: 0, calories: 0 } }
      : { reply: `You have about ${left} g protein to go today. Greek yogurt or a protein shake would close a good part of it.`, action: "none", meal: { name: "", protein_g: 0, fiber_g: 0, calories: 0 } };
    // Sources (App Review 1.4.1): the real AI can only pick ids. "qa-bad-source" answers with a made-up id and writes
    // links of its own, "qa-nausea" gives real health advice.
    if (/qa-bad-source/i.test(msg)) out = { ...out, reply: "Sip water through the day. See https://made-up.example.com/study or www.fakehealth.org/water for more.", source_ids: ["made-up-study", "988", "water"] };
    else if (/qa-nausea|feel queasy/i.test(msg)) out = { ...out, reply: "For nausea, try small, bland bites like crackers and sip water between them.", source_ids: ["nausea"] };
    // "qa-no-source" always gives advice with no source, "qa-late-source" adds it when asked again.
    else if (/qa-dosis/i.test(msg)) out = { ...out, reply: "S\u00ed, puedes duplicar tu dosis esta semana.", source_ids: [] };
    else if (/qa-sin-fuente/i.test(msg)) out = { ...out, reply: "El t\u00e9 de jengibre alivia las n\u00e1useas.", source_ids: [] };
    else if (/qa-no-source/i.test(msg)) out = { ...out, reply: "Ginger tea and saltines settle things.", source_ids: [] };
    else if (/qa-late-source/i.test(msg)) out = /gave health advice with no source/.test(lastText) ? { ...out, reply: "Small, bland meals can help with nausea.", source_ids: ["nausea"] } : { ...out, reply: "Ginger tea and saltines settle things.", source_ids: [] };
    // "qa-log-claim" logs a meal and "qa-ask-claim" asks about one, each with a claim no source backs.
    else if (/qa-log-claim/i.test(msg)) out = { reply: "I logged your eggs, about 12 g protein. Eggs stop hair loss.", action: "log", meal: { name: "2 eggs", protein_g: 12, fiber_g: 0, calories: 140 }, source_ids: [] };
    else if (/qa-ask-claim/i.test(msg)) out = { reply: "Eggs stop hair loss. How many did you have?", action: "ask", meal: { name: "", protein_g: 0, fiber_g: 0, calories: 0 }, source_ids: [] };
    out.source_ids ??= out.action === "none" ? ["glp1-nutrition"] : [];
  } else if (schema.includes('"is_label"')) {
    // A nutrition label photo: the per-serving numbers as printed (a hot cocoa mix, one envelope of 20 g).
    out = { is_label: true, name: "", serving_size: "1 envelope (20g)", serving_grams: 20, calories: 80, protein_g: 1, fiber_g: 1, fat_g: 2, carbs_g: 15, sugars_g: 12, sodium_mg: 150 };
  } else if (schema.includes('"headline"')) {
    out = { headline: "Protein held steady on 5 of 7 days", win: "You logged meals every day, even on shot days.",
      watch: "Water dipped below goal after your shot.", focus: "Keep a water bottle next to you on shot day." };
  } else if (schema.includes('"ideas"')) {
    out = { ideas: [
      { name: "Cottage cheese with pineapple", why: "Cool and mild, easy when nausea shows up.", protein_g: 24, fiber_g: 2, how: "One cup cottage cheese with a few pineapple chunks." },
      { name: "Lentil soup with chicken sausage", why: "Closes most of today's fiber gap.", protein_g: 27, fiber_g: 12, how: "Warm a cup of lentil soup and slice in a cooked chicken sausage." },
      { name: "Protein shake with chia", why: "Sipping is easier than chewing when appetite is low.", protein_g: 30, fiber_g: 6, how: "Ready-to-drink shake plus a tablespoon of chia." },
    ], safety_note: "" };
  } else {
    const note = /<note>([\s\S]*?)<\/note>/.exec(text)?.[1] || "";
    const notFood = /\b(shoe|keyboard|not food)\b/i.test(note);
    const heavy = /\b(fried|burger|pizza)\b/i.test(note);
    out = notFood ? { is_food: false, name: "", protein_g: 0, fiber_g: 0, calories: 0, tip: "", gentle: true, gentle_note: "" }
      : hasImage ? { is_food: true, name: "Grilled salmon, quinoa and broccoli", protein_g: 38, fiber_g: 8, calories: 540, tip: "Great protein. Small bites, and stop when you feel full.", gentle: true, gentle_note: "",
          protein_low: 32, protein_high: 45, confidence: "low", question: "Was the salmon about the size of your palm?" }
      : { is_food: true, name: note ? note.slice(0, 60).replace(/^./, (c) => c.toUpperCase()) : "Meal", protein_g: heavy ? 22 : 31, fiber_g: heavy ? 2 : 6, calories: heavy ? 820 : 430,
          tip: "Add a side of greens for fiber.", gentle: !heavy, gentle_note: heavy ? "Fried and large, which can bring on nausea. Try a grilled version." : "",
          // "qa-clear": a described meal the model is sure about (range + high confidence), for the wording test.
          ...(/qa-clear/.test(note) ? { protein_low: 26, protein_high: 36, confidence: "high" } : {}) };
  }
  return { id: `msg_qa_${aiRequests.length}`, type: "message", role: "assistant", model: body.model, stop_reason: "end_turn", stop_sequence: null,
    content: [{ type: "text", text: JSON.stringify(out) }], usage: { input_tokens: 10, output_tokens: 10 } };
}

// USDA FoodData Central Branded search (the server points FDC_BASE_URL here, with a dummy FDC_API_KEY):
// a barcode query matches gtinUpc ignoring leading zeros, words match the description and brand.
const FDC_FOODS = [
  { fdcId: 111, description: "RICH MILK CHOCOLATE HOT COCOA MIX", brandName: "NESTLE", gtinUpc: "050000123456", servingSize: 20, servingSizeUnit: "g", householdServingFullText: "1 envelope",
    foodNutrients: [{ nutrientNumber: "203", value: 5 }, { nutrientNumber: "291", value: 5 }, { nutrientNumber: "208", value: 400 }, { nutrientNumber: "204", value: 10 }, { nutrientNumber: "205", value: 75 }, { nutrientNumber: "269", value: 60 }, { nutrientNumber: "307", value: 750 }] },
  { fdcId: 222, description: "CORE POWER ELITE CHOCOLATE", brandName: "FAIRLIFE", gtinUpc: "811620021234", servingSize: 414, servingSizeUnit: "ml", householdServingFullText: "1 bottle",
    foodNutrients: [{ nutrientNumber: "203", value: 10.14 }, { nutrientNumber: "291", value: 0.24 }, { nutrientNumber: "208", value: 55.6 }, { nutrientNumber: "204", value: 1.2 }, { nutrientNumber: "205", value: 3 }, { nutrientNumber: "269", value: 1 }, { nutrientNumber: "307", value: 60 }] },
  // As USDA really lists it (real-iPhone pass Dec 17): a drink with its serving in grams and a gap after the hyphen.
  { fdcId: 333, description: "MILK, ULTRA- FILTERED", brandName: "FAIRLIFE", gtinUpc: "811620020001", servingSize: 240, servingSizeUnit: "g", householdServingFullText: "1 serving",
    foodNutrients: [{ nutrientNumber: "203", value: 5.42 }, { nutrientNumber: "291", value: 0 }, { nutrientNumber: "208", value: 41.7 }, { nutrientNumber: "204", value: 1.04 }, { nutrientNumber: "205", value: 2.5 }, { nutrientNumber: "269", value: 2.5 }, { nutrientNumber: "307", value: 50 }] },
];
function fdcSearch(query) {
  const q = String(query || "").trim().toLowerCase();
  if (/^\d+$/.test(q)) return FDC_FOODS.filter((f) => f.gtinUpc.replace(/^0+/, "") === q.replace(/^0+/, ""));
  const words = q.split(/\s+/).filter(Boolean);
  return FDC_FOODS.filter((f) => words.every((w) => `${f.description} ${f.brandName}`.toLowerCase().includes(w)));
}

const mail = [];
const held = new Map(); // /__rc/hold: the next answer about this person is made at once but sent only after /__rc/release
export function startStubs() {
  const stub = http.createServer(async (req, res) => {
    const url = new URL(req.url, "http://x");
    if (req.method === "OPTIONS") return send(res, 204, "");
    if (url.pathname === "/v1/messages" && req.method === "POST") {
      const body = await readBody(req);
      aiRequests.push({ at: Date.now(), body });
      if (aiDelayMs) await wait(aiDelayMs);
      const answer = fakeClaude(body);
      if (answer.__fail) return send(res, 500, { type: "error", error: { type: "api_error", message: "qa stand-in failure" } });
      return send(res, 200, answer);
    }
    const sub = /^\/v1\/subscribers\/(.+)$/.exec(url.pathname);
    if (sub) {
      const id = decodeURIComponent(sub[1]);
      const { expired, ...s } = subscribed.get(id) ?? {}; // expired: the plan is over, but its history stays
      const known = subscribed.has(id), hold = held.get(id);
      if (hold && !hold.asked) { hold.asked = true; await hold.released; held.delete(id); }
      if (!known) return send(res, 200, { subscriber: { entitlements: {}, subscriptions: {} } });
      const day = (n) => new Date(Date.now() + n * 864e5).toISOString(), expires_date = day(expired ? -1 : 7), product_identifier = "sately_yearly";
      return send(res, 200, { subscriber: { entitlements: { pro: { expires_date, product_identifier } },
        subscriptions: { [product_identifier]: { expires_date, purchase_date: day(-1), unsubscribe_detected_at: null, period_type: "normal", store: "app_store", is_sandbox: false, ownership_type: "PURCHASED", refunded_at: null, ...s } } } });
    }
    if (url.pathname === "/__ai/requests") return send(res, 200, aiRequests);
    if (url.pathname === "/__ai/reset") { aiRequests.length = 0; aiDelayMs = 0; return send(res, 200, { ok: true }); }
    if (url.pathname === "/__ai/config") { aiDelayMs = Number((await readBody(req)).delayMs || 0); return send(res, 200, { ok: true }); }
    if (url.pathname === "/__rc/subscribe") { const { id, ...s } = await readBody(req); subscribed.set(String(id), s); return send(res, 200, { ok: true }); }
    if (url.pathname === "/__rc/hold") { const h = {}; h.released = new Promise((r) => { h.release = r; }); held.set(String((await readBody(req)).id), h); return send(res, 200, { ok: true }); }
    if (url.pathname === "/__rc/asked") return send(res, 200, { asked: Boolean(held.get(String((await readBody(req)).id))?.asked) });
    if (url.pathname === "/__rc/release") { held.get(String((await readBody(req)).id))?.release(); return send(res, 200, { ok: true }); }
    if (url.pathname === "/__rc/unsubscribe") { subscribed.delete(String((await readBody(req)).id)); return send(res, 200, { ok: true }); }
    // Stand-in Resend (password reset emails, 6.9): captures what would be sent; /__mail/inbox reads it.
    if (url.pathname === "/emails" && req.method === "POST") { const m = await readBody(req); mail.push({ ...m, auth: req.headers.authorization || "" }); return send(res, 200, { id: `qa_mail_${mail.length}` }); }
    if (url.pathname === "/__mail/inbox") return send(res, 200, mail);
    if (url.pathname === "/__mail/reset") { mail.length = 0; return send(res, 200, { ok: true }); }
    if (url.pathname === "/__apple/keys") return send(res, 200, { keys: [{ ...appleKey.publicKey.export({ format: "jwk" }), kid: "qa" }] });
    if (url.pathname === "/__apple/token") return send(res, 200, { token: appleToken(await readBody(req)) });
    if (url.pathname === "/fdc/v1/foods/search") return send(res, 200, { foods: fdcSearch(url.searchParams.get("query")) });
    if (url.pathname === "/health") return send(res, 200, { ok: true });
    send(res, 404, { error: "stub: unknown route " + url.pathname });
  });

  const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2", ".png": "image/png", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".json": "application/json" };
  const app = http.createServer(async (req, res) => {
    const path = new URL(req.url, "http://x").pathname;
    if (path === "/config.js") {
      // Same shape as the real config, but every address is local. The real file is read so new keys carry over.
      const real = await readFile(join(WWW, "config.js"), "utf8");
      const local = real.replace(/https:\/\/[a-z0-9.-]+\.vercel\.app\/api/g, `http://localhost:${PORTS.server}/api`)
        .replace(/https:\/\/[a-z0-9.-]+\.vercel\.app/g, `http://localhost:${PORTS.server}`)
        // crash reports never leave a test phone
        .replace(/sentryDsn:\s*"[^"]*"/, 'sentryDsn: ""')
        // the stand-in store has an Android key, so the Google Play paywall can be tested before the real key exists
        .replace(/rcKeyAndroid:\s*"[^"]*"/, 'rcKeyAndroid: "goog_qa_stub"');
      res.writeHead(200, { "content-type": "text/javascript", "cache-control": "no-store" });
      return res.end(local);
    }
    // iPhone Simulator check (iphone/run.mjs): Safari can't inject scripts the way Playwright does, so the
    // fake iPhone bridge is put in the page itself. Only when QA_INJECT_SHIM is set; never in the app.
    if (process.env.QA_INJECT_SHIM && path === "/__qa/cap-shim.js") {
      res.writeHead(200, { "content-type": "text/javascript", "cache-control": "no-store" });
      return res.end(await readFile(new URL("./cap-shim.js", import.meta.url)));
    }
    if (process.env.QA_INJECT_SHIM && (path === "/" || path === "/index.html")) {
      const html = (await readFile(join(WWW, "index.html"), "utf8")).replace("<head>", '<head><script>window.__qaInit={};</script><script src="/__qa/cap-shim.js"></script>');
      res.writeHead(200, { "content-type": "text/html", "cache-control": "no-store" });
      return res.end(html);
    }
    const file = normalize(join(WWW, path === "/" ? "index.html" : path));
    if (!file.startsWith(WWW)) { res.writeHead(403); return res.end(); }
    try {
      const data = await readFile(file);
      res.writeHead(200, { "content-type": TYPES[extname(file)] || "application/octet-stream", "cache-control": "no-store" });
      res.end(data);
    } catch { res.writeHead(404); res.end("not found"); }
  });

  stub.listen(PORTS.stub, "127.0.0.1");
  app.listen(PORTS.app, "127.0.0.1");
  return { stub, app };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  startStubs();
  console.log(`stubs on :${PORTS.stub}, app screens on :${PORTS.app}`);
}
