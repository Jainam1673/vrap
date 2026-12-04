import Link from "next/link";
import { getVendors, isConfigured } from "@/lib/data/queries";
import { requireSession } from "@/lib/auth/require";
import { can } from "@/lib/domain/authz";
import { EmptyState, ErrorState, PageHeader, Panel, StatusBadge, TABLE_HEADERS } from "@/components/ui";
import { Input } from "@/components/ui/input"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { Table } from "@/components/ui/table"
import { Button } from "@/components/ui/button"

type SearchParams = Promise<{ q?: string; criticality?: string; lifecycle?: string }>;

export default async function VendorsPage({ searchParams }: { searchParams: SearchParams }) {
  const session = await requireSession();
  const filters = await searchParams;
  if (!isConfigured()) return <ErrorState error="Supabase is not configured." />;

  let vendors;
  try {
    vendors = await getVendors();
  } catch (error) {
    return <ErrorState error={error} />;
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
    return matchesQuery && matchesCriticality && matchesLifecycle;
  });

  return (
    <>
      <PageHeader
        title="Vendor register"
        description="Fictional demonstration records. Intake captures ownership, exposure inputs and screening flags."
        actions={can(session.role, "vendor.create") ? <Button nativeButton={false} render={<Link href="/vendors/new" />}>New vendor</Button> : null}
      />
      <Panel title="Filter vendors">
        <form method="get" className="stack">
          <div className="grid grid-3">
            <div>
              <label htmlFor="q">Name or category</label>
              <Input id="q" name="q" defaultValue={filters.q ?? ""} placeholder="Search…" />
            </div>
            <div>
              <label htmlFor="criticality">Service criticality</label>
              <NativeSelect id="criticality" name="criticality" defaultValue={filters.criticality ?? ""}>
                <NativeSelectOption value="">All</NativeSelectOption>
                {[1, 2, 3, 4, 5].map((n) => <NativeSelectOption key={n} value={n}>{n}</NativeSelectOption>)}
              </NativeSelect>
            </div>
            <div>
              <label htmlFor="lifecycle">Lifecycle</label>
              <NativeSelect id="lifecycle" name="lifecycle" defaultValue={filters.lifecycle ?? ""}>
                <NativeSelectOption value="">All</NativeSelectOption>
                <NativeSelectOption value="active">Active</NativeSelectOption>
                <NativeSelectOption value="under_review">Under review</NativeSelectOption>
                <NativeSelectOption value="on_hold">On hold</NativeSelectOption>
                <NativeSelectOption value="offboarded">Offboarded</NativeSelectOption>
              </NativeSelect>
            </div>
          </div>
          <div className="row">
            <button type="submit">Apply filters</button>
            <Button variant="outline" nativeButton={false} render={<Link href="/vendors" />}>Clear</Button>
          </div>
        </form>
      </Panel>
      <Panel title={`${visible.length} vendor${visible.length === 1 ? "" : "s"}`} >
        {visible.length === 0 ? <EmptyState>No vendors match these filters, or none are visible to your account.</EmptyState> : (
          <Table>
            <TABLE_HEADERS labels={["Vendor", "Category", "Criticality", "Owner", "Lifecycle", "Next reassessment"]} />
            <tbody>
              {visible.map((vendor) => (
                <tr key={vendor.id}>
                  <td><Link href={`/vendors/${vendor.id}`}>{vendor.name}</Link></td>
                  <td>{vendor.category ?? "—"}</td>
                  <td>{vendor.service_criticality} / 5</td>
                  <td>{vendor.owner_name ?? "—"}</td>
                  <td><StatusBadge status={vendor.lifecycle_status} /></td>
                  <td>{vendor.next_reassessment_date ?? "Not set"}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Panel>
    </>
  );
}
