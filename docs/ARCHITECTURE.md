# QAFlow 架构与业务设计

## 1. 设计目标

QAFlow 的核心不是“页面数量”，而是建立一条可追溯且有状态约束的质量链路：

**需求 → 用例快照 → 执行记录 → 缺陷 → 回归 → 发布门槛 → 质量报告**

每个展示指标都从数据库实时聚合，避免图表与业务记录脱节。

## 2. 分层

### 表现层

- `app/page.tsx` + `components/landing/`：公开作品首页。
- `app/workspace/**` + `components/modules/`：工作台各功能模块。
- `components/ui/`：按钮、徽章、弹窗、输入、空状态等基础组件。
- `components/charts/`：Recharts 图表封装。

### 客户端状态

- `components/providers/workspace-provider.tsx` 负责首次加载 `/api/workspace`、保存最新快照、统一执行 `/api/actions`、Toast、版本与视角偏好。
- 视角和版本仅作为界面偏好保存到 `localStorage`；业务数据永远来自服务端数据库。

### 服务端应用层

- `app/api/workspace/route.ts`：创建/读取匿名空间并返回完整快照。
- `app/api/actions/route.ts`：统一业务命令入口。
- `lib/actions.ts`：Zod 校验、业务规则、状态机、编号生成、审计日志。
- `lib/metrics.ts`：纯函数质量指标、门槛、趋势、严重度、模块风险与追溯详情。
- `lib/transfer.ts`：导出结构、备份校验、ID 重映射导入。
- `lib/workspace-server.ts`：Cookie、过期清理、数据库读取和 JSON 字段解析。

### 数据层

- `db/schema.ts`：Drizzle 表结构。
- `db/init.ts`：幂等建表与索引。
- `db/seed.ts`：一套真实感完整演示数据。
- `db/client.ts`：本地文件或远程 libSQL 连接。

## 3. 隔离模型

本项目故意不实现登录。隔离依赖匿名 `HttpOnly` Cookie 中的 UUID：

```text
Request → qaflow_visitor Cookie → workspace_id
        → 所有查询 WHERE workspace_id = ?
        → 一个访客的修改不会影响其他访客
```

该模型适合公开作品演示。真实生产系统若用于公司数据，应改为认证用户 + 项目成员 + RBAC 权限模型。

## 4. 不可变执行快照

测试用例本身有版本号 `version`。执行记录在创建时保存完整 `snapshot`：

- 标题、模块、前置条件
- 步骤与预期结果
- 优先级、类型
- 当时用例版本
- 关联需求 ID、编号与标题

后续编辑用例会把当前用例版本加一并标记 `changes_requested`，不会回写历史执行快照。这保证了：

1. 旧缺陷仍对应触发它时的步骤和预期。
2. 报告不会因后来修改用例而篡改历史。
3. 追溯矩阵可以指出当前用例版本与历史快照版本不同。

## 5. 状态机

### 需求

```text
draft → reviewing → approved → in_dev / ready_for_test
ready_for_test → verified / in_dev
verified → in_dev
```

### 缺陷主流程

```text
new → triaged → in_progress → pending_retest → closed
                                  ↑       ↘ reopened
                                  └───────── 修复后重返待回归
```

辅助终态/分支：`rejected`、`deferred`，可按规则恢复。

服务端额外要求：

- `defect.resolve` 只能从 `in_progress` 或 `reopened` 提交，且必须填写修复说明。
- `defect.retest` 只能处理 `pending_retest`；不通过必须填写说明。
- 前端隐藏不允许的操作，但服务端仍会再次验证。

## 6. 质量门槛

`computeVersionMetrics()` 实时计算 5 个门槛：

1. P0 / P1 需求覆盖率 100%。
2. 关联计划的全部执行任务都有结果。
3. 通过率不低于 90%（跳过不计入分母）。
4. 不存在活跃的致命/严重缺陷。
5. 待回归缺陷清零。

任何门槛变化都会同步影响：总览驾驶舱、首页动态面板、发布评审、质量报告。

## 7. 审计与保留

- 重要创建、编辑、流转、修复、回归、评论和发布确认都会写入 `audit_logs`。
- 缺陷评论独立保存在 `defect_comments`。
- 需求、用例和计划采用归档而非物理删除；关联执行与缺陷不被破坏。
- “恢复初始演示数据”只重置当前匿名空间。

## 8. 扩展方向

- 真实账号与项目级 RBAC
- 自动化测试报告导入（JUnit XML / Playwright JSON）
- CI Webhook 与构建关联
- 接口测试集合与环境变量
- 富文本截图/录屏与对象存储
- 定时通知与负责人提醒
- 自定义质量门槛模板
- 操作日志保留策略与项目归档
