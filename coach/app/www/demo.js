// Sample-data mode for web previews only (never in the iPhone app): a pretend server and
// pretend camera and App Store, so the app can be tried at phone size in a browser.
// Demo only: a pretend server in the page, with sample data. Nothing leaves this page.
(() => {
  const p2 = (n) => String(n).padStart(2, "0");
  const day = (off = 0) => { const d = new Date(); d.setDate(d.getDate() + off); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
  const at = (h, m) => { const d = new Date(); d.setHours(h, m, 0, 0); return d.toISOString(); }; // meal times: one ring arc per meal slot
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  // The same checked pages as the server's lib/sources.ts.
  const SRC = {
    glp1: { id: "glp1-nutrition", title: "Nutritional priorities to support GLP-1 therapy for obesity", publisher: "ACLM, ASN, OMA and The Obesity Society, 2025", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC12304835/" },
    nausea: { id: "nausea", title: "When you have nausea and vomiting", publisher: "MedlinePlus, National Library of Medicine", url: "https://medlineplus.gov/ency/patientinstructions/000122.htm" },
    semaglutide: { id: "semaglutide", title: "Semaglutide injection", publisher: "MedlinePlus, National Library of Medicine", url: "https://medlineplus.gov/druginfo/meds/a618008.html" },
    tirzepatide: { id: "tirzepatide", title: "Tirzepatide injection", publisher: "MedlinePlus, National Library of Medicine", url: "https://medlineplus.gov/druginfo/meds/a622044.html" },
  };
  let id = 100; const nid = () => "d" + ++id;
  const db = {
    me: { id: "demo-user", email: "maria@example.com", name: "Maria", medication: "Zepbound", proteinGoal: 100, fiberGoal: 25, waterGoal: 64, goalWeight: 170, medStatus: "on" },
    subscribed: false, freeUsed: 1,
    shots: [{ day: day(-3), label: "5 mg · Left belly" }, { day: day(-10), label: "5 mg · Right thigh" }, { day: day(-17), label: "2.5 mg · Left arm" }],
    weights: [[-28, 207.4], [-21, 205.6], [-14, 204.4], [-7, 202.8]].map(([o, lb]) => ({ day: day(o), lb })),
    meals: [
      { id: nid(), day: day(), name: "Greek yogurt with berries and walnuts", protein_g: 24, fiber_g: 5, calories: 310, tip: "Strong start. Yogurt is gentle on a queasy stomach.", created_at: at(8, 15) },
      { id: nid(), day: day(), name: "Turkey and avocado wrap", protein_g: 28, fiber_g: 7, calories: 450, tip: "", created_at: at(12, 30) },
    ],
    logs: [
      { id: nid(), day: day(), kind: "water", amount: 8 }, { id: nid(), day: day(), kind: "water", amount: 8 },
      { id: nid(), day: day(), kind: "water", amount: 8 }, { id: nid(), day: day(), kind: "water", amount: 8 },
      { id: nid(), day: day(), kind: "symptom", label: "nausea", amount: 1 },
    ],
  };
  const access = () => { const left = Math.max(0, 3 - db.freeUsed); return { subscribed: db.subscribed, freeChecksLeft: left, allowed: db.subscribed || left > 0 }; };
  const totals = (d) => {
    const meals = db.meals.filter((m) => m.day === d), logs = db.logs.filter((l) => l.day === d);
    const symptoms = {}; for (const l of logs) if (l.kind === "symptom") symptoms[l.label] = l.amount;
    return { meals, logs, totals: {
      protein_g: meals.reduce((s, m) => s + m.protein_g, 0), fiber_g: meals.reduce((s, m) => s + m.fiber_g, 0), calories: meals.reduce((s, m) => s + m.calories, 0),
      water_oz: logs.filter((l) => l.kind === "water").reduce((s, l) => s + l.amount, 0), shot: logs.some((l) => l.kind === "shot"), strength: logs.filter((l) => l.kind === "strength").length, weight: logs.filter((l) => l.kind === "weight").map((l) => l.amount).pop() ?? null, symptoms } };
  };
  const goals = () => ({ protein: db.me.proteinGoal, fiber: db.me.fiberGoal, water: db.me.waterGoal });
  const fail = (msg, status = 400) => { throw Object.assign(new Error(msg), { status }); };
  const useCheck = () => { if (!access().allowed) fail("You've used your 3 free checks.", 402); if (!db.subscribed) db.freeUsed++; };
  const PHOTO = { name: "Grilled salmon, quinoa and roasted broccoli", protein_g: 38, fiber_g: 8, calories: 540, tip: "Great protein. Small bites and stop when you feel full.", protein_low: 32, protein_high: 45, confidence: "low", question: "Was the salmon about the size of your palm?" };
  const IDEAS = [
    { name: "Cottage cheese with pineapple", protein_g: 24, fiber_g: 2, why: "Cool, mild and high in protein, easy when nausea shows up.", how: "1 cup cottage cheese, a few pineapple chunks. Eat slowly." },
    { name: "Lentil soup with a chicken sausage", protein_g: 27, fiber_g: 12, why: "You are behind on fiber today. Lentils close most of that gap.", how: "Warm a cup of lentil soup, slice in one cooked chicken sausage." },
    { name: "Protein shake with chia", protein_g: 30, fiber_g: 6, why: "Sipping is easier than chewing when appetite is low.", how: "Ready-to-drink shake plus 1 tbsp chia seeds, shaken well." },
  ];
  const hist = (i) => { // the 13 days before today, made up but steady
    const d = day(i - 13);
    // Scaled to this person's goal, so a fresh demo signup sees a steady month (most days at goal), whatever goal setup gave.
    const p = Math.round(db.me.proteinGoal * [0.94, 1.04, 1.1, 0.78, 1.02, 1.12, 1.01, 1.08, 0.9, 0.7, 1.05, 1.1, 1.0][i]);
    return { day: d, protein_g: p, fiber_g: [14, 19, 22, 11, 25, 27, 16, 24, 21, 9, 23, 26, 18][i], water_oz: [40, 56, 64, 32, 64, 72, 48, 64, 56, 24, 64, 72, 56][i],
      shot: i === 3 || i === 10, shots: i === 3 || i === 10 ? ["5 mg"] : [], symptoms: i === 3 ? { nausea: 2 } : i === 9 ? { nausea: 1, fatigue: 2 } : i === 10 ? { constipation: 1 } : {} };
  };
  window.mockApi = async (path, opts = {}) => {
    const method = opts.method || (opts.body ? "POST" : "GET"), b = opts.body || {};
    const [route, qs] = path.split("?"), q = Object.fromEntries(new URLSearchParams(qs || ""));
    await wait(250);
    if (route === "/auth/signup" || route === "/auth/login") {
      if (!/.+@.+\..+/.test(b.email || "")) fail("Enter a valid email.");
      if ((b.password || "").length < 8) fail("Password needs at least 8 characters.");
      if (b.name) db.me.name = b.name; db.me.email = b.email; db.me.id = `demo-${b.email.toLowerCase()}`; return { token: "demo", userId: db.me.id };
    }
    if (route === "/auth/apple") { if (!b.identityToken || !b.nonce) fail("Sign in with Apple didn't finish."); db.me.name = b.name || db.me.name || "Maria"; db.me.email = "apple@example.com"; db.me.id = "demo-apple"; return { token: "demo", userId: db.me.id, created: true }; }
    if (route === "/auth/logout") return { ok: true };
    if (route === "/auth/reset-request") { if (!/.+@.+\..+/.test(b.email || "")) fail("Enter a valid email."); return { ok: true }; } // demo code: 123456
    if (route === "/auth/reset") { if (b.code !== "123456") throw Object.assign(new Error("That code didn't work."), { status: 400, code: "reset_invalid" }); if ((b.password || "").length < 8) fail("Password needs at least 8 characters."); db.me.email = b.email; return { token: "demo", userId: db.me.id }; }
    if (route === "/feedback" && method === "POST") return { id: nid() };
    if (route === "/me" && method === "PUT") {
      if (!b.medication) fail("Choose your medicine.");
      Object.assign(db.me, { medication: b.medication, proteinGoal: b.proteinGoal || 100, fiberGoal: b.fiberGoal || 25, waterGoal: b.waterGoal || 64 });
      if ("goalWeight" in b) db.me.goalWeight = b.goalWeight; if (b.medStatus) db.me.medStatus = b.medStatus; return { ok: true };
    }
    if (route === "/me") return { ...db.me, aiOk: !!db.aiOk, access: access(), shots: db.shots, weights: db.weights };
    if (route === "/consent") { db.aiOk = !!b.ai; return { aiOk: db.aiOk }; }
    if (route === "/day") {
      // Same rules as the server's lib/plan.ts: queasy or rough first, then the two days after a shot.
      const t = totals(q.day), sick = !!(t.totals.symptoms.nausea || t.totals.symptoms["no appetite"]);
      const since = db.shots[0] ? Math.round((new Date(`${q.day}T12:00:00`) - new Date(`${db.shots[0].day}T12:00:00`)) / 864e5) : null;
      const plan = sick ? { phase: "gentle", label: "Gentle day", note: "Small, soft, protein-first bites every 2 to 3 hours. Sip water through the day.", meals_per_day: 6, max_protein_per_meal: 20 }
        : since != null && since >= 0 && since <= 2 ? { phase: "post_shot", label: "Shot days", note: "Appetite is often lowest now. Spread protein over smaller meals and keep them light.", meals_per_day: 5, max_protein_per_meal: 25 }
        : { phase: "steady", label: "Steady day", note: "A good day to hit protein with regular meals and add fiber.", meals_per_day: 3, max_protein_per_meal: 40 };
      return { ...t, goals: goals(), plan: { ...plan, sources: plan.phase === "steady" ? [] : [SRC.glp1] } };
    }
    if (route === "/insights/latest") {
      if (method === "POST") { db.noteSeen = true; return { ok: true }; }
      const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
      const week_start = `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
      return { insight: { id: "n1", week_start, seen: !!db.noteSeen, headline: "Protein held steady on shot week", win: "Protein goal on 5 of 7 days, your best week so far.",
        watch: "Day 2 after your shot was the hardest again.", focus: "Keep a shake ready for day 2 this week." } };
    }
    if (route === "/prefs") { if (method === "PUT") db.prefs = { likes: b.likes || [], avoid: b.avoid || [], notes: b.notes || "" }; return db.prefs || { likes: ["Greek yogurt", "Salmon"], avoid: ["Spicy food"], notes: "" }; }
    if (route === "/logs" && method === "POST") { const id = nid(); db.logs.push({ id, ...b }); if (b.kind === "shot") db.shots.unshift({ day: b.day, label: b.label }); if (b.kind === "weight" && !db.rebased) { db.rebased = true; const d = b.amount + 1.4 - db.weights[db.weights.length - 1].lb; db.weights = db.weights.map((w) => ({ ...w, lb: Math.round((w.lb + d) * 10) / 10 })); } // the sample month lines up with the weight entered at setup
    if (b.kind === "weight") { db.weights = db.weights.filter((w) => w.day !== b.day); db.weights.push({ day: b.day, lb: b.amount }); } return { id }; }
    if (route.startsWith("/logs/")) { const lid = route.slice(6), gone = db.logs.find((l) => String(l.id) === lid); db.logs = db.logs.filter((l) => l !== gone); if (gone?.kind === "shot") db.shots = db.shots.filter((x) => !(x.day === gone.day && x.label === gone.label)); return { ok: true }; }
    if (route === "/meals" && method === "POST" && b.quick) { const meal = { id: nid(), day: b.day, ...b.quick, tip: "", source: b.source || "quick" }; db.meals.push(meal); return meal; }
    // Coach chat stand-in: logs "had/ate ..." messages, refuses dose questions, otherwise a short food answer.
    if (route === "/coach") {
      await wait(1200);
      const t = String(b.message || "");
      if (/\b(dose|mg|skip my|stop my)\b/i.test(t)) return { reply: "I can't advise on your dose, timing, or stopping or switching your medicine. Your prescriber or pharmacist is the right person for that. I'm happy to help with what to eat around your shot day.", action: "none", meal: null, safety: "dose", sources: [SRC.semaglutide, SRC.tirzepatide] };
      db.chats = (db.chats || 0) + 1;
      if (db.chats > 20) { const e = new Error("That's today's coach chats. You can still log meals any way you like. Chats come back at midnight."); e.status = 429; throw e; }
      if (/sick|queasy|nause/i.test(t)) return { reply: "Sorry you feel rough. Go small and cool: a few spoons of Greek yogurt, a protein shake in sips, or cottage cheese. Can't keep fluids down? Call your doctor.", action: "none", meal: null, sources: [SRC.nausea, SRC.glp1] };
      if (/salmon/i.test(t)) {
        const meal = { id: nid(), day: b.day, name: "Grilled salmon, quinoa and broccoli", protein_g: 38, protein_low: 35, protein_high: 40, fiber_g: 6, calories: 540, tip: "", source: "coach" }; db.meals.push(meal);
        return { reply: "Nice choice. I logged salmon, quinoa and broccoli, about 35–40 g protein. That leaves about 20 g for today.", action: "log", meal };
      }
      if (/\b(had|ate|drank)\b/i.test(t)) {
        const meal = { id: nid(), day: b.day, name: "2 eggs and Greek yogurt", protein_g: 32, fiber_g: 0, calories: 300, tip: "", source: "coach" }; db.meals.push(meal);
        return { reply: "Nice start. Two eggs and a cup of Greek yogurt is about 32 g of protein, so you have about 20 g left for today.", action: "log", meal };
      }
      return { reply: "You have about 58 g to go. Try something small and cool: cottage cheese with berries (about 14 g), or a palm-sized piece of salmon with rice (about 35–40 g).", action: "none", meal: null, sources: [SRC.glp1] };
    }
    if (route === "/meals" && method === "POST") {
      useCheck(); await wait(1600);
      const m = b.image ? { ...PHOTO } : { name: (b.text || "Your meal").replace(/^./, (c) => c.toUpperCase()).slice(0, 60), protein_g: 21, fiber_g: 4, calories: 380, tip: "Solid protein. Add a vegetable for fiber.", gentle: !/fried|fries|burger|pizza/i.test(b.text || ""), gentle_note: /fried|fries|burger|pizza/i.test(b.text || "") ? "Fried and rich, which can bring on nausea on these medicines. Try it grilled, or half now and half later." : "" };
      if (b.preview) return { preview: true, source: "text", gentle: true, gentle_note: "", ...m, sources: [SRC.glp1] };
      const meal = { id: nid(), day: b.day, gentle: true, gentle_note: "", ...m, sources: [SRC.glp1] }; db.meals.push(meal); return meal;
    }
    if (route.startsWith("/meals/")) {
      const mid = route.slice(7);
      if (method === "DELETE") db.meals = db.meals.filter((m) => String(m.id) !== mid);
      else Object.assign(db.meals.find((m) => String(m.id) === mid) || {}, b);
      return { ok: true };
    }
    if (route === "/ideas") { useCheck(); await wait(1800); return { ideas: IDEAS, sources: [SRC.glp1] }; }
    if (route === "/summary") {
      const t = totals(day());
      const n = Math.round((new Date(q.to) - new Date(q.from)) / 864e5);
      const days = [...Array(n)].map((_, k) => { const i = k % 13, off = k - n; const h = hist(i); return { ...h, day: day(off), shot: db.shots.some((s) => s.day === day(off)), strength: off % 3 === 0 ? 1 : 0,
        symptoms: [-2, -9, -16].includes(off) ? { nausea: 2 } : [-1, -8, -15].includes(off) ? { fatigue: 1 } : {} }; });
      days.push({ day: day(), protein_g: t.totals.protein_g, fiber_g: t.totals.fiber_g, water_oz: t.totals.water_oz, shot: t.totals.shot, shots: [], strength: t.totals.strength, symptoms: t.totals.symptoms });
      return { goals: goals(), days };
    }
    if (route === "/account") { db.meals = []; db.logs = []; return { ok: true }; }
    fail("Not in the demo.");
  };
  const PLATE = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600"><rect width="600" height="600" fill="#3b302a"/><circle cx="300" cy="300" r="250" fill="#f4f2ee"/><path d="M180 220 Q280 160 400 200 Q440 240 390 280 Q280 310 200 280 Q160 250 180 220Z" fill="#f08a5d"/><g fill="#e9d8a6"><circle cx="230" cy="380" r="14"/><circle cx="260" cy="400" r="14"/><circle cx="210" cy="410" r="14"/><circle cx="245" cy="430" r="14"/></g><g fill="#3f8f3a"><circle cx="380" cy="380" r="30"/><circle cx="420" cy="410" r="26"/><circle cx="370" cy="425" r="24"/></g></svg>');
  const mem = {};
  window.DEMO_P = {
    Apple: { async authorize() { await wait(300); return { response: { user: "demo", email: "apple@example.com", givenName: "Maria", familyName: null, identityToken: "demo.token.sig", authorizationCode: "x" } }; } },
    Preferences: { async get({ key }) { return { value: mem[key] ?? null }; }, async set({ key, value }) { mem[key] = value; }, async remove({ key }) { delete mem[key]; } },
    Camera: {
      async requestPermissions() { return { camera: "granted", photos: "granted" }; },
      async takePhoto() { await wait(400); return { webPath: PLATE }; },
      async chooseFromGallery() { await wait(400); return { results: [{ webPath: PLATE }] }; },
    },
    Barcode: { async scanBarcode() { await wait(500); return { ScanResult: "0041196910759", format: 14 }; } },
    Purchases: {
      async configure() {}, async logIn() {}, async logOut() {},
      async getOfferings() { await wait(300); const intro = { price: 0, periodNumberOfUnits: 1, periodUnit: "WEEK" }; return { current: {
        annual: { identifier: "$rc_annual", product: { identifier: "sately_pro_yearly", price: 79.99, currencyCode: "USD", priceString: "$79.99", subscriptionPeriod: "P1Y", introPrice: intro } },
        monthly: { identifier: "$rc_monthly", product: { identifier: "sately_pro_monthly", price: 12.99, currencyCode: "USD", priceString: "$12.99", subscriptionPeriod: "P1M", introPrice: intro } } } }; },
      async checkTrialOrIntroductoryPriceEligibility({ productIdentifiers }) { return Object.fromEntries(productIdentifiers.map((id) => [id, { status: 2 }])); },
      async purchasePackage() { await wait(900); db.subscribed = true; return {}; },
      async restorePurchases() { await wait(500); },
      async presentCodeRedemptionSheet() { await wait(300); db.subscribed = true; },
    },
  };
})();
