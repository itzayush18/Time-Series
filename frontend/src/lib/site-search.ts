function normalize(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[_–—-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Match every search word, regardless of case, punctuation or word order. */
export function matchesSearch(query: string, ...values: string[]): boolean {
  const words = normalize(query).split(" ").filter(Boolean);
  const text = normalize(values.join(" "));
  return words.every((word) => text.includes(word));
}
