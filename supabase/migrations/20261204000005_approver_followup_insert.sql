-- Conditional approvals create one owned follow-up action. The original
-- remediation_action INSERT policy covers admin/reviewer and vendor
-- representatives only, so an approver's follow-up insert was silently denied.
-- This policy is limited to the exact system-generated follow-up title.
create policy remediation_action_conditional_followup_insert on public.remediation_action
  for insert to authenticated
  with check (
    public.vrap_is_approver()
    and title = 'Conditional approval follow-up'
  );
