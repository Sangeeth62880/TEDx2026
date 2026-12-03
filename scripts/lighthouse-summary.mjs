import { readFile } from "node:fs/promises";

const keys = ["first-contentful-paint", "largest-contentful-paint", "speed-index",
  "total-blocking-time", "cumulative-layout-shift", "server-response-time"];

for (const file of process.argv.slice(2)) {
  const report = JSON.parse(await readFile(file, "utf8"));
  const requests = report.audits["network-requests"]?.details?.items ?? [];
  const result = {
    report: file.split("/").at(-1),
    lighthouse: report.lighthouseVersion,
    userAgent: report.environment?.hostUserAgent,
    formFactor: report.configSettings?.formFactor,
    categories: Object.fromEntries(Object.entries(report.categories).map(([key, category]) => [key, category.score])),
    metrics: Object.fromEntries(keys.map(key => [key, report.audits[key]?.numericValue])),
    resources: report.audits["resource-summary"]?.details?.items,
    scripts: requests.filter(item => item.resourceType === "Script").map(item => ({
      chunk: new URL(item.url).pathname.split("/").at(-1),
      wireBytes: item.transferSize,
      decodedBytes: item.resourceSize,
    })),
  };
  console.log(JSON.stringify(result));
}
