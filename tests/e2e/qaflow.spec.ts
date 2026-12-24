import { expect, test } from "@playwright/test";

test.describe.configure({ mode: "serial" });

test("首页、工作台、视角切换与完整缺陷闭环", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { name: /让软件质量，\s*有迹可循/ })).toBeVisible();
  await expect(page.getByText("个人作品 · 公开在线演示").first()).toBeVisible();
  await expect(page.getByText("实时数据")).toBeVisible();

  await page.getByRole("link", { name: /立即进入工作台/ }).first().click();
  await expect(page).toHaveURL(/\/workspace$/);
  await expect(page.getByRole("heading", { name: /质量状态，一目了然/ })).toBeVisible();
  await expect(page.getByText("当前测试计划")).toBeVisible();

  // 切换体验视角，首页关注事项应随视角变化
  await page.getByRole("button", { name: "切换体验视角" }).click();
  await page.getByRole("menuitemradio", { name: /测试人员/ }).click();
  await expect(page.getByText(/测试人员关注/).first()).toBeVisible();
  await expect(page.getByText("今天先完成这些")).toBeVisible();

  // 创建测试计划，生成可执行任务
  await page.getByRole("link", { name: /测试计划/ }).first().click();
  await expect(page).toHaveURL(/\/workspace\/plans$/);
  await page.getByRole("button", { name: /创建测试计划/ }).first().click();
  const planDialog = page.getByRole("dialog");
  await expect(planDialog).toBeVisible();
  const planTitle = `E2E 自动化闭环验证 ${Date.now().toString().slice(-5)}`;
  await planDialog.getByLabel("计划标题").fill(planTitle);
  await planDialog.getByLabel("构建版本").fill("2.4.0-e2e.1");
  await expect(planDialog.getByText(/已选择/).first()).toContainText(/\d+/);
  await planDialog.getByRole("button", { name: "创建并分配任务" }).click();
  await expect(page.getByText(/计划 PLAN-\d+ 已创建/)).toBeVisible();
  await expect(page.getByRole("heading", { name: planTitle })).toBeVisible();

  // 进入执行台，新计划应为默认最新计划；执行一条失败用例
  await page.getByRole("link", { name: /执行工作台/ }).first().click();
  await expect(page).toHaveURL(/\/workspace\/execution$/);
  await expect(page.getByRole("heading", { name: "测试执行工作台" })).toBeVisible();
  await page.getByRole("button", { name: "失败", exact: true }).last().click();
  const firstActual = page.getByPlaceholder("记录你实际观察到的现象…").first();
  await firstActual.fill("E2E：实际结果与预期不一致，订单金额少计算 1 元。");
  await page.getByPlaceholder("补充本次执行的上下文…").fill("自动化测试记录：需要创建缺陷并推动回归。");
  await page.getByRole("button", { name: "保存本次结论" }).click();
  await expect(page.getByText(/已记录为“失败”/)).toBeVisible();

  // 从失败执行一键创建缺陷，自动继承证据
  await page.getByRole("button", { name: /从本次结果创建缺陷/ }).click();
  const defectDialog = page.getByRole("dialog");
  await expect(defectDialog.getByText("自动继承的证据")).toBeVisible();
  await defectDialog.getByLabel("严重程度").selectOption("critical");
  await defectDialog.getByRole("button", { name: /创建缺陷并关联证据/ }).click();
  const defectCreatedToast = page.getByText(/缺陷 BUG-\d+ 已创建并自动关联执行证据/);
  await expect(defectCreatedToast).toBeVisible();
  const createdBugCode = (await defectCreatedToast.textContent())?.match(/BUG-\d+/)?.[0];
  expect(createdBugCode).toBeTruthy();

  // 进入缺陷列表并打开新创建的缺陷
  await page.getByRole("link", { name: /缺陷管理/ }).first().click();
  await expect(page).toHaveURL(/\/workspace\/defects$/);
  const newDefectRow = page.getByRole("row").filter({ hasText: createdBugCode! }).first();
  await expect(newDefectRow).toBeVisible();
  await newDefectRow.click();
  await expect(page).toHaveURL(/\/workspace\/defects\//);
  await expect(page.getByText("执行证据")).toBeVisible();

  // 新建 → 处理中
  await page.getByRole("button", { name: "开始处理" }).click();
  await expect(page.getByText("处理中").first()).toBeVisible();

  // 切换开发视角，提交修复，进入待回归
  await page.getByRole("button", { name: "切换体验视角" }).click();
  await page.getByRole("menuitemradio", { name: /开发人员/ }).click();
  await page.getByRole("button", { name: /提交修复，进入待回归/ }).click();
  const resolveDialog = page.getByRole("dialog");
  await resolveDialog.getByLabel("修复说明").fill("已统一金额计算的分位处理顺序，并在 2.4.0-e2e.2 中修复。");
  await resolveDialog.getByRole("button", { name: "提交修复" }).click();
  await expect(page.getByText(/已提交修复，进入待回归/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "待回归验证" })).toBeVisible();

  // 切回测试视角，回归通过并关闭
  await page.getByRole("button", { name: "切换体验视角" }).click();
  await page.getByRole("menuitemradio", { name: /测试人员/ }).click();
  await page.getByLabel("回归验证说明").fill("在 2.4.0-e2e.2 预发布环境回归通过，原问题不再复现。");
  await page.getByRole("button", { name: "回归通过并关闭" }).click();
  await expect(page.getByText(/回归通过并关闭/).first()).toBeVisible();
  await expect(page.getByText("已于").first()).toBeVisible();

  // 质量报告由真实数据计算，新计划的失败执行使通过率发生变化
  await page.getByRole("link", { name: /质量报告/ }).first().click();
  await expect(page).toHaveURL(/\/workspace\/reports$/);
  await expect(page.getByText("82.5%").first()).toBeVisible();
  await expect(page.getByText("数据给出的结论")).toBeVisible();

  // 产品视角带风险确认发布
  await page.getByRole("link", { name: /发布评审/ }).first().click();
  await expect(page).toHaveURL(/\/workspace\/release$/);
  await page.getByRole("button", { name: "产品发布确认" }).click();
  const confirmDialog = page.getByRole("dialog");
  await confirmDialog.getByLabel("发布确认意见").fill("同意带风险发布，持续跟进剩余严重缺陷与库存修复进度。");
  await confirmDialog.getByRole("button", { name: /带风险确认发布/ }).click();
  await expect(page.getByText(/已带风险确认发布/)).toBeVisible();
  await expect(page.getByText(/已确认发布/).first()).toBeVisible();

  // 重置当前匿名空间，验证新增缺陷消失且初始指标恢复
  await page.getByRole("link", { name: /数据管理/ }).first().click();
  await expect(page).toHaveURL(/\/workspace\/data$/);
  await page.getByRole("button", { name: /重置当前演示空间/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: "确认重置" }).click();
  await expect(page.getByText("演示数据已恢复到初始状态")).toBeVisible();

  await page.getByRole("link", { name: /缺陷管理/ }).first().click();
  await page.getByLabel("搜索缺陷").fill("E2E：实际结果与预期不一致");
  await expect(page.getByText("没有符合条件的缺陷")).toBeVisible();

  await page.getByRole("link", { name: /质量报告/ }).first().click();
  await expect(page.getByText("84.6%").first()).toBeVisible();
});

test("匿名空间隔离、JSON 导出导入与错误格式校验", async ({ page, browser }) => {
  await page.goto("/workspace/data");
  await expect(page.getByRole("heading", { name: "数据管理" })).toBeVisible();

  const firstExportResponse = await page.request.get("/api/export");
  expect(firstExportResponse.ok()).toBeTruthy();
  const firstBackup = await firstExportResponse.json();
  expect(firstBackup.format).toBe("qaflow-backup-v1");
  const snapshot = firstBackup.snapshot;
  const version = snapshot.versions.find((item: { code: string }) => item.code === "v2.4");
  const developer = snapshot.members.find((item: { role: string }) => item.role === "developer");
  const tester = snapshot.members.find((item: { role: string }) => item.role === "tester");
  const requirement = snapshot.requirements.find(
    (item: { module: string; versionId: string }) =>
      item.module === "结算" && item.versionId === version.id
  );
  const marker = `备份恢复验证缺陷-${Date.now()}`;

  const createResponse = await page.request.post("/api/actions", {
    data: {
      action: "defect.create",
      payload: {
        title: marker,
        description: "用于验证导出、重置、导入和匿名空间隔离的测试记录。",
        severity: "minor",
        priority: "P3",
        versionId: version.id,
        module: "结算",
        environment: "预发布环境",
        build: "2.4.0-backup.1",
        requirementId: requirement.id,
        caseId: null,
        assigneeId: developer.id,
        reporterId: tester.id
      }
    }
  });
  expect(createResponse.ok()).toBeTruthy();
  const created = await createResponse.json();
  expect(created.ok).toBe(true);
  expect(created.snapshot.defects.some((item: { title: string }) => item.title === marker)).toBe(true);

  const exportedResponse = await page.request.get("/api/export");
  const exported = await exportedResponse.json();
  expect(exported.snapshot.defects.some((item: { title: string }) => item.title === marker)).toBe(true);

  const resetResponse = await page.request.post("/api/actions", {
    data: { action: "workspace.reset", payload: {} }
  });
  const resetResult = await resetResponse.json();
  expect(resetResult.ok).toBe(true);
  expect(resetResult.snapshot.defects.some((item: { title: string }) => item.title === marker)).toBe(false);

  const importResponse = await page.request.post("/api/import", { data: exported });
  expect(importResponse.ok()).toBeTruthy();
  const imported = await importResponse.json();
  expect(imported.ok).toBe(true);
  expect(imported.snapshot.defects.some((item: { title: string }) => item.title === marker)).toBe(true);
  expect(imported.snapshot.workspace.id).toBe(snapshot.workspace.id);

  const invalidResponse = await page.request.post("/api/import", {
    data: { format: "not-a-qaflow-backup", snapshot: {} }
  });
  expect(invalidResponse.status()).toBe(400);
  const invalid = await invalidResponse.json();
  expect(invalid.ok).toBe(false);

  const isolated = await browser.newContext({ baseURL: "http://127.0.0.1:3001" });
  const otherWorkspaceResponse = await isolated.request.get("/api/workspace");
  const otherWorkspace = await otherWorkspaceResponse.json();
  expect(otherWorkspace.ok).toBe(true);
  expect(otherWorkspace.snapshot.workspace.id).not.toBe(snapshot.workspace.id);
  expect(
    otherWorkspace.snapshot.defects.some((item: { title: string }) => item.title === marker)
  ).toBe(false);
  await isolated.close();
});
