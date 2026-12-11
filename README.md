# VPS Deals · 全球节点情报站

一个部署在 GitHub Pages 上的轻量 VPS 套餐比较与 IPv4 成本核算工具。

**在线地址（部署成功后）：** https://ouyanggai.github.io/vps-deals/

## 功能

- 套餐目录：按服务商、区域、计费周期、IPv4 能力搜索和筛选。
- 横向对比：最多选择 4 个套餐，比较 CPU、内存、存储、流量、IPv4 和月均成本。
- 节点成本计算器：支持多套餐组合、节点数量、每台 IPv4 数量和额外 IP 月费，计算月成本、年化成本及单 IP 成本。
- 收藏：收藏信息保存在当前浏览器。
- 数据管理：添加自定义套餐、导入和导出 JSON、恢复初始目录。
- GitHub Actions：向 main 分支提交后自动验证数据并部署 GitHub Pages。

## 低价年付优先

套餐市场默认筛选首年实付不超过 $20 的年付 VPS，并按年付总额从低到高排序。价格主列显示首期一次性付款金额，月均价格只作折算参考；月付套餐会折算成年化成本参与预算筛选。

当前新增的低价目录包括 HostUS 2026 年末促销，以及 HostEONS 的轻量 KVM 年付套餐。256MB 内存套餐仅适合轻量探测、监控或极简服务，不应当按通用生产 VPS 评估。低价套餐通常只含一个 IPv4，额外 IPv4 是否可加、价格多少需在商家结账页确认。

## 数据说明

初始目录中的价格于 2026-12-11 核验，优先采用服务商官网公开页面。年付价格按 12 个月折算展示；地区起价、促销价、基础价与 IPv4 附加费分别标记。价格不含税，除非来源另有说明。

- RackNerd：官网 Specials 页面。
- CloudCone：官网 VPS 页面。
- LightNode：官网首页与 FAQ；其价格会随机房变化，且官方 FAQ 说明单实例只支持一个 IPv4。
- Hetzner：官方价格调整说明与 IPv4 定价说明；云主机基础价不含 VAT 和主 IPv4 费用。
- DigitalOcean：官方 Droplet 定价页；每台 Droplet 默认公共 IPv4。
- OVHcloud：官网 VPS 2027 页面；官网说明含一个 IPv4，且可申请额外 IP。

套餐价格、库存、机房和续费条件可能变化。网站保留来源链接和核验日期，但**当前版本不会对动态结算页面进行不可靠的自动价格抓取**。下单前请进入商家官网确认最终价格、可售区域、税费、续费价和额外 IP 费用。

## 自动部署状态

GitHub Pages 的发布源配置为 GitHub Actions。向 `main` 分支提交后会自动执行数据校验、JavaScript 语法检查并发布 `site` 目录。

## 本地修改与数据备份

网页中的收藏和自定义套餐保存在当前浏览器 localStorage，不会自动写回 GitHub。可通过“管理数据”导出 JSON 备份；更新公共目录时，将 JSON 更新到 site/data/plans.json 后提交到 main 分支即可触发重新部署。

## 部署

仓库已包含 GitHub Actions Pages 工作流。首次部署会尝试启用 GitHub Pages，并在 main 分支有提交或手动触发时部署 site 目录。

部署完成后访问：

https://ouyanggai.github.io/vps-deals/

如 GitHub 仓库策略阻止工作流自动启用 Pages，请在仓库 Settings → Pages → Build and deployment 中将 Source 设置为 GitHub Actions，然后在 Actions 页面重新运行 Deploy VPS Deals to GitHub Pages。

## 技术

纯静态 HTML、CSS、JavaScript 和 JSON，无数据库、无服务端、无 API Key。这样可直接使用 GitHub Pages 托管，部署和维护成本低。