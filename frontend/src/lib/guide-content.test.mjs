import assert from "node:assert/strict";
import test from "node:test";
import {
  contentLink,
  datasetGuideHref,
  datasetIdentity,
  guideBody,
  hasGuideContent,
  headingIds,
  routeSegment,
  findGuideDataset,
  sameDatasetGuide,
} from "./guide-content.ts";

test("old duplicated titles are removed without deleting distinct body headings", () => {
  assert.equal(
    guideBody(
      '<h1 style="text-align: center"><strong>Dataset &amp; setup</strong>\n</h1><hr /><p>Keep me</p>',
      "Dataset & setup",
    ),
    "<p>Keep me</p>",
  );
  assert.equal(
    guideBody("<h1>Another section</h1><hr><p>Keep me</p>", "Page title"),
    "<h2>Another section</h2><hr><p>Keep me</p>",
  );
  assert.equal(
    guideBody("<p>Introduction</p><h1>Title</h1>", "Title"),
    "<p>Introduction</p><h2>Title</h2>",
  );
  assert.equal(
    guideBody(
      "<h1>Long-Term Forecasting</h1><hr><p>Body</p>",
      "Long Term Forecasting",
    ),
    "<p>Body</p>",
  );
});

test("repeated and non-Latin headings have unique, deterministic anchors", () => {
  assert.deepEqual(
    headingIds(["Setup", "Setup", "Setup 2", "", "方法", "方法"]),
    ["setup", "setup-2", "setup-2-2", "section-4", "方法", "方法-2"],
  );
});

test("legacy dataset aliases resolve to the same catalogue identity", () => {
  for (const [slug, name] of [
    ["electricity", "ECL"],
    ["ethanol-concentration", "EthanolConcentration"],
    ["pemso3", "PEMS03"],
    ["pems-sf", "PEMS-SF"],
    ["etth1", "ETTh1"],
  ])
    assert.equal(datasetIdentity(slug), datasetIdentity(name));
  assert.equal(
    datasetGuideHref("New dataset", "Custom_Task"),
    "/guide/datasets/custom-task/New%20dataset",
  );
});

test("encoded names in Next route parameters retain dataset identity", () => {
  assert.equal(routeSegment("Novel%20dataset"), "Novel dataset");
  assert.equal(routeSegment("100%25%20complete"), "100% complete");
  assert.equal(routeSegment("invalid%name"), "invalid%name");
});

test("dataset names take precedence over aliases and ambiguous matches stay unresolved", () => {
  const a = { name: "A-B" },
    b = { name: "AB" };
  assert.equal(findGuideDataset([a, b], "A-B"), a);
  assert.equal(findGuideDataset([a, b], "AB"), b);
  assert.equal(findGuideDataset([a, b], "a b"), undefined);
  assert.equal(findGuideDataset([{ name: "ECL" }], "electricity")?.name, "ECL");
  assert.equal(
    sameDatasetGuide(
      "/guide/datasets/imputation/ECL",
      "/guide/datasets/imputation/electricity",
    ),
    true,
  );
  assert.equal(
    sameDatasetGuide(
      "/guide/datasets/classification/ECL",
      "/guide/datasets/imputation/electricity",
    ),
    false,
  );
});

test("empty editor paragraphs are treated as unpublished content", () => {
  for (const html of [null, "", "<p></p>", "<p><br></p>", "<p>&nbsp;</p>"])
    assert.equal(hasGuideContent(html), false);
  assert.equal(hasGuideContent("<p>Ready</p>"), true);
});

test("editor accepts normal links and refuses executable or disguised protocols", () => {
  for (const url of [
    "https://example.org",
    "http://example.org",
    "mailto:hello@example.org",
    "tel:+12345",
    "/guide/introduction",
    "#setup",
  ])
    assert.equal(contentLink(url), url);
  for (const url of [
    "javascript:alert(1)",
    "java\nscript:alert(1)",
    "data:text/html,test",
    "//example.org",
    "/\\evil.example",
    "file:///secret",
    "not a url",
  ])
    assert.equal(contentLink(url), null);
});
