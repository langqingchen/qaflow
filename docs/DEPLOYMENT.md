# QAFlow 部署说明

本文说明如何把项目从本地 SQLite 演示环境部署成公开可访问的网站。项目本身不会自动注册账号、购买服务或写入任何云凭据。

## 1. 两种数据库形态

### 本地 SQLite 文件

默认行为：

```text
DATABASE_URL 未设置
→ file:<项目目录>/data/qaflow.db
```

优点：

- 不需要安装 MySQL、PostgreSQL 或启动数据库服务。
- 数据文件就在项目目录，备份简单。
- 适合本机开发、自动化测试和单机演示。

限制：

- 不是公网搜索引擎或云服务，其他电脑不能直接访问你本机文件。
- Vercel、Netlify 等无状态 Serverless 平台的文件系统通常不持久化，不适合直接保存 SQLite 文件。
- 多实例部署时本地文件不能共享。

适合的部署目标：带持久化磁盘的 Node.js 主机、单机云服务器、Docker 容器加持久化卷。

### 云端 libSQL / Turso

在托管平台设置：

```text
DATABASE_URL=libsql://<你的数据库地址>.turso.io
DATABASE_AUTH_TOKEN=<你的访问令牌>
```

优点：

- 不需要在本地安装数据库。
- 适合 Vercel 等无状态部署环境。
- 与 Drizzle 的业务查询保持 libSQL 方言兼容。

需要准备：

1. Turso 账号（或提供兼容 libSQL 的服务）。
2. 创建一个数据库，并记录数据库 URL。
3. 创建数据库访问令牌。
4. 将凭据填入托管平台的 Secret / Environment Variables，不要提交到 Git。

应用第一次访问时会通过 `db/init.ts` 自动建表；不需要手工执行 SQL。

## 2. 推荐公开部署路线

### 路线 A：Vercel + Turso

1. 把代码推送到私有或公开 GitHub 仓库。
2. 在 Vercel 导入仓库。
3. 在 Vercel Project Settings → Environment Variables 中配置：
   - `DATABASE_URL`
   - `DATABASE_AUTH_TOKEN`
   - `QAFLOW_SESSION_DAYS=14`（可选）
4. 使用默认 Build Command：`npm run build`。
5. 部署后访问 `/api/health`，确认返回：

```json
{
  "ok": true,
  "service": "QAFlow",
  "storage": "remote-libsql"
}
```

6. 打开 `/` 和 `/workspace` 各验证一次，再运行一次核心流程。

Vercel / Turso 的免费额度、地域和访问速度会随时间变化，请在实际部署时核对官网。如果主要访问者在中国大陆，应实际测试目标托管商和数据库区域的可访问性与延迟，再决定是否使用其他云主机或自有域名。

### 路线 B：支持持久化磁盘的 Node.js 主机

1. 服务器安装 Node.js 20.9+。
2. 上传项目或拉取仓库。
3. 安装依赖：`npm ci`。
4. 构建：`npm run build`。
5. 启动：`npm run start`，由 Nginx、Caddy 或平台反向代理转发到端口 3000。
6. 给项目目录下的 `data/` 配置持久化磁盘与备份。
7. 配置 HTTPS。

如果使用 Docker，请将数据库目录挂载为卷，例如容器内 `/app/data`。

## 3. 环境变量

| 变量 | 必填 | 说明 |
|---|---|---|
| `DATABASE_URL` | 云端可选 | 不填写时自动使用本地 `data/qaflow.db` |
| `DATABASE_AUTH_TOKEN` | 云端通常必填 | libSQL/Turso 访问令牌 |
| `QAFLOW_SESSION_DAYS` | 否 | 匿名演示空间有效期，默认 14，范围 1–90 |

不要把 `.env`、令牌或数据库地址提交到 Git。项目的 `.gitignore` 已忽略 `.env`、`.env.local` 和数据库文件。

## 4. 匿名空间与隐私

- Cookie 名为 `qaflow_visitor`，只保存随机 UUID，不包含邮箱、手机号或登录信息。
- 生产环境自动启用 `Secure` Cookie（需要 HTTPS）和 `SameSite=Lax`。
- Cookie 设置了 `HttpOnly`，前端 JavaScript 不能读取。
- 所有数据读写按 `workspace_id` 隔离。
- 公开演示会积累匿名访客数据，应配置定期健康检查或定时任务请求 `/api/health` 触发过期空间清理。
- 页面的“体验视角”不是安全权限；不要将它描述成真实 RBAC。

如果需要真实团队协作、敏感业务数据、可追责审批或真实权限，应另行增加账号认证、项目成员、RBAC、CSRF 防护、审计保留策略与合规措施。

## 5. 上线前检查清单

- [ ] `npm run typecheck` 通过
- [ ] `npm run build` 通过
- [ ] `npm test` 通过
- [ ] `npm run test:e2e` 通过
- [ ] `/api/health` 返回 `ok: true`
- [ ] 首页加载无控制台错误
- [ ] 首次访问 `/workspace` 自动创建匿名空间
- [ ] 创建计划、失败执行、创建缺陷、提交修复、回归关闭、报告变化、重置数据全流程正常
- [ ] 导出 JSON 后重置，再导入 JSON 能恢复业务数据
- [ ] 已确认作者署名与关于页落款文字
- [ ] 未在仓库或聊天截图中泄露数据库令牌
- [ ] 配置数据库备份、日志与过期空间清理

## 6. 备份与恢复

访客级备份：

- 在工作台“数据管理”点击导出，下载 `qaflow-backup-v1` JSON。
- 导入时会校验格式、限制 5MB，并为对象重新映射内部 ID，避免跨访客主键冲突。

运维级备份：

- 本地 SQLite：备份 `data/qaflow.db`。
- Turso / libSQL：使用服务商提供的备份、导出或复制能力，定期验证恢复流程。

## 7. 已知边界

- 这是公开演示型产品，不实现真实登录和多租户账号管理。
- 本地附件对象存储没有实现为云文件上传；当前缺陷证据以执行快照、步骤和文本记录为主。
- 匿名空间过期后会重新初始化；需要长期保存时请先导出备份。
- 大量并发写入时应根据所选数据库与托管方案做压力测试，并评估是否需要任务队列与连接池。
