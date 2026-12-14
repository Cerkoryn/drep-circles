import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  domainFigure,
  donutArcs,
  domainStats,
  numericAllocationSum,
  totalStats,
  formatAda,
} from "../src/model.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dataPath = path.join(root, "data", "circles.json");
const dataset = JSON.parse(fs.readFileSync(dataPath, "utf8"));

const errors = [];

function fail(message) {
  errors.push(message);
}

function isHttps(value) {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

const domainKeys = dataset.domains.map((domain) => domain.key);
const keySet = new Set(domainKeys);

if (new Set(domainKeys).size !== domainKeys.length) fail("Duplicate domain keys.");

const referenceAda = dataset.domains.reduce((sum, domain) => sum + domain.intersect_ada, 0);
if (referenceAda !== dataset.reference.proposed_ncl_ada) {
  fail(`Domain ADA ${referenceAda} does not equal the reference total.`);
}

const referencePct = dataset.domains.reduce((sum, domain) => sum + domain.intersect_percent, 0);
if (referencePct !== 100) fail(`Published reference percents add up to ${referencePct}, not 100.`);

const ids = new Set();
const posts = new Set();

for (const circle of dataset.circles) {
  const where = circle.id || "(missing id)";
  if (!circle.id || ids.has(circle.id)) fail(`${where}: missing or duplicate id.`);
  ids.add(circle.id);

  if (!isHttps(circle.post_url)) fail(`${where}: post_url must be https.`);
  if (posts.has(circle.post_url)) fail(`${where}: duplicate post_url.`);
  posts.add(circle.post_url);

  if (Number.isNaN(new Date(circle.posted_at).getTime())) fail(`${where}: posted_at is not a date.`);
  if (!["complete", "partial", "no_numbers"].includes(circle.status)) {
    fail(`${where}: unknown status ${circle.status}.`);
  }
  if (!circle.source_label) fail(`${where}: source_label is required.`);
  if (!/^[A-Za-z0-9_]+$/.test(circle.x_handle || "")) fail(`${where}: x_handle is invalid.`);

  if (circle.charles_share_url && !isHttps(circle.charles_share_url)) {
    fail(`${where}: charles_share_url must be https.`);
  }

  if (circle.image != null) {
    if (!/^images\/[A-Za-z0-9._-]+$/.test(circle.image)) {
      fail(`${where}: image path must stay inside images/.`);
    } else {
      const file = path.join(root, "public", circle.image);
      if (!fs.existsSync(file)) fail(`${where}: missing file public/${circle.image}.`);
    }
  }

  const seen = new Map();
  for (const allocation of circle.allocations || []) {
    if (!allocation.label) fail(`${where}: an allocation is missing its label.`);
    const domains = allocation.domains || [];
    if (allocation.merged && domains.length < 2) {
      fail(`${where}: merged slice "${allocation.label}" needs at least two domains.`);
    }
    if (!allocation.merged && domains.length > 1) {
      fail(`${where}: "${allocation.label}" lists multiple domains without merged: true.`);
    }
    for (const key of domains) {
      if (!keySet.has(key)) fail(`${where}: unknown domain ${key}.`);
      if (seen.has(key)) fail(`${where}: domain ${key} is on more than one slice.`);
      seen.set(key, allocation);
    }
    if (allocation.ada != null && (typeof allocation.ada !== "number" || allocation.ada < 0)) {
      fail(`${where}: ada must be a non-negative number or null.`);
    }
    if (
      allocation.stated_percent != null &&
      (typeof allocation.stated_percent !== "number" ||
        allocation.stated_percent < 0 ||
        allocation.stated_percent > 100)
    ) {
      fail(`${where}: stated_percent is out of range.`);
    }
    if (allocation.outside_ncl) {
      if (typeof allocation.outside_ncl.ada !== "number" || allocation.outside_ncl.ada <= 0) {
        fail(`${where}: outside_ncl.ada must be a positive number.`);
      }
      if (!allocation.outside_ncl.note) fail(`${where}: outside_ncl needs a note.`);
    }
  }

  const statedTotal = circle.proposed_ncl_ada;
  if (circle.status === "no_numbers") {
    if (statedTotal != null) fail(`${where}: no_numbers entries cannot have a total.`);
    const leaked = (circle.allocations || []).some((allocation) => typeof allocation.ada === "number");
    if (leaked) fail(`${where}: no_numbers entries cannot contain ADA amounts.`);
  } else if (typeof statedTotal !== "number") {
    fail(`${where}: status ${circle.status} requires proposed_ncl_ada.`);
  } else if (numericAllocationSum(circle) !== statedTotal) {
    fail(
      `${where}: allocation ADA ${numericAllocationSum(circle)} does not equal total ${statedTotal}.`,
    );
  }

  if (circle.status === "complete") {
    for (const key of domainKeys) {
      const figure = domainFigure(circle, key);
      if (figure.kind !== "value") {
        fail(`${where}: complete circles must state a number for ${key} (got ${figure.kind}).`);
      }
    }
  }

  if (circle.status === "partial") {
    const fullyStated = domainKeys.every((key) => domainFigure(circle, key).kind === "value");
    if (fullyStated) fail(`${where}: partial circle actually states every domain. Use complete.`);
  }

  const arcs = donutArcs(circle.allocations);
  const arcAda = arcs.reduce((sum, arc) => sum + arc.allocation.ada, 0);
  const positiveAda = (circle.allocations || []).reduce((sum, allocation) => {
    return typeof allocation.ada === "number" && allocation.ada > 0 ? sum + allocation.ada : sum;
  }, 0);
  if (arcAda !== positiveAda) fail(`${where}: donut slices do not match positive ADA.`);
}

if (errors.length) {
  console.error("data/circles.json failed validation:\n");
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}

const totals = totalStats(dataset.circles);
console.log(
  `ok: ${dataset.circles.length} circles, ${totals.n} with a total, mean ${formatAda(totals.mean)}, median ${formatAda(totals.median)}`,
);
for (const domain of dataset.domains) {
  const stats = domainStats(dataset.circles, domain.key);
  console.log(
    `  ${domain.key}: n=${stats.n} mean ${formatAda(stats.mean)} median ${formatAda(stats.median)}`,
  );
}
