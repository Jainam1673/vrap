import { getServices, isConfigured } from "@/lib/data/queries";
import { requireSession } from "@/lib/auth/require";
import { can } from "@/lib/domain/authz";
import { ActionForm } from "@/components/action-form";
import { createService } from "@/app/actions/vendors";
import {
  DataTable,
  EmptyPanel,
  ErrorPanel,
  FinePrint,
  Grid,
  PageFrame,
  Surface,
  TableBodyRows,
} from "@/components/system";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export default async function ServicesPage() {
  const session = await requireSession();
  if (!isConfigured()) return <ErrorPanel error="Supabase is not configured." />;
  let services;
  try {
    services = await getServices();
  } catch (error) {
    return <ErrorPanel error={error} />;
  }

  return (
    <PageFrame
      eyebrow="Service catalogue"
      title="Business services"
      description="Dependency view and service catalogue."
    >
      <Grid>
        {can(session.role, "vendor.update") ? (
          <Surface col={12} title="Add a business service" description="Register a service and its internal criticality.">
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
          </Surface>
        ) : null}

        {services.length === 0 ? (
          <Surface col={12} title="Service dependencies">
            <EmptyPanel>No business services are visible.</EmptyPanel>
          </Surface>
        ) : (
          services.map((service) => (
            <Surface
              key={service.id}
              col={6}
              title={`${service.name} — criticality ${service.criticality}`}
              description="Mapped vendor dependencies and recorded concentration."
            >
              <FinePrint>{service.description ?? "No description recorded."}</FinePrint>
              <p>Internal owner: <strong>{service.owner_name ?? "Not recorded"}</strong></p>
              <p>Maximum recorded concentration: <strong>{service.maxConcentration}%</strong></p>
              {service.dependencies.length === 0 ? (
                <EmptyPanel>No vendors mapped to this service.</EmptyPanel>
              ) : (
                <DataTable>
                  <TableHeader>
                    <TableRow>
                      <TableHead scope="col">Vendor</TableHead>
                      <TableHead scope="col">Dependency</TableHead>
                      <TableHead scope="col">Concentration</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBodyRows>
                    {service.dependencies.map((d) => (
                      <TableRow key={`${d.vendor_id}-${d.service_id}`}>
                        <TableCell>{d.vendorName}</TableCell>
                        <TableCell>{d.dependency_type}</TableCell>
                        <TableCell>{d.concentration_pct === null ? "Not known" : `${d.concentration_pct}%`}</TableCell>
                      </TableRow>
                    ))}
                  </TableBodyRows>
                </DataTable>
              )}
              <FinePrint>Concentration is derived from mapped dependencies; unknown values are never treated as zero.</FinePrint>
            </Surface>
          ))
        )}
      </Grid>
    </PageFrame>
  );
}
