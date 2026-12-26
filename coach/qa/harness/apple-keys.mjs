// Loaded into the local QA server only (harness/server.mjs): Apple's key address answers with the stand-in's key,
// so Sign in with Apple can be tested end to end. The server's own code has no switch for this.
const real = globalThis.fetch;
globalThis.fetch = (url, opts) => real(String(url?.url ?? url) === "https://appleid.apple.com/auth/keys" ? "http://127.0.0.1:4010/__apple/keys" : url, opts);
