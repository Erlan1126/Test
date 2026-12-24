// Loaded into the local QA server only (harness/server.mjs): Apple's and Google's key addresses answer with the
// stand-in's key, so both sign-ins can be tested end to end. The server's own code has no switch for this.
const KEYS = new Set(["https://appleid.apple.com/auth/keys", "https://www.googleapis.com/oauth2/v3/certs"]);
const real = globalThis.fetch;
globalThis.fetch = (url, opts) => real(KEYS.has(String(url?.url ?? url)) ? "http://127.0.0.1:4010/__apple/keys" : url, opts);
