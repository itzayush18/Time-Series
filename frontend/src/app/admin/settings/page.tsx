"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

export default function AdminSettingsRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    // Redirect to the new landing page editor
    router.replace("/admin/landing");
  }, [router]);

  return (
    <div className="flex h-screen w-screen items-center justify-center bg-slate-50">
      <div className="flex flex-col items-center gap-3">
        <Loader2 className="h-8 w-8 text-amber-500 animate-spin" />
        <p className="text-sm font-medium text-slate-500">
          Redirecting to Landing Page Settings...
        </p>
      </div>
    </div>
  );
}
