import Link from "next/link";
import { Button } from "@/components/ui/button";
import { PageFrame, Surface } from "@/components/system";

export default function NotFound() {
  return (
    <PageFrame
      eyebrow="404 · Not found"
      title="Not found"
      description="The record does not exist, or it is not available to your account."
    >
      <Surface col={8}>
        <div className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">
            The page may have moved, or your role may not have access to this record. Return to the dashboard to continue.
          </p>
          <div>
            <Button nativeButton={false} render={<Link href="/dashboard" />}>Return to dashboard</Button>
          </div>
        </div>
      </Surface>
    </PageFrame>
  );
}
