import type { DatasetRead, PageContentSummary, TaskRead } from "@/services/api";
import { BENCHMARK_TASKS } from "./benchmark-catalog";
import { datasetGuideHref, findGuideDataset } from "./guide-content";
import { canonicalTaskName, taskLabel, taskSlug } from "./tasks";

export type CmsPage =
  | {
      kind: "page";
      slug: string;
      title: string;
      content: string;
      record: PageContentSummary;
    }
  | {
      kind: "task";
      slug: string;
      title: string;
      content: string;
      record: TaskRead;
    }
  | {
      kind: "dataset";
      slug: string;
      title: string;
      content: string;
      record: DatasetRead;
    };

/** The same content source used by public readers wins over old page copies. */
export function resolveCmsPage(
  slug: string,
  pages: PageContentSummary[],
  tasks: TaskRead[],
  datasets: DatasetRead[],
): CmsPage | undefined {
  const parts = slug.split("/");
  if (parts[0] === "guide" && parts[1] === "datasets") {
    const record = findGuideDataset(datasets, parts.slice(3).join("/"));
    return record
      ? {
          kind: "dataset",
          slug,
          title: record.name,
          content: record.content ?? "",
          record,
        }
      : undefined;
  }
  const task =
    parts[0] === "guide" && parts.length === 2 && parts[1] !== "introduction"
      ? tasks.find(
          (t) => canonicalTaskName(t.name) === canonicalTaskName(parts[1]),
        )
      : undefined;
  if (task)
    return {
      kind: "task",
      slug,
      title: taskLabel(task.name),
      content: task.content ?? "",
      record: task,
    };
  const page = pages.find((p) => p.slug === slug);
  return page
    ? {
        kind: "page",
        slug,
        title: page.title,
        content: "",
        record: page,
      }
    : undefined;
}

export function cmsPages(
  pages: PageContentSummary[],
  tasks: TaskRead[],
  datasets: DatasetRead[],
): CmsPage[] {
  const slugs = new Set(
    pages
      .filter((p) => !p.slug.startsWith("guide/datasets/"))
      .map((p) => p.slug),
  );
  tasks.forEach((t) => slugs.add(`guide/${taskSlug(t.name)}`));
  datasets.forEach((d) => {
    const task = BENCHMARK_TASKS.find((t) => t.datasets.includes(d.name));
    slugs.add(
      decodeURIComponent(datasetGuideHref(d.name, task?.name).slice(1)),
    );
  });
  return [...slugs]
    .map((s) => resolveCmsPage(s, pages, tasks, datasets))
    .filter((p): p is CmsPage => !!p);
}
