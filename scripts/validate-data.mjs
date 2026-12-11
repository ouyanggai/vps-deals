import { readFileSync } from "node:fs";

const path = new URL("../site/data/plans.json", import.meta.url);
const plans = JSON.parse(readFileSync(path, "utf8"));
if (!Array.isArray(plans) || plans.length === 0) throw new Error("套餐目录必须是非空数组。");

const ids = new Set();
for (const plan of plans) {
  if (!plan.id || ids.has(plan.id)) throw new Error("套餐 ID 缺失或重复: " + plan.id);
  ids.add(plan.id);
  if (!plan.provider || !plan.plan) throw new Error("套餐缺少服务商或名称: " + plan.id);
  if (!(Number(plan.price) > 0)) throw new Error("套餐价格必须大于 0: " + plan.id);
  if (!["month", "year"].includes(plan.billing)) throw new Error("未知计费周期: " + plan.id);
  for (const field of ["vcpu", "ramGB", "storageGB", "includedIpv4"]) {
    if (plan[field] == null || Number(plan[field]) < 0) throw new Error("套餐字段无效 " + field + ": " + plan.id);
  }
  if (plan.sourceUrl && !/^https:\/\/.+/.test(plan.sourceUrl)) throw new Error("来源链接必须为 HTTPS: " + plan.id);
}
console.log("Validated " + plans.length + " VPS plans from " + ids.size + " unique IDs.");