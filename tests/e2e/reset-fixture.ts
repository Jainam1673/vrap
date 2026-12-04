/**
 * Resets ONLY the local demo assessment fixture so the E2E walkthrough can be
 * repeated. This must never be pointed at a shared or production database.
 */
import { spawnSync } from "node:child_process";

const ASSESSMENT = "50000000-0000-0000-0000-000000000002";
const VENDOR = "10000000-0000-0000-0000-000000000001";
const sql = `
update public.assessment set status='draft', submitted_at=null, reviewer_rationale=null,
  recommendation=null, recommendation_by=null, decision=null, decision_rationale=null,
  decision_by=null, decision_at=null, reassessment_horizon_days=null
  where id='${ASSESSMENT}';
delete from public.response_evidence where response_id in
  (select id from public.response where assessment_id='${ASSESSMENT}');
delete from public.response where assessment_id='${ASSESSMENT}';
delete from public.risk_score_record where assessment_id='${ASSESSMENT}';
delete from public.remediation_action where title='Conditional approval follow-up'
  and vendor_id='${VENDOR}';
delete from public.assessment where vendor_id='${VENDOR}' and version > 2;
delete from public.reassessment_trigger where vendor_id='${VENDOR}';
delete from public.vendor where name='E2E Fixture Vendor';
`;

const result = spawnSync(
  "psql",
  ["-h", "127.0.0.1", "-p", "54322", "-U", "postgres", "-d", "postgres", "-q", "-c", sql],
  { env: { ...process.env, PGPASSWORD: "postgres" }, encoding: "utf8" },
);
if (result.status !== 0) {
  console.error(result.stderr);
  throw new Error("Local fixture reset failed. Check that bunx supabase start is running.");
}
console.log("Local demo fixture reset.");
