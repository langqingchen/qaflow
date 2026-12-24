import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Braces,
  Bug,
  Check,
  CircleDot,
  Database,
  FileText,
  GitBranch,
  Layers3,
  Network,
  PlayCircle,
  ShieldCheck,
  Target
} from "lucide-react";
import { PublicHeader } from "@/components/brand/public-header";
import { BrandMark } from "@/components/brand/logo";
import { Badge, Button } from "@/components/ui/primitives";
import { PRODUCT } from "@/lib/config";

export const metadata = {
  title: "关于作品",
  description: "了解 QAFlow 的项目背景、设计亮点、技术架构与测试方法。"
};

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-paper text-ink">
      <PublicHeader />
      <main>
        <section className="relative overflow-hidden border-b border-line/80">
          <div className="pointer-events-none absolute right-[-12rem] top-[-10rem] h-[34rem] w-[34rem] rounded-full bg-brand/[0.06] blur-3xl" />
          <div className="mx-auto grid max-w-[1160px] gap-12 px-5 py-16 sm:px-7 sm:py-20 lg:grid-cols-[1.1fr_.9fr] lg:items-center lg:px-8 lg:py-24">
            <div>
              <p className="eyebrow">ABOUT THE PROJECT / {PRODUCT.name}</p>
              <h1 className="mt-4 max-w-3xl text-4xl font-semibold leading-[1.12] tracking-[-0.055em] sm:text-5xl lg:text-[56px]">
                这是一个作品，
                <br />
                也是一套完整的质量思维。
              </h1>
              <p className="mt-6 max-w-2xl text-base leading-8 text-muted">
                QAFlow 是一个可实际操作的软件测试全流程平台，覆盖需求、用例、执行、缺陷、回归与发布决策，并通过可追溯的数据和证据支撑质量判断。
              </p>
              <p className="mt-3 text-xs font-semibold tracking-[0.14em] text-muted/85">清晨作品</p>
              <div className="mt-8 pl-5 sm:pl-12">
                <Link href="/workspace"><Button size="lg">进入工作台体验 <ArrowRight className="h-4 w-4" /></Button></Link>
              </div>
            </div>
            <div className="relative">
              <div className="surface-card relative overflow-hidden p-6 sm:p-7">
                <div className="absolute right-[-3rem] top-[-3rem] h-32 w-32 rounded-full bg-coral-soft" />
                <div className="relative flex items-start justify-between">
                  <span className="grid h-12 w-12 place-items-center rounded-2xl bg-ink text-white"><BrandMark inverse className="h-12 w-12 rounded-2xl" /></span>
                  <Badge tone="brand">个人作品 · 公开在线演示</Badge>
                </div>
                <p className="relative mt-8 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">PROJECT PRINCIPLE</p>
                <blockquote className="relative mt-3 text-xl font-semibold leading-8 tracking-[-0.025em]">
                  “测试平台的价值，不在于记录了多少条数据，而在于让每一次发布决定都能回到真实证据。”
                </blockquote>
                <div className="relative mt-7 grid grid-cols-3 gap-2">
                  {[
                    { label: "流程", value: "8 段闭环" },
                    { label: "角色", value: "4 种视角" },
                    { label: "原则", value: "证据可追溯" }
                  ].map((item) => (
                    <div key={item.label} className="rounded-xl border border-line bg-canvas/65 p-3 text-center">
                      <p className="text-[9px] text-muted">{item.label}</p>
                      <p className="mt-1 text-xs font-semibold">{item.value}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="highlights" className="scroll-mt-24 border-b border-line/80 bg-canvas/72">
          <div className="mx-auto max-w-[1160px] px-5 py-20 sm:px-7 lg:px-8 lg:py-24">
            <div className="grid gap-10 lg:grid-cols-[.7fr_1.3fr]">
              <div>
                <p className="eyebrow">PRODUCT HIGHLIGHTS / 作品亮点</p>
                <h2 className="mt-3 text-3xl font-semibold tracking-[-0.045em]">把测试原则，做成真正可用的产品能力。</h2>
                <p className="mt-5 text-sm leading-7 text-muted">
                  QAFlow 关注的不只是界面展示，而是需求、执行与缺陷之间的真实联动，以及每一次质量判断背后的可追溯证据。
                </p>
                <div className="mt-6 rounded-2xl border border-dashed border-brand/30 bg-brand-pale/65 p-4 text-xs leading-6 text-brand-dark">
                  <strong>推荐体验路线</strong>
                  <div className="mt-2 space-y-1.5">
                    {[
                      "总览工作台：查看当前版本的进度与风险",
                      "执行工作台：记录失败结果并创建缺陷",
                      "缺陷与回归：完成修复、验证与关闭",
                      "质量报告：查看数据变化与发布门槛"
                    ].map((item, index) => (
                      <p key={item} className="flex items-start gap-2">
                        <span className="font-mono text-[9px] font-bold text-brand">0{index + 1}</span>
                        <span>{item}</span>
                      </p>
                    ))}
                  </div>
                </div>
              </div>
              <div className="surface-card overflow-hidden">
                <div className="border-b border-line/75 bg-[#132620] p-6 text-white sm:p-7">
                  <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#8ee0ca]">QUALITY BY DESIGN</p>
                  <h2 className="mt-2 text-2xl font-semibold tracking-[-0.035em]">三条贯穿全站的产品原则</h2>
                  <p className="mt-1.5 text-sm text-white/55">不是装饰性模块，而是每次操作都会触发的真实业务规则。</p>
                </div>
                <div className="grid gap-4 p-6 sm:grid-cols-3 sm:p-7">
                  {[
                    {
                      icon: Network,
                      title: "全流程联动",
                      text: "创建计划后生成任务，执行失败后创建缺陷，修复与回归会同步影响质量门槛和报告。"
                    },
                    {
                      icon: GitBranch,
                      title: "证据可追溯",
                      text: "执行记录保留当时的用例快照、环境与构建号，需求、缺陷和发布评审可以相互定位。"
                    },
                    {
                      icon: ShieldCheck,
                      title: "演示空间隔离",
                      text: "无需登录即可获得独立演示空间，访客数据彼此隔离，支持备份、导入和重置。"
                    }
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <div key={item.title} className="rounded-2xl border border-line/80 bg-canvas/55 p-4">
                        <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-soft text-brand"><Icon className="h-5 w-5" /></span>
                        <h3 className="mt-4 text-sm font-semibold">{item.title}</h3>
                        <p className="mt-2 text-xs leading-5 text-muted">{item.text}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="border-b border-line/80">
          <div className="mx-auto max-w-[1160px] px-5 py-20 sm:px-7 lg:px-8 lg:py-24">
            <div className="max-w-3xl">
              <p className="eyebrow">WHAT I BUILT / 项目说明</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-[-0.045em] sm:text-4xl">解决什么问题，如何证明它有效？</h2>
            </div>
            <div className="mt-10 grid gap-5 md:grid-cols-3">
              {[
                {
                  icon: Target,
                  title: "问题",
                  text: "测试信息常散落在文档、表格、聊天和缺陷系统里。需求改了、用例改了、执行失败了，很难快速回答“这个风险是否已经被验证”。"
                },
                {
                  icon: GitBranch,
                  title: "方案",
                  text: "以项目版本为主线，把需求、用例快照、执行证据、缺陷状态、回归范围和发布门槛连成一条可追溯的数据链路，并让状态变化推动统计实时更新。"
                },
                {
                  icon: ShieldCheck,
                  title: "验证",
                  text: "用单元测试验证质量指标、状态流转与核心规则，用 Playwright 覆盖从进入首页到执行失败、创建缺陷、修复回归、报告变化和重置数据的真实业务闭环。"
                }
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <article key={item.title} className="surface-card p-6">
                    <span className="grid h-11 w-11 place-items-center rounded-2xl bg-brand-soft text-brand"><Icon className="h-5 w-5" /></span>
                    <p className="mt-5 font-mono text-[9px] font-bold uppercase tracking-[0.15em] text-muted">0{["问题", "方案", "验证"].indexOf(item.title) + 1}</p>
                    <h3 className="mt-1.5 text-lg font-semibold">{item.title}</h3>
                    <p className="mt-3 text-sm leading-7 text-muted">{item.text}</p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <section className="border-b border-line/80 bg-canvas/65">
          <div className="mx-auto max-w-[1160px] px-5 py-20 sm:px-7 lg:px-8 lg:py-24">
            <div className="grid gap-10 lg:grid-cols-[.75fr_1.25fr]">
              <div>
                <p className="eyebrow">ARCHITECTURE / 技术架构</p>
                <h2 className="mt-3 text-3xl font-semibold tracking-[-0.045em]">一个代码库，前后端一体。</h2>
                <p className="mt-5 text-sm leading-7 text-muted">
                  页面、组件、接口和数据访问都放在同一个 Next.js 项目中。数据库连接被封装在服务端模块里，浏览器只通过受校验的接口读取和修改数据。
                </p>
                <div className="mt-6 flex flex-wrap gap-2">
                  {["Next.js App Router", "React 19", "TypeScript", "Tailwind CSS", "Radix UI", "Recharts", "Drizzle ORM", "libSQL / SQLite", "Zod", "Vitest", "Playwright"].map((tech) => (
                    <Badge key={tech} tone="neutral" className="bg-surface px-3 py-1">{tech}</Badge>
                  ))}
                </div>
              </div>
              <div className="surface-card p-5 sm:p-7">
                <div className="grid gap-3 sm:grid-cols-4">
                  {[
                    { icon: Layers3, title: "浏览器界面", detail: "首页 / 工作台 / 视角切换", color: "bg-brand-soft text-brand" },
                    { icon: Network, title: "API 与应用逻辑", detail: "动作校验 / 状态机 / 实时指标", color: "bg-info-soft text-info" },
                    { icon: Database, title: "数据访问层", detail: "Drizzle ORM / 事务边界 / 快照", color: "bg-amber-soft text-amber" },
                    { icon: CircleDot, title: "持久化存储", detail: "SQLite 文件，可切换 libSQL", color: "bg-coral-soft text-coral" }
                  ].map((item, index) => {
                    const Icon = item.icon;
                    return (
                      <div key={item.title} className="contents">
                        <div className="rounded-2xl border border-line bg-canvas/55 p-4">
                          <span className={cnLocal("grid h-10 w-10 place-items-center rounded-xl", item.color)}><Icon className="h-5 w-5" /></span>
                          <p className="mt-4 text-xs font-semibold">{item.title}</p>
                          <p className="mt-1.5 text-[10px] leading-5 text-muted">{item.detail}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="mt-4 rounded-2xl bg-[#142720] p-4 font-mono text-[10px] leading-6 text-white/60">
                  <span className="text-[#8ee0ca]">Visitor</span> → 匿名 HttpOnly Cookie → 独立 workspace_id → SQLite 隔离数据副本 → 校验与状态流转 → 实时聚合指标
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="border-b border-line/80">
          <div className="mx-auto max-w-[1160px] px-5 py-20 sm:px-7 lg:px-8 lg:py-24">
            <div className="max-w-3xl">
              <p className="eyebrow">TEST THINKING / 测试方法</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-[-0.045em] sm:text-4xl">把测试专业能力写进产品规则。</h2>
            </div>
            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[
                { icon: Target, title: "风险驱动测试", text: "需求优先级与风险等级共同决定关注顺序；发布门槛直接检查核心需求覆盖和严重缺陷。" },
                { icon: GitBranch, title: "端到端追溯", text: "需求、用例、计划、执行、缺陷和发布之间保留明确关联，矩阵实时暴露覆盖缺口。" },
                { icon: FileText, title: "用例版本快照", text: "计划创建时固化步骤、预期结果与关联需求；用例更新后，旧执行证据仍然完整。" },
                { icon: Bug, title: "缺陷闭环状态机", text: "非法跳转会被服务端拒绝；提交修复必须说明根因；回归失败填写原因并重新打开。" },
                { icon: PlayCircle, title: "回归范围推导", text: "基于失败、阻塞执行和活跃缺陷自动圈定回归候选，而不是随机挑几条用例重跑。" },
                { icon: BadgeCheck, title: "数据驱动发布判断", text: "五大质量门槛全部来自真实记录，产品确认会区分“正常通过”和“带风险确认”。" }
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.title} className="surface-card p-5">
                    <div className="flex items-center gap-3">
                      <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-soft text-brand"><Icon className="h-4 w-4" /></span>
                      <h3 className="text-sm font-semibold">{item.title}</h3>
                    </div>
                    <p className="mt-3 text-xs leading-6 text-muted">{item.text}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <section className="bg-[#132620] text-white">
          <div className="mx-auto flex max-w-[1160px] flex-col gap-8 px-5 py-16 sm:px-7 lg:flex-row lg:items-center lg:justify-between lg:px-8 lg:py-20">
            <div>
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#8ee0ca]">EXPLORE THE WORKING PRODUCT</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-[-0.045em]">看完介绍，不如亲手操作一次。</h2>
              <p className="mt-3 max-w-2xl text-sm leading-7 text-white/55">无需登录，进入后会得到一个独立的演示空间。切换视角，执行失败用例，创建并推动缺陷闭环，报告会随之变化。</p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-3">
              <Link href="/"><Button variant="secondary" className="bg-white/10 text-white hover:bg-white/15">返回首页</Button></Link>
              <Link href="/workspace"><Button className="bg-white text-ink hover:bg-[#f0eee7]">立即进入工作台 <ArrowRight className="h-4 w-4" /></Button></Link>
            </div>
          </div>
        </section>
      </main>
      <footer className="bg-canvas">
        <div className="mx-auto flex max-w-[1160px] flex-col gap-4 px-5 py-7 text-xs text-muted sm:flex-row sm:items-center sm:justify-between sm:px-7 lg:px-8">
          <p>{PRODUCT.name} · 软件测试全流程管理平台 · 个人作品公开演示</p>
          <div className="flex items-center gap-5"><Link href="/" className="hover:text-ink">首页</Link><Link href="/workspace" className="hover:text-ink">工作台</Link><Link href="/workspace/data" className="hover:text-ink">数据管理</Link></div>
        </div>
      </footer>
    </div>
  );
}

function cnLocal(...classes: string[]) {
  return classes.filter(Boolean).join(" ");
}
