import dataset from "../data/circles.json";
import {
  DOMAIN_COLORS,
  allocationShare,
  domainByKey,
  domainFigure,
  domainStats,
  donutArcs,
  formatAda,
  formatPct,
  formatPosted,
  joinNames,
  presentationOrder,
  sliceColor,
  totalStats,
} from "./model.js";
import "./style.css";

const BASE = import.meta.env.BASE_URL;
const REPO = "https://github.com/Cerkoryn/drep-circles";
const domains = domainByKey(dataset);
const circles = presentationOrder(dataset.circles);
const referenceTotal = dataset.reference.proposed_ncl_ada;

const el = (tag, attrs = {}, children = []) => {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value == null || value === false) continue;
    if (key === "class") node.className = value;
    else if (key.startsWith("on") && typeof value === "function") {
      node.addEventListener(key.slice(2).toLowerCase(), value);
    } else node.setAttribute(key, String(value));
  }
  for (const child of [].concat(children)) {
    if (child == null || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
};

function safeUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

function asset(path) {
  return BASE + String(path).replace(/^\//, "");
}

function swatch(key) {
  return el("i", {
    class: "swatch",
    style: `background:${DOMAIN_COLORS[key] || "#9aa6b8"}`,
    "aria-hidden": "true",
  });
}

function domainNames(keys) {
  return (keys || []).map((key) => domains.get(key)?.name || key).join("; ");
}

function renderReference() {
  const root = document.getElementById("reference");
  const scale = referenceTotal;
  const bar = el(
    "div",
    { class: "stack-track", role: "img", "aria-label": "Intersect domain split of 520 million ADA" },
    dataset.domains.map((domain) =>
      el("span", {
        style: `width:${(domain.intersect_ada / scale) * 100}%;background:${DOMAIN_COLORS[domain.key]}`,
        title: `${domain.name}: ${formatAda(domain.intersect_ada)}`,
      }),
    ),
  );

  root.append(
    el("div", { class: "reference-top" }, [
      el("div", {}, [
        el("p", { class: "kicker" }, ["Reference"]),
        el("h2", {}, [dataset.reference.name]),
        el("p", { class: "action-id" }, [dataset.reference.action_id]),
      ]),
      el("p", { class: "ref-total" }, [
        formatAda(referenceTotal),
        el("span", {}, ["Proposed NCL"]),
      ]),
    ]),
    bar,
    el(
      "ul",
      { class: "legend" },
      dataset.domains.map((domain) =>
        el("li", {}, [
          swatch(domain.key),
          el("span", {}, [domain.name]),
          el("small", {}, [`${formatAda(domain.intersect_ada)} · ${formatPct(domain.intersect_percent)}`]),
        ]),
      ),
    ),
    el("p", { class: "footnote" }, [
      "The percentages are the rounded reference split. The bar uses the ADA totals, which add up to 520M. A rounded percent is not always ADA divided by 520.",
    ]),
  );
}

function renderDonut(circle) {
  const arcs = donutArcs(circle.allocations);
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 200 200");
  svg.setAttribute("width", "200");
  svg.setAttribute("height", "200");
  svg.setAttribute("aria-hidden", "true");

  const ring = document.createElementNS("http://www.w3.org/2000/svg", "circle");
  ring.setAttribute("cx", "100");
  ring.setAttribute("cy", "100");
  ring.setAttribute("r", "70");
  ring.setAttribute("fill", "none");
  ring.setAttribute("stroke", "rgba(255,255,255,0.06)");
  ring.setAttribute("stroke-width", "22");
  svg.append(ring);

  if (arcs.length === 1 && arcs[0].sweep > 0.98) {
    const only = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    only.setAttribute("cx", "100");
    only.setAttribute("cy", "100");
    only.setAttribute("r", "70");
    only.setAttribute("fill", "none");
    only.setAttribute("stroke", sliceColor(arcs[0].allocation));
    only.setAttribute("stroke-width", "22");
    svg.append(only);
  } else {
    for (const arc of arcs) {
      const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("d", arcPath(70, arc.start, arc.end));
      path.setAttribute("fill", "none");
      path.setAttribute("stroke", sliceColor(arc.allocation));
      path.setAttribute("stroke-width", "22");
      path.setAttribute("stroke-linecap", "butt");
      const tip = document.createElementNS("http://www.w3.org/2000/svg", "title");
      tip.textContent = `${arc.allocation.label}: ${formatAda(arc.allocation.ada)}`;
      path.append(tip);
      svg.append(path);
    }
  }

  const total = circle.proposed_ncl_ada;
  const title = document.createElementNS("http://www.w3.org/2000/svg", "text");
  title.setAttribute("x", "100");
  title.setAttribute("y", total == null ? "104" : "96");
  title.setAttribute("text-anchor", "middle");
  title.setAttribute("fill", "#f3f6fb");
  title.setAttribute("font-size", "26");
  title.setAttribute("font-weight", "700");
  title.setAttribute("font-family", "Segoe UI, system-ui, sans-serif");
  title.textContent = total == null ? "—" : formatAda(total);
  const unit = document.createElementNS("http://www.w3.org/2000/svg", "text");
  unit.setAttribute("x", "100");
  unit.setAttribute("y", "116");
  unit.setAttribute("text-anchor", "middle");
  unit.setAttribute("fill", "#9aa6ba");
  unit.setAttribute("font-size", "10");
  unit.setAttribute("letter-spacing", "1.4");
  unit.setAttribute("font-family", "Segoe UI, system-ui, sans-serif");
  unit.textContent = total == null ? "NO TOTAL" : "ADA NCL";
  svg.append(title, unit);
  return el("div", { class: "donut" }, [svg]);
}

function arcPath(radius, startTurn, endTurn) {
  const point = (turn) => {
    const angle = turn * Math.PI * 2;
    return [100 + radius * Math.cos(angle), 100 + radius * Math.sin(angle)];
  };
  const [x1, y1] = point(startTurn);
  const [x2, y2] = point(endTurn);
  const large = endTurn - startTurn > 0.5 ? 1 : 0;
  const round = (n) => Math.round(n * 100) / 100;
  return `M ${round(x1)} ${round(y1)} A ${radius} ${radius} 0 ${large} 1 ${round(x2)} ${round(y2)}`;
}

function tableNote(allocation) {
  if (!allocation.note) return null;
  if (allocation.ada == null) return allocation.note;
  if (allocation.ada === 0 && allocation.note.length <= 110) return allocation.note;
  return null;
}

function detailAllocations(circle) {
  return (circle.allocations || []).filter((allocation) => {
    if (!allocation.note) return false;
    return tableNote(allocation) !== allocation.note;
  });
}

function renderTable(circle) {
  const anyComputed = (circle.allocations || []).some(
    (allocation) => allocationShare(allocation, circle.proposed_ncl_ada).computed,
  );
  const table = el("table", { class: "domain-table" }, [
    el("thead", {}, [
      el("tr", {}, [
        el("th", { scope: "col" }, ["Domain"]),
        el("th", { scope: "col" }, ["ADA"]),
        el("th", { scope: "col" }, ["Share"]),
      ]),
    ]),
  ]);
  const body = el("tbody");
  if (!(circle.allocations || []).length) {
    body.append(
      el("tr", {}, [
        el("td", { colspan: "3" }, ["No domain split posted."]),
      ]),
    );
  }
  for (const allocation of circle.allocations || []) {
    const share = allocationShare(allocation, circle.proposed_ncl_ada);
    const mapped = domainNames(allocation.domains);
    const labelDiffers = mapped && mapped.toLowerCase() !== allocation.label.toLowerCase();
    const sublines = [];
    if (allocation.merged) sublines.push(`Merged: ${mapped}`);
    else if (labelDiffers) sublines.push(mapped);
    const note = tableNote(allocation);
    if (note) sublines.push(note);
    if (allocation.outside_ncl) {
      sublines.push(
        `+${formatAda(allocation.outside_ncl.ada)} ${allocation.outside_ncl.note}`,
      );
    }

    body.append(
      el("tr", {}, [
        el("td", {}, [
          el("span", { class: "label-line" }, [
            (allocation.domains || []).length === 1 ? swatch(allocation.domains[0]) : swatch(""),
            el("span", {}, [allocation.label]),
          ]),
          sublines.length ? el("span", { class: "canonical" }, [sublines.join(" · ")]) : null,
        ]),
        el("td", { class: "num" }, [
          allocation.ada == null ? "—" : formatAda(allocation.ada),
          allocation.zero_label ? el("span", { class: "zero-tag" }, [allocation.zero_label]) : null,
        ]),
        el("td", { class: "num" }, [
          formatPct(share.value),
          share.computed ? el("span", { class: "computed-tag" }, ["Computed"]) : null,
        ]),
      ]),
    );
  }
  table.append(body);
  const wrap = el("div", {}, [table]);
  if (anyComputed) {
    wrap.append(
      el("p", { class: "footnote" }, [
        "Shares marked computed are the posted ADA divided by this circle's total.",
      ]),
    );
  }
  return wrap;
}

function renderFigure(circle) {
  if (!circle.image) {
    return el("div", { class: "card-figure" }, [
      el("p", { class: "no-shot" }, [
        "No original image is in this collection. The figures are taken from the post text.",
      ]),
    ]);
  }
  const alt = `Original circle posted by ${circle.name} (@${circle.x_handle})`;
  const img = el("img", {
    src: asset(circle.image),
    alt,
    width: circle.image_width || 1200,
    height: circle.image_height || 800,
    loading: "lazy",
  });
  const button = el(
    "button",
    {
      class: "shot",
      type: "button",
      onClick: () => openLightbox(asset(circle.image), alt, circle),
    },
    [img, el("span", {}, ["Original image · enlarge"])],
  );
  return el("div", { class: "card-figure" }, [button]);
}

function renderCard(circle) {
  const post = safeUrl(circle.post_url);
  const profile = safeUrl(`https://x.com/${circle.x_handle}`);
  const total = circle.proposed_ncl_ada;
  const shareOfRef =
    typeof total === "number" ? formatPct((total / referenceTotal) * 100) : null;
  const article = el("article", { class: "card", id: `circle-${circle.id}` }, [
    el("header", { class: "card-head" }, [
      el("div", {}, [
        el("h3", {}, [circle.name]),
        el("p", { class: "meta" }, [
          profile ? el("a", { href: profile }, [`@${circle.x_handle}`]) : `@${circle.x_handle}`,
          circle.role ? el("span", { class: "role" }, [circle.role]) : null,
        ]),
        circle.drep_id ? el("p", { class: "drep-id" }, [circle.drep_id]) : null,
      ]),
      el("div", { class: "total" }, [
        el("p", { class: "total-kicker" }, ["Proposed NCL"]),
        el("p", { class: "total-num" }, [
          total == null ? "—" : formatAda(total),
          total == null ? null : el("span", {}, [" ADA"]),
        ]),
        shareOfRef
          ? el("p", { class: "total-sub" }, [`${shareOfRef} of Intersect's 520M · computed`])
          : null,
        el("span", { class: `pill ${circle.status === "partial" ? "partial" : circle.status === "no_numbers" ? "none" : ""}` }, [
          circle.source_label,
        ]),
      ]),
    ]),
    el("div", { class: "card-body" }, [renderDonut(circle), renderTable(circle), renderFigure(circle)]),
    el("footer", { class: "card-foot" }, [
      el("div", {}, [
        el("p", {}, [
          el("time", { datetime: circle.posted_at }, [formatPosted(circle.posted_at)]),
        ]),
      ]),
      el("div", { class: "card-links" }, [
        post ? el("p", {}, [el("a", { href: post }, ["View the X post"])]) : null,
        circle.shared_by_charles && safeUrl(circle.charles_share_url)
          ? el("p", {}, [
              el("a", { href: safeUrl(circle.charles_share_url) }, ["Quote-posted by @IOHK_Charles"]),
            ])
          : null,
      ]),
    ]),
  ]);
  const allocationNotes = detailAllocations(circle);
  if (circle.notes || circle.time_note || allocationNotes.length) {
    article.append(
      el("details", {}, [
        el("summary", {}, ["Notes from the post"]),
        circle.time_note ? el("p", {}, [circle.time_note]) : null,
        circle.notes ? el("p", {}, [circle.notes]) : null,
        ...allocationNotes.map((allocation) =>
          el("p", {}, [`${allocation.label}: ${allocation.note}`]),
        ),
      ]),
    );
  }
  return article;
}

function renderCircles() {
  const root = document.getElementById("circle-grid");
  const withNumbers = circles.filter((circle) => circle.status !== "no_numbers").length;
  document.getElementById("circle-count").textContent =
    `${circles.length} posts · ${withNumbers} with a stated total`;
  root.replaceChildren(...circles.map(renderCard));
}

function barRow(name, note, ada, scale, reference) {
  const width = typeof ada === "number" ? (ada / scale) * 100 : 0;
  return el("div", { class: "bar-row" }, [
    el("div", { class: "bar-name" }, [name, note ? el("small", {}, [note]) : null]),
    el("div", { class: "bar-track" }, [
      el("div", {
        class: `bar-fill${reference ? " is-reference" : ""}`,
        style: `width:${width}%`,
      }),
    ]),
    el("div", { class: "bar-value" }, [typeof ada === "number" ? formatAda(ada) : "—"]),
  ]);
}

function renderTotals(scale) {
  const rows = [
    barRow("Intersect", "Reference", referenceTotal, scale, true),
    ...circles
      .filter((circle) => typeof circle.proposed_ncl_ada === "number")
      .map((circle) =>
        barRow(
          circle.chart_name,
          circle.status === "partial" ? "Partial" : null,
          circle.proposed_ncl_ada,
          scale,
          false,
        ),
      ),
  ];
  return el("div", {}, rows);
}

function renderStacks(scale) {
  const legend = el(
    "ul",
    { class: "legend" },
    dataset.domains.map((domain) => el("li", {}, [swatch(domain.key), domain.name])),
  );
  const rows = [stackRow("Intersect", dataset.domains.map((domain) => ({
    key: domain.key,
    ada: domain.intersect_ada,
    label: domain.name,
  })), referenceTotal, scale, true)];

  for (const circle of circles) {
    if (typeof circle.proposed_ncl_ada !== "number") continue;
    const parts = [];
    for (const allocation of circle.allocations || []) {
      if (typeof allocation.ada !== "number" || allocation.ada <= 0) continue;
      const key = (allocation.domains || []).length === 1 ? allocation.domains[0] : null;
      parts.push({
        key,
        ada: allocation.ada,
        label: allocation.label,
      });
    }
    rows.push(stackRow(circle.chart_name, parts, circle.proposed_ncl_ada, scale, false));
  }
  return el("div", {}, [legend, ...rows]);
}

function stackRow(name, parts, total, scale, reference) {
  const stack = el("div", {
    class: "stack",
    style: `width:${(total / scale) * 100}%`,
  });
  for (const part of parts) {
    const segment = el("i", {
      style: `flex:${part.ada} 0 0;background:${part.key ? DOMAIN_COLORS[part.key] : "#9aa6b8"}`,
      title: `${part.label}: ${formatAda(part.ada)}`,
    });
    stack.append(segment);
  }
  return el("div", { class: "bar-row" }, [
    el("div", { class: "bar-name" }, [name, reference ? el("small", {}, ["Reference"]) : null]),
    stack,
    el("div", { class: "bar-value" }, [formatAda(total)]),
  ]);
}

function compareCell(circle, key) {
  const figure = domainFigure(circle, key);
  if (figure.kind === "value") {
    const share = circle.proposed_ncl_ada
      ? formatPct((figure.ada / circle.proposed_ncl_ada) * 100)
      : "—";
    const outside = figure.allocation.outside_ncl;
    return el("td", {}, [
      formatAda(figure.ada),
      el("span", { class: "sub" }, [share]),
      figure.merged ? el("span", { class: "sub merged" }, ["Merged"]) : null,
      figure.allocation.zero_label
        ? el("span", { class: "sub merged" }, [figure.allocation.zero_label])
        : null,
      outside
        ? el("span", { class: "sub" }, [`+${formatAda(outside.ada)} outside`])
        : null,
    ]);
  }
  if (figure.kind === "unquantified") {
    return el("td", {}, [el("span", { class: "missing" }, ["No figure"]), el("span", { class: "sub" }, ["Merged"])]);
  }
  if (figure.kind === "unsplit") {
    return el("td", {}, [el("span", { class: "missing" }, ["Unsplit"]), el("span", { class: "sub" }, [formatAda(figure.allocation.ada)])]);
  }
  return el("td", {}, [el("span", { class: "missing" }, ["—"])]);
}

function renderDomainTable() {
  const plotted = circles.filter((circle) => typeof circle.proposed_ncl_ada === "number");
  const head = el("tr", {}, [
    el("th", { scope: "col" }, ["Domain"]),
    el("th", { scope: "col" }, ["Intersect", el("span", { class: "sub" }, ["Reference"])]),
    ...plotted.map((circle) => el("th", { scope: "col" }, [circle.chart_name])),
    el("th", { scope: "col" }, ["Mean", el("span", { class: "computed-tag" }, ["Computed"])]),
    el("th", { scope: "col" }, ["Median", el("span", { class: "computed-tag" }, ["Computed"])]),
  ]);
  const body = el("tbody");
  for (const domain of dataset.domains) {
    const stats = domainStats(plotted, domain.key);
    body.append(
      el("tr", {}, [
        el("th", { scope: "row" }, [el("span", { class: "label-line" }, [swatch(domain.key), domain.name])]),
        el("td", {}, [
          formatAda(domain.intersect_ada),
          el("span", { class: "sub" }, [formatPct(domain.intersect_percent)]),
        ]),
        ...plotted.map((circle) => compareCell(circle, domain.key)),
        el("td", {}, [
          formatAda(stats.mean),
          el("span", { class: "sub" }, [`n=${stats.n}`]),
        ]),
        el("td", {}, [
          formatAda(stats.median),
          el("span", { class: "sub" }, [`n=${stats.n}`]),
        ]),
      ]),
    );
  }
  return el("table", { class: "compare" }, [el("thead", {}, [head]), body]);
}

function renderCompare() {
  const root = document.getElementById("compare-root");
  const totals = totalStats(circles);
  const scale = Math.max(referenceTotal, ...totals.included.map((circle) => circle.proposed_ncl_ada));
  const excluded = joinNames(totals.excluded.map((circle) => circle.name));
  const included = joinNames(totals.included.map((circle) => circle.chart_name));

  root.replaceChildren(
    el("div", { class: "stats" }, [
      stat("Mean total", formatAda(totals.mean), `Computed from ${totals.n} stated totals`),
      stat("Median total", formatAda(totals.median), `Computed from ${totals.n} stated totals`),
      stat("Intersect", formatAda(referenceTotal), "Reference. Left out of the average."),
    ]),
    el("p", { class: "footnote" }, [
      `Computed from ${totals.n} stated totals: ${included}. Left out: ${excluded}, who posted no numbers. A domain average includes a circle only where it states a figure. An explicit 0 counts, including a merged slice set to 0. A merged slice with no figure is left out of that row.`,
    ]),
    el("div", { class: "block" }, [
      el("h3", {}, ["Total NCL"]),
      el("p", { class: "intro" }, [
        "Each stated total against Intersect's 520M. The scale is the larger of 520M and the biggest circle.",
      ]),
      renderTotals(scale),
    ]),
    el("div", { class: "block" }, [
      el("h3", {}, ["Domain mix"]),
      el("p", { class: "intro" }, [
        "Stacked by the ADA in each slice. Zero slices and domains with no figure take no space on the bar; they are in the table.",
      ]),
      renderStacks(scale),
      ...outsideFootnotes().map((line) => el("p", { class: "footnote" }, [line])),
    ]),
    el("div", { class: "block" }, [
      el("h3", {}, ["Domain by domain"]),
      el("p", { class: "intro" }, [
        "ADA, and that amount as a share of the circle's own total. Shares in this table are computed. Printed percents stay on each card. Intersect's percent is the published rounded share.",
      ]),
      el("div", { class: "table-scroll" }, [renderDomainTable()]),
    ]),
  );
}

function outsideFootnotes() {
  const lines = [];
  for (const circle of circles) {
    for (const allocation of circle.allocations || []) {
      if (!allocation.outside_ncl) continue;
      lines.push(
        `${circle.name}'s ${allocation.label} figure of ${formatAda(allocation.ada)} is inside the NCL. A further ${formatAda(allocation.outside_ncl.ada)} is ${allocation.outside_ncl.note}.`,
      );
    }
  }
  return lines;
}

function stat(label, value, note) {
  return el("div", { class: "stat" }, [
    el("p", { class: "kicker" }, [label]),
    el("strong", {}, [value]),
    el("span", { class: "fine" }, [note]),
  ]);
}

function openLightbox(src, alt, circle) {
  const dialog = document.getElementById("lightbox");
  const image = document.getElementById("lightbox-img");
  const caption = document.getElementById("lightbox-caption");
  image.src = src;
  image.alt = alt;
  const href = safeUrl(circle.post_url);
  caption.replaceChildren(`${circle.name} · ${formatPosted(circle.posted_at)}`);
  if (href) caption.append(" · ", el("a", { href }, ["View the X post"]));
  dialog.showModal();
}

function setupLightbox() {
  const dialog = document.getElementById("lightbox");
  document.getElementById("lightbox-close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
}

function setupNav() {
  const links = [...document.querySelectorAll(".nav a")];
  const sections = links
    .map((link) => document.getElementById(link.getAttribute("href").slice(1)))
    .filter(Boolean);
  if (!("IntersectionObserver" in window)) return;
  const observer = new IntersectionObserver(
    (entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (!visible) return;
      for (const link of links) {
        const on = link.getAttribute("href") === `#${visible.target.id}`;
        if (on) link.setAttribute("aria-current", "true");
        else link.removeAttribute("aria-current");
      }
    },
    { rootMargin: "-40% 0px -50% 0px", threshold: [0.1, 0.3] },
  );
  sections.forEach((section) => observer.observe(section));
}

document.getElementById("contributing-link").href = `${REPO}/blob/main/CONTRIBUTING.md`;
document.getElementById("repo-link").href = REPO;

renderReference();
renderCircles();
renderCompare();
setupLightbox();
setupNav();
