import type { ResearchPaper } from "@/services/api";

export const RESEARCH_AREAS = [
  { name: "long_term_forecasting", title: "Long-term forecasting" },
  { name: "short_term_forecasting", title: "Short-term forecasting" },
  { name: "anomaly_detection", title: "Anomaly detection" },
  { name: "classification", title: "Classification" },
  { name: "imputation", title: "Imputation" },
] as const;

export type ResearchArea = (typeof RESEARCH_AREAS)[number]["name"];

/** Interpret legacy category labels without rewriting the paper catalogue. */
export function paperResearchAreas(
  paper: Pick<ResearchPaper, "title" | "category">,
): ResearchArea[] {
  const normalize = (value: string) =>
    value.toLowerCase().replace(/[_–—-]+/g, " ");
  const category = normalize(paper.category);
  const title = normalize(paper.title);
  // A curated task takes precedence over techniques mentioned in its title.
  const namedCategory =
    /anomal|outlier|classif|imput|forecast|missing (?:data|value|observation)|interpolat/.test(
      category,
    );
  const text = namedCategory ? category : title;
  const areas = new Set<ResearchArea>();
  if (/anomal|outlier/.test(text)) areas.add("anomaly_detection");
  if (/classif/.test(text)) areas.add("classification");
  if (/imput|missing (?:data|value|observation)|interpolat/.test(text))
    areas.add("imputation");
  // A specific title refines a broad legacy "Time Series Forecasting" category.
  // An unspecified forecasting horizon belongs to both forecasting areas.
  if (/forecast|\bm4\b/.test(text)) {
    const categoryHasHorizon = /(?:long|short)\s*(?:term|horizon)|\bm4\b/.test(
      category,
    );
    const horizon = categoryHasHorizon ? category : title;
    const long = /long\s*(?:term|horizon)/.test(horizon);
    const short = /short\s*(?:term|horizon)|\bm4\b/.test(horizon);
    if (long || !short) areas.add("long_term_forecasting");
    if (short || !long) areas.add("short_term_forecasting");
  }
  return RESEARCH_AREAS.filter((area) => areas.has(area.name)).map(
    (area) => area.name,
  );
}
