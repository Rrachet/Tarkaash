import { cn } from "@/lib/cn";

/** A soft shimmering block. Motion is disabled for people who prefer reduced motion. */
export function Bone({ className }: { className?: string }) {
  return <div aria-hidden className={cn("animate-pulse rounded-xl bg-cream-200 motion-reduce:animate-none", className)} />;
}

function Busy({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div role="status" aria-live="polite" aria-busy="true" className={className}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

export function CardGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="card overflow-hidden">
          <Bone className="aspect-[16/10] rounded-none" />
          <div className="space-y-2.5 p-4"><Bone className="h-5 w-3/4" /><Bone className="h-4 w-1/2" /><Bone className="mt-4 h-4 w-full" /></div>
        </div>
      ))}
    </div>
  );
}

export function ExploreSkeleton() {
  return (
    <Busy label="Loading providers…">
      <section className="bg-teal-deep">
        <div className="container-page space-y-4 py-10 sm:py-14">
          <Bone className="h-4 w-40 bg-white/10" /><Bone className="h-10 w-2/3 bg-white/10" /><Bone className="h-5 w-1/2 bg-white/10" />
          <Bone className="mt-6 h-16 w-full rounded-2xl bg-white/15" />
        </div>
      </section>
      <div className="container-page flex gap-2 overflow-hidden py-3">{Array.from({ length: 7 }, (_, i) => <Bone key={i} className="h-10 w-28 shrink-0 rounded-full" />)}</div>
      <section className="container-page py-10"><Bone className="mb-6 h-5 w-40" /><CardGridSkeleton /></section>
    </Busy>
  );
}

export function ProfileSkeleton() {
  return (
    <Busy label="Loading profile…">
      <section className="bg-teal-deep">
        <div className="container-page flex flex-col gap-6 py-10 sm:flex-row sm:items-end">
          <Bone className="size-32 rounded-full bg-white/15" />
          <div className="flex-1 space-y-3"><Bone className="h-5 w-32 bg-white/10" /><Bone className="h-10 w-2/3 bg-white/10" /><Bone className="h-5 w-1/2 bg-white/10" /></div>
        </div>
      </section>
      <div className="container-page grid gap-8 py-10 lg:grid-cols-[1fr_400px]">
        <div className="space-y-4"><Bone className="h-11 w-80" />{Array.from({ length: 3 }, (_, i) => <Bone key={i} className="h-36 w-full rounded-2xl" />)}</div>
        <Bone className="h-[520px] w-full rounded-2xl" />
      </div>
    </Busy>
  );
}

export function PortalListSkeleton({ rows = 8 }: { rows?: number }) {
  return (
    <Busy label="Loading…">
      <div className="mb-6 space-y-2"><Bone className="h-8 w-64" /><Bone className="h-4 w-96 max-w-full" /></div>
      <div className="mb-5 flex gap-2 overflow-hidden">{Array.from({ length: 5 }, (_, i) => <Bone key={i} className="h-10 w-28 shrink-0 rounded-full" />)}</div>
      <div className="card divide-y divide-line">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="grid grid-cols-[120px_1fr_100px] items-center gap-4 px-5 py-4"><Bone className="h-4" /><Bone className="h-4 w-4/5" /><Bone className="h-6 rounded-full" /></div>
        ))}
      </div>
    </Busy>
  );
}
