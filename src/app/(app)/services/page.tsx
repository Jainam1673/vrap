import { getServices, isConfigured } from "@/lib/data/queries";
import { requireSession } from "@/lib/auth/require";
import { can } from "@/lib/domain/authz";
import { ActionForm } from "@/components/action-form";
import { createService } from "@/app/actions/vendors";
import { EmptyState, ErrorState, PageHeader, Panel, TABLE_HEADERS } from "@/components/ui";
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Table } from "@/components/ui/table"

export default async function ServicesPage() {
  const session = await requireSession();
  if (!isConfigured()) return <ErrorState error="Supabase is not configured." />;
  let services;
  try {
    services = await getServices();
  } catch (error) {
    return <ErrorState error={error} />;
  }

  return (
    <>
      <PageHeader title="Business services" description="Dependency view and service catalogue." />
      {can(session.role, "vendor.update") ? (
        <Panel title="Add a business service">
          <ActionForm action={createService} submitLabel="Add service">
            <label htmlFor="serviceName">Service name</label>
            <Input id="serviceName" name="name" required minLength={2} />
            <label htmlFor="serviceCriticality">Criticality (1–5)</label>
            <Input id="serviceCriticality" name="criticality" type="number" min={1} max={5} defaultValue={3} />
            <label htmlFor="serviceOwner">Internal owner</label>
            <Input id="serviceOwner" name="ownerName" />
            <label htmlFor="serviceDescription">Description</label>
            <Textarea id="serviceDescription" name="description" />
          </ActionForm>
        </Panel>
      ) : null}
      <div className="grid grid-2" style={{ marginTop: "1rem" }}>
        {services.length === 0 ? <EmptyState>No business services are visible.</EmptyState> : services.map((service) => (
          <Panel key={service.id} title={`${service.name} — criticality ${service.criticality}`}>
            <p className="muted">{service.description ?? "No description recorded."}</p>
            <p>Internal owner: <strong>{service.owner_name ?? "Not recorded"}</strong></p>
            <p>Maximum recorded concentration: <strong>{service.maxConcentration}%</strong></p>
            {service.dependencies.length === 0 ? <EmptyState>No vendors mapped to this service.</EmptyState> : (
              <Table>
                <TABLE_HEADERS labels={["Vendor", "Dependency", "Concentration"]} />
                <tbody>
                  {service.dependencies.map((d) => (
                    <tr key={`${d.vendor_id}-${d.service_id}`}>
                      <td>{d.vendorName}</td>
                      <td>{d.dependency_type}</td>
                      <td>{d.concentration_pct === null ? "Not known" : `${d.concentration_pct}%`}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Panel>
        ))}
      </div>
    </>
  );
}
