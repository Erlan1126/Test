// Row 33, look only (Design, Dec 24): what Edit meal turns into after Save when the new name is a different food.
// Each returns the inside of the same sheet. `ic`, `esc`, `AI_TAG` are app.js's own. Nothing here decides or saves.
const rnRow = (id, icon, label, sub, tags = "") => `<button type="button" id="${id}">${ic(icon)}<span class="grow1">${label}<span class="sub">${sub}</span></span>${tags}${ic("chevron-right", "chev")}</button>`;
const rnNum = (v, u) => (v == null ? "–" : `${Math.round(v)}${u}`);

/** 1. The question. mode: "ai" (AI on), "off" (AI off or declined), "free" (free account, no check left) */
function renameAsk(oldName, newName, mode) {
  const estimate = rnRow("rn-ai", "sparkle", mode === "free" ? "Different food, AI estimate" : "Different food, estimate again", mode === "free" ? "Compare it before you decide" : "Compare a new AI estimate first", mode === "free" ? `<span class="pro-word">Pro</span>` : "");
  const search = rnRow("rn-find", "search", "Different food, search foods", mode === "free" ? "Free. Compare its numbers first" : "Compare its numbers first");
  const same = rnRow("rn-same", "pencil", "Same food, new name", "The numbers stay as they are");
  return `<h1>Is this a different food?</h1>
    <p class="muted rn-names">You changed ${esc(oldName)} to <b>${esc(newName)}</b>.</p>
    <div class="list rn-pick">${mode === "ai" ? estimate : search}${mode === "free" ? estimate : ""}${same}</div>`;
}

/** 2. Old and new, side by side. from: "ai" or "search" */
function renameCompare(oldName, newName, a, b, amount, from = "ai") {
  const rows = [["protein_g", "Protein", " g"], ["fiber_g", "Fiber", " g"], ["calories", "Calories", ""], ["carbs_g", "Carbs", " g"], ["fat_g", "Fat", " g"], ["sugar_g", "Sugar", " g"]]
    .filter(([f]) => a[f] != null || b[f] != null);
  return `<h1>Old and new numbers</h1>
    <div class="card rn-card"><table class="rn-table"><thead><tr><td></td><th scope="col"><small>Old</small><span>${esc(oldName)}</span></th><th scope="col" class="new"><small>New</small><span>${esc(newName)}</span></th></tr></thead>
    <tbody>${rows.map(([f, t, u], i) => `<tr${i < 3 ? ' class="main"' : ""}><th scope="row">${t}</th><td>${rnNum(a[f], u)}</td><td class="new">${rnNum(b[f], u)}</td></tr>`).join("")}</tbody></table></div>
    <p class="small muted">${from === "ai" ? `${ic("sparkle", "sm")} AI estimate for ${esc(amount)}. It can be off.` : `From the food database, for ${esc(amount)}.`} The new name is kept either way.</p>
    <div class="actions"><button type="button" class="big" id="rn-new">Use new numbers</button><button type="button" class="ghost" id="rn-old">Keep old numbers</button></div>`;
}
