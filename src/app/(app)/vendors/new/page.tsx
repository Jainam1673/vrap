import type { ReactNode } from "react";
import { requireSession } from "@/lib/auth/require";
import { can } from "@/lib/domain/authz";
import { ActionForm } from "@/components/action-form";
import { createVendor } from "@/app/actions/vendors";
import { EmptyPanel, FinePrint, FormGrid, Grid, PageFrame, Surface } from "@/components/system";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormCheckbox } from "@/components/form-checkbox";

function Field({ label, htmlFor, children, full = false }: { label: string; htmlFor: string; children: ReactNode; full?: boolean }) {
  return (
    <div className={full ? "col-span-12" : "col-span-12 sm:col-span-6"}>
      <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium">{label}</label>
      {children}
    </div>
  );
}

export default async function NewVendorPage() {
  const session = await requireSession();
  if (!can(session.role, "vendor.create")) {
    return <EmptyPanel title="Access restricted">Your role cannot register vendors. This is enforced on the server.</EmptyPanel>;
  }

  return (
    <PageFrame
      eyebrow="Intake"
      title="Register a vendor"
      description="Use fictional records only. Exposure uses a 1 (very low) to 5 (very high) scale."
    >
      <Grid>
        <Surface col={12} title="Vendor profile" description="Ownership, classification and exposure inputs">
          <ActionForm action={createVendor} submitLabel="Register vendor">
            <FormGrid>
              <Field label="Vendor name" htmlFor="name" full>
                <Input id="name" name="name" required maxLength={200} />
              </Field>
              <Field label="Category" htmlFor="category">
                <Input id="category" name="category" maxLength={120} />
              </Field>
              <Field label="Location" htmlFor="location">
                <Input id="location" name="location" maxLength={120} />
              </Field>
              <Field label="Internal owner" htmlFor="ownerName">
                <Input id="ownerName" name="ownerName" maxLength={120} />
              </Field>
              <Field label="Supplier contact" htmlFor="contact">
                <Input id="contact" name="contact" maxLength={120} />
              </Field>
              <Field label="Service criticality (1–5)" htmlFor="serviceCriticality">
                <Input id="serviceCriticality" name="serviceCriticality" type="number" min={1} max={5} defaultValue={1} />
              </Field>
              <Field label="Data sensitivity (1–5)" htmlFor="dataSensitivity">
                <Input id="dataSensitivity" name="dataSensitivity" type="number" min={1} max={5} defaultValue={1} />
              </Field>
              <Field label="System access (1–5)" htmlFor="systemAccess">
                <Input id="systemAccess" name="systemAccess" type="number" min={1} max={5} defaultValue={1} />
              </Field>
              <Field label="Geographic exposure (1–5)" htmlFor="geographicExposure">
                <Input id="geographicExposure" name="geographicExposure" type="number" min={1} max={5} defaultValue={1} />
              </Field>
              <div className="col-span-12">
                <FinePrint>Dependency/concentration is derived from mapped business services, not entered here.</FinePrint>
              </div>
              <div className="col-span-12 sm:col-span-6">
                <FormCheckbox name="personalData" label="Processes personal data" />
              </div>
              <div className="col-span-12 sm:col-span-6">
                <FormCheckbox name="aiUse" label="Uses AI in the supplied service" />
              </div>
              <Field label="Notes" htmlFor="notes" full>
                <Textarea id="notes" name="notes" />
              </Field>
              <div className="col-span-12">
                <FormCheckbox name="startAssessment" label="Start an initial assessment now" />
              </div>
              <Field label="Initial assessment due date (optional)" htmlFor="assessmentDueDate">
                <Input id="assessmentDueDate" name="assessmentDueDate" type="date" />
              </Field>
            </FormGrid>
          </ActionForm>
        </Surface>
      </Grid>
    </PageFrame>
  );
}
