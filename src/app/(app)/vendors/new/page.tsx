import { requireSession } from "@/lib/auth/require";
import { can } from "@/lib/domain/authz";
import { ActionForm } from "@/components/action-form";
import { createVendor } from "@/app/actions/vendors";
import { EmptyState, PageHeader, Panel } from "@/components/ui";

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
          <input id="name" name="name" required maxLength={200} />

          <label htmlFor="category">Category</label>
          <input id="category" name="category" maxLength={120} />

          <label htmlFor="location">Location</label>
          <input id="location" name="location" maxLength={120} />

          <label htmlFor="ownerName">Internal owner</label>
          <input id="ownerName" name="ownerName" maxLength={120} />

          <label htmlFor="contact">Supplier contact</label>
          <input id="contact" name="contact" maxLength={120} />

          <div className="grid grid-2">
            <div>
              <label htmlFor="serviceCriticality">Service criticality (1–5)</label>
              <input id="serviceCriticality" name="serviceCriticality" type="number" min={1} max={5} defaultValue={1} />
            </div>
            <div>
              <label htmlFor="dataSensitivity">Data sensitivity (1–5)</label>
              <input id="dataSensitivity" name="dataSensitivity" type="number" min={1} max={5} defaultValue={1} />
            </div>
            <div>
              <label htmlFor="systemAccess">System access (1–5)</label>
              <input id="systemAccess" name="systemAccess" type="number" min={1} max={5} defaultValue={1} />
            </div>
            <div>
              <label htmlFor="geographicExposure">Geographic exposure (1–5)</label>
              <input id="geographicExposure" name="geographicExposure" type="number" min={1} max={5} defaultValue={1} />
            </div>
          </div>
          <p className="muted">Dependency/concentration is derived from mapped business services, not entered here.</p>

          <label><input type="checkbox" id="personalData" name="personalData" style={{ width: "auto" }} /> Processes personal data</label>
          <label><input type="checkbox" id="aiUse" name="aiUse" style={{ width: "auto" }} /> Uses AI in the supplied service</label>

          <label htmlFor="notes">Notes</label>
          <textarea id="notes" name="notes" />
        </ActionForm>
      </Panel>
    </>
  );
}
