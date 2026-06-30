'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function DatasetsIndex() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/guide/datasets/long-term-forecasting/ettm1');
  }, [router]);

  return (
    <div className="flex items-center justify-center min-h-[50vh] text-slate-400 text-sm">
      Loading datasets guide...
    </div>
  );
}
