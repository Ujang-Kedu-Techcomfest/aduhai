import { Suspense } from "react";
import { requireRole } from "@/server/auth";

// Guard di dalam Suspense: membaca cookie tidak boleh di luar boundary (Cache Components).
async function Guard({ children }: { children: React.ReactNode }) {
  await requireRole("warga");
  return children;
}

export default function LayoutWarga({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={null}>
      <Guard>{children}</Guard>
    </Suspense>
  );
}
