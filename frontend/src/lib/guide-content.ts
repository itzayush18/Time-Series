/** Shared content rules for public guides and their admin editors. */
export const GUIDE_CONTENT_READY = "guide:content-ready";

export function routeSegment(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

const DATASET_ALIASES: Record<string, string> = {
  electricity: "ECL",
  "ethanol-concentration": "EthanolConcentration",
  "face-detection": "FaceDetection",
  "japanese-vowels": "JapaneseVowels",
  pemso3: "PEMS03",
  pemso4: "PEMS04",
  pemso7: "PEMS07",
  pemso8: "PEMS08",
};

export function datasetIdentity(value: string): string {
  return (DATASET_ALIASES[value.toLowerCase()] ?? value)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

export function findGuideDataset<T extends { name: string }>(
  datasets: T[],
  name: string,
): T | undefined {
  const exact = datasets.find((d) => d.name === name);
  if (exact) return exact;
  const matches = datasets.filter(
    (d) => datasetIdentity(d.name) === datasetIdentity(name),
  );
  return matches.length === 1 ? matches[0] : undefined;
}

export function sameDatasetGuide(left: string, right: string): boolean {
  const a = left.split("/").map(routeSegment),
    b = right.split("/").map(routeSegment);
  return (
    a.length === 5 &&
    b.length === 5 &&
    a[1] === "guide" &&
    b[1] === "guide" &&
    a[2] === "datasets" &&
    b[2] === "datasets" &&
    a[3].toLowerCase() === b[3].toLowerCase() &&
    datasetIdentity(a[4]) === datasetIdentity(b[4])
  );
}

export function datasetGuideHref(name: string, task = "catalog"): string {
  return `/guide/datasets/${encodeURIComponent(
    task
      .trim()
      .toLowerCase()
      .replace(/[\s_]+/g, "-"),
  )}/${encodeURIComponent(name)}`;
}

function plainTitle(value: string): string {
  return value
    .replace(/<[^>]*>/g, "")
    .replace(/&(?:amp|#38);/gi, "&")
    .replace(/&(?:nbsp|#160);/gi, " ")
    .replace(/&(?:quot|#34);/gi, '"')
    .replace(/&(?:apos|#39);/gi, "'")
    .replace(/[\p{P}\p{S}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/** The page owns H1. Remove a duplicate title, keeping other titles as sections. */
export function guideBody(html: string, title: string): string {
  const heading = html.match(/^\s*<h1(?:\s[^>]*)?>([\s\S]*?)<\/h1>\s*/i);
  const body =
    heading && plainTitle(heading[1]) === plainTitle(title)
      ? html.slice(heading[0].length).replace(/^<hr\b[^>]*>\s*/i, "")
      : html;
  return body.replace(/(<\/?)h1(?=[\s>])/gi, "$1h2");
}

export function hasGuideContent(html: string | null | undefined): boolean {
  return !!html
    ?.replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .trim();
}

/** Deterministic, unique section IDs, including repeated/non-Latin headings. */
export function headingIds(labels: string[]): string[] {
  const used = new Set<string>();
  return labels.map((label, index) => {
    const base =
      label
        .toLowerCase()
        .normalize("NFKC")
        .replace(/[^\p{L}\p{N}]+/gu, "-")
        .replace(/^-|-$/g, "") || `section-${index + 1}`;
    let id = base;
    for (let suffix = 2; used.has(id); suffix++) id = `${base}-${suffix}`;
    used.add(id);
    return id;
  });
}

/** Links accepted by the editor. Other protocols never reach setLink. */
export function contentLink(value: string): string | null {
  const url = value.trim();
  if (!url || /[\u0000-\u0020\u007f]/.test(url)) return null;
  if (url.startsWith("#") || (/^\/(?!\/)/.test(url) && !url.includes("\\")))
    return url;
  try {
    const parsed = new URL(url);
    return ["https:", "http:", "mailto:", "tel:"].includes(parsed.protocol)
      ? url
      : null;
  } catch {
    return null;
  }
}
