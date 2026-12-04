import Link from "next/link";
import { getVendors, isConfigured } from "@/lib/data/queries";
import { requireSession } from "@/lib/auth/require";
import { can } from "@/lib/domain/authz";
import { EmptyState, ErrorState, PageHeader, Panel, StatusBadge, TABLE_HEADERS } from "@/components/ui";

export default async function VendorsPage() {
  const session = await requireSession();
  if (!isConfigured()) return <ErrorState error="Supabase is not configured." />;

  let vendors;
  try {
    vendors = await getVendors();
  } catch (error) {
    return <ErrorState error={error} />;
  }

  return (
    <>
      <PageHeader
        title="Vendor register"
        description="Fictional demonstration records. Intake captures ownership, exposure inputs and screening flags."
        actions={can(session.role, "vendor.create") ? <Link href="/vendors/new" className="button">New vendor</Link> : null}
      />
      <Panel>
        {vendors.length === 0 ? <EmptyState>No vendors are visible to your account.</EmptyState> : (
          <table>
            <TABLE_HEADERS labels={["Vendor", "Category", "Owner", "Lifecycle", "Next reassessment"]} />
            <tbody>
              {vendors.map((vendor) => (
                <tr key={vendor.id}>
                  <td><Link href={`/vendors/${vendor.id}`}>{vendor.name}</Link></td>
                  <td>{vendor.category ?? "—"}</td>
                  <td>{vendor.owner_name ?? "—"}</td>
                  <td><StatusBadge status={vendor.lifecycle_status} /></td>
                  <td>{vendor.next_reassessment_date ?? "Not set"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>
    </>
  );
}
