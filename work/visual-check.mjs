import { chromium } from "playwright";
import fs from "node:fs/promises";
import path from "node:path";

const base = "http://127.0.0.1:3001";
const outputDir = path.join(process.cwd(), "docs", "screenshots");
await fs.mkdir(outputDir, { recursive: true });

const browser = await chromium.launch({ channel: "msedge", headless: true });
const errors = [];

async function capture(context, route, file, waitFor, fullPage = true) {
  const page = await context.newPage();
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(`${route}: ${message.text()}`);
  });
  page.on("pageerror", (error) => errors.push(`${route}: ${error.message}`));
  await page.goto(`${base}${route}`, { waitUntil: "domcontentloaded" });
  if (waitFor) await page.getByText(waitFor).first().waitFor({ state: "visible", timeout: 30_000 });
  await page.waitForTimeout(900);
  await page.screenshot({ path: path.join(outputDir, file), fullPage });
  await page.close();
}

const desktop = await browser.newContext({ viewport: { width: 1440, height: 960 }, deviceScaleFactor: 1 });
await capture(desktop, "/", "01-landing.png", "质量链路", true);
await capture(desktop, "/workspace", "02-overview.png", "当前测试计划", true);
await capture(desktop, "/workspace/execution", "03-execution.png", "测试执行工作台", true);
await capture(desktop, "/workspace/defects", "04-defects.png", "缺陷管理", true);
await capture(desktop, "/workspace/release", "05-release.png", "发布质量门槛", true);
await capture(desktop, "/workspace/reports", "06-reports.png", "数据给出的结论", true);
await capture(desktop, "/about", "07-about.png", "作品亮点", true);
await desktop.close();

const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
await capture(mobile, "/", "08-mobile-landing.png", "立即进入工作台", true);
await capture(mobile, "/workspace", "09-mobile-overview.png", "当前测试计划", true);
await mobile.close();

await browser.close();
console.log(JSON.stringify({ screenshots: 9, errors }, null, 2));
if (errors.length) process.exitCode = 1;
