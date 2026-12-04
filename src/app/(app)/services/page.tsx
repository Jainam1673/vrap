import { getServices, isConfigured } from "@/lib/data/queries";
import { requireSession } from "@/lib/auth/require";
import { EmptyState, ErrorState, PageHeader, Panel, TABLE_HEADERS } from "@/components/ui";

export default async function ServicesPage() {
  await requireSession();
  if (!isConfigured()) return <ErrorState error="Supabase is not configured." />;
  let services;
  try {
    services = await getServices();
  } catch (error) {
    return <ErrorState error={error} />;
  }

  return (
    <>
      <PageHeader title="Business services" description="Dependency view. Service-catalogue administration is intentionally not exposed here." />
      <div className="grid grid-2">
        {services.length === 0 ? <EmptyState>No business services are visible.</EmptyState> : services.map((service) => (
          <Panel key={service.id} title={`${service.name} — criticality ${service.criticality}`}>
            <p className="muted">{service.description ?? "No description recorded."}</p>
            <p>Maximum recorded concentration: <strong>{service.maxConcentration}%</strong></p>
            {service.dependencies.length === 0 ? <EmptyState>No vendors mapped to this service.</EmptyState> : (
              <table>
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
              </table>
            )}
          </Panel>
        ))}
      </div>
    </>
  );
}
