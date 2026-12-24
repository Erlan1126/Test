// Food search: plain everyday foods come before the packaged ones, in the same shape the app already reads.
import test from "node:test";
import assert from "node:assert/strict";
const BASE = process.env.QA_API || `http://127.0.0.1:${process.env.QA_SERVER_PORT || 3100}/api`;
if (!/^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(BASE)) throw new Error("API tests only run against a local server.");
async function call(path, { body, token } = {}) {
  const res = await fetch(BASE + path, { method: body ? "POST" : "GET", headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body && JSON.stringify(body) });
  return { status: res.status, data: await res.json().catch(() => ({})) };
}
const user = async () => (await call("/auth/signup", { body: { email: `food-${Date.now().toString(36)}@example.com`, password: "correct horse 42", name: "Foodie" } })).data;

test("plain foods first, packaged foods after, same shape", async () => {
  const u = await user();
  const milk = await call("/food/search?q=milk", { token: u.token });
  assert.equal(milk.status, 200);
  const p = milk.data.products;
  assert.equal(p[0].product_name, "Milk, whole");
  const packaged = p.findIndex((x) => x.brands);
  assert.ok(packaged > 0, "a packaged food follows the plain ones");
  assert.deepEqual(Object.keys(p[0]).sort(), Object.keys(p[packaged]).sort());
  const brand = await call("/food/search?q=fairlife", { token: u.token });
  assert.ok(brand.data.products.length && brand.data.products.every((x) => x.brands), "a brand search shows only packages");
});
