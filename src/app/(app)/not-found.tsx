import Link from "next/link";
import { Button } from "@/components/ui/button"

export default function NotFound() {
  return (
    <div className="stack">
      <h1>Not found</h1>
      <p>The record does not exist, or it is not available to your account.</p>
      <Button nativeButton={false} render={<Link href="/dashboard" />}>Return to dashboard</Button>
    </div>
  );
}
