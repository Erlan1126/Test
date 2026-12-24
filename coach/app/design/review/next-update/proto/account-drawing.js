// ---- Row 23 drawing, NOT approved. Replaces accountSheet() in app.js. Server words and limits: rules.md (Platform).
// me.signIn comes from /me: { password: true | false | null (can't tell), apple, google, email } ----
const G_MARK = `<svg class="g" viewBox="0 0 256 262" aria-hidden="true"><path fill="#4285F4" d="M255.878 133.451c0-10.734-.871-18.567-2.756-26.69H130.55v48.448h71.947c-1.45 12.04-9.283 30.172-26.69 42.356l-.244 1.622 38.755 30.023 2.685.268c24.659-22.774 38.875-56.282 38.875-96.027"/><path fill="#34A853" d="M130.55 261.1c35.248 0 64.839-11.605 86.453-31.622l-41.196-31.913c-11.024 7.688-25.82 13.055-45.257 13.055-34.523 0-63.824-22.773-74.269-54.25l-1.531.13-40.298 31.187-.527 1.465C35.393 231.798 79.49 261.1 130.55 261.1"/><path fill="#FBBC05" d="M56.281 156.37c-2.756-8.123-4.351-16.827-4.351-25.82 0-8.994 1.595-17.697 4.206-25.82l-.073-1.73L15.26 71.312l-1.335.635C5.077 89.644 0 109.517 0 130.55s5.077 40.905 13.925 58.602l42.356-32.782"/><path fill="#EB4335" d="M130.55 50.479c24.514 0 41.05 10.589 50.479 19.438l36.844-35.974C195.245 12.91 165.798 0 130.55 0 79.49 0 35.393 29.301 13.925 71.947l42.211 32.783c10.59-31.477 39.891-54.251 74.414-54.251"/></svg>`;
const MAIL_MARK = `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>`;
const OUT_MARK = `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h7M10 12h10m0 0-3.5-3.5M20 12l-3.5 3.5"/></svg>`;
const signIn = () => { const m = state.me, l = m.signIn || { password: true, email: true }; return { ...l, via: l.apple ? "Apple" : l.google ? "Google" : "", hidden: /@privaterelay\.appleid\.com$/i.test(m.email) }; };
function accountSheet(done = "") {
  if (typeof done !== "string") done = ""; // the You row calls this with its click
  const me = state.me, a = me.access, l = signIn();
  const row = (id, icn, t, v, sub) => `<button id="${id}">${icn === "mail" ? MAIL_MARK : ic(icn)}<span class="grow1">${t}${sub ? `<span class="sub">${esc(sub)}</span>` : ""}</span>${v ? `<span class="val">${esc(v)}</span>` : ""}${ic("chevron-right", "chev")}</button>`;
  const panel = openSheet(`<h1>Account</h1>${done ? `<p class="acct-ok" role="status">${ic("check")}${done}</p>` : l.via ? `<p class="muted">You sign in with ${l.via}.</p>` : ""}
    <div class="list acct-you">${row("c-name", "person", "Name", me.name || "Add")}
      ${l.email ? row("c-mail", "mail", "Email", "Change", l.hidden ? "Hidden by Apple" : me.email) : row("c-mail", "mail", "Email", "Add")}
      ${l.email ? row("c-pass", "lock", "Password", l.password === false ? "Add" : "Change") : ""}</div>
    ${l.hidden ? `<p class="small muted acct-note">Apple keeps your real address private and passes our emails on to you.</p>` : ""}
    <div class="list">${native && CFG.rcKey && !a.subscribed ? `<button id="restore">${ic("refresh")}<span class="grow1">Restore purchase</span></button>` : ""}
      ${canRedeem() && !a.subscribed ? `<button id="redeem">${ic("sparkle")}<span class="grow1">Redeem a code</span></button>` : ""}
      ${CFG.rcKey && a.subscribed ? `<a href="${OS.subs}">${ic("sparkle")}<span class="grow1">Manage subscription</span>${ic("external", "chev")}</a>` : ""}
      <button id="out">${OUT_MARK}<span class="grow1">Log out</span></button>
      <button id="delete" class="bad">${ic("x")}<span class="grow1">Delete account</span></button></div>`, "Close", { bar: true });
  panel.querySelector("#restore")?.addEventListener("click", restore);
  panel.querySelector("#redeem")?.addEventListener("click", redeem);
  panel.querySelector("#out").onclick = () => { closeSheet(true); signOut(false); };
  panel.querySelector("#c-name").onclick = nameSheet;
  panel.querySelector("#c-mail").onclick = () => emailSheet();
  panel.querySelector("#c-pass")?.addEventListener("click", l.password === false ? addPasswordSheet : passwordSheet);
  // (Delete account stays as it is today.)
}
/** One small form: the button says what it is doing, the error sits under its own field, nothing typed is lost. */
const FIELD_OF = { wrong_password: "#c-now", same_email: "#c-new", code_invalid: "#c-code", email_taken: "" };
function acctForm(html, busy, send) {
  const panel = openSheet(html, "Close", { bar: true }), q = (x) => panel.querySelector(x), err = q(".err"), home = err.previousElementSibling;
  const no = (m, f) => { if (f && q(f)) { q(f).after(err); q(f).setAttribute("aria-invalid", "true"); q(f).focus({ preventScroll: true }); } err.textContent = m; keep(); };
  // Keyboard up: the button and the message stay above it. If both can't fit (largest text), the field you type in wins.
  const keep = () => setTimeout(() => {
    const f = document.activeElement; if (!panel.isConnected || !panel.contains(f) || !f.matches("input")) return;
    const b = [...panel.querySelectorAll("form button.big")].find((x) => x.offsetHeight), top = Math.min(f.getBoundingClientRect().top, err.textContent ? err.getBoundingClientRect().top : Infinity) - 32;
    (b.getBoundingClientRect().bottom - top <= panel.clientHeight - 64 ? b : err.textContent && err.previousElementSibling === f ? err : f).scrollIntoView({ block: "nearest" });
  }, 420);
  panel.addEventListener("focusin", keep);
  const run = (b, proof) => guard(async (e) => {
    e?.preventDefault(); const t = b.innerHTML;
    err.textContent = ""; home ? home.after(err) : q("form").prepend(err); panel.querySelectorAll("[aria-invalid]").forEach((x) => x.removeAttribute("aria-invalid"));
    b.disabled = true; b.textContent = busy;
    try { await send(q, (m, f) => { throw Object.assign(new Error(m), { f }); }, proof); }
    catch (x) { no(x.offline && busy === "Sending…" ? "No connection. Nothing was changed. Check your internet and try again." : x.message, x.f || FIELD_OF[x.code]); b.disabled = false; b.innerHTML = t; }
  });
  q("form").onsubmit = run(q("button.big:not([type=button])") || q("button.big"));
  q("#c-via") && (q("#c-via").onclick = run(q("#c-via"), "via"));
  return q;
}
const acctDone = async (m) => { await loadMe(); render(); accountSheet(m); };
const codeField = `<label for="c-code">Code</label><input id="c-code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]*" required>`;
const newPass = `<label for="c-pw">New password</label><input id="c-pw" type="password" autocomplete="new-password" minlength="8" required aria-describedby="c-help"><p class="small muted" id="c-help">At least 8 characters.</p>`;
const viaButton = (l) => l.apple ? `<button type="button" class="big apple" id="c-via">${ic("apple")}Continue with Apple</button>` : `<button type="button" class="big google" id="c-via">${G_MARK}Continue with Google</button>`;
/** "Send a new code" wakes up after 60 seconds. */
function again(b, fn) { let n = 60; b.disabled = true; const tick = () => { if (!b.isConnected) return; if (n <= 0) { b.disabled = false; b.textContent = "Send a new code"; return; } b.textContent = `Send a new code in ${n--} s`; setTimeout(tick, 1000); }; tick(); b.onclick = fn; }
function nameSheet() {
  acctForm(`<h1>Your name</h1><p class="lede">Used in your greeting and by your AI coach.</p>
    <form class="acct-f" novalidate><label for="c-n">First name</label><input id="c-n" autocomplete="given-name" autocapitalize="words" maxlength="60" value="${esc(state.me.name || "")}">
    <p class="err" role="alert"></p><button class="big">Save</button></form>`, "Saving…", async (q) => { await api("/account/name", { body: { name: q("#c-n").value.trim() } }); await acctDone("Name saved"); });
}
function emailSheet(email = "") {
  const l = signIn(), pw = l.password !== false, via = l.via && l.password !== true;
  const q = acctForm(`<h1>${l.email ? "Change your email" : "Add your email"}</h1><p class="lede">${!l.email ? "Apple didn't share an address with us." : l.hidden ? "Your address is hidden by Apple now." : `You use ${esc(state.me.email)} now.`} Your other devices will be logged out.</p>
    <form class="acct-f" novalidate><label for="c-new">${l.email ? "New email" : "Email"}</label><input id="c-new" type="email" autocomplete="email" inputmode="email" autocapitalize="off" value="${esc(email)}" required>
    ${pw ? `<label for="c-now">Your password</label><input id="c-now" type="password" autocomplete="current-password" required>` : ""}
    <p class="err" role="alert"></p>${pw ? `<button class="big">Send code</button>` : `<p class="small muted">${l.via} confirms it's you. Then we send a code to this email.</p>`}
    ${via ? `${pw ? `<p class="or center small muted"><span>or, without a password</span></p>` : ""}${viaButton(l)}` : ""}
    ${pw ? `<p class="center"><button type="button" class="link" id="c-forgot">Forgot password?</button></p>` : ""}</form>`, "Sending…", async (q, no, proof) => {
    const em = q("#c-new").value.trim(); if (!/.+@.+\..+/.test(em)) return no("Enter a valid email.", "#c-new");
    await api("/account/email", { body: { email: em, ...(proof ? { [l.apple ? "apple" : "google"]: {} } : { password: q("#c-now").value }) } }); emailCode(em); });
  q("#c-forgot")?.addEventListener("click", () => resetPassword(state.me.email));
}
function emailCode(em) {
  const q = acctForm(`<h1>Check your new inbox</h1><p class="lede">If ${esc(em)} can be used, a 6-digit code is there. Your email changes once you enter it here.</p>
    <form class="acct-f" novalidate>${codeField}<p class="err" role="alert"></p><button class="big">Change email</button>
    <p class="center"><button type="button" class="link" id="c-again"></button></p></form>`, "Checking…", async (q, no) => {
    const code = q("#c-code").value.replace(/\D/g, ""); if (code.length !== 6) return no("Enter the 6-digit code from the email.", "#c-code");
    await api("/account/email/confirm", { body: { code } }); await acctDone("Email changed"); });
  again(q("#c-again"), () => emailSheet(em));
}
function passwordSheet() {
  const q = acctForm(`<h1>Change your password</h1><p class="lede">You stay logged in here. Your other devices will be logged out.</p>
    <form class="acct-f" novalidate><label for="c-now">Current password</label><input id="c-now" type="password" autocomplete="current-password" required>${newPass}
    <p class="err" role="alert"></p><button class="big">Change password</button><p class="center"><button type="button" class="link" id="c-forgot">${signIn().password === null ? "No password yet, or forgot it?" : "Forgot password?"}</button></p></form>`, "Saving…", async (q, no) => {
    if (q("#c-pw").value.length < 8) return no("Password needs at least 8 characters.", "#c-pw");
    await api("/account/password", { body: { current: q("#c-now").value, password: q("#c-pw").value } }); await acctDone("Password changed"); });
  q("#c-forgot").onclick = () => signIn().password === null ? addPasswordSheet() : resetPassword(state.me.email);
}
function addPasswordSheet() {
  const l = signIn();
  acctForm(`<h1>Add a password</h1><p class="lede">Then you can also log in without ${l.via}, for example on another phone. ${l.via} keeps working.</p>
    <form class="acct-f" novalidate><p>We'll send a 6-digit code to ${l.hidden ? "your hidden Apple address. Apple passes it on to your inbox." : `${esc(state.me.email)}.`}</p><p class="err" role="alert"></p><button class="big">Send code</button></form>`, "Sending…", async () => {
    await api("/account/password/code", { method: "POST" }); addPasswordCode(); }); // = today's reset code
}
function addPasswordCode() {
  const l = signIn();
  const q = acctForm(`<h1>Check your email</h1><p class="lede">We sent a 6-digit code to ${l.hidden ? "the inbox behind your Apple address" : esc(state.me.email)}. Your other devices will be logged out.</p>
    <form class="acct-f" novalidate>${codeField}${newPass}<p class="err" role="alert"></p><button class="big">Add password</button>
    <p class="center"><button type="button" class="link" id="c-again"></button></p></form>`, "Saving…", async (q, no) => {
    const code = q("#c-code").value.replace(/\D/g, ""); if (code.length !== 6) return no("Enter the 6-digit code from the email.", "#c-code");
    if (q("#c-pw").value.length < 8) return no("Password needs at least 8 characters.", "#c-pw");
    await api("/account/password", { body: { code, password: q("#c-pw").value } }); await acctDone("Password added"); });
  again(q("#c-again"), addPasswordSheet);
}
