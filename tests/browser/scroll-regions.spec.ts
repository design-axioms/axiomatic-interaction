import { expect, test } from "@playwright/test";
import {
  audit,
  type AuditReport,
} from "../../packages/interaction/playwright.ts";

const rule = "scrollable-region-focusable";
const styles = `<style>
  .port { display: block; width: 120px; height: 60px; overflow-x: auto; overflow-y: hidden; }
  .wide { width: 160px; height: 30px; }
</style>`;
const wide = '<div class="wide">Clipped content</div>';

function status(report: AuditReport, id = rule) {
  return report.results.find((result) => result.id === id)?.status;
}

function issues(report: AuditReport) {
  return report.findings.filter((finding) => finding.rule === rule);
}

test("only same-axis overflow above 2px warrants a stop; a static dead stop still fails", async ({
  page,
}) => {
  await page.setContent(`${styles}
    ${[0, 1, 2, 3, 40].map((delta) => `<div class="port" id="x${delta}"><div style="width:${120 + delta}px">Text</div></div>`).join("")}
    <div class="port" id="hidden-axis"><div style="height:100px">Text</div></div>
    <div class="port" id="dead" tabindex="0">Fits</div>
    <div class="port" id="wrong-axis" tabindex="0"><div style="height:100px">Text</div></div>`);
  const report = await audit(page);
  expect(status(report)).toBe("warn");
  expect(issues(report).map((f) => f.selector)).toEqual(["div#x3", "div#x40"]);
  expect(status(report, "semantic-controls-and-toggles")).toBe("fail");
  expect(report.stops.filter((s) => s.nonSemantic).map((s) => s.id)).toEqual([
    "dead",
    "wrong-axis",
  ]);
  expect(report.domUnchanged).toBe(true);
});

test("only the innermost region without a rendered sequential descendant reports", async ({
  page,
}) => {
  const controls = [
    '<a href="/">Link</a>',
    '<input aria-disabled="true">',
    '<span tabindex="+0">Custom</span>',
    "<fieldset disabled><legend><button>Enabled</button></legend></fieldset>",
    '<iframe title="Child"></iframe>',
    "<span contenteditable>Editable</span>",
    "<audio controls></audio>",
    "<video controls></video>",
    "<details><summary>Show</summary></details>",
  ];
  await page.setContent(`${styles}
    ${controls.map((control) => `<div class="port">${wide}${control}</div>`).join("")}
    <div class="port" id="outer"><div class="port" style="width:140px" id="inner">${wide}</div></div>
    <div class="port" id="excluded-children">${wide}
      <button hidden>Hidden</button><button inert>Inert</button><input type="hidden">
      <button aria-hidden="true">Hidden</button><button style="visibility:hidden">Invisible</button>
      <div style="content-visibility:hidden"><a href="#">CV Hidden</a></div>
      <details><a href="#">Closed Details</a></details>
      <button tabindex="-1">Negative</button><span contenteditable="false">Not editable</span>
      <fieldset disabled><legend>Title</legend><legend><input></legend><button>Disabled</button></fieldset>
    </div>
    <div class="port" hidden>${wide}</div><div inert><div class="port">${wide}</div></div>
    <div aria-hidden="true"><div class="port">${wide}</div></div>
    <div class="port" style="height:0">${wide}</div><div class="port" style="visibility:hidden">${wide}</div>
    <div class="port" contenteditable>${wide}</div><button class="port">${wide}</button>`);
  const report = await audit(page);
  expect(issues(report).map((f) => f.selector)).toEqual([
    "div#inner",
    "div#excluded-children",
  ]);
});

test("open shadow roots include slotted stops and respect hidden hosts and focused leases", async ({
  page,
}) => {
  await page.setContent(
    `<div id="host"><button>Slotted</button></div><div id="hidden" aria-hidden="true"></div>`,
  );
  await page.evaluate(
    ({ styles, wide }) => {
      for (const host of document.querySelectorAll("div")) {
        host.attachShadow({ mode: "open" }).innerHTML = `${styles}
        <div class="port">${wide}<slot></slot></div>
        <div class="port" id="shadow" tabindex="-1">${wide}</div>`;
      }
    },
    { styles, wide },
  );
  const optedOut = await audit(page, { probe: true });
  expect(status(optedOut)).toBe("warn");
  expect(issues(optedOut).map((f) => f.selector)).toEqual(["div#shadow"]);
  expect(optedOut.probes?.observed.scrollRegions).toEqual([]);
  await page.locator("#host #shadow").focus();
  expect(status(await audit(page))).toBe("pass");
});

test("emulated bridge adds a stop only during overflow and releases its focused lease on blur", async ({
  page,
}) => {
  await page.setContent(
    `${styles}<input><axiomatic-scroll class="port">${wide}</axiomatic-scroll><input id="after">`,
  );
  const port = page.locator("axiomatic-scroll");
  await port.evaluate((el) => el.setAttribute("tabindex", "0"));
  const bridged = await audit(page, { probe: true });
  expect(status(bridged)).toBe("pass");
  expect(status(bridged, "semantic-controls-and-toggles")).toBe("pass");
  expect(bridged.probes?.observed.scrollRegions).toMatchObject([
    { outcome: "reached" },
  ]);
  await port.focus();
  await port.evaluate((el) => {
    el.style.width = "200px";
    el.setAttribute("tabindex", "-1");
    el.addEventListener("blur", () => el.removeAttribute("tabindex"), {
      once: true,
    });
  });
  await expect(port).toBeFocused();
  const leased = await audit(page);
  expect(status(leased)).toBe("pass");
  expect(status(leased, "semantic-controls-and-toggles")).toBe("pass");
  await page.focus("#after");
  await expect(port).not.toHaveAttribute("tabindex");
  expect(status(await audit(page))).toBe("pass");
});

test("plain Tab upgrades only a confirmed skip and restores focus and scroll without attribute writes", async ({
  page,
  browserName,
}) => {
  await page.setContent(`${styles}
    <input id="original"><div style="height:1200px"></div>
    <section style="overflow:auto;height:150px"><div style="height:400px"></div>
    <input id="before"><main><div class="port" id="bare">${wide}</div></main><input id="after"></section>`);
  await page.evaluate(() => {
    document
      .querySelector<HTMLElement>("#original")!
      .focus({ preventScroll: true });
    window.scrollTo(0, 100);
    document.querySelector("section")!.scrollTop = 20;
    document.querySelector("#bare")!.scrollLeft = 15;
    const events: string[] = [];
    Object.assign(window, { events });
    document.addEventListener("focusin", (e) =>
      events.push((e.target as Element).id),
    );
    new MutationObserver((records) =>
      events.push(...records.map((r) => `mutation:${r.attributeName}`)),
    ).observe(document.body, { subtree: true, attributes: true });
  });
  const initial = await audit(page, { root: "main" });
  expect(status(initial)).toBe("warn");
  expect(issues(initial)[0]?.message).toMatch(
    /WebKit #190870.*<axiomatic-scroll>.*Shelf/,
  );
  const result = await audit(page, { root: "main", probe: true });
  const skipped = browserName === "webkit";
  expect(result.probes?.observed.scrollRegions).toMatchObject([
    { selector: "div#bare", outcome: skipped ? "skipped" : "reached" },
  ]);
  expect(status(result)).toBe(skipped ? "fail" : "warn");
  expect(issues(result)).toHaveLength(1);
  expect(issues(result)[0]?.message).toContain(
    skipped ? "WCAG 2.1.1" : "WebKit #190870",
  );
  expect(
    await page.evaluate(() => ({
      events: (window as unknown as { events: string[] }).events,
      active: document.activeElement?.id,
      y: scrollY,
      section: document.querySelector("section")!.scrollTop,
      port: document.querySelector("#bare")!.scrollLeft,
    })),
  ).toEqual({
    events: ["before", skipped ? "after" : "bare", "original"],
    active: "original",
    y: 100,
    section: 20,
    port: 15,
  });
});

for (const [name, before] of [
  ["trailing", '<button id="before">Before</button>'],
  ["lone", ""],
] as const) {
  test(`Tab can confirm a skipped ${name} bare scroller at document end`, async ({
    page,
    browserName,
  }) => {
    await page.setContent(
      `${styles}${before}<div class="port" id="bare">${wide}</div>`,
    );
    if (before) await page.focus("#before");
    const report = await audit(page, { probe: true });
    const skipped = browserName === "webkit";
    expect(report.probes?.observed.scrollRegions).toMatchObject([
      { selector: "div#bare", outcome: skipped ? "skipped" : "reached" },
    ]);
    expect(status(report)).toBe(skipped ? "fail" : "warn");
    expect(await page.evaluate(() => document.hasFocus())).toBe(true);
    if (before) await expect(page.locator("#before")).toBeFocused();
  });
}

test("a broken explicit bridge fails even for identical selectors, starting at document top", async ({
  page,
}) => {
  await page.setContent(
    `${styles}<div class="port" tabindex="0">${wide}</div><div class="port" tabindex="0">${wide}</div><input>`,
  );
  await page.focus("input");
  await page
    .locator(".port")
    .last()
    .evaluate((el) =>
      el.addEventListener("focus", () =>
        document.querySelector("input")!.focus(),
      ),
    );
  const report = await audit(page, { probe: true });
  expect(report.probes?.observed.scrollRegions).toMatchObject([
    { outcome: "reached" },
    { outcome: "skipped" },
  ]);
  expect(status(report)).toBe("fail");
  expect(issues(report)).toHaveLength(1);
});

test("the 12-target budget includes shadow regions but excludes opt-outs and regions with controls", async ({
  page,
}) => {
  await page.setContent(`${styles}<input><div id="host"></div>
    <div class="port" tabindex="-1">${wide}</div>
    <div class="port">${wide}<input></div>
    ${Array.from({ length: 12 }, (_, i) => `<div class="port" id="port${i}" tabindex="0">${wide}</div>`).join("")}`);
  await page.locator("#host").evaluate((host, html) => {
    host.attachShadow({ mode: "open" }).innerHTML = html;
  }, `${styles}<div class="port" id="shadow" tabindex="0">${wide}</div>`);
  const report = await audit(page, { probe: true });
  const observed = report.probes?.observed.scrollRegions;
  expect(observed).toHaveLength(12);
  expect(observed?.[0]).toMatchObject({
    selector: "div#shadow",
    outcome: "reached",
  });
  expect(observed?.at(-1)).toMatchObject({
    selector: "div#port10",
    outcome: "reached",
  });
  expect(status(report)).toBe("warn");
  expect(issues(report)).toHaveLength(1);
});

test("positive tabindex outside the audit root leaves explicit stops unverified", async ({
  page,
}) => {
  await page.setContent(
    `${styles}<input tabindex="1"><main><div class="port" tabindex="0">${wide}</div></main>`,
  );
  const report = await audit(page, { root: "main", probe: true });
  expect(status(report)).toBe("warn");
  expect(issues(report)[0]?.message).toContain("positive tabindex");
  expect(report.probes?.observed.scrollRegions).toMatchObject([
    { outcome: "positive-tabindex" },
  ]);
});

test("canceling Tab on the body does not confirm a skipped lone scroller", async ({
  page,
}) => {
  await page.setContent(`${styles}<div class="port">${wide}</div>`);
  await page.evaluate(() => {
    document.addEventListener("keydown", (e) => {
      if (e.key === "Tab") e.preventDefault();
    });
  });
  const report = await audit(page, { probe: true });
  expect(status(report)).toBe("warn");
  expect(report.probes?.observed.scrollRegions).toMatchObject([
    { outcome: "inconclusive" },
  ]);
});

for (const trap of ["keydown", "focus"]) {
  test(`a ${trap} cycle between earlier controls is not a document wrap`, async ({
    page,
  }) => {
    await page.setContent(`${styles}<input id="first"><input id="before">
      <input aria-hidden="true" id="redirect"><div class="port" tabindex="0">${wide}</div>`);
    await page.evaluate((trap) => {
      const restart = () =>
        document.querySelector<HTMLInputElement>("#first")!.focus();
      if (trap === "focus") {
        document.querySelector("#redirect")!.addEventListener("focus", restart);
      } else {
        document
          .querySelector<HTMLInputElement>("#before")!
          .addEventListener("keydown", (e) => {
            if (e.key === "Tab") {
              e.preventDefault();
              restart();
            }
          });
      }
    }, trap);
    const report = await audit(page, { probe: true });
    expect(status(report)).toBe("warn");
    expect(report.probes?.observed.scrollRegions).toMatchObject([
      { outcome: "inconclusive" },
    ]);
  });
}

test("a trapped Tab walk is bounded and inconclusive, never a confirmed skip", async ({
  page,
}) => {
  await page.setContent(
    `${styles}<input><div class="port" tabindex="0">${wide}</div>`,
  );
  await page.evaluate(() => {
    document.addEventListener("keydown", (e) => {
      if (e.key === "Tab") {
        e.preventDefault();
        document.querySelector("input")!.value += "Tab ";
      }
    });
  });
  const report = await audit(page, { probe: true });
  await expect(page.locator("input")).toHaveValue("Tab ".repeat(8));
  expect(status(report)).toBe("warn");
  expect(report.probes?.observed.scrollRegions).toMatchObject([
    { outcome: "inconclusive" },
  ]);
});
