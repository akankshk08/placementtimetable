// End-to-end UI test against the in-memory fake backend (vite --mode e2e).
// Usage: npm run dev:e2e -- --port 5199 &  then  node scripts/e2e.cjs [outDir]
const { chromium } = require("playwright");
const BASE = process.env.E2E_URL || "http://localhost:5199";
const OUT = process.argv[2] || "e2e-shots";
const fs = require("fs");
fs.mkdirSync(OUT, { recursive: true });

const pad = (n) => String(n).padStart(2, "0");
function assert(c, m) { if (!c) throw new Error("ASSERT: " + m); console.log("  ✓ " + m); }

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  const now = new Date(); now.setHours(21, 30, 0, 0);
  await page.clock.install({ time: now });

  console.log("auth");
  await page.goto(BASE + "/");
  await page.waitForURL(/\/login/);
  await page.screenshot({ path: `${OUT}/01-login.png` });
  await page.goto(BASE + "/some/unknown/page");
  assert(await page.getByText("Off mission.").isVisible(), "custom 404 page");
  await page.goto(BASE + "/signup");
  await page.getByRole("button", { name: "Create account" }).click();
  assert(await page.getByText("Enter a valid email address").isVisible(), "field validation errors shown");
  await page.getByLabel("Email").fill("student@example.com");
  await page.getByLabel("Password", { exact: true }).fill("comeback2026");
  await page.getByLabel("Confirm password").fill("comeback2026");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create account" }).click();

  console.log("onboarding");
  await page.getByText("Mission briefing").waitFor();
  await page.getByLabel("What should we call you?").fill("Arjun");
  await page.screenshot({ path: `${OUT}/02-onboarding.png` });
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Task 1").fill("Solve 5 array problems");
  await page.getByLabel("Task 2").fill("Revise DBMS normalization");
  await page.getByLabel("Task 3").fill("20 quant questions");
  await page.getByRole("button", { name: /Launch Mission/ }).click();
  await page.getByText(/Day 1 of 30/).waitFor();
  assert(await page.getByText("29", { exact: true }).first().isVisible(), "countdown shows 29 days remaining");

  console.log("timetable");
  await page.getByRole("link", { name: /My Timetable/ }).click();
  await page.getByRole("button", { name: "+ Add your first session" }).click();
  await page.getByLabel("What will you study?").fill("Arrays & two pointers");
  await page.getByLabel("Start").fill("09:00");
  await page.getByLabel("End").fill("10:30");
  await page.getByRole("button", { name: "Save session" }).click();
  await page.getByRole("button", { name: "+ Add session" }).click();
  await page.getByLabel("What will you study?").fill("DBMS revision");
  await page.getByLabel("Start").fill("21:00");
  await page.getByLabel("End").fill("22:30");
  await page.getByRole("button", { name: "Save session" }).click();
  await page.getByRole("button", { name: "+ Add session" }).click();
  await page.getByLabel("What will you study?").fill("Bad times");
  await page.getByLabel("Start").fill("11:00");
  await page.getByLabel("End").fill("10:00");
  await page.getByRole("button", { name: "Save session" }).click();
  assert(await page.getByText("End time must be after start time").isVisible(), "session time validation");
  await page.getByRole("button", { name: "Cancel" }).click();
  assert(await page.locator(".tl-overdue").count() === 1, "09:00 session shown as missed (overdue)");
  assert(await page.locator(".tl-current").count() === 1, "21:00 session highlighted as current");
  await page.locator(".tl-overdue").getByRole("button", { name: "✓ Mark complete" }).click();
  await page.getByLabel("Actual minutes studied").fill("75");
  await page.getByRole("button", { name: "✓ Complete" }).click();
  await page.getByText("Logged 75 min").waitFor();
  await page.screenshot({ path: `${OUT}/03-timetable.png`, fullPage: true });

  console.log("checklist");
  await page.getByRole("link", { name: /Daily Checklist/ }).click();
  await page.getByLabel("New task").fill("Mock HR answers");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByText("Mock HR answers").waitFor();
  // quick-add guesses the subject from the title instead of defaulting to the first category
  await page.locator(".task", { hasText: "Mock HR answers" }).getByText("Interview Preparation").waitFor();
  // a ticked task moves to the COMPLETED lane, so click then wait for it there
  await page.getByRole("checkbox", { name: /Solve 5 array problems/ }).click();
  await page.locator(".lane-good").getByText("Solve 5 array problems").waitFor();
  await page.getByRole("checkbox", { name: /Revise DBMS/ }).click();
  await page.locator(".lane-good").getByText("Revise DBMS normalization").waitFor();
  // first-day tasks are filed by subject too, not all under the first category
  await page.locator(".task", { hasText: "Revise DBMS normalization" }).getByText("Core CS Subjects").waitFor();
  await page.locator(".task", { hasText: "20 quant" }).getByRole("button", { name: "Start" }).click();
  await page.locator(".lane-warn").getByText("20 quant questions").waitFor();
  await page.locator(".task", { hasText: "Mock HR" }).getByRole("button", { name: "Reschedule" }).click();
  await page.getByRole("button", { name: "Reschedule" }).last().click();
  await page.getByText(/moved to/).waitFor();
  assert(await page.locator(".lane-good .task").count() === 2, "2 tasks in COMPLETED");
  assert(await page.locator(".lane-bad").getByText("Mock HR answers").isVisible(), "rescheduled task stays visible as not completed");
  // A task from an earlier day, finished today, shows under today's COMPLETED.
  await page.getByRole("button", { name: "Previous day" }).click();
  await page.getByLabel("New task").fill("Old graph problems");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByText("Old graph problems").waitFor();
  await page.getByRole("button", { name: "Today", exact: true }).click();
  await page.locator(".lane-bad").getByText("Old graph problems").waitFor();
  await page.getByRole("checkbox", { name: /Old graph problems/ }).click();
  await page.locator(".lane-good").getByText("Old graph problems").waitFor();
  assert(await page.locator(".lane-bad").getByText("Old graph problems").count() === 0, "earlier-day task finished today leaves NOT COMPLETED");
  assert(await page.locator(".lane-good").getByText("Finished today from earlier days").isVisible(), "earlier-day task finished today shows under today's COMPLETED");
  assert((await page.locator(".lane-good .count").innerText()).trim() === "3", "COMPLETED count includes it (3)");
  assert(/2 of 4 tasks done/.test(await page.locator("main").innerText()), "today's progress still counts only today's tasks (2 of 4)");
  await page.screenshot({ path: `${OUT}/04-checklist.png`, fullPage: true });

  console.log("focus");
  await page.getByRole("link", { name: /Focus Room/ }).click();
  await page.getByRole("heading", { name: "Focus Room" }).waitFor(); // don't hit the dashboard's quick-add "Subject"
  await page.getByLabel("Subject").selectOption({ index: 1 });
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await page.clock.runFor(25 * 60 * 1000 + 2000);
  await page.getByText("Session complete!").waitFor();
  await page.getByText("That's 1 focus session today").waitFor();
  await page.screenshot({ path: `${OUT}/05-focus-celebration.png` });
  await page.getByRole("button", { name: "Keep going" }).click();
  assert(await page.getByText("1 sessions completed today").isVisible(), "focus session recorded");
  await page.screenshot({ path: `${OUT}/05b-focus.png` });

  console.log("dashboard + report at 10 PM");
  await page.getByRole("link", { name: /Dashboard/ }).click();
  await page.getByText(/NO EXCUSES MODE/).waitFor();
  await page.screenshot({ path: `${OUT}/06-dashboard.png`, fullPage: true });
  await page.getByRole("link", { name: /Daily Reports/ }).click();
  await page.getByText("Today so far — live preview").waitFor();
  assert(await page.locator(".report").count() === 0, "before 10 PM: live preview only, no report yet");
  await page.clock.runFor(5 * 60 * 1000 + 60 * 1000); // now ~22:01 → report time
  await page.getByText("MISSION 30 – DAILY REPORT").waitFor();
  const reportText = await page.locator(".report").innerText();
  assert(/Tasks planned\s*4/.test(reportText), "report: 4 tasks planned (real)");
  assert(/Completed\s*2/.test(reportText), "report: 2 completed (real)");
  assert(/Completion rate\s*50%/.test(reportText), "report: 50% completion");
  assert(/Study hours\s*1\.7h/.test(reportText), "report: 75 min session + 25 min focus = 1.7h");
  assert(!/Uncategorised/.test(reportText), "focus time is credited to the chosen subject");
  assert(/50%[\s\S]*1\/2 sessions/.test(reportText), "report: timetable adherence 1/2");
  assert(!/Generated after the deadline/.test(reportText), "on-time report is not marked late");
  await page.getByRole("button", { name: "Procrastination" }).click();
  await page.getByLabel("Personal notes").fill("Start DBMS earlier tomorrow.");
  await page.getByRole("button", { name: "Save reflection" }).click();
  await page.getByText("Reflection saved.").waitFor();
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: /Download PDF/ }).click()]);
  const pdfPath = `${OUT}/report.pdf`; await dl.saveAs(pdfPath);
  assert(fs.readFileSync(pdfPath).slice(0, 4).toString() === "%PDF", "PDF downloaded");
  await page.screenshot({ path: `${OUT}/07-report.png`, fullPage: true });

  for (const [name, link] of [["08-placement", /Placement Prep/], ["09-weekly", /Weekly Analytics/], ["10-challenge", /30-Day Challenge/], ["11-settings", /Settings/]]) {
    await page.getByRole("link", { name: link }).click();
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true });
  }
  await page.getByRole("link", { name: /Placement Prep/ }).click();
  // Overview shows only tiles; tapping a tile shows ONLY that section.
  const tile = (id) => page.locator(`a.mini-sec[data-block="${id}"]`);
  const openBlock = async (id) => { await tile(id).click(); await page.locator(`#blk-${id}`).waitFor(); };
  const backToAll = async () => { await page.getByRole("link", { name: "← All sections" }).click(); await tile("dsa").waitFor(); };
  await tile("dsa").waitFor();
  for (const name of ["DSA", "Software Basics", "Full Stack", "Backend", "Frontend", "Web Development", "DevOps", "System Design", "AI", "Machine Learning", "Aptitude", "Interview Preparation"])
    assert(await page.locator("a.mini-sec strong", { hasText: new RegExp(`^${name}$`) }).count() === 1, `section tile "${name}" exists`);
  assert(await page.locator(".block-card").count() === 0, "overview shows tiles only, no section contents");
  await openBlock("dsa");
  assert(await page.locator(".block-card").count() === 1, "tapping DSA shows only the DSA section");
  assert(await page.locator("a.mini-sec").count() === 0, "other section tiles are hidden while one section is open");
  await page.locator(".topic", { hasText: "Arrays" }).getByRole("button", { name: "Completed" }).click();
  await page.locator("#blk-dsa").getByText("1 completed").waitFor();
  await page.goBack();
  await tile("dsa").getByText("10%").waitFor();
  assert(true, "browser Back returns to all sections");
  await tile("basics").getByText("0%").waitFor();
  assert(true, "placement: DSA is its own section (1/10 = 10%), Software Basics holds Core (0%)");
  await openBlock("basics");
  assert(await page.locator('#blk-basics [data-section="dsa"]').count() === 0, "DSA is not inside Software Basics");
  await backToAll();
  await openBlock("devops");
  await page.locator("#blk-devops").getByRole("button", { name: /Add 6 suggested topics/ }).click();
  await page.locator("#blk-devops .topic", { hasText: "Docker" }).waitFor();
  assert(await page.locator("#blk-devops .topic").count() === 6, "DevOps: suggested topics added once (6)");
  assert(await page.locator("#blk-devops").getByRole("button", { name: /suggested topics/ }).count() === 0, "suggested-topics button disappears so it can't duplicate");
  await backToAll();
  // Curriculum: Web Development adds all 86 topics grouped into 9 modules, once.
  await openBlock("webdev");
  const web = page.locator("#blk-webdev");
  await web.getByRole("button", { name: /Add 86 curriculum topics/ }).click();
  await web.locator("details.module").first().waitFor();
  assert(await web.locator("details.module").count() === 9, "Web Development: 9 modules");
  const fund = web.locator("details.module", { has: page.locator(".module-title", { hasText: /^Web Fundamentals$/ }) });
  assert((await fund.locator(".module-meta").innerText()).trim() === "0/9", "Web Fundamentals module shows 0/9");
  await fund.locator("summary").click();
  await fund.locator(".topic", { hasText: "How the Internet Works" }).getByRole("button", { name: "Completed" }).click();
  await fund.locator(".module-meta", { hasText: "1/9" }).waitFor();
  assert(await web.locator(".topic").count() === 86, "Web Development: 86 topics added");
  assert(await web.getByRole("button", { name: /curriculum topics|missing topics/ }).count() === 0, "curriculum button disappears when nothing is missing");
  // A user topic with a custom module gets its own panel.
  await web.getByRole("button", { name: "+ Add topic" }).first().click();
  await page.locator(".modal").getByLabel("Topic name").fill("My portfolio site");
  await page.getByLabel("Module (optional)").fill("My Extras");
  await page.getByRole("button", { name: /^Save/ }).click();
  await web.locator(".module-title", { hasText: /^My Extras$/ }).waitFor();
  assert(true, "custom module topic shows in its own panel");
  await page.screenshot({ path: `${OUT}/08b-placement-modules.png`, fullPage: false });

  console.log("mobile");
  const m = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const mp = await m.newPage();
  await mp.goto(BASE + "/login");
  await mp.evaluate((s) => localStorage.setItem("m30_fake_db", s), await page.evaluate(() => localStorage.getItem("m30_fake_db")));
  await mp.goto(BASE + "/");
  await mp.getByText(/Day 1 of 30/).waitFor();
  await mp.screenshot({ path: `${OUT}/12-mobile-dashboard.png`, fullPage: true });
  await mp.goto(BASE + "/checklist");
  await mp.waitForTimeout(500);
  await mp.screenshot({ path: `${OUT}/13-mobile-checklist.png`, fullPage: true });

  // Phone widths: no sideways scrolling or content poking past the screen edge on any page.
  const ROUTES = ["/", "/timetable", "/checklist", "/placement", "/placement?s=webdev", "/focus", "/reports", "/weekly", "/challenge", "/settings"];
  for (const w of [360, 375, 390, 430]) {
    await mp.setViewportSize({ width: w, height: 800 });
    for (const r of ROUTES) {
      await mp.goto(BASE + r);
      await mp.locator("main h1").first().waitFor();
      await mp.waitForTimeout(250);
      const bad = await mp.evaluate(() => {
        const vw = document.documentElement.clientWidth;
        const out = [];
        if (document.documentElement.scrollWidth > vw + 1) out.push("page scrollWidth " + document.documentElement.scrollWidth);
        for (const el of document.querySelectorAll("main *")) {
          const st = getComputedStyle(el);
          if (st.position === "fixed" || el.closest(".data-table, .report-list ul")) continue;
          const b = el.getBoundingClientRect();
          if (b.width > 0 && (b.right > vw + 1 || b.left < -1)) out.push(`${el.tagName.toLowerCase()}.${String(el.className).split(" ")[0]} ${Math.round(b.left)}..${Math.round(b.right)}`);
        }
        return out.slice(0, 5);
      });
      if (bad.length) throw new Error(`overflow at ${w}px on ${r}: ${bad.join(", ")}`);
      if (w === 360) await mp.screenshot({ path: `${OUT}/m360${r === "/" ? "-dashboard" : r.replace("/", "-")}.png`, fullPage: true });
    }
  }
  assert(true, "no horizontal overflow on any page at 360/375/390/430px");
  await mp.goto(BASE + "/checklist");
  await mp.locator(".bottom-nav a.active", { hasText: "Checklist" }).waitFor({ timeout: 5000 });
  assert(true, "bottom navigation shows the current page");
  await mp.locator(".bottom-nav").getByRole("button", { name: "More" }).click();
  await mp.locator(".sidebar.open").getByRole("link", { name: /Weekly Analytics/ }).click();
  await mp.waitForURL(/\/weekly/);
  assert(await mp.locator(".sidebar.open").count() === 0, "More opens the full menu, which closes after choosing a page");

  console.log("logout / delete account");
  await page.getByRole("link", { name: /Settings/ }).click();
  await page.getByLabel("Your password").fill("comeback2026");
  await page.getByLabel('Type "DELETE" to confirm').fill("DELETE");
  await page.getByRole("button", { name: "Delete my account forever" }).click();
  await page.waitForURL(/\/login/);
  await page.getByLabel("Email").fill("student@example.com");
  await page.getByLabel("Password").fill("comeback2026");
  await page.getByRole("button", { name: "Log in" }).click();
  assert(await page.getByText("Wrong email or password.").isVisible(), "deleted account can no longer log in");

  const real = errors.filter((e) => !/favicon|DevTools/.test(e));
  assert(real.length === 0, "no console/page errors" + (real.length ? ": " + real.join(" | ") : ""));
  await browser.close();
  console.log("E2E PASSED");
})().catch((e) => { console.error(e); process.exit(1); });
