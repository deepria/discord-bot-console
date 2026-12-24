import { expect, test } from "@playwright/test";

test("overview keeps essential status visible and makes only summary requests", async ({
  page,
}, testInfo) => {
  if (testInfo.project.name === "chromium") {
    await page.setViewportSize({ width: 1440, height: 900 });
  }
  const requests = new Set<string>();
  page.on("request", (request) => {
    const path = new URL(request.url()).pathname;
    if (path.startsWith("/api/")) requests.add(path);
  });
  await page.route("**/api/status", (route) =>
    route.fulfill({
      json: {
        online: true,
        pid: 5,
        runtime: { model: "test", latency_ms: 40 },
        events: [
          {
            at: "2026-11-25T01:00:00Z",
            event: "turn.failed",
            turn_id: "failed-turn",
            error_type: "TimeoutError",
          },
        ],
      },
    }),
  );
  await page.route("**/api/analytics/usage?**", (route) =>
    route.fulfill({
      json: {
        source_status: "HEALTHY",
        source: { status: "HEALTHY", last_success_at: null, error_code: null },
        group_by: "provider",
        groups: [],
      },
    }),
  );
  await page.route("**/api/deployments", (route) =>
    route.fulfill({ status: 503 }),
  );
  await page.route("**/api/auth/me", (route) =>
    route.fulfill({ json: { oauth_enabled: false, actor: null } }),
  );

  await page.goto("/");
  const menu = page.getByRole("navigation", { name: "주 메뉴" });
  await expect(menu.getByRole("link")).toHaveText(["개요", "조사", "설정"]);
  await expect(page.getByText("지연 40 ms")).toBeVisible();
  await expect(
    page
      .getByRole("region", { name: "봇 상태" })
      .getByText("최근 실패", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("배포 갱신 실패")).toBeVisible();
  await expect(page.getByText("요청 0건 · 오류 0건")).toBeVisible();

  if (testInfo.project.name === "chromium") {
    for (const name of ["봇 상태", "최근 실패", "배포 상태"]) {
      await expect(page.getByRole("region", { name })).toBeInViewport();
    }
  }
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(await page.evaluate(() => window.innerWidth));
  await expect(page.locator("body")).not.toHaveCSS("overflow-y", "hidden");
  expect([...requests].sort()).toEqual([
    "/api/analytics/usage",
    "/api/auth/me",
    "/api/deployments",
    "/api/status",
  ]);
});

test("opens a failed turn, restores the Trace list, and remembers safe URL filters", async ({
  page,
}) => {
  const failure = {
    at: "2026-11-25T01:00:00Z",
    event: "turn.failed",
    turn_id: "lookup-turn",
    error_type: "TimeoutError",
  };
  const status = { online: true, events: [failure] };
  const source = {
    status: "HEALTHY",
    last_success_at: failure.at,
    error_code: null,
  };
  const queries: URL[] = [];
  await page.route("**/api/status", (route) => route.fulfill({ json: status }));
  await page.route("**/api/auth/me", (route) =>
    route.fulfill({ json: { oauth_enabled: true, actor: null } }),
  );
  await page.route("**/api/deployments", (route) =>
    route.fulfill({ json: { deployments: [] } }),
  );
  await page.route("**/api/analytics/usage?**", (route) =>
    route.fulfill({
      json: {
        source_status: "HEALTHY",
        source,
        group_by: "provider",
        groups: [],
      },
    }),
  );
  await page.route("**/api/traces?**", (route) => {
    queries.push(new URL(route.request().url()));
    return route.fulfill({
      json: {
        traces: [failure],
        next_cursor: null,
        source_status: "HEALTHY",
        source,
      },
    });
  });
  await page.route("**/api/traces/lookup-turn", (route) =>
    route.fulfill({ json: { trace: [failure] } }),
  );

  await page.goto("/");
  await page.getByRole("link", { name: /Trace 열기/ }).click();
  await expect(page.getByRole("heading", { name: "Trace 상세" })).toBeVisible();
  const detail = page.getByRole("region", { name: "선택한 turn 상세" });
  const header = await detail.locator("header").boundingBox();
  const code = await detail.locator(":scope > code").boundingBox();
  expect(code!.y - (header!.y + header!.height)).toBeGreaterThanOrEqual(12);
  await expect(detail.getByText("TimeoutError", { exact: true })).toBeVisible();
  const list = await detail.getByRole("list").boundingBox();
  expect(list!.y - (code!.y + code!.height)).toBeGreaterThanOrEqual(12);
  await expect(page).toHaveURL(/turn=lookup-turn/);
  await page.getByRole("button", { name: "Trace 닫기" }).click();
  await expect(page.getByRole("heading", { name: "Trace 상세" })).toBeHidden();
  const period = page.getByLabel("PERIOD");
  await period.selectOption("168");
  await expect(page).toHaveURL(/hours=168/);
  await page.getByRole("button", { name: "TURN.FAILED" }).click();
  await page.getByRole("button", { name: "Trace 닫기" }).click();
  await expect(page.getByRole("button", { name: "TURN.FAILED" })).toBeFocused();
  await page.reload();
  await expect(period).toHaveValue("168");
  expect(
    queries.some((query) => {
      const to = Date.parse(query.searchParams.get("to") ?? "");
      const from = Date.parse(query.searchParams.get("from") ?? "");
      return (to - from) / 3600000 === 168;
    }),
  ).toBe(true);
});

test("settings search keeps runtime values visible and hides editing for a viewer", async ({
  page,
}) => {
  await page.route("**/api/**", (route) => route.fulfill({ json: {} }));
  await page.route("**/api/auth/me", (route) =>
    route.fulfill({
      json: {
        oauth_enabled: true,
        actor: { id: "123", username: "viewer", role: "viewer" },
      },
    }),
  );
  await page.route("**/api/settings/runtime", (route) =>
    route.fulfill({
      json: {
        settings: [
          {
            key: "always_reply_channel_ids",
            env_name: "ALWAYS_REPLY_CHANNEL_IDS",
            source: "db",
            kind: "channel_ids",
            value: ["1234567890"],
            display_value: "1234567890",
            empty_allowed: true,
          },
          {
            key: "chat_web_search",
            env_name: "CHAT_WEB_SEARCH",
            source: "startup",
            kind: "bool",
            value: true,
            display_value: "on",
            empty_allowed: false,
          },
        ],
      },
    }),
  );
  await page.goto("/settings");
  await expect(page.getByText("1234567890")).toBeVisible();
  await expect(page.getByText("웹 검색", { exact: true })).toBeHidden();
  await expect(
    page.getByRole("heading", { name: "Discord 상태 표시" }),
  ).toBeHidden();
  await page.getByRole("button", { name: "검색과 세계관" }).click();
  await expect(page.getByText("웹 검색", { exact: true })).toBeVisible();
  const help = page.getByRole("button", {
    name: "웹 검색 도움말",
    exact: true,
  });
  const tooltip = page.getByRole("tooltip");
  await expect(tooltip).toBeHidden();
  if (test.info().project.name === "mobile") {
    await help.tap();
    await expect(tooltip).toContainText("웹 검색 결과를 사용할 수 있어요");
    await help.tap();
  } else {
    await help.hover();
    await expect(tooltip).toContainText("웹 검색 결과를 사용할 수 있어요");
    await tooltip.hover();
    await expect(tooltip).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(tooltip).toBeHidden();
    await page.keyboard.press("Tab");
    await expect(help).toBeFocused();
    await expect(tooltip).toBeVisible();
    await page.keyboard.press("Escape");
  }
  await expect(tooltip).toBeHidden();
  await expect(page.getByText("1234567890")).toBeHidden();
  const search = page.getByRole("searchbox", { name: "설정 이름 검색" });
  await search.fill("always_reply");
  await expect(page.getByText("1234567890")).toBeVisible();
  await expect(page.getByText("웹 검색", { exact: true })).toBeHidden();
  await expect(page.getByRole("button", { name: /수정$/ })).toHaveCount(0);
  await page.getByRole("button", { name: "변경 이력", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "설정 변경 이력" }),
  ).toBeVisible();
  await expect(search).toBeHidden();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(await page.evaluate(() => window.innerWidth));
});

test("legacy console entry resolves to Overview without requesting office assets", async ({
  page,
}) => {
  const images: string[] = [];
  page.on("request", (request) => {
    if (request.resourceType() === "image") images.push(request.url());
  });
  await page.addInitScript(() => {
    localStorage.setItem("rio-console-mode", "office");
  });
  await page.route("**/api/**", (route) => route.fulfill({ json: {} }));
  await page.goto("/legacy");
  await expect(page.getByRole("heading", { name: "봇 상태" })).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText(/OFFICE MODE/i)).toHaveCount(0);
  await page.getByRole("link", { name: "조사", exact: true }).click();
  await page.goBack();
  await expect(page.getByRole("heading", { name: "봇 상태" })).toBeVisible();
  expect(
    images.filter((url) =>
      /wall|ceiling|floor|rio-(neutral|expression)/.test(url),
    ),
  ).toEqual([]);
});

test("saves a startup revision and waits for Discord readiness after restart", async ({
  page,
}) => {
  const revision = "a".repeat(32);
  let saved: string | null = null;
  let current = "기존 호칭";
  let staged = current;
  let operation: {
    revision: string;
    request_id: string;
    state: string;
  } | null = null;
  const snapshot = () => ({
    applied_revision: operation?.state === "applied" ? revision : "default",
    saved_revision: saved,
    operation,
    credentials: [],
    groups: [
      {
        name: "캐릭터와 응답",
        fields: [
          {
            key: "bare_call_text",
            label: "이름만 불렀을 때",
            kind: "text",
            options: [],
            minimum: null,
            maximum: 500,
            default: "기존 호칭",
            current,
            saved: staged,
          },
        ],
      },
    ],
  });
  await page.route("**/api/**", (route) => route.fulfill({ json: {} }));
  await page.route("**/api/auth/me", (route) =>
    route.fulfill({
      json: { oauth_enabled: true, actor: { id: "123", role: "admin" } },
    }),
  );
  await page.route("**/api/settings/startup", (route) => {
    if (route.request().method() === "PUT") {
      const body = route.request().postDataJSON();
      expect(body.expected).toBeNull();
      staged = body.changes.bare_call_text;
      saved = revision;
    } else if (operation?.state === "applying") {
      operation.state = "applied";
      current = staged;
      saved = null;
    }
    return route.fulfill({ json: snapshot() });
  });
  await page.route("**/api/settings/startup/apply", (route) => {
    const body = route.request().postDataJSON();
    expect(body.revision).toBe(revision);
    operation = { revision, request_id: body.request_id, state: "applying" };
    return route.fulfill({ status: 202, json: snapshot() });
  });
  await page.goto("/settings");
  await page
    .getByRole("button", { name: "재시동 후 적용", exact: true })
    .click();
  const search = page.getByRole("searchbox", { name: "재시동 설정 검색" });
  const categories = page.getByRole("navigation", { name: "재시동 설정 분류" });
  const group = page.getByRole("group", { name: "캐릭터와 응답" });
  await expect(group).toBeVisible();
  for (const [upper, lower] of [
    [search, categories],
    [categories, group],
  ]) {
    const above = await upper.boundingBox();
    const below = await lower.boundingBox();
    expect(below!.y - (above!.y + above!.height)).toBeGreaterThanOrEqual(12);
  }
  const field = page.getByRole("textbox", { name: "이름만 불렀을 때" });
  await expect(field).toBeHidden();
  await page.getByRole("button", { name: "이름만 불렀을 때 수정" }).click();
  await field.fill("새 호칭");
  await page.getByRole("button", { name: "즉시 적용", exact: true }).click();
  await page
    .getByRole("button", { name: "재시동 후 적용", exact: true })
    .click();
  await expect(field).toHaveValue("새 호칭");
  await page
    .getByRole("button", { name: "변경사항 저장", exact: true })
    .click();
  await expect(
    page.getByText("재시동 대기 1개", { exact: false }),
  ).toBeVisible();
  await expect(page.getByText("기존 호칭", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "지금 재시동", exact: true }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "재시동", exact: true })
    .click();
  await expect(
    page.getByText("Discord에 연결했고 새 설정의 적용을 확인했어요."),
  ).toBeVisible();
  await expect(page.getByText("새 호칭", { exact: true })).toBeVisible();
  await expect(page.getByText(/재시동 후 ·/)).toBeHidden();
});

test("the shell and long investigation content fit narrow and tablet viewports", async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "chromium",
    "Explicit widths cover the responsive breakpoints.",
  );
  await page.route("**/api/**", (route) => route.fulfill({ json: {} }));
  await page.route("**/api/auth/me", (route) =>
    route.fulfill({
      json: { oauth_enabled: true, actor: { id: "123", role: "admin" } },
    }),
  );
  await page.route("**/api/logs?**", (route) =>
    route.fulfill({
      json: { logs: [`long-operation-${"x".repeat(220)}`] },
    }),
  );
  await page.route("**/api/logs/stream", (route) =>
    route.fulfill({
      body: "",
      contentType: "text/event-stream",
    }),
  );

  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "봇 상태" })).toBeVisible();
    await expect(page.getByRole("button", { name: "로그아웃" })).toBeVisible();
    await expect(
      page.getByRole("navigation", { name: "주 메뉴" }),
    ).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);

    await page.goto("/investigate?view=logs");
    const terminal = page.locator(".log-terminal");
    await expect(terminal).toContainText("long-operation-");
    expect(
      await terminal.evaluate((element) => element.scrollWidth),
    ).toBeLessThanOrEqual(
      await terminal.evaluate((element) => element.clientWidth),
    );
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);

    await page.goto("/settings");
    await expect(
      page.getByRole("navigation", { name: "리오 설정 메뉴" }),
    ).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
});
