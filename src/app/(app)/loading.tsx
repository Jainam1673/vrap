import { Skeleton } from "@/components/ui/skeleton";

const bone = "rounded-sm bg-[#dfe5f6] motion-reduce:animate-none";

export default function Loading() {
  return (
    <div className="flex flex-col gap-4" role="status" aria-live="polite">
      <Skeleton className={`${bone} h-8 w-64`} />
      <Skeleton className={`${bone} h-4 w-96 max-w-full`} />
      <div
        aria-hidden
        className="h-[3px] w-48 rounded-full motion-reduce:animate-none"
        style={{ background: "linear-gradient(90deg, #6f8cff, #a8b9ff 60%, #ff7a59)" }}
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Skeleton className={`${bone} h-24`} />
        <Skeleton className={`${bone} h-24`} />
        <Skeleton className={`${bone} h-24`} />
      </div>
      <Skeleton className={`${bone} h-64 w-full`} />
      <span className="sr-only">Loading authorized records…</span>
    </div>
  );
}
