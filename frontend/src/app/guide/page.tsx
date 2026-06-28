'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function GuideIndex() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/guide/introduction');
  }, [router]);

  return (
    <div className="flex items-center justify-center min-h-[50vh] text-slate-400 text-sm">
      Loading guide...
    </div>
  );
}
