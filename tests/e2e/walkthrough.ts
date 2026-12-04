/**
 * End-to-end SOP walkthrough against a LOCAL Supabase stack and `bun run dev`.
 * Run with: bun run test:e2e
 * Credentials are read from the gitignored .env.local; nothing is printed.
 */
import assert from "node:assert/strict";
import { chromium, type Page } from "playwright";
import { readFileSync } from "node:fs";

const env = Object.fromEntries(
  readFileSync(".env.local", "utf8")
    .split("\n")
    .filter((line) => line.includes("="))
    .map((line) => {
      const index = line.indexOf("=");
      return [line.slice(0, index), line.slice(index + 1)];
    }),
);

const BASE = env.NEXT_PUBLIC_SUPABASE_URL ? "http://127.0.0.1:3000" : "http://127.0.0.1:3000";
const accounts = {
  admin: ["admin.demo@vrap.test", env.VRAP_DEMO_ADMIN_PASSWORD],
  reviewer: ["reviewer.demo@vrap.test", env.VRAP_DEMO_REVIEWER_PASSWORD],
  approver: ["approver.demo@vrap.test", env.VRAP_DEMO_APPROVER_PASSWORD],
  vendor: ["vendor.demo@vrap.test", env.VRAP_DEMO_VENDOR_PASSWORD],
} as const;

async function signIn(page: Page, role: keyof typeof accounts) {
  const [email, password] = accounts[role];
  assert.ok(email && password, `Missing local demo credentials for ${role}`);
  await page.goto(`${BASE}/login`);
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("**/dashboard", { timeout: 30_000 });
}

async function signOut(page: Page) {
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL("**/login", { timeout: 30_000 });
}

async function expectText(page: Page, text: string) {
  await page.getByText(text, { exact: false }).first().waitFor({ timeout: 30_000 });
}

async function expectNoButton(page: Page, name: string) {
  assert.equal(await page.getByRole("button", { name }).count(), 0, `Button "${name}" should not be available`);
}

const results: string[] = [];
function pass(name: string) {
  results.push(`PASS ${name}`);
  console.log(`PASS ${name}`);
}

const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
const page = await browser.newPage();
page.on("dialog", (dialog) => dialog.accept());
page.setDefaultTimeout(30_000);

try {
  // 1. Administrator dashboard and Nimbus vendor record
  await signIn(page, "admin");
  await expectText(page, "Dashboard");
  await expectText(page, "Vendors in scope");
  await expectText(page, "Inherent risk tiers");
  await expectText(page, "Resilience watch");
  await expectText(page, "Recent audit activity");
  assert.equal(await page.getByRole("link", { name: "Exceptions" }).count(), 1);
  pass("admin sign-in and dashboard with live triage panels");

  // Vendor intake with optional initial assessment, search and persistence
  await page.goto(`${BASE}/vendors/new`);
  await page.locator("#name").fill("E2E Fixture Vendor");
  await page.locator("#category").fill("Testing");
  await page.locator("#serviceCriticality").fill("3");
  await page.locator("#startAssessment").check();
  await page.locator("#assessmentDueDate").fill("2027-12-01");
  await page.getByRole("button", { name: "Register vendor" }).click();
  await expectText(page, "Vendor registered.");
  await page.goto(`${BASE}/vendors?q=E2E`);
  await page.getByRole("link", { name: "E2E Fixture Vendor" }).click();
  await page.getByRole("tab", { name: "Assessments" }).click();
  await expectText(page, "version 1");
  pass("vendor intake with optional assessment persisted and searchable");

  await page.getByRole("link", { name: "Vendor register" }).click();
  await page.getByRole("link", { name: "Nimbus Cloud Hosting" }).click();
  await expectText(page, "Inherent exposure");
  await expectText(page, "Evidence confidence");
  await expectText(page, "Resilience readiness");
  pass("admin vendor detail with separated risk views");

  // 2. Vendor representative completes the draft assessment
  await signOut(page);
  await signIn(page, "vendor");
  await page.goto(`${BASE}/assessments/50000000-0000-0000-0000-000000000002`);
  await expectText(page, "version 2");
  const answerSelects = page.locator('select[name="answer"]');
  const count = await answerSelects.count();
  assert.ok(count >= 8, `Expected at least 8 questions, found ${count}`);
  for (let index = 0; index < count; index += 1) {
    await answerSelects.nth(index).selectOption("yes");
    await page.locator('form:has(select[name="answer"]) button[type="submit"]').nth(index).click();
    await page.waitForLoadState("networkidle");
  }
  await page.getByRole("button", { name: "Submit responses for review" }).click();
  await expectText(page, "submitted for review");
  pass("vendor representative answered and submitted the assessment");

  // 3. Vendor representative cannot see portfolio reports or other vendors
  await page.goto(`${BASE}/reports`);
  await expectText(page, "not available to your role");
  await page.goto(`${BASE}/exceptions`);
  await expectText(page, "not have access to the exception register");
  await page.goto(`${BASE}/vendors/10000000-0000-0000-0000-000000000002`);
  await expectText(page, "not found or not visible");
  pass("vendor representative role boundaries");

  // 4. Reviewer records a recommendation
  await signOut(page);
  await signIn(page, "reviewer");
  await page.goto(`${BASE}/vendors`);
  assert.equal(await page.getByRole("button", { name: "New vendor" }).count(), 1, "Reviewer should be able to intake vendors");
  await page.goto(`${BASE}/assessments/50000000-0000-0000-0000-000000000002`);
  await expectNoButton(page, "Record decision");
  await page.locator("#recommendation").selectOption("conditional");
  await page.locator("#reviewerRationale").fill("Evidence reviewed; conditional follow-up recommended for the failover exercise gap.");
  await page.getByRole("button", { name: "Record recommendation" }).click();
  await expectText(page, "Awaiting approver decision");
  pass("reviewer recommendation recorded");

  // 5. Approver records a human decision with a review horizon
  await signOut(page);
  await signIn(page, "approver");
  await page.goto(`${BASE}/vendors/new`);
  await expectText(page, "cannot register vendors");
  await page.goto(`${BASE}/assessments/50000000-0000-0000-0000-000000000002`);
  assert.equal(await page.locator('select[name="answer"]').count(), 0, "Approver must not see answer editors");
  await page.locator("#decision").selectOption("conditional");
  await page.locator("#decisionRationale").fill("Human decision: approve conditionally with a 30-day horizon and owned failover follow-up.");
  await page.locator("#horizon").fill("30");
  await page.getByRole("button", { name: "Record decision" }).click();
  await expectText(page, "Human decision recorded");
  await page.goto(`${BASE}/actions`);
  await expectText(page, "Conditional approval follow-up");
  pass("approver decision, reassessment horizon and conditional follow-up recorded");

  // 6. Authorized internal role opens reports and audit history
  await signOut(page);
  await signIn(page, "admin");
  await page.getByRole("link", { name: "Reports", exact: true }).click();
  await expectText(page, "Per-vendor summary");
  await page.getByRole("link", { name: "Nimbus Cloud Hosting" }).click();
  await page.getByRole("tab", { name: "Activity" }).click();
  await expectText(page, "Activity history");
  const exportResponse = await page.request.get(`${BASE}/reports/export`);
  assert.equal(exportResponse.status(), 200);
  assert.ok((await exportResponse.text()).includes("Nimbus"), "CSV export must include authorized vendor data");
  pass("reports, CSV export and audit trail are data-driven");

  // 7. Event-triggered reassessment preserves previous versions
  await page.goto(`${BASE}/vendors/10000000-0000-0000-0000-000000000001`);
  await page.getByRole("tab", { name: "Assessments" }).click();
  await page.locator("#triggerReason").fill("Material change: new subprocessor added in November.");
  await page.getByRole("button", { name: "Trigger reassessment" }).click();
  await expectText(page, "New assessment version");
  await page.getByRole("tab", { name: "Assessments" }).click();
  await expectText(page, "version 3");
  pass("reassessment created a new version with a reason");

  // 8. Expired/absent session cannot reach a protected route
  await signOut(page);
  await page.goto(`${BASE}/dashboard`);
  await page.waitForURL(/\/login/, { timeout: 30_000 });
  pass("unauthenticated protected route redirected to sign-in");

  console.log(`\n${results.length} end-to-end checks passed.`);
} finally {
  await browser.close();
}
