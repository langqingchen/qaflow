import "server-only";

import { eq } from "drizzle-orm";
import type { Database } from "@/db/client";
import {
  auditLogs,
  defectComments,
  defects,
  executions,
  members,
  projects,
  releaseReviews,
  requirementCases,
  requirements,
  testCases,
  testPlans,
  versions
} from "@/db/schema";
import { DEMO_PERSONS } from "@/lib/config";
import type {
  CasePriority,
  CaseType,
  DefectStatus,
  ExecutionStatus,
  Priority,
  RequirementStatus,
  ReviewStatus,
  RiskLevel,
  Severity
} from "@/lib/types";

type CaseSeed = {
  key: string;
  reqKey: string;
  module: string;
  title: string;
  precondition: string;
  steps: { action: string; expected: string }[];
  priority: CasePriority;
  type: CaseType;
  reviewStatus: ReviewStatus;
  version?: number;
  tags?: string[];
};

const DAY = 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;

function ago(days: number, hours = 0): string {
  return new Date(Date.now() - days * DAY - hours * HOUR).toISOString();
}

function ahead(days: number): string {
  return new Date(Date.now() + days * DAY).toISOString().slice(0, 10);
}

function buildCaseSeeds(): CaseSeed[] {
  const seeds: CaseSeed[] = [];
  const add = (
    key: string,
    reqKey: string,
    module: string,
    title: string,
    precondition: string,
    steps: [string, string][],
    priority: CasePriority,
    type: CaseType,
    extras: Partial<CaseSeed> = {}
  ) => {
    seeds.push({
      key,
      reqKey,
      module,
      title,
      precondition,
      steps: steps.map(([action, expected]) => ({ action, expected })),
      priority,
      type,
      reviewStatus: "active",
      version: 1,
      tags: [],
      ...extras
    });
  };

  // REQ-101 商品筛选
  add("tc-search-1", "req-101", "商品与搜索", "组合筛选后刷新页面仍保留筛选条件",
    "已登录普通会员，商品库存在多个品牌与价格区间",
    [["进入商品列表并选择品牌“云栈自营”、价格 100–300 元", "列表只显示同时满足两个条件的商品"], ["刷新浏览器页面", "筛选条件与结果均保持不变"]],
    "P1", "functional", { tags: ["结算链路", "高频"] });
  add("tc-search-2", "req-101", "商品与搜索", "无匹配结果时展示空状态并支持一键清空条件",
    "已进入商品列表",
    [["选择品牌“测试品牌”与 0–10 元价格区间", "展示空状态说明，不出现报错"], ["点击“清空筛选”", "恢复全部商品并清除已选标签"]],
    "P2", "usability");
  add("tc-search-3", "req-101", "商品与搜索", "筛选条件边界值：最低价等于最高价",
    "商品库中存在价格为 199 元的商品",
    [["最低价与最高价都输入 199", "系统允许查询并只显示 199 元商品"], ["将最低价改为 200", "提示价格区间无效，不发起错误请求"]],
    "P2", "boundary");

  // REQ-102 多店铺合并结算
  add("tc-checkout-1", "req-102", "结算", "跨店铺商品可合并提交并正确分摊优惠",
    "购物车包含 A、B 两家店铺商品，均支持合并结算",
    [["勾选两家店铺商品并点击结算", "进入统一结算页，按店铺分组展示明细"], ["提交订单", "只生成一个主订单，并生成两个子订单"]],
    "P0", "functional", { tags: ["核心链路", "冒烟"] });
  add("tc-checkout-2", "req-102", "结算", "取消其中一家店铺后自动重算运费与优惠",
    "已进入合并结算页，两个店铺均产生运费",
    [["取消勾选店铺 B", "店铺 B 商品消失，运费与优惠实时重算"], ["确认应付金额", "金额等于店铺 A 商品小计加运费减可用优惠"]],
    "P1", "functional");
  add("tc-checkout-3", "req-102", "结算", "合并结算接口超时后的幂等重试",
    "模拟订单提交接口首次超时",
    [["点击提交订单", "页面保留结算信息并提示正在确认结果"], ["再次点击重试", "只生成一个订单，不重复扣减库存"]],
    "P1", "exception");

  // REQ-103 地址校验
  add("tc-address-1", "req-103", "结算", "选择已有地址后自动匹配可售配送范围",
    "用户已保存一条上海市地址",
    [["进入结算页并选择该地址", "展示“次日达”标签和预计送达时间"], ["切换为不支持配送的地址", "提示不可配送并阻止提交订单"]],
    "P1", "functional");
  add("tc-address-2", "req-103", "结算", "新增地址时校验手机号与邮编格式",
    "用户打开新增地址弹层",
    [["手机号输入 1380000", "输入框提示手机号格式不正确"], ["填写合法信息并保存", "地址保存成功并自动选中"]],
    "P1", "boundary");
  add("tc-address-3", "req-103", "结算", "地址服务不可用时允许手动选择配送方式",
    "模拟地址推荐服务返回 503",
    [["打开结算页", "核心信息正常显示，并提示推荐暂不可用"], ["手动选择标准配送", "可继续提交订单"]],
    "P1", "exception");

  // REQ-104 优惠叠加
  add("tc-coupon-1", "req-104", "优惠券", "满减券与店铺折扣按规则叠加计算",
    "购物车商品参与店铺 8 折活动，账户有一张满 200 减 30 券",
    [["进入结算页查看优惠明细", "先计算店铺折扣，再判断满减门槛"], ["提交订单", "订单明细中的优惠金额与结算页一致"]],
    "P0", "functional", { version: 2, tags: ["核心链路", "金额敏感"] });
  add("tc-coupon-2", "req-104", "优惠券", "优惠后金额刚好达到门槛的边界计算",
    "购物车折后金额为 199.99 元与 200.00 元两组数据",
    [["分别应用满 200 减 30 券", "199.99 元不可用，200.00 元可抵扣 30 元"], ["提交 200.00 元订单", "实付金额为 170.00 元"]],
    "P0", "boundary", { version: 2, tags: ["金额敏感"] });
  add("tc-coupon-3", "req-104", "优惠券", "不可叠加优惠券同时勾选时给出明确提示",
    "账户存在两张互斥的平台券",
    [["依次勾选两张不可叠加券", "第二次勾选时提示互斥并保持单选"], ["返回购物车再次进入", "优惠状态与订单预览一致"]],
    "P1", "exception", { version: 2 });

  // REQ-105 支付重试
  add("tc-pay-1", "req-105", "支付", "支付失败后订单保留并支持继续支付",
    "订单处于待支付状态，模拟支付渠道返回余额不足",
    [["选择余额支付并确认", "展示失败原因，订单状态仍为待支付"], ["切换银行卡后点击继续支付", "进入支付确认页并沿用原订单号"]],
    "P0", "functional", { tags: ["核心链路", "冒烟"] });
  add("tc-pay-2", "req-105", "支付", "支付回调重复到达时不重复更新订单",
    "模拟同一支付成功回调发送两次",
    [["第一次发送成功回调", "订单更新为已支付，库存正式扣减"], ["重复发送相同回调", "接口返回成功但订单与流水不重复变化"]],
    "P0", "exception", { tags: ["幂等", "核心链路"] });
  add("tc-pay-3", "req-105", "支付", "支付页返回后倒计时与订单状态保持一致",
    "订单剩余支付时间 12 分钟",
    [["返回订单详情再重新进入支付页", "倒计时与订单详情一致，不重置"], ["等待自动取消时间到达", "订单关闭并释放预占库存"]],
    "P1", "functional");

  // REQ-106 自动取消
  add("tc-cancel-1", "req-106", "订单", "待支付订单满 30 分钟自动取消",
    "创建一笔待支付订单，使用可调时钟",
    [["将时间推进至第 29 分 59 秒", "订单仍为待支付，库存保持预占"], ["推进至第 30 分钟", "订单变为已取消，预占库存释放"]],
    "P0", "boundary", { tags: ["定时任务", "库存"] });
  add("tc-cancel-2", "req-106", "订单", "用户在自动取消前完成支付",
    "订单剩余支付时间不足 1 分钟",
    [["完成支付", "订单变为已支付"], ["等待取消任务下一次执行", "任务跳过已支付订单，不改变状态"]],
    "P0", "functional");
  add("tc-cancel-3", "req-106", "订单", "取消任务失败后可以补偿执行且不重复释放库存",
    "模拟取消任务更新库存时发生一次超时",
    [["触发第一次取消任务", "订单进入取消处理中，记录失败原因"], ["执行补偿任务", "订单取消成功且库存只释放一次"]],
    "P1", "exception");

  // REQ-107 发票
  add("tc-invoice-1", "req-107", "发票", "根据历史抬头自动预填电子普通发票",
    "用户存在默认发票抬头",
    [["进入结算页并展开发票信息", "自动选中电子普通发票并填入默认抬头"], ["切换为不开发票", "发票区域收起且应付金额不变"]],
    "P2", "functional");
  add("tc-invoice-2", "req-107", "发票", "修改发票抬头后订单详情与开票申请保持一致",
    "订单已支付且尚未开票",
    [["将个人抬头修改为企业抬头", "保存后显示新抬头与税号"], ["查看后台开票队列", "队列中的抬头信息同步更新"]],
    "P2", "functional");
  add("tc-invoice-3", "req-107", "发票", "税号包含非法字符时阻止提交",
    "已选择企业电子发票",
    [["税号输入“9131@ABC”", "提示税号仅支持数字和大写字母"], ["修正税号并保存", "校验通过并保存成功"]],
    "P2", "boundary");

  // REQ-108 积分
  add("tc-points-1", "req-108", "会员", "积分抵扣按 100 积分抵 1 元的比例计算",
    "用户可用积分为 1260，订单金额 200 元",
    [["开启积分抵扣", "本单最多使用 1200 积分，抵扣 12 元"], ["提交订单", "订单使用积分与用户剩余积分同步变化"]],
    "P1", "functional", { tags: ["金额敏感"] });
  add("tc-points-2", "req-108", "会员", "订单退款后积分按原抵扣数量返还",
    "已使用 1200 积分完成支付",
    [["发起全额退款并确认", "订单实付金额原路退回"], ["查看积分流水", "返还 1200 积分且记录关联原订单"]],
    "P1", "functional");
  add("tc-points-3", "req-108", "会员", "并发下单不会重复使用同一批积分",
    "用户有 1000 积分，同时打开两个结算页",
    [["两个结算页都开启积分抵扣", "页面初始可用额度一致"], ["先后提交两个订单", "仅第一个订单成功使用积分，第二个实时提示余额不足"]],
    "P1", "exception");

  // REQ-109 拆单物流
  add("tc-logistics-1", "req-109", "物流", "多仓订单拆单后分别展示物流轨迹",
    "订单商品分别由上海仓和成都仓发货",
    [["进入订单物流详情", "展示两个包裹卡片及对应商品"], ["展开上海仓包裹", "按时间倒序显示物流节点"]],
    "P1", "functional");
  add("tc-logistics-2", "req-109", "物流", "物流接口返回延迟时保留上次成功轨迹",
    "包裹已有两条物流记录，模拟第三方接口超时",
    [["刷新物流详情", "保留旧轨迹并提示数据可能延迟"], ["接口恢复后再次刷新", "展示完整的新轨迹并取消延迟提示"]],
    "P1", "exception");
  add("tc-logistics-3", "req-109", "物流", "已签收包裹重复推送签收节点时去重",
    "包裹状态已是已签收",
    [["再次推送同一签收节点", "接口正常响应，时间线不新增重复记录"], ["查看订单状态", "订单保持已完成"]],
    "P2", "boundary");

  // REQ-110 售后导出
  add("tc-export-1", "req-110", "后台", "按日期与状态筛选售后工单并导出",
    "管理员已进入售后工单列表",
    [["选择近 7 天、状态为“已完成”", "列表数量与筛选结果一致"], ["点击导出 CSV", "下载文件列与筛选结果条数一致"]],
    "P2", "functional");
  add("tc-export-2", "req-110", "后台", "无权限账号不能访问导出接口",
    "普通客服账号无批量导出权限",
    [["访问导出接口", "返回 403，不生成文件"], ["检查审计日志", "记录一次被拒绝的导出操作"]],
    "P1", "security");

  // REQ-111 库存预占
  add("tc-stock-1", "req-111", "库存", "高并发下单不出现超卖",
    "某 SKU 可用库存为 5，准备 20 个并发请求",
    [["同时提交 20 笔购买 1 件的请求", "仅 5 笔预占成功，其余提示库存不足"], ["查看库存与订单", "可售库存为 0，成功订单共 5 笔"]],
    "P0", "exception", { tags: ["并发", "核心链路"] });
  add("tc-stock-2", "req-111", "库存", "取消订单后预占库存可被新订单使用",
    "SKU 可用库存为 0，存在一笔预占 1 件的待支付订单",
    [["取消该订单", "库存变为可售 1 件"], ["新用户立即下单", "预占成功，未出现负库存"]],
    "P0", "functional");
  add("tc-stock-3", "req-111", "库存", "库存预占接口重复请求保持幂等",
    "同一请求号携带 1 件商品发起预占",
    [["首次提交请求", "预占成功并返回预占编号"], ["使用相同请求号重试", "返回相同结果，库存只扣减一次"]],
    "P1", "boundary");

  // REQ-112 可访问性
  add("tc-a11y-1", "req-112", "结算", "结算页支持完整键盘操作",
    "桌面端进入结算页",
    [["使用 Tab 遍历地址、优惠、发票与提交按钮", "焦点顺序与视觉顺序一致且焦点清晰"], ["使用 Enter 或 Space 操作控件", "所有控件均可完成预期操作"]],
    "P2", "usability");
  add("tc-a11y-2", "req-112", "结算", "读屏软件可播报金额变化与错误提示",
    "启用读屏软件并进入结算页",
    [["切换优惠券使应付金额变化", "金额区域播报最新应付金额"], ["故意提交无效手机号", "错误提示被播报并与输入框建立关联"]],
    "P2", "usability");

  // 历史版本回归用例
  add("tc-history-1", "req-201", "订单", "订单列表按时间与状态组合筛选",
    "历史订单不少于 12 笔",
    [["选择近 30 天与已退款状态", "仅显示同时满足条件的订单"], ["清空筛选", "恢复全部订单"]],
    "P1", "functional");
  add("tc-history-2", "req-201", "订单", "订单列表分页后返回保持筛选状态",
    "筛选结果超过一页",
    [["进入第 2 页", "展示对应结果且筛选标签保留"], ["打开一笔订单后返回", "仍停留在第 2 页及原筛选条件"]],
    "P2", "functional");
  add("tc-history-3", "req-202", "会员", "会员等级升级后立即享受对应折扣",
    "用户当前为银卡会员，成长值达到金卡门槛",
    [["完成一笔订单使成长值达标", "会员等级更新为金卡"], ["再次进入结算页", "展示金卡对应折扣"]],
    "P1", "functional");
  add("tc-history-4", "req-202", "会员", "退款后成长值回退但不低于零",
    "用户成长值刚好等于当前等级门槛",
    [["对升级订单发起退款", "成长值扣减并重新计算会员等级"], ["继续退款至理论负值", "成长值最低为 0"]],
    "P1", "boundary");
  add("tc-history-5", "req-203", "商品与搜索", "商品详情库存变化实时提示",
    "商品详情页停留时库存由 3 变为 0",
    [["后台修改库存", "详情页在 5 秒内显示“暂时缺货”"], ["点击购买按钮", "按钮禁用并解释原因"]],
    "P1", "functional");
  add("tc-history-6", "req-203", "商品与搜索", "弱网环境下商品主图渐进加载",
    "模拟网络速度降至 Slow 3G",
    [["打开商品详情", "先显示占位图与文字信息"], ["主图加载完成", "平滑替换占位图且布局不抖动"]],
    "P2", "usability");
  add("tc-history-7", "req-204", "支付", "退款成功后原支付渠道到账状态同步",
    "已退款订单等待渠道回调",
    [["收到退款成功回调", "订单退款状态更新为已到账"], ["重复收到回调", "流水状态不重复变化"]],
    "P0", "functional");
  add("tc-history-8", "req-204", "支付", "退款失败后允许更换渠道重新发起",
    "原银行卡已注销，首次退款失败",
    [["进入售后详情", "展示失败原因和重新发起入口"], ["选择余额渠道重新退款", "退款申请成功并生成新流水"]],
    "P1", "exception");

  return seeds;
}

const requirementSeeds: Array<{
  key: string;
  versionKey: string;
  module: string;
  title: string;
  description: string;
  acceptanceCriteria: string[];
  priority: Priority;
  risk: RiskLevel;
  status: RequirementStatus;
  ownerId: string;
}> = [
  {
    key: "req-101", versionKey: "v24", module: "商品与搜索", title: "商品筛选支持多条件组合与记忆",
    description: "用户在商品列表组合品牌、价格与标签筛选后，刷新或返回页面时应保留筛选条件。",
    acceptanceCriteria: ["品牌、价格与标签可组合筛选", "刷新页面后筛选条件不丢失", "无结果时允许一键清空条件"],
    priority: "P1", risk: "medium", status: "verified", ownerId: "product-1"
  },
  {
    key: "req-102", versionKey: "v24", module: "结算", title: "购物车支持跨店铺合并结算",
    description: "用户可勾选多个店铺商品，在统一结算页确认优惠并生成主订单及店铺子订单。",
    acceptanceCriteria: ["跨店商品能进入同一结算页", "优惠与运费按店铺正确分摊", "提交订单具备幂等保护"],
    priority: "P0", risk: "high", status: "ready_for_test", ownerId: "product-1"
  },
  {
    key: "req-103", versionKey: "v24", module: "结算", title: "收货地址智能校验与配送推荐",
    description: "选择或新增收货地址时校验格式、匹配配送范围并展示预计送达时间。",
    acceptanceCriteria: ["非法手机号与邮编即时提示", "不可配送地址阻止提交", "推荐服务异常时可手动选择配送方式"],
    priority: "P1", risk: "high", status: "ready_for_test", ownerId: "product-1"
  },
  {
    key: "req-104", versionKey: "v24", module: "优惠券", title: "优惠券与满减活动叠加计算",
    description: "结算页按活动优先级计算店铺折扣、平台满减与优惠券，并保证前后端金额一致。",
    acceptanceCriteria: ["满减门槛基于折后金额判断", "互斥优惠券不可同时使用", "订单与支付金额精确到分且一致"],
    priority: "P0", risk: "high", status: "ready_for_test", ownerId: "product-1"
  },
  {
    key: "req-105", versionKey: "v24", module: "支付", title: "支付失败后订单保留并支持重试",
    description: "支付失败不关闭待支付订单，用户可切换支付方式继续支付原订单。",
    acceptanceCriteria: ["失败原因清晰展示", "重试沿用原订单号", "支付成功回调幂等处理"],
    priority: "P0", risk: "high", status: "ready_for_test", ownerId: "product-1"
  },
  {
    key: "req-106", versionKey: "v24", module: "订单", title: "订单 30 分钟自动取消与库存释放",
    description: "待支付订单在创建 30 分钟后自动关闭，并可靠释放预占库存。",
    acceptanceCriteria: ["29:59 仍可支付", "30:00 自动取消", "任务失败可补偿且不重复释放库存"],
    priority: "P0", risk: "high", status: "ready_for_test", ownerId: "product-1"
  },
  {
    key: "req-107", versionKey: "v24", module: "发票", title: "发票信息预填与修改",
    description: "结算页按历史记录预填发票信息，支持修改并同步到开票队列。",
    acceptanceCriteria: ["默认抬头可自动预填", "支持个人与企业抬头切换", "非法税号阻止提交"],
    priority: "P2", risk: "medium", status: "in_dev", ownerId: "product-1"
  },
  {
    key: "req-108", versionKey: "v24", module: "会员", title: "积分抵扣与退款返还",
    description: "支持订单使用积分抵扣，退款时按原抵扣数量返还并保证并发一致性。",
    acceptanceCriteria: ["100 积分抵扣 1 元", "单笔订单不超过可用积分", "退款后积分原路返还且不重复"],
    priority: "P1", risk: "high", status: "ready_for_test", ownerId: "product-1"
  },
  {
    key: "req-109", versionKey: "v24", module: "物流", title: "拆单发货与物流轨迹展示",
    description: "多仓订单拆分为多个包裹，订单详情按包裹展示最新物流轨迹。",
    acceptanceCriteria: ["每个包裹独立展示商品与轨迹", "第三方延迟时保留旧数据", "重复节点自动去重"],
    priority: "P1", risk: "medium", status: "ready_for_test", ownerId: "product-1"
  },
  {
    key: "req-110", versionKey: "v24", module: "后台", title: "售后工单支持筛选与批量导出",
    description: "售后管理员按日期、状态筛选工单并导出 CSV，导出行为需要权限校验与审计。",
    acceptanceCriteria: ["导出列与列表一致", "大数据量异步生成", "无权限账号访问返回 403"],
    priority: "P2", risk: "low", status: "in_dev", ownerId: "product-1"
  },
  {
    key: "req-111", versionKey: "v24", module: "库存", title: "商品库存预占与超卖保护",
    description: "下单时预占库存，支付后扣减，取消后释放，并在高并发下保持库存一致性。",
    acceptanceCriteria: ["可用库存永不为负", "相同请求号只预占一次", "取消后库存可被立即复用"],
    priority: "P0", risk: "high", status: "ready_for_test", ownerId: "product-1"
  },
  {
    key: "req-112", versionKey: "v24", module: "结算", title: "新版结算页键盘与读屏适配",
    description: "新版结算流程支持完整键盘访问，并对动态金额和错误进行可访问播报。",
    acceptanceCriteria: ["Tab 顺序与视觉顺序一致", "所有控件可用键盘操作", "金额变化与错误可被读屏播报"],
    priority: "P2", risk: "low", status: "verified", ownerId: "product-1"
  },
  {
    key: "req-201", versionKey: "v23", module: "订单", title: "订单列表组合筛选与分页记忆",
    description: "订单中心支持按时间、状态与类型组合筛选，分页返回后保持查询上下文。",
    acceptanceCriteria: ["筛选条件可组合", "结果数量与分页准确", "返回列表保持页码"],
    priority: "P1", risk: "medium", status: "verified", ownerId: "product-1"
  },
  {
    key: "req-202", versionKey: "v23", module: "会员", title: "会员等级成长值升级与回退",
    description: "成长值达到门槛实时升级，退款后重新计算等级且不低于零。",
    acceptanceCriteria: ["达标后即时升级", "退款后正确回退", "成长值不低于零"],
    priority: "P1", risk: "high", status: "verified", ownerId: "product-1"
  },
  {
    key: "req-203", versionKey: "v23", module: "商品与搜索", title: "商品详情库存提示与弱网图片加载",
    description: "库存变化实时同步至详情页，弱网下图片渐进加载且避免布局抖动。",
    acceptanceCriteria: ["库存变化 5 秒内提示", "缺货时禁用购买", "图片占位保持固定比例"],
    priority: "P2", risk: "medium", status: "verified", ownerId: "product-1"
  },
  {
    key: "req-204", versionKey: "v23", module: "支付", title: "退款到账状态同步与失败重试",
    description: "退款回调幂等更新到账状态，失败后可更换渠道重新发起。",
    acceptanceCriteria: ["回调幂等", "失败原因可见", "支持重新选择退款渠道"],
    priority: "P0", risk: "high", status: "verified", ownerId: "product-1"
  },
  {
    key: "req-301", versionKey: "v22", module: "支付", title: "支付渠道降级与收银台重排",
    description: "渠道不可用时自动降级并对可用支付方式重新排序。",
    acceptanceCriteria: ["不可用渠道不展示或明确禁用", "排序在 300ms 内完成", "不影响其他渠道支付"],
    priority: "P0", risk: "high", status: "verified", ownerId: "product-1"
  },
  {
    key: "req-302", versionKey: "v22", module: "商品与搜索", title: "商品列表图片懒加载",
    description: "首屏外图片延迟加载，滚动时保持流畅并展示占位。",
    acceptanceCriteria: ["首屏外图片不提前请求", "滚动后正确显示", "加载失败展示替代图"],
    priority: "P2", risk: "low", status: "verified", ownerId: "product-1"
  }
];

export async function seedWorkspace(db: Database, workspaceId: string): Promise<void> {
  const prefix = workspaceId.replace(/-/g, "").slice(0, 10);
  const makeId = (name: string) => `${prefix}_${name}`;

  await db.delete(auditLogs).where(eq(auditLogs.workspaceId, workspaceId));
  await db.delete(defectComments).where(eq(defectComments.workspaceId, workspaceId));
  await db.delete(releaseReviews).where(eq(releaseReviews.workspaceId, workspaceId));
  await db.delete(defects).where(eq(defects.workspaceId, workspaceId));
  await db.delete(executions).where(eq(executions.workspaceId, workspaceId));
  await db.delete(testPlans).where(eq(testPlans.workspaceId, workspaceId));
  await db.delete(requirementCases).where(eq(requirementCases.workspaceId, workspaceId));
  await db.delete(testCases).where(eq(testCases.workspaceId, workspaceId));
  await db.delete(requirements).where(eq(requirements.workspaceId, workspaceId));
  await db.delete(members).where(eq(members.workspaceId, workspaceId));
  await db.delete(versions).where(eq(versions.workspaceId, workspaceId));
  await db.delete(projects).where(eq(projects.workspaceId, workspaceId));

  const now = new Date().toISOString();

  const versionRows = [
    {
      id: makeId("v22"), workspaceId, name: "v2.2 稳定体验版", code: "v2.2", status: "released",
      objective: "支付渠道降级与商品图片体验优化", releaseDate: ahead(-46), createdAt: ago(58)
    },
    {
      id: makeId("v23"), workspaceId, name: "v2.3 会员与退款版", code: "v2.3", status: "released",
      objective: "会员成长体系、订单筛选与退款体验升级", releaseDate: ahead(-19), createdAt: ago(39)
    },
    {
      id: makeId("v24"), workspaceId, name: "v2.4 结算与履约版", code: "v2.4", status: "testing",
      objective: "打通跨店结算、优惠计算、支付重试与库存预占核心链路", releaseDate: ahead(4), createdAt: ago(20)
    },
    {
      id: makeId("v25"), workspaceId, name: "v2.5 智能售后版", code: "v2.5", status: "planning",
      objective: "探索售后自动分单与客服质检", releaseDate: ahead(35), createdAt: ago(2)
    }
  ];
  await db.insert(versions).values(versionRows);

  const versionByKey: Record<string, string> = {
    v22: makeId("v22"),
    v23: makeId("v23"),
    v24: makeId("v24"),
    v25: makeId("v25")
  };

  await db.insert(projects).values({
    id: makeId("project"),
    workspaceId,
    name: "云栈商城",
    code: "CLOUDMALL",
    description: "面向成长型零售团队的全渠道商城项目，覆盖商品、结算、支付、履约与售后全链路。",
    currentVersionId: versionByKey.v24,
    createdAt: ago(58),
    updatedAt: now
  });

  await db.insert(members).values(
    DEMO_PERSONS.map((person) => ({
      ...person,
      id: makeId(person.id),
      workspaceId
    }))
  );
  const memberId = (logicalId: string) => makeId(logicalId);

  const reqRows = requirementSeeds.map((req, index) => ({
    id: makeId(req.key),
    workspaceId,
    code: req.key.startsWith("req-1") ? `REQ-${100 + Number(req.key.split("-")[1]) - 100}` : `REQ-${Number(req.key.split("-")[1])}`,
    versionId: versionByKey[req.versionKey],
    module: req.module,
    title: req.title,
    description: req.description,
    acceptanceCriteria: JSON.stringify(req.acceptanceCriteria),
    priority: req.priority,
    risk: req.risk,
    status: req.status,
    ownerId: memberId(req.ownerId),
    createdAt: ago(req.versionKey === "v24" ? 18 - (index % 8) : 38 - (index % 8)),
    updatedAt: ago((index % 5) + 0.4, index % 8),
    archived: false,
    sortOrder: index + 1
  }));
  await db.insert(requirements).values(reqRows);

  const caseSeeds = buildCaseSeeds();
  const caseRows = caseSeeds.map((item, index) => ({
    id: makeId(item.key),
    workspaceId,
    code: `TC-${String(index + 1).padStart(3, "0")}`,
    module: item.module,
    title: item.title,
    precondition: item.precondition,
    steps: JSON.stringify(item.steps),
    priority: item.priority,
    type: item.type,
    reviewStatus: item.reviewStatus,
    status: "active",
    createdBy: memberId(item.key.includes("history") ? "tester-2" : index % 3 === 1 ? "tester-2" : "tester-1"),
    createdAt: ago(index < 36 ? 15 - (index % 7) : 34 - (index % 5)),
    updatedAt: ago(index === 0 ? 1.2 : (index % 4) + 0.3),
    archived: false,
    version: item.version ?? 1,
    tags: JSON.stringify(item.tags ?? [])
  }));
  await db.insert(testCases).values(caseRows);

  const caseByKey = Object.fromEntries(caseRows.map((row, i) => [caseSeeds[i].key, row]));
  const caseKeyById = new Map(caseSeeds.map((item) => [makeId(item.key), item]));
  const reqKeyById = new Map(requirementSeeds.map((item) => [makeId(item.key), item]));

  await db.insert(requirementCases).values(
    caseSeeds.map((item) => ({
      workspaceId,
      requirementId: makeId(item.reqKey),
      caseId: makeId(item.key)
    }))
  );

  type PlanSeed = {
    key: string;
    code: string;
    title: string;
    type: "standard" | "regression";
    versionKey: string;
    build: string;
    environment: string;
    ownerId: string;
    status: "draft" | "active" | "completed" | "archived";
    startDate: string;
    dueDate: string;
    description: string;
    createdDaysAgo: number;
  };

  const planSeeds: PlanSeed[] = [
    {
      key: "plan-24-full", code: "PLAN-014", title: "v2.4 结算与履约全量测试", type: "standard", versionKey: "v24",
      build: "2.4.0-rc.3", environment: "预发布环境", ownerId: "lead-1", status: "active",
      startDate: ahead(-5), dueDate: ahead(2), description: "覆盖 v2.4 全部 12 项需求，重点关注优惠计算、支付回调幂等、订单取消与库存预占。",
      createdDaysAgo: 5.2
    },
    {
      key: "plan-24-smoke", code: "PLAN-013", title: "v2.4 首轮冒烟验证", type: "standard", versionKey: "v24",
      build: "2.4.0-rc.1", environment: "集成环境", ownerId: "lead-1", status: "completed",
      startDate: ahead(-11), dueDate: ahead(-9), description: "验证主流程可进入、可下单、可支付，为后续全量测试建立准入基线。",
      createdDaysAgo: 11.4
    },
    {
      key: "plan-23-release", code: "PLAN-012", title: "v2.3 发布回归测试", type: "regression", versionKey: "v23",
      build: "2.3.0", environment: "预发布环境", ownerId: "lead-1", status: "completed",
      startDate: ahead(-22), dueDate: ahead(-19), description: "覆盖会员升级、退款回调与订单列表核心回归范围，已完成发布验收。",
      createdDaysAgo: 22.3
    },
    {
      key: "plan-22-release", code: "PLAN-010", title: "v2.2 支付降级专项验证", type: "standard", versionKey: "v22",
      build: "2.2.0", environment: "预发布环境", ownerId: "lead-1", status: "completed",
      startDate: ahead(-49), dueDate: ahead(-46), description: "验证支付渠道不可用时的降级、重排与图片加载体验。",
      createdDaysAgo: 49.2
    }
  ];

  await db.insert(testPlans).values(
    planSeeds.map((plan) => ({
      id: makeId(plan.key),
      workspaceId,
      code: plan.code,
      title: plan.title,
      type: plan.type,
      versionId: versionByKey[plan.versionKey],
      build: plan.build,
      environment: plan.environment,
      ownerId: memberId(plan.ownerId),
      status: plan.status,
      startDate: plan.startDate,
      dueDate: plan.dueDate,
      description: plan.description,
      createdAt: ago(plan.createdDaysAgo),
      updatedAt: ago(plan.status === "active" ? 0.25 : plan.createdDaysAgo - 2),
      archived: false
    }))
  );

  const currentCaseKeys = caseSeeds.filter((item) => !item.key.includes("history")).map((item) => item.key);
  const historyCaseKeys = caseSeeds.filter((item) => item.key.includes("history")).map((item) => item.key);
  const nowMs = Date.now();

  const actualFor = (status: ExecutionStatus, steps: { expected: string }[], caseKey: string): { step: number; actual: string }[] => {
    const failedMessages: Record<string, string> = {
      "tc-coupon-1": "结算页优惠明细为 ¥170.00，提交订单后实付金额却为 ¥171.00，相差 ¥1.00。",
      "tc-pay-1": "首次失败后页面错误跳转支付成功页，原订单停留在待支付状态。",
      "tc-cancel-1": "第 30 分钟订单仍为待支付，库存释放任务延迟约 72 秒。",
      "tc-logistics-3": "重复推送签收节点后，物流时间线新增了一条重复记录。",
      "tc-stock-1": "并发 20 个请求中有 7 笔预占成功，超过库存 5 件。"
    };
    const failedMessage = failedMessages[caseKey] ?? "实际结果与预期不一致，已记录复现信息。";
    return steps.map((step, stepIndex) => {
      if (status === "passed") {
        return { step: stepIndex + 1, actual: `与预期一致：${step.expected}` };
      }
      if (status === "failed") {
        return {
          step: stepIndex + 1,
          actual: stepIndex === steps.length - 1 ? failedMessage : `步骤 ${stepIndex + 1} 操作完成，观察到异常结果。`
        };
      }
      if (status === "blocked") {
        return { step: stepIndex + 1, actual: stepIndex === 0 ? "依赖的第三方沙箱环境返回 503，无法继续验证。" : "" };
      }
      if (status === "skipped") {
        return { step: stepIndex + 1, actual: "当前构建未包含该需求，按计划跳过。" };
      }
      return { step: stepIndex + 1, actual: "" };
    });
  };

  type ExecutionInsert = typeof executions.$inferInsert;
  const executionRows: ExecutionInsert[] = [];
  const executionByKey: Record<string, ExecutionInsert> = {};

  const addExecutions = (
    planKey: string,
    caseKeys: string[],
    statuses: ExecutionStatus[],
    options: { assigneePattern?: string[]; daysAgoStart: number; snapshotVersion?: number; includeFuture?: boolean; skipExecutionKeys?: Set<string> }
  ) => {
    caseKeys.forEach((caseKey, index) => {
      const caseSeed = caseSeeds.find((item) => item.key === caseKey)!;
      const caseRow = caseByKey[caseKey];
      const status = statuses[index % statuses.length] ?? "todo";
      const executionId = makeId(`exec_${planKey}_${index + 1}`);
      const assignees = options.assigneePattern ?? ["tester-1", "tester-2"];
      const snapshotVersion = options.snapshotVersion ?? caseRow.version;
      const createdAt = ago(options.daysAgoStart - index * 0.11);
      const executed = status !== "todo";
      const row: ExecutionInsert = {
        id: executionId,
        workspaceId,
        planId: makeId(planKey),
        caseId: caseRow.id,
        assigneeId: memberId(assignees[index % assignees.length]),
        status,
        snapshot: JSON.stringify({
          title: caseSeed.title,
          caseCode: caseRow.code,
          module: caseSeed.module,
          precondition: caseSeed.precondition,
          steps: caseSeed.steps,
          priority: caseSeed.priority,
          type: caseSeed.type,
          caseVersion: snapshotVersion,
          requirementIds: [makeId(caseSeed.reqKey)],
          requirementCodes: [reqRows.find((r) => r.id === makeId(caseSeed.reqKey))?.code ?? ""],
          requirementTitles: [reqRows.find((r) => r.id === makeId(caseSeed.reqKey))?.title ?? ""]
        }),
        actualResults: JSON.stringify(actualFor(status, caseSeed.steps, caseKey)),
        environment: planSeeds.find((p) => p.key === planKey)?.environment ?? "预发布环境",
        build: planSeeds.find((p) => p.key === planKey)?.build ?? "2.4.0-rc.3",
        memo: status === "failed" ? "已按复现步骤确认两次，准备提交缺陷。" : status === "blocked" ? "等待环境恢复后继续。" : "",
        executedAt: executed ? new Date(nowMs - (options.daysAgoStart - index * 0.11) * DAY + 3 * HOUR).toISOString() : null,
        createdAt,
        updatedAt: executed ? new Date(nowMs - (options.daysAgoStart - index * 0.11) * DAY + 3.2 * HOUR).toISOString() : createdAt
      };
      executionRows.push(row);
      executionByKey[`${planKey}:${index}`] = row;
    });
  };

  const fullStatuses: ExecutionStatus[] = [
    "passed", "passed", "passed", "passed", "passed", "passed", "passed", "passed", "passed", "failed",
    "passed", "passed", "failed", "passed", "passed", "failed", "passed", "passed", "passed", "skipped",
    "todo", "passed", "passed", "passed", "passed", "blocked", "failed", "passed", "passed", "failed",
    "todo", "todo", "passed", "passed"
  ];
  addExecutions("plan-24-full", currentCaseKeys, fullStatuses, {
    daysAgoStart: 4.2,
    assigneePattern: ["tester-1", "tester-2", "tester-1"],
    snapshotVersion: 1
  });

  // 两项已完成的需求先通过回归；其对应执行也随首轮基线完成。
  addExecutions("plan-24-smoke", currentCaseKeys.slice(0, 9), ["passed", "passed", "passed", "passed", "passed", "passed", "passed", "passed", "passed"], {
    daysAgoStart: 10.2,
    assigneePattern: ["tester-2", "tester-1"],
    snapshotVersion: 1
  });

  addExecutions("plan-23-release", historyCaseKeys, ["passed", "passed", "passed", "passed", "passed", "passed", "passed", "passed"], {
    daysAgoStart: 21.8,
    assigneePattern: ["tester-2", "tester-1"]
  });

  addExecutions("plan-22-release", historyCaseKeys.slice(4), ["passed", "passed", "passed", "passed"], {
    daysAgoStart: 48.2,
    assigneePattern: ["tester-1", "tester-2"]
  });

  await db.insert(executions).values(executionRows);

  const fullExec = (index: number) => executionByKey[`plan-24-full:${index}`];
  const historyExec = (index: number) => executionByKey[`plan-23-release:${index}`];
  const v22Exec = (index: number) => executionByKey[`plan-22-release:${index}`];

  type DefectInsert = typeof defects.$inferInsert;
  const defectRows: DefectInsert[] = [];
  const addDefect = (
    key: string,
    code: string,
    title: string,
    details: Partial<DefectInsert> & {
      severity: Severity;
      priority: Priority;
      status: DefectStatus;
      versionKey: string;
      module: string;
    }
  ) => {
    const daysAgo = details.createdAt ? 0 : Number(key.split("-").pop() ?? 1) % 6 + 1;
    defectRows.push({
      id: makeId(key),
      workspaceId,
      code,
      title,
      description: details.description ?? "按照关联用例步骤执行时结果与预期不一致，已保留执行快照与复现环境信息。",
      severity: details.severity,
      priority: details.priority,
      status: details.status,
      versionId: versionByKey[details.versionKey],
      module: details.module,
      environment: details.environment ?? "预发布环境",
      build: details.build ?? "2.4.0-rc.3",
      requirementId: details.requirementId ?? null,
      caseId: details.caseId ?? null,
      executionId: details.executionId ?? null,
      reporterId: details.reporterId ?? memberId("tester-2"),
      assigneeId: details.assigneeId ?? memberId("dev-1"),
      resolution: details.resolution ?? "",
      dueDate: details.dueDate ?? ahead(1),
      createdAt: details.createdAt ?? ago(daysAgo, 2),
      updatedAt: details.updatedAt ?? ago(Math.max(daysAgo - 0.6, 0.2), 1),
      closedAt: details.closedAt ?? null
    });
  };

  addDefect("defect-018", "BUG-018", "满减券折后金额少减 1 元，订单实付金额不一致", {
    description: "购物车折后金额 200.00 元，使用满 200 减 30 券后结算页显示 170.00 元，提交订单后实付为 171.00 元。",
    severity: "critical", priority: "P0", status: "pending_retest", versionKey: "v24", module: "优惠券",
    requirementId: makeId("req-104"), caseId: fullExec(9).caseId, executionId: fullExec(9).id,
    reporterId: memberId("tester-2"), assigneeId: memberId("dev-1"), resolution: "已修正优惠分摊时的分位取整顺序，等待测试人员回归。",
    createdAt: ago(3.7, 1), updatedAt: ago(0.6, 2), dueDate: ahead(1)
  });
  addDefect("defect-019", "BUG-019", "支付失败后页面错误跳转成功页，原订单仍为待支付", {
    description: "使用余额支付且余额不足时，渠道返回失败，但前端错误进入支付成功页；订单详情仍显示待支付。",
    severity: "critical", priority: "P0", status: "in_progress", versionKey: "v24", module: "支付",
    requirementId: makeId("req-105"), caseId: fullExec(12).caseId, executionId: fullExec(12).id,
    reporterId: memberId("tester-1"), assigneeId: memberId("dev-2"), resolution: "",
    createdAt: ago(2.6, 4), updatedAt: ago(0.3, 1), dueDate: ahead(1)
  });
  addDefect("defect-020", "BUG-020", "订单自动取消任务延迟约 72 秒，库存释放不及时", {
    description: "可调时钟到达 30:00 后订单仍为待支付，调度任务在约 72 秒后才完成取消与库存释放。",
    severity: "major", priority: "P1", status: "in_progress", versionKey: "v24", module: "订单",
    requirementId: makeId("req-106"), caseId: fullExec(15).caseId, executionId: fullExec(15).id,
    reporterId: memberId("tester-1"), assigneeId: memberId("dev-1"), resolution: "",
    createdAt: ago(1.8, 2), updatedAt: ago(0.25, 3), dueDate: ahead(2)
  });
  addDefect("defect-021", "BUG-021", "物流签收节点重复推送时在时间线产生重复记录", {
    description: "同一签收节点重复回调时，接口返回成功但详情页时间线重复展示两条签收记录。",
    severity: "major", priority: "P1", status: "pending_retest", versionKey: "v24", module: "物流",
    requirementId: makeId("req-109"), caseId: fullExec(26).caseId, executionId: fullExec(26).id,
    reporterId: memberId("tester-2"), assigneeId: memberId("dev-1"), resolution: "回调处理器增加节点指纹去重，等待回归。",
    createdAt: ago(1.2, 5), updatedAt: ago(0.15, 1), dueDate: ahead(1)
  });
  addDefect("defect-022", "BUG-022", "高并发预占库存出现超卖：库存 5 件成功下单 7 笔", {
    description: "库存 5 件时并发发起 20 个购买请求，有 7 笔预占成功，超出可售库存 2 件。",
    severity: "blocker", priority: "P0", status: "new", versionKey: "v24", module: "库存",
    requirementId: makeId("req-111"), caseId: caseByKey["tc-stock-1"].id, executionId: fullExec(29).id,
    reporterId: memberId("tester-1"), assigneeId: memberId("dev-1"), resolution: "",
    createdAt: ago(0.18, 2), updatedAt: ago(0.18, 2), dueDate: ahead(1)
  });
  addDefect("defect-023", "BUG-023", "地址推荐服务 503 时结算页白屏，无法手动选择配送", {
    description: "模拟地址推荐接口返回 503 后，整个结算页渲染失败，没有展示降级入口。",
    severity: "major", priority: "P1", status: "triaged", versionKey: "v24", module: "结算",
    requirementId: makeId("req-103"), caseId: caseByKey["tc-address-3"].id, executionId: null,
    reporterId: memberId("tester-2"), assigneeId: memberId("dev-2"), resolution: "",
    createdAt: ago(0.8, 1), updatedAt: ago(0.2, 4), dueDate: ahead(2)
  });

  const closedDefects: Array<[string, string, string, Severity, Priority, string, string, string, number]> = [
    ["defect-024", "BUG-024", "合并结算取消店铺后运费未重新计算", "critical", "P0", "结算", "req-102", "tc-checkout-2", 4.8],
    ["defect-025", "BUG-025", "地址邮编校验允许输入字母", "minor", "P2", "结算", "req-103", "tc-address-2", 4.1],
    ["defect-026", "BUG-026", "优惠券互斥提示文案遮挡优惠金额", "minor", "P3", "优惠券", "req-104", "tc-coupon-3", 3.2],
    ["defect-027", "BUG-027", "发票税号校验把合法小写字母误判为非法", "major", "P2", "发票", "req-107", "tc-invoice-3", 2.9],
    ["defect-028", "BUG-028", "积分抵扣比例在订单预览中显示错误", "major", "P1", "会员", "req-108", "tc-points-1", 2.4],
    ["defect-029", "BUG-029", "售后导出 CSV 缺少创建时间列", "minor", "P2", "后台", "req-110", "tc-export-1", 1.7],
    ["defect-030", "BUG-030", "物流详情刷新后滚动位置重置到顶部", "minor", "P3", "物流", "req-109", "tc-logistics-1", 1.4],
    ["defect-031", "BUG-031", "支付倒计时重新进入支付页后被重置", "major", "P1", "支付", "req-105", "tc-pay-3", 3.9]
  ];
  closedDefects.forEach(([key, code, title, severity, priority, module, reqKey, caseKey, days], idx) => {
    const caseIndex = currentCaseKeys.indexOf(caseKey);
    const caseExecution =
      caseIndex >= 0 ? executionByKey[`plan-24-full:${caseIndex}`] : undefined;
    addDefect(key, code, title, {
      severity, priority, status: "closed", versionKey: "v24", module,
      requirementId: makeId(reqKey), caseId: caseByKey[caseKey].id,
      executionId:
        caseExecution && caseExecution.status !== "todo" ? caseExecution.id : null,
      reporterId: memberId(idx % 2 === 0 ? "tester-1" : "tester-2"), assigneeId: memberId(idx % 2 === 0 ? "dev-1" : "dev-2"),
      resolution: "已修复并在预发布环境完成回归，关闭该缺陷。",
      createdAt: ago(days, 2), updatedAt: ago(days - 1.1, 1), closedAt: ago(days - 1.4, 2), dueDate: ahead(1)
    });
  });

  // 历史版本缺陷
  addDefect("defect-011", "BUG-011", "退款回调重复时到账状态被覆盖", {
    severity: "critical", priority: "P0", status: "closed", versionKey: "v23", module: "支付", build: "2.3.0-rc.2",
    requirementId: makeId("req-204"), caseId: caseByKey["tc-history-7"].id, executionId: historyExec(6).id,
    reporterId: memberId("tester-1"), assigneeId: memberId("dev-1"), resolution: "回调状态机改为条件更新并完成回归。",
    createdAt: ago(22.4), updatedAt: ago(20.2), closedAt: ago(20.0), dueDate: ahead(-20)
  });
  addDefect("defect-012", "BUG-012", "会员升级后订单详情仍显示旧等级", {
    severity: "major", priority: "P1", status: "closed", versionKey: "v23", module: "会员", build: "2.3.0-rc.2",
    requirementId: makeId("req-202"), caseId: caseByKey["tc-history-3"].id, executionId: historyExec(2).id,
    reporterId: memberId("tester-2"), assigneeId: memberId("dev-2"), resolution: "已补充缓存失效逻辑。",
    createdAt: ago(21.7), updatedAt: ago(20.5), closedAt: ago(20.1), dueDate: ahead(-20)
  });
  addDefect("defect-013", "BUG-013", "退款失败后重新发起入口不可点击", {
    severity: "major", priority: "P1", status: "closed", versionKey: "v23", module: "支付", build: "2.3.0-rc.3",
    requirementId: makeId("req-204"), caseId: caseByKey["tc-history-8"].id, executionId: historyExec(7).id,
    reporterId: memberId("tester-1"), assigneeId: memberId("dev-2"), resolution: "已修复按钮禁用条件。",
    createdAt: ago(21.1), updatedAt: ago(20.0), closedAt: ago(19.7), dueDate: ahead(-20)
  });
  addDefect("defect-014", "BUG-014", "订单列表返回第 2 页后筛选标签丢失", {
    severity: "minor", priority: "P2", status: "closed", versionKey: "v23", module: "订单", build: "2.3.0-rc.1",
    requirementId: makeId("req-201"), caseId: caseByKey["tc-history-2"].id, executionId: historyExec(1).id,
    reporterId: memberId("tester-2"), assigneeId: memberId("dev-2"), resolution: "查询参数写入 URL 状态。",
    createdAt: ago(22.8), updatedAt: ago(21.0), closedAt: ago(20.7), dueDate: ahead(-21)
  });
  addDefect("defect-015", "BUG-015", "成长值回退后极低概率出现负数", {
    severity: "critical", priority: "P0", status: "closed", versionKey: "v23", module: "会员", build: "2.3.0-rc.2",
    requirementId: makeId("req-202"), caseId: caseByKey["tc-history-4"].id, executionId: historyExec(3).id,
    reporterId: memberId("tester-1"), assigneeId: memberId("dev-1"), resolution: "数据库约束和业务逻辑双重兜底。",
    createdAt: ago(22.1), updatedAt: ago(20.8), closedAt: ago(20.4), dueDate: ahead(-20)
  });
  addDefect("defect-003", "BUG-003", "支付渠道降级时收银台仍展示维护中渠道", {
    severity: "major", priority: "P1", status: "closed", versionKey: "v22", module: "支付", build: "2.2.0-rc.2",
    requirementId: makeId("req-301"), caseId: caseByKey["tc-history-7"].id, executionId: v22Exec(2).id,
    reporterId: memberId("tester-2"), assigneeId: memberId("dev-2"), resolution: "已过滤不可用渠道。",
    createdAt: ago(48.6), updatedAt: ago(47.5), closedAt: ago(47.2), dueDate: ahead(-47)
  });
  addDefect("defect-004", "BUG-004", "商品图片加载失败后未展示替代图", {
    severity: "minor", priority: "P3", status: "closed", versionKey: "v22", module: "商品与搜索", build: "2.2.0-rc.1",
    requirementId: makeId("req-302"), caseId: caseByKey["tc-history-5"].id, executionId: v22Exec(0).id,
    reporterId: memberId("tester-1"), assigneeId: memberId("dev-2"), resolution: "补充图片错误兜底资源。",
    createdAt: ago(49.0), updatedAt: ago(48.0), closedAt: ago(47.8), dueDate: ahead(-48)
  });

  await db.insert(defects).values(defectRows);

  const commentRows = [
    ["comment-1", "defect-018", "dev-1", "已定位：优惠分摊后分别四舍五入，导致券金额与订单汇总相差 0.01，叠加另一个分位错误后扩大为 1 元。", 0.7],
    ["comment-2", "defect-018", "tester-2", "收到，等待新构建 2.4.0-rc.4。回归时会同时检查 199.99 与 200.00 两组边界。", 0.55],
    ["comment-3", "defect-019", "dev-2", "失败分支和成功分支误用了同一个路由跳转，正在修复并补充异常分支单测。", 0.32],
    ["comment-4", "defect-020", "lead-1", "该问题影响库存周转，请今天内给出修复构建，回归范围增加自动取消与库存释放。", 0.2],
    ["comment-5", "defect-021", "dev-1", "已加去重指纹，新构建为 2.4.0-rc.4。", 0.14],
    ["comment-6", "defect-022", "lead-1", "阻塞级问题，已通知产品和架构负责人，修复前 v2.4 不具备发布条件。", 0.12],
    ["comment-7", "defect-023", "tester-2", "补充了接口响应和页面截图，复现概率 100%。", 0.15]
  ] as const;
  await db.insert(defectComments).values(
    commentRows.map(([key, defectKey, authorId, content, days]) => ({
      id: makeId(key),
      workspaceId,
      defectId: makeId(defectKey),
      authorId: memberId(authorId),
      content,
      createdAt: ago(days, 2)
    }))
  );

  await db.insert(releaseReviews).values([
    {
      id: makeId("release-v24"), workspaceId, versionId: versionByKey.v24, code: "REL-024",
      title: "v2.4 结算与履约版本发布评审", status: "in_review", decision: "pending",
      notes: "当前存在阻塞级库存问题及两项待回归缺陷，质量门槛尚未通过，暂不建议发布。",
      productConfirmedBy: null, productConfirmedAt: null, createdBy: memberId("lead-1"),
      createdAt: ago(1.1), updatedAt: ago(0.2)
    },
    {
      id: makeId("release-v23"), workspaceId, versionId: versionByKey.v23, code: "REL-023",
      title: "v2.3 会员与退款版本发布评审", status: "approved", decision: "pass",
      notes: "所有质量门槛通过，无遗留严重缺陷，同意按计划发布。",
      productConfirmedBy: memberId("product-1"), productConfirmedAt: ago(19.2), createdBy: memberId("lead-1"),
      createdAt: ago(20.3), updatedAt: ago(19.2)
    },
    {
      id: makeId("release-v22"), workspaceId, versionId: versionByKey.v22, code: "REL-022",
      title: "v2.2 稳定体验版发布评审", status: "approved", decision: "pass",
      notes: "支付降级专项与商品图片体验均通过验收。",
      productConfirmedBy: memberId("product-1"), productConfirmedAt: ago(46.2), createdBy: memberId("lead-1"),
      createdAt: ago(47.0), updatedAt: ago(46.2)
    }
  ]);

  const logs = [
    ["log-1", "execution", fullExec(29).id, "execute", "将 TC-030 标记为通过", "tester-1", 0.2],
    ["log-2", "defect", makeId("defect-022"), "defect.create", "创建阻塞缺陷 BUG-022：高并发预占库存出现超卖", "tester-1", 0.19],
    ["log-3", "defect", makeId("defect-023"), "defect.transition", "将 BUG-023 从“新建”流转为“已确认”", "lead-1", 0.18],
    ["log-4", "defect", makeId("defect-021"), "defect.transition", "将 BUG-021 标记为已解决并进入待回归", "dev-1", 0.15],
    ["log-5", "defect", makeId("defect-018"), "defect.comment", "评论了 BUG-018：等待新构建回归", "tester-2", 0.55],
    ["log-6", "plan", makeId("plan-24-full"), "plan.execute", "执行用例并通过连续执行工作台提交结果", "tester-1", 0.7],
    ["log-7", "case", caseByKey["tc-coupon-1"].id, "case.update", "更新 TC-001 的预期结果，当前版本升至 v2", "tester-2", 1.25],
    ["log-8", "defect", makeId("defect-020"), "defect.transition", "将 BUG-020 分配给周远并进入处理中", "lead-1", 1.7],
    ["log-9", "requirement", makeId("req-112"), "requirement.transition", "将 REQ-112 标记为已验证", "product-1", 2.1],
    ["log-10", "release", makeId("release-v24"), "release.update", "更新 v2.4 发布评审意见：暂不建议发布", "lead-1", 0.2],
    ["log-11", "requirement", makeId("req-111"), "requirement.risk", "将 REQ-111 风险等级调整为高", "lead-1", 2.8],
    ["log-12", "plan", makeId("plan-24-full"), "plan.create", "创建 v2.4 全量测试计划并分配 30 项执行任务", "lead-1", 5.2]
  ] as const;
  await db.insert(auditLogs).values(
    logs.map(([key, entityType, entityId, action, detail, actorId, days]) => ({
      id: makeId(key),
      workspaceId,
      entityType,
      entityId,
      action,
      detail,
      actorId: memberId(actorId),
      actorName: DEMO_PERSONS.find((p) => p.id === actorId)?.name ?? "演示成员",
      createdAt: ago(days, 1)
    }))
  );
}
