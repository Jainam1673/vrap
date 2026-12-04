import { requireSession } from "@/lib/auth/require";
import { can } from "@/lib/domain/authz";
import { ActionForm } from "@/components/action-form";
import { createVendor } from "@/app/actions/vendors";
import { EmptyState, PageHeader, Panel } from "@/components/ui";
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { FormCheckbox } from "@/components/form-checkbox"

export default async function NewVendorPage() {
  const session = await requireSession();
  if (!can(session.role, "vendor.create")) {
    return <EmptyState>Your role cannot register vendors. This is enforced on the server.</EmptyState>;
  }

  return (
    <>
      <PageHeader title="Register a vendor" description="Use fictional records only. Exposure uses a 1 (very low) to 5 (very high) scale." />
      <Panel title="Vendor profile">
        <ActionForm action={createVendor} submitLabel="Register vendor">
          <label htmlFor="name">Vendor name</label>
          <Input id="name" name="name" required maxLength={200} />

          <label htmlFor="category">Category</label>
          <Input id="category" name="category" maxLength={120} />

          <label htmlFor="location">Location</label>
          <Input id="location" name="location" maxLength={120} />

          <label htmlFor="ownerName">Internal owner</label>
          <Input id="ownerName" name="ownerName" maxLength={120} />

          <label htmlFor="contact">Supplier contact</label>
          <Input id="contact" name="contact" maxLength={120} />

          <div className="grid grid-2">
            <div>
              <label htmlFor="serviceCriticality">Service criticality (1–5)</label>
              <Input id="serviceCriticality" name="serviceCriticality" type="number" min={1} max={5} defaultValue={1} />
            </div>
            <div>
              <label htmlFor="dataSensitivity">Data sensitivity (1–5)</label>
              <Input id="dataSensitivity" name="dataSensitivity" type="number" min={1} max={5} defaultValue={1} />
            </div>
            <div>
              <label htmlFor="systemAccess">System access (1–5)</label>
              <Input id="systemAccess" name="systemAccess" type="number" min={1} max={5} defaultValue={1} />
            </div>
            <div>
              <label htmlFor="geographicExposure">Geographic exposure (1–5)</label>
              <Input id="geographicExposure" name="geographicExposure" type="number" min={1} max={5} defaultValue={1} />
            </div>
          </div>
          <p className="muted">Dependency/concentration is derived from mapped business services, not entered here.</p>

          <FormCheckbox name="personalData" label="Processes personal data" />
          <FormCheckbox name="aiUse" label="Uses AI in the supplied service" />

          <label htmlFor="notes">Notes</label>
          <Textarea id="notes" name="notes" />

          <FormCheckbox name="startAssessment" label="Start an initial assessment now" />
          <label htmlFor="assessmentDueDate">Initial assessment due date (optional)</label>
          <Input id="assessmentDueDate" name="assessmentDueDate" type="date" />
        </ActionForm>
      </Panel>
    </>
  );
}
