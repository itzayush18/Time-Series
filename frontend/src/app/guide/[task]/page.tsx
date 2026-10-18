"use client";

import { useParams } from "next/navigation";
import DynamicGuidePage from "@/components/DynamicGuidePage";
import { canonicalTaskName, taskLabel } from "@/lib/tasks";
import { routeSegment } from "@/lib/guide-content";

/**
 * One route for every task guide. The prose lives in `Task.content`, so a task
 * an admin creates gets a guide page without a new file here — this replaced
 * five near-identical page.tsx files.
 *
 * Static siblings (/guide/introduction, /guide/datasets) take precedence over
 * this dynamic segment, so they are unaffected.
 */
export default function TaskGuidePage() {
  const params = useParams();
  const slug = routeSegment(String(params?.task ?? ""));
  const taskName = canonicalTaskName(slug);

  return (
    <DynamicGuidePage
      slug={`guide/${slug}`}
      breadcrumbLabel={taskLabel(taskName)}
      taskName={taskName}
    />
  );
}
