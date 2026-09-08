'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { FLAT_DATASETS } from '@/components/ThemeLayout';

/** /guide/datasets has no page of its own — send readers to the first dataset in
 *  the sidebar's reading order, so reordering that list moves this target too. */
export default function DatasetsIndex() {
  const router = useRouter();

  useEffect(() => {
    router.replace(FLAT_DATASETS[0].href);
  }, [router]);

  return (
    <div className="flex items-center justify-center min-h-[50vh] text-slate-400 text-sm">
      Loading datasets guide...
    </div>
  );
}
