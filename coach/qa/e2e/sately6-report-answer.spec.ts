// "Report this answer" in Coach: only the answer and the reason leave the phone, and our own fixed safety answers don't have it.
import { test, expect, signUpAndSetup, dismissPaywall, makePro } from "./fixtures";
import { UI } from "./ui";
import type { Page } from "@playwright/test";
const link = (page: Page) => page.getByRole("button", { name: "Report this answer" });
const ask = async (page: Page, text: string) => { await page.locator("#cmsg").fill(text); await page.locator("#cmsg").press("Enter"); };
const ready = async (page: Page) => {
  await signUpAndSetup(page); await dismissPaywall(page); await makePro(page); await page.reload(); await expect(page.locator("#meals")).toBeVisible();
  await page.locator("#tabs").getByText("Coach", { exact: true }).click(); await ask(page, "What should I eat tonight?");
  await page.locator("#sheet").getByRole("button", { name: /^allow/i }).click(); await expect(link(page)).toBeVisible();
};

for (const platform of ["ios", "android"] as const) test.describe(platform, () => {
  test.use({ qa: { platform } as any, viewport: { width: 360, height: 780 } });
  test(`${platform}: a report sends the one answer and the reason, once`, async ({ app: page }) => {
    await ready(page);
    const answer = (await page.locator(".bubble.ai").last().innerText()).trim();
    const sent: any[] = []; page.on("request", (r) => { if (r.method() === "POST" && /\/feedback$/.test(r.url())) sent.push(r.postDataJSON()); });
    expect((await link(page).boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await link(page).click(); const send = page.getByRole("button", { name: "Send report" });
    await expect(send).toBeDisabled(); await expect(page.locator(".report-quote")).toBeVisible();
    await expect(UI.sheet(page)).toContainText("Your own messages don't.");
    await page.waitForTimeout(500);
    await UI.sheet(page).getByText("It's wrong").click(); await expect(send).toBeEnabled();
    await expect(send, "a button that can be tapped looks like one").toHaveCSS("background-color", "rgb(28, 24, 21)");
    if (process.env.QA_SHOTS) for (const c of ["light", "dark"] as const) { await page.emulateMedia({ colorScheme: c }); await page.waitForTimeout(500); await page.screenshot({ path: `${process.env.QA_SHOTS}/report-sheet-${platform}-${c}.png` }); }
    await UI.sheet(page).getByText("It could be unsafe").click(); await send.click();
    await expect(UI.toast(page)).toContainText("Your report was sent"); await expect(page.locator("#screen")).toContainText("Reported. Thank you."); await expect(link(page)).toHaveCount(0);
    expect(sent).toHaveLength(1); expect(Object.keys(sent[0]).sort()).toEqual(["build", "kind", "reason", "screen", "text"]);
    expect(sent[0]).toMatchObject({ kind: "answer", reason: "unsafe", screen: "coach" }); expect(sent[0].text).not.toContain("tonight"); expect(answer).toContain(sent[0].text.slice(0, 30));
    if (process.env.QA_SHOTS) { await ask(page, "And for lunch?"); await expect(link(page)).toBeVisible(); for (const c of ["light", "dark"] as const) { await page.emulateMedia({ colorScheme: c }); await page.waitForTimeout(3500); await page.screenshot({ path: `${process.env.QA_SHOTS}/report-chat-${platform}-${c}.png` }); } }
    await page.reload(); await page.locator("#tabs").getByText("Coach", { exact: true }).click(); await expect(page.locator("#screen")).toContainText("Reported. Thank you.");
  });
});

test("our own safety answer has no report link", async ({ app: page }) => {
  await ready(page); await ask(page, "I can't keep water down"); await expect(page.locator(".bubble.ai").last()).toContainText(/doctor|911|care/i);
  await expect(page.locator(".bubble.ai")).toHaveCount(2); await expect(link(page)).toHaveCount(1);
});

test("a report that can't be sent says so and can be tried again", async ({ app: page }) => {
  await ready(page); await page.route(/\/api\/feedback$/, (r) => r.abort("internetdisconnected"));
  await link(page).click(); await UI.sheet(page).getByText("It's wrong").click(); const send = page.getByRole("button", { name: "Send report" }); await send.click();
  await expect(page.locator("#rp-err")).not.toHaveText(""); await expect(send).toBeEnabled();
});
