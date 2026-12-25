// Pretends to be the iPhone: a fake Capacitor with every native plugin Goodserving uses, so the gate drives
// the same code paths as the real app (camera, barcode, App Store, Health, files, reminders).
// Tests steer it through window.__qa (set before the app loads with page.addInitScript) and read
// back what the app asked for from window.__qa.calls.
(() => {
  const qa = (window.__qa = Object.assign({
    calls: [],
    camera: "photo",          // "photo" | "denied" | "cancel"
    barcode: "0041196910759", // what the scanner reads; null = user cancels
    offerings: "both",        // "both" | "monthly" | "none"
    introEligible: true,
    purchase: "ok",           // "ok" | "cancel" | "fail"
    notifications: "granted",
    health: true,
    redeem: "ok",             // 1.0.1 Apple code sheet: "ok" (code worked) | "close" (closed, no code) | "fail" | "missing" (old plugin)
    platform: "ios",          // "ios" | "android": the Google Play build runs the same screens with Android wording and rules
  }, window.__qaInit || {}));
  const log = (plugin, method, args) => { qa.calls.push({ plugin, method, args: JSON.parse(JSON.stringify(args ?? null)) }); };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  let appUserID = null;
  let trialEnd = null; // the store-confirmed end of a free trial bought in this session (Purchases shim)
  const info = () => ({ entitlements: { active: { pro: trialEnd ? { identifier: "pro", periodType: "TRIAL", expirationDate: trialEnd, willRenew: !qa.trialCancelled } : { identifier: "pro", periodType: "NORMAL" } } } });

  // A plate-like test photo, drawn on the fly so no binary file is needed.
  const photo = () => {
    const c = document.createElement("canvas"); c.width = 1600; c.height = 1200;
    const g = c.getContext("2d");
    g.fillStyle = "#e9e4da"; g.fillRect(0, 0, 1600, 1200);
    g.fillStyle = "#fff"; g.beginPath(); g.arc(800, 600, 480, 0, 7); g.fill();
    g.fillStyle = "#e07a5f"; g.fillRect(560, 420, 300, 180);
    g.fillStyle = "#81b29a"; g.beginPath(); g.arc(950, 720, 120, 0, 7); g.fill();
    return c.toDataURL("image/jpeg", 0.8);
  };
  const cameraResult = async () => {
    await wait(50);
    if (qa.camera === "cancel") throw new Error("User cancelled photos app");
    return photo();
  };

  // Preferences lives in localStorage under its own prefix, so it survives reloads like the real one.
  const PK = (k) => `CapacitorStorage.${k}`;
  const FS = (d, p) => `__fs:${d}:${p}`;

  const Plugins = {
    Preferences: {
      async get({ key }) { return { value: localStorage.getItem(PK(key)) }; },
      // qa.prefSetDelays = [ms, ms, ...]: each write of the settings key waits that long, so tests can make a slow
      // phone write land after a faster later one.
      async set({ key, value }) { const d = /^prefs:/.test(key) && Array.isArray(qa.prefSetDelays) ? qa.prefSetDelays.shift() : 0; if (d) await new Promise((r) => setTimeout(r, d)); localStorage.setItem(PK(key), value); },
      async remove({ key }) { localStorage.removeItem(PK(key)); },
      async keys() { return { keys: Object.keys(localStorage).filter((k) => k.startsWith("CapacitorStorage.")).map((k) => k.slice(17)) }; },
      async clear() { for (const k of Object.keys(localStorage)) if (k.startsWith("CapacitorStorage.")) localStorage.removeItem(k); },
    },
    Camera: {
      async requestPermissions(a) { log("Camera", "requestPermissions", a); const s = qa.camera === "denied" ? "denied" : "granted"; return { camera: s, photos: s }; },
      async checkPermissions() { const s = qa.camera === "denied" ? "denied" : "granted"; return { camera: s, photos: s }; },
      async takePhoto(a) { log("Camera", "takePhoto", a); return { webPath: await cameraResult() }; },
      async chooseFromGallery(a) { log("Camera", "chooseFromGallery", a); return { results: [{ webPath: await cameraResult() }] }; },
      async getPhoto(a) { log("Camera", "getPhoto", a); const d = await cameraResult(); return { base64String: d.split(",")[1], format: "jpeg" }; },
    },
    CapacitorBarcodeScanner: {
      async scanBarcode(a) { log("Barcode", "scanBarcode", a); await wait(50); if (!qa.barcode) throw new Error("User cancelled"); return { ScanResult: qa.barcode, format: 14 }; },
    },
    Purchases: {
      async configure(a) { log("Purchases", "configure", a); appUserID = a.appUserID; },
      async logIn(a) { log("Purchases", "logIn", a); appUserID = a.appUserID; return { customerInfo: {}, created: false }; },
      async logOut() { log("Purchases", "logOut"); appUserID = null; },
      async getOfferings() {
        log("Purchases", "getOfferings");
        const intro = { price: 0, priceString: "$0.00", period: "P1W", periodNumberOfUnits: 1, periodUnit: "WEEK", cycles: 1 };
        const annual = { identifier: "$rc_annual", packageType: "ANNUAL", product: { identifier: "sately_pro_yearly", title: "Pro Yearly", price: 79.99, currencyCode: "USD", priceString: "$79.99", pricePerMonthString: "$6.66", subscriptionPeriod: "P1Y", introPrice: intro } };
        const monthly = { identifier: "$rc_monthly", packageType: "MONTHLY", product: { identifier: "sately_pro_monthly", title: "Pro Monthly", price: 12.99, currencyCode: "USD", priceString: "$12.99", subscriptionPeriod: "P1M", introPrice: intro } };
        // Google Play (RevenueCat Android): one subscription sately_pro with base plans; the free phase sits in the
        // default option, and introPrice is filled, only for an account that can get the trial.
        if (qa.platform === "android") {
          const free = qa.introEligible ? { billingPeriod: { unit: "DAY", value: 7, iso8601: "P7D" }, price: { amountMicros: 0, formatted: "Free" } } : null;
          Object.assign(annual.product, { identifier: "sately_pro:yearly", introPrice: free ? { ...intro, period: "P7D", periodNumberOfUnits: 7, periodUnit: "DAY" } : null, defaultOption: { id: "yearly", freePhase: free } });
          Object.assign(monthly.product, { identifier: "sately_pro:monthly", introPrice: null, defaultOption: { id: "monthly", freePhase: null } });
        }
        if (qa.offerings === "none") return { current: null, all: {} };
        const current = qa.offerings === "monthly" ? { identifier: "default", monthly, availablePackages: [monthly] } : { identifier: "default", annual, monthly, availablePackages: [annual, monthly] };
        return { current, all: { default: current } };
      },
      async checkTrialOrIntroductoryPriceEligibility({ productIdentifiers }) { log("Purchases", "checkTrialOrIntroductoryPriceEligibility", { productIdentifiers });
        return Object.fromEntries(productIdentifiers.map((id) => [id, { status: qa.introEligible ? 2 : 1 }]));
      },
      async purchasePackage(a) {
        log("Purchases", "purchasePackage", { id: a?.aPackage?.identifier, product: a?.aPackage?.product?.identifier });
        await wait(100);
        if (qa.purchase === "cancel") throw Object.assign(new Error("Purchase was cancelled."), { userCancelled: true });
        if (qa.purchase === "fail") throw new Error("The App Store couldn't complete the purchase.");
        await fetch("http://127.0.0.1:4010/__rc/subscribe", { method: "POST", body: JSON.stringify({ id: appUserID }) });
        // A trial purchase: the store's confirmed end (qa.trialEnd = "unknown" leaves it out, as when it can't be read).
        const pr = a?.aPackage?.product || {};
        const trialDays = pr.introPrice?.price === 0 || pr.defaultOption?.freePhase ? 7 : 0;
        trialEnd = trialDays && qa.introEligible && qa.trialEnd !== "unknown" ? new Date(Date.now() + trialDays * 864e5).toISOString() : null;
        return { customerInfo: info(), productIdentifier: pr.identifier };
      },
      async restorePurchases() { log("Purchases", "restorePurchases"); return { customerInfo: {} }; },
      async enableAdServicesAttributionTokenCollection() { log("Purchases", "enableAdServicesAttributionTokenCollection"); },
      async setAttributes(a) { log("Purchases", "setAttributes", a); },
      async setMediaSource(a) { log("Purchases", "setMediaSource", a); },
      async presentCodeRedemptionSheet() {
        log("Purchases", "presentCodeRedemptionSheet");
        await wait(200);
        if (qa.redeem === "fail") throw new Error("Couldn't open the code sheet.");
        if (qa.redeem === "ok") await fetch("http://127.0.0.1:4010/__rc/subscribe", { method: "POST", body: JSON.stringify({ id: appUserID }) });
      },
      async getCustomerInfo() { log("Purchases", "getCustomerInfo"); return { customerInfo: info() }; },
    },
    Health: {
      async isAvailable() { return { available: !!qa.health }; },
      async requestAuthorization(a) { log("Health", "requestAuthorization", a); return {}; },
      async checkAuthorization() { return {}; },
      async readSamples(a) { log("Health", "readSamples", a); return { samples: qa.healthSamples || [] }; },
      async queryWorkouts(a) { log("Health", "queryWorkouts", a); return { workouts: qa.healthWorkouts || [] }; },
      // qa.healthSteps: day totals, oldest first, the last one is today (like HealthKit's local-day buckets).
      async queryAggregated(a) {
        log("Health", "queryAggregated", a);
        const list = qa.healthSteps || [], t = new Date();
        return { samples: list.map((value, i) => { const d = new Date(t.getFullYear(), t.getMonth(), t.getDate() - (list.length - 1 - i)); return { startDate: d.toISOString(), endDate: new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).toISOString(), value }; }) };
      },
      async saveSample(a) { log("Health", "saveSample", a); return {}; },
    },
    LocalNotifications: {
      async checkPermissions() { return { display: qa.notifications }; },
      async requestPermissions() { log("LocalNotifications", "requestPermissions"); return { display: qa.notifications }; },
      async schedule(a) { log("LocalNotifications", "schedule", a); if (qa.scheduleFails && (a?.notifications || []).some((n) => n.id === 4)) throw new Error("Couldn't schedule."); return { notifications: (a?.notifications || []).map((n) => ({ id: n.id })) }; },
      async cancel(a) { log("LocalNotifications", "cancel", a); },
      async getPending() { return { notifications: qa.pending || [] }; },
    },
    Filesystem: {
      async writeFile(a) { log("Filesystem", "writeFile", { path: a.path, directory: a.directory, bytes: String(a.data).length }); localStorage.setItem(FS(a.directory, a.path), a.data); return { uri: `file:///${a.directory}/${a.path}` }; },
      async readFile(a) { const d = localStorage.getItem(FS(a.directory, a.path)); if (d == null) throw new Error("File does not exist"); return { data: d }; },
      async deleteFile(a) { log("Filesystem", "deleteFile", a); localStorage.removeItem(FS(a.directory, a.path)); },
      async mkdir() {}, async readdir() { return { files: [] }; },
    },
    Share: { async share(a) { log("Share", "share", a); return {}; }, async canShare() { return { value: true }; } },
    // Native keyboard events (@capacitor/keyboard): tests raise it with __qa.keyboardShow(height) / __qa.keyboardHide().
    Keyboard: (() => { const on = {}; qa.keyboardShow = (h) => (on.keyboardWillShow || []).forEach((f) => f({ keyboardHeight: h })); qa.keyboardHide = () => (on.keyboardWillHide || []).forEach((f) => f());
      return { async setAccessoryBarVisible(a) { log("Keyboard", "setAccessoryBarVisible", a); }, async hide() { log("Keyboard", "hide"); qa.keyboardHide(); }, async addListener(n, f) { (on[n] ||= []).push(f); return { remove() {} }; } }; })(),
    Haptics: { async impact(a) { log("Haptics", "impact", a); }, async notification(a) { log("Haptics", "notification", a); }, async vibrate() {}, async selectionStart() {}, async selectionChanged() { log("Haptics", "selectionChanged", {}); }, async selectionEnd() {} },
    CapacitorHttp: {
      async get(a) {
        log("CapacitorHttp", "get", { url: a.url });
        const r = await fetch(a.url);
        const text = await r.text();
        let data = text; try { data = JSON.parse(text); } catch {}
        return { status: r.status, data, headers: {} };
      },
    },
    App: { async addListener() { return { remove() {} }; }, async getInfo() { return { version: "qa", build: "qa" }; } },
    // Dictation (Goodserving 6.6, @capacitor-community/speech-recognition): qa.speech = "denied" | words to dictate.
    SpeechRecognition: (() => { const ls = {}; return {
      async requestPermissions() { log("SpeechRecognition", "requestPermissions"); return { speechRecognition: qa.speech === "denied" ? "denied" : "granted" }; },
      async checkPermissions() { return { speechRecognition: qa.speech === "denied" ? "denied" : "granted" }; },
      async available() { return { available: true }; },
      async addListener(ev, fn) { (ls[ev] ||= []).push(fn); return { remove() {} }; },
      async removeAllListeners() { for (const k in ls) delete ls[k]; },
      async start(a) { log("SpeechRecognition", "start", a); const words = typeof qa.speech === "string" && qa.speech !== "denied" ? qa.speech : "two eggs and toast";
        setTimeout(() => { (ls.partialResults || []).forEach((f) => f({ matches: [words] })); setTimeout(() => (ls.listeningState || []).forEach((f) => f({ status: "stopped" })), 50); }, 50); },
      async stop() { log("SpeechRecognition", "stop"); (ls.listeningState || []).forEach((f) => f({ status: "stopped" })); },
    }; })(),
    // Sign in with Apple (6.8): qa.apple = "cancel" (default) | "error" | {identityToken, givenName}.
    SignInWithApple: {
      async authorize(a) { log("SignInWithApple", "authorize", a); const v = qa.apple ?? "cancel";
        if (v === "cancel") { const e = new Error("The user canceled the authorization attempt."); e.code = "1001"; throw e; }
        if (v === "error") throw new Error("qa apple failure");
        return { response: v }; },
    },
    // Sign in with Google (row 40): qa.google = "cancel" (default) | "error" | {idToken, profile}. "signed" asks the stand-in for a real test token.
    SocialLogin: {
      async initialize(a) { log("SocialLogin", "initialize", a); },
      async login(a) { log("SocialLogin", "login", a); let v = qa.google ?? "cancel";
        if (v === "cancel") { const e = new Error("The user canceled the sign-in flow."); e.code = "USER_CANCELLED"; throw e; }
        if (v === "error") throw new Error("qa google failure");
        if (v.claims) v = { idToken: await window.__qaGoogleToken({ ...v.claims, nonce: a.options.nonce }), profile: v.profile };
        return { provider: "google", result: v }; },
      async logout(a) { log("SocialLogin", "logout", a); },
    },
    // Home Screen widget bridge (Goodserving 6.3): records what the app hands the widget.
    // iPhone's one-photo picker: no permission, so it works with camera and library access denied.
    SatelyPhotos: { async pick(a) { log("SatelyPhotos", "pick", a); await wait(50); if (qa.camera === "cancel") throw new Error("User cancelled"); return { data: photo().split(",")[1] }; } },
    // Files left out of iCloud Backup, kept apart from Preferences here too, so a test sees which place was used.
    SatelyPrivate: {
      async get({ key }) { const v = localStorage.getItem("Private." + key); return v == null ? {} : { value: v }; },
      async set({ key, value }) { if (qa.privateFull) throw new Error("No space left"); localStorage.setItem("Private." + key, value); return {}; },
      async remove({ key }) { localStorage.removeItem("Private." + key); return {}; },
    },
    // US app age laws: qa.age = "notRequired" (default) | "adult" | "minor" | "none" | "error".
    SatelyAge: { async check() { log("SatelyAge", "check"); await wait(qa.ageWait || 0); if (qa.age === "error") throw new Error("qa age failure"); return { answer: qa.age || "notRequired" }; } },
    SatelyWidget: {
      async update(a) { log("SatelyWidget", "update", a); qa.widget = a?.snapshot ?? null; return {}; },
      async clear() { log("SatelyWidget", "clear", {}); qa.widget = null; return {}; },
    },
  };
  // @capacitor/app: Android's back button. Tests press it with window.__qa.back().
  Plugins.App = {
    addListener(name, fn) { log("App", "addListener", { name }); if (name === "backButton") qa.back = () => fn({ canGoBack: false }); return Promise.resolve({ remove() {} }); },
    async minimizeApp() { log("App", "minimizeApp", {}); return {}; },
  };
  Plugins.CapacitorBarcodeScanner && (Plugins.Barcode = Plugins.CapacitorBarcodeScanner);
  if (qa.redeem === "missing") delete Plugins.Purchases.presentCodeRedemptionSheet; // an older RevenueCat plugin without the code sheet

  window.Capacitor = {
    isNativePlatform: () => true,
    getPlatform: () => qa.platform,
    isPluginAvailable: (n) => n in Plugins,
    registerPlugin: (n) => Plugins[n] || new Proxy({}, { get: (_, m) => async () => { log(n, String(m)); throw new Error(`QA shim: plugin ${n} not implemented`); } }),
    Plugins,
    convertFileSrc: (p) => p,
  };
})();
