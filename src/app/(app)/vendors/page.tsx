import Link from "next/link";
import type { ReactNode } from "react";
import { getVendors, isConfigured } from "@/lib/data/queries";
import { requireSession } from "@/lib/auth/require";
import { can } from "@/lib/domain/authz";
import {
  DataTable,
  EmptyPanel,
  ErrorPanel,
  FormActions,
  FormGrid,
  Grid,
  PageFrame,
  StatusPill,
  Surface,
  TableBodyRows,
} from "@/components/system";
import { TableHead, TableHeader, TableRow, TableCell } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Button } from "@/components/ui/button";

type SearchParams = Promise<{ q?: string; criticality?: string; lifecycle?: string; risk?: string }>;

function Field({ label, htmlFor, children }: { label: string; htmlFor: string; children: ReactNode }) {
  return (
    <div className="col-span-12 sm:col-span-6">
      <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium">{label}</label>
      {children}
    </div>
  );
}

export default async function VendorsPage({ searchParams }: { searchParams: SearchParams }) {
  const session = await requireSession();
  const filters = await searchParams;
  if (!isConfigured()) return <ErrorPanel error="Supabase is not configured." />;

  let vendors;
  try {
    vendors = await getVendors();
  } catch (error) {
    return <ErrorPanel error={error} />;
  }

  const query = (filters.q ?? "").trim().toLowerCase();
  const visible = vendors.filter((vendor) => {
    const matchesQuery =
      query.length === 0 ||
      vendor.name.toLowerCase().includes(query) ||
      (vendor.category ?? "").toLowerCase().includes(query);
    const matchesCriticality =
      !filters.criticality || String(vendor.service_criticality) === filters.criticality;
    const matchesLifecycle = !filters.lifecycle || vendor.lifecycle_status === filters.lifecycle;
    const matchesRisk = !filters.risk || vendor.riskBand === filters.risk;
    return matchesQuery && matchesCriticality && matchesLifecycle && matchesRisk;
  });

  return (
    <PageFrame
      eyebrow="Portfolio"
      title="Vendor register"
      description="Fictional demonstration records. Intake captures ownership, exposure inputs and screening flags."
      actions={can(session.role, "vendor.create") ? <Button nativeButton={false} render={<Link href="/vendors/new" />}>New vendor</Button> : null}
    >
      <Grid>
        <Surface col={12} title="Filter vendors">
          <form method="get" className="flex flex-col gap-3">
            <FormGrid>
              <Field label="Name or category" htmlFor="q">
                <Input id="q" name="q" defaultValue={filters.q ?? ""} placeholder="Search…" />
              </Field>
              <Field label="Service criticality" htmlFor="criticality">
                <NativeSelect id="criticality" name="criticality" defaultValue={filters.criticality ?? ""}>
                  <NativeSelectOption value="">All</NativeSelectOption>
                  {[1, 2, 3, 4, 5].map((n) => <NativeSelectOption key={n} value={n}>{n}</NativeSelectOption>)}
                </NativeSelect>
              </Field>
              <Field label="Risk band" htmlFor="risk">
                <NativeSelect id="risk" name="risk" defaultValue={filters.risk ?? ""}>
                  <NativeSelectOption value="">All</NativeSelectOption>
                  <NativeSelectOption value="low">Low</NativeSelectOption>
                  <NativeSelectOption value="medium">Medium</NativeSelectOption>
                  <NativeSelectOption value="high">High</NativeSelectOption>
                  <NativeSelectOption value="critical">Critical</NativeSelectOption>
                </NativeSelect>
              </Field>
              <Field label="Lifecycle" htmlFor="lifecycle">
                <NativeSelect id="lifecycle" name="lifecycle" defaultValue={filters.lifecycle ?? ""}>
                  <NativeSelectOption value="">All</NativeSelectOption>
                  <NativeSelectOption value="active">Active</NativeSelectOption>
                  <NativeSelectOption value="under_review">Under review</NativeSelectOption>
                  <NativeSelectOption value="on_hold">On hold</NativeSelectOption>
                  <NativeSelectOption value="offboarded">Offboarded</NativeSelectOption>
                </NativeSelect>
              </Field>
            </FormGrid>
            <FormActions>
              <Button type="submit">Apply filters</Button>
              <Button variant="outline" nativeButton={false} render={<Link href="/vendors" />}>Clear</Button>
            </FormActions>
          </form>
        </Surface>

        <Surface col={12} title={`${visible.length} vendor${visible.length === 1 ? "" : "s"}`}>
          {visible.length === 0 ? (
            <EmptyPanel>No vendors match these filters, or none are visible to your account.</EmptyPanel>
          ) : (
            <DataTable>
              <TableHeader>
                <TableRow>
                  <TableHead scope="col">Vendor</TableHead>
                  <TableHead scope="col">Category</TableHead>
                  <TableHead scope="col">Criticality</TableHead>
                  <TableHead scope="col">Risk</TableHead>
                  <TableHead scope="col">Owner</TableHead>
                  <TableHead scope="col">Lifecycle</TableHead>
                  <TableHead scope="col">Next reassessment</TableHead>
                </TableRow>
              </TableHeader>
              <TableBodyRows>
                {visible.map((vendor) => (
                  <TableRow key={vendor.id}>
                    <TableCell><Link href={`/vendors/${vendor.id}`}>{vendor.name}</Link></TableCell>
                    <TableCell>{vendor.category ?? "—"}</TableCell>
                    <TableCell>{vendor.service_criticality} / 5</TableCell>
                    <TableCell>
                      {vendor.riskBand ? <StatusPill status={vendor.riskBand} /> : <span className="text-xs text-muted-foreground">Not scored</span>}
                      {vendor.riskScore !== null ? <span className="mt-1 block text-xs text-muted-foreground">{Number(vendor.riskScore).toFixed(1)} / 100</span> : null}
                    </TableCell>
                    <TableCell>{vendor.owner_name ?? "—"}</TableCell>
                    <TableCell><StatusPill status={vendor.lifecycle_status} /></TableCell>
                    <TableCell>{vendor.next_reassessment_date ?? "Not set"}</TableCell>
                  </TableRow>
                ))}
              </TableBodyRows>
            </DataTable>
          )}
        </Surface>
      </Grid>
    </PageFrame>
  );
}
