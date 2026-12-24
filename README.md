# QAFlow｜软件测试全流程管理平台

QAFlow 是一个面向求职展示的完整全栈作品：它既有具备个人作品集气质的首页，也有一个**无需登录、打开即可操作**的软件测试管理工作台。

项目不是静态原型。需求、用例、计划、执行快照、缺陷、回归、发布评审与质量报告之间存在真实数据关联，所有统计和图表都由当前数据实时计算。

> 公开演示，所有项目、成员、缺陷和业务数据均为虚构示例。页面中的作者署名为可替换的占位内容。

## 主要体验

- `/`：作品首页。包含动态质量面板、完整测试流程、真实界面预览、90 秒体验路线与个人作品说明。
- `/workspace`：统一工作台。顶部可切换版本与四种体验视角。
- `/workspace/requirements`：需求管理、验收标准、风险与覆盖情况。
- `/workspace/cases`：用例库、步骤设计、评审、复制、归档、批量提交评审。
- `/workspace/plans`：测试计划、范围选择、任务分配。
- `/workspace/execution`：连续执行工作台，一键从失败证据创建缺陷。
- `/workspace/defects`：缺陷列表、拖拽看板、手动登记、详情、评论、状态机、修复与回归。
- `/workspace/regression`：根据失败执行、阻塞执行和活跃缺陷自动推导回归范围。
- `/workspace/release`：发布质量门槛、评审意见、产品确认与版本摘要。
- `/workspace/traceability`：需求 → 用例 → 执行 → 缺陷 → 发布的可追溯矩阵。
- `/workspace/reports`：基于真实数据的需求、执行、缺陷、模块及跨版本图表。
- `/workspace/data`：匿名演示空间状态、JSON 导出/导入、一键重置。
- `/about`：作品说明、项目亮点、技术架构与测试方法。

## 技术栈

| 层 | 技术 |
|---|---|
| 前端 | Next.js 15 App Router、React 19、TypeScript |
| 样式与组件 | Tailwind CSS、Radix UI Dialog/Dropdown、Lucide Icons |
| 图表 | Recharts |
| 后端 | Next.js Route Handlers |
| 数据校验 | Zod |
| ORM / 数据库 | Drizzle ORM + `@libsql/client`，本地使用 SQLite 文件 |
| 单元测试 | Vitest |
| 端到端测试 | Playwright（Windows 默认使用已安装的 Microsoft Edge） |
| 日期处理 | date-fns 兼容的本地化格式化工具 |

## 本地运行

环境要求：Node.js 20.9 或更高版本、npm。

```powershell
# 1. 进入项目目录
cd C:\Users\PC\Documents\Codex\2026-12-18\new-chat

# 2. 安装依赖，npm 缓存固定放在项目内 .npm-cache
npm install --cache .npm-cache

# 3. 启动开发服务器
npm run dev
```

打开 <http://localhost:3001>（本机 3000 端口可能被其他程序占用，因此脚本固定使用 3001）。

首次打开时不需要设置数据库。服务端会自动创建 `data/qaflow.db`，为当前匿名访客创建独立演示空间并写入完整种子数据。

其他命令：

```powershell
npm run typecheck      # TypeScript 严格类型检查
npm run build          # 生产构建
npm run start          # 启动生产构建
npm test               # Vitest 单元测试
npm run test:e2e       # Playwright 端到端闭环测试
```

如果系统没有 Microsoft Edge，可以先执行 `npx playwright install chromium`，再把 `playwright.config.ts` 中的 `channel: "msedge"` 删除。

## 目录结构

```text
.
├─ app/
│  ├─ page.tsx                 # 作品首页
│  ├─ about/                   # 关于作品与项目亮点
│  ├─ workspace/               # 工作台各模块页面
│  └─ api/                     # workspace / actions / export / import / health
├─ components/
│  ├─ charts/                  # Recharts 数据可视化
│  ├─ landing/                 # 首页与动态质量面板
│  ├─ modules/                 # 各业务模块客户端界面
│  ├─ providers/               # 工作区状态、动作调用与 Toast
│  ├─ ui/                      # 可复用界面与数据展示组件
│  └─ workspace/               # 工作台外壳、侧边栏、视角切换
├─ db/
│  ├─ schema.ts                # Drizzle 数据表结构
│  ├─ init.ts                  # 服务端建表 SQL
│  ├─ seed.ts                  # 云栈商城完整演示数据
│  └─ client.ts                # libSQL / SQLite 连接
├─ lib/
│  ├─ actions.ts               # 服务端业务动作、状态机与审计
│  ├─ metrics.ts               # 质量指标、门槛与图表聚合
│  ├─ validation.ts            # Zod 输入校验
│  ├─ transfer.ts              # JSON 备份、映射导入
│  ├─ workspace-server.ts      # Cookie、匿名空间、数据读取
│  └─ config.ts / types.ts     # 业务字典与共享类型
├─ tests/
│  ├─ unit/                    # 指标、状态机与回归推导测试
│  └─ e2e/                     # 完整用户旅程自动化测试
├─ docs/                       # 架构、测试与部署说明
├─ data/qaflow.db              # 首次运行后自动生成
├─ .npm-cache/                 # 本地 npm 缓存
└─ .next/                      # Next.js 构建产物
```

## 无登录的匿名演示空间

1. 首次请求 `GET /api/workspace` 时，服务端生成随机 UUID，并写入名为 `qaflow_visitor` 的 `HttpOnly` Cookie。
2. 数据库以该匿名 UUID 作为 `workspace_id`，为访客创建一份独立演示数据副本。
3. 后续所有读写都必须从 Cookie 读取访客标识，并在服务端按 `workspace_id` 过滤。
4. 刷新页面后修改保留，不同浏览器或不同访客互不影响。
5. 默认 14 天有效期，`/api/health` 或后续访问会清理过期匿名空间。
6. 重置只删除并重建当前匿名空间的数据，不触碰其他访客。

这里的“体验视角”仅改变工作台推荐入口、待办重点和按钮主次，**不是真实账号权限或安全边界**。网站没有任何登录、注册、验证码或密码页面。

## 核心数据关系

```text
项目 / 版本
   └─ 需求 ─┬─ 需求-用例关联 ─ 测试用例（版本号）
             │                       │
             │                       └─ 测试计划（固化执行快照）
             │                                  │
             │                                  └─ 执行记录（实际结果 / 环境 / 构建）
             │                                             │
             ├────────────── 缺陷（严重度 / 状态 / 评论 / 时间线）
             │                       │
             │                       └─ 回归计划 / 发布质量门槛
             └──────────────────────────── 发布评审与质量报告
```

关键规则：

- 创建计划时把用例标题、步骤、预期结果、优先级和关联需求写入执行快照。之后修改用例只会增加用例版本，不改变历史执行。
- 只有失败或阻塞执行可以直接创建缺陷；用例快照、实际结果、环境、构建、需求和执行 ID 自动关联。
- 需求与缺陷状态流转由服务端状态机校验，非法跳转返回明确错误。
- 开发人员提交修复必须填写说明，缺陷进入“待回归”；测试人员回归通过后关闭，不通过则重新打开。
- 回归建议范围由失败执行、阻塞执行、直接关联活跃缺陷及同需求活跃缺陷共同推导。
- 发布质量门槛实时计算，产品确认会区分“正常通过”和“带风险确认”，不会伪装未通过的门槛。
- 主要写操作会写入审计日志；重要资产使用归档，不删除历史关联。

## 作者署名与落款

- 作者署名在 `lib/config.ts` 的 `PRODUCT.authorPlaceholder` 中配置。
- 关于页落款“清晨作品”位于 `app/about/page.tsx`。
- 首页展示的作者署名会自动读取 `PRODUCT.authorPlaceholder`。

## 部署说明

本地 SQLite 适合开发和演示。公开部署时可选择：

- 部署到带持久化磁盘的 Node.js 主机，继续使用本地 SQLite 文件。
- 创建 Turso（或兼容 libSQL）数据库，在部署平台设置 `DATABASE_URL` 与 `DATABASE_AUTH_TOKEN`，无需改动业务代码。

详细步骤、环境变量、免费额度注意点与上线前检查见 [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)。

在真正公开到互联网前，请先阅读部署文档并确认托管平台账号、数据库凭据与域名。本项目不会自行注册云服务或使用任何凭据。
