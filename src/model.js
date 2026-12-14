/** Pure helpers for circle data. No DOM. Safe to import from the page and from Node. */

export const DOMAIN_COLORS = {
  adoption: "#2ec8ff",
  core: "#7aa2ff",
  marketing: "#ff6b81",
  open: "#3ddc97",
  governance: "#c9a0ff",
  research: "#f2c14e",
  developer_support: "#ff9d4d",
};

export const NEUTRAL_SLICE = "#9aa6b8";

export function domainByKey(dataset) {
  return new Map(dataset.domains.map((domain) => [domain.key, domain]));
}

export function mean(values) {
  if (!values.length) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid];
  return (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * How one circle treats one canonical domain.
 * - value: a stated ADA amount, including an explicit 0. Merged zeros count.
 * - unquantified: the domain is named and no figure was given.
 * - unsplit: a merged slice has a positive total that was not divided.
 * - absent: the circle never mentions the domain.
 */
export function domainFigure(circle, key) {
  const hits = (circle.allocations || []).filter((allocation) =>
    (allocation.domains || []).includes(key),
  );
  if (hits.length === 0) return { kind: "absent" };
  if (hits.length > 1) return { kind: "conflict", allocations: hits };
  const allocation = hits[0];
  if (allocation.ada == null) return { kind: "unquantified", allocation };
  if (allocation.merged && allocation.ada > 0) return { kind: "unsplit", allocation };
  return {
    kind: "value",
    ada: allocation.ada,
    merged: Boolean(allocation.merged),
    allocation,
  };
}

export function totalStats(circles) {
  const included = circles.filter((circle) => typeof circle.proposed_ncl_ada === "number");
  const values = included.map((circle) => circle.proposed_ncl_ada);
  return {
    included,
    excluded: circles.filter((circle) => typeof circle.proposed_ncl_ada !== "number"),
    n: values.length,
    mean: mean(values),
    median: median(values),
  };
}

export function domainStats(circles, key) {
  const rows = [];
  for (const circle of circles) {
    const figure = domainFigure(circle, key);
    if (figure.kind === "value") {
      rows.push({ circle, ada: figure.ada, merged: figure.merged });
    }
  }
  const values = rows.map((row) => row.ada);
  return {
    rows,
    n: values.length,
    mean: mean(values),
    median: median(values),
  };
}

/** Circles with a stated total first, then posts with no numbers. Newest first inside each group. */
export function presentationOrder(circles) {
  return [...circles].sort((a, b) => {
    const groupA = a.status === "no_numbers" ? 1 : 0;
    const groupB = b.status === "no_numbers" ? 1 : 0;
    if (groupA !== groupB) return groupA - groupB;
    return new Date(b.posted_at) - new Date(a.posted_at);
  });
}

export function numericAllocationSum(circle) {
  return (circle.allocations || []).reduce((sum, allocation) => {
    return typeof allocation.ada === "number" ? sum + allocation.ada : sum;
  }, 0);
}

/**
 * Donut arcs in the author's order, from posted ADA. Zero and unquantified
 * slices are omitted from the ring and stay in the table. A small gap keeps
 * neighboring colors readable; the sweeps stay proportional to ADA.
 */
export function donutArcs(allocations) {
  const slices = (allocations || []).filter(
    (allocation) => typeof allocation.ada === "number" && allocation.ada > 0,
  );
  const total = slices.reduce((sum, allocation) => sum + allocation.ada, 0);
  if (!total || slices.length === 0) return [];
  const gapTurn = slices.length > 1 ? 0.012 : 0;
  const usable = 1 - gapTurn * slices.length;
  let cursor = -0.25;
  return slices.map((allocation) => {
    const sweep = (allocation.ada / total) * usable;
    const start = cursor;
    const end = cursor + sweep;
    cursor = end + gapTurn;
    return { allocation, start, end, sweep };
  });
}

export function sliceColor(allocation) {
  const keys = allocation.domains || [];
  if (keys.length === 1 && DOMAIN_COLORS[keys[0]]) return DOMAIN_COLORS[keys[0]];
  return NEUTRAL_SLICE;
}

export function formatAda(value) {
  if (value == null || Number.isNaN(Number(value))) return "—";
  const amount = Number(value);
  if (amount === 0) return "0";
  const sign = amount < 0 ? "−" : "";
  const abs = Math.abs(amount);
  if (abs >= 1_000_000) {
    const millions = abs / 1_000_000;
    const text = millions
      .toFixed(4)
      .replace(/0+$/, "")
      .replace(/\.$/, "");
    return `${sign}${text}M`;
  }
  return `${sign}${Math.round(abs).toLocaleString("en-US")}`;
}

export function formatPct(value) {
  if (value == null || Number.isNaN(Number(value))) return "—";
  const rounded = Math.round(Number(value) * 100) / 100;
  const text = rounded.toFixed(2).replace(/\.00$/, "");
  return `${text}%`;
}

/** Printed percent when the author gave one. Otherwise ADA ÷ their total, marked computed. Explicit 0 is 0%. */
export function allocationShare(allocation, total) {
  if (typeof allocation.stated_percent === "number") {
    return { value: allocation.stated_percent, computed: false };
  }
  if (typeof allocation.ada === "number" && allocation.ada === 0) {
    return { value: 0, computed: false };
  }
  if (typeof allocation.ada === "number" && typeof total === "number" && total > 0) {
    return { value: (allocation.ada / total) * 100, computed: true };
  }
  return { value: null, computed: false };
}

export function formatPosted(iso) {
  const date = new Date(iso);
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(date);
}

export function listNames(circles) {
  return circles.map((circle) => circle.chart_name || circle.name);
}

export function joinNames(names) {
  if (names.length === 0) return "";
  if (names.length === 1) return names[0];
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(", ")}, and ${names[names.length - 1]}`;
}
