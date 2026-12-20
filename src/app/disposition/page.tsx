import { Suspense } from "react";
import { DispositionWorkbench } from "@/components/DispositionWorkbench";

export const dynamic = "force-dynamic";

export default function DispositionPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
          Loading Disposition Workbench…
        </div>
      }
    >
      <DispositionWorkbench />
    </Suspense>
  );
}
