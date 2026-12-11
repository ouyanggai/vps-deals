const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
const STORAGE_KEY = "vps-deals-plans-v1";
const FAVORITES_KEY = "vps-deals-favorites-v1";
let seedPlans = [];
let plans = [];
let favorites = new Set();
let compared = [];
let calculatorRows = [];
let showFavoritesOnly = false;
let customId = 0;

const money = (value) => "$" + Number(value || 0).toFixed(2);
const monthlyBase = (plan) => plan.billing === "year" ? Number(plan.price) / 12 : Number(plan.price);
const monthlyEffective = (plan) => monthlyBase(plan) + Number(plan.firstIpv4Fee || 0);
const annualEffective = (plan) => monthlyEffective(plan) * 12;
const billingText = (plan) => plan.billing === "year" ? "年付 $" + Number(plan.price).toFixed(2) + " / 年" : "月付 / 按量";
const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
const slug = (value) => String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, "");
const initials = (value) => String(value || "?").slice(0, 1).toUpperCase();

async function loadPlans() {
  try {
    const response = await fetch("./data/plans.json", {cache:"no-store"});
    if (!response.ok) throw new Error("无法读取套餐数据");
    seedPlans = await response.json();
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (Array.isArray(saved)) {
      const savedById = new Map(saved.map((plan) => [plan.id, plan]));
      const seedIds = new Set(seedPlans.map((plan) => plan.id));
      plans = seedPlans.map((plan) => savedById.get(plan.id) || plan).concat(saved.filter((plan) => !seedIds.has(plan.id)));
    } else {
      plans = seedPlans.slice();
    }
    favorites = new Set(JSON.parse(localStorage.getItem(FAVORITES_KEY) || "[]"));
    if (!plans.length) plans = seedPlans.slice();
    renderAll();
  } catch (error) {
    $("#plansBody").innerHTML = '<tr><td colspan="8" class="loading-cell">套餐数据读取失败，请刷新页面或检查网络。</td></tr>';
    console.error(error);
  }
}

function savePlans() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(plans, null, 2));
}
function saveFavorites() {
  localStorage.setItem(FAVORITES_KEY, JSON.stringify(Array.from(favorites)));
}
function findPlan(id) {
  return plans.find((plan) => plan.id === id);
}
function getFilteredPlans() {
  const query = $("#searchInput").value.trim().toLowerCase();
  const region = $("#regionFilter").value;
  const billing = $("#billingFilter").value;
  const annualLimit = $("#annualFilter").value;
  const ipFilter = $("#ipFilter").value;
  let list = plans.filter((plan) => {
    const searchable = [plan.provider, plan.plan, plan.region, plan.architecture, plan.virtualization].join(" ").toLowerCase();
    if (query && !searchable.includes(query)) return false;
    if (region && plan.regionGroup !== region) return false;
    if (billing && plan.billing !== billing) return false;
    if (annualLimit !== "" && annualEffective(plan) > Number(annualLimit)) return false;
    if (ipFilter === "multi" && !(Number(plan.maxAdditionalIpv4) > 0)) return false;
    if (ipFilter === "single" && plan.maxAdditionalIpv4 !== 0) return false;
    if (showFavoritesOnly && !favorites.has(plan.id)) return false;
    return true;
  });
  const sort = $("#sortFilter").value;
  list.sort((a,b) => {
    if (sort === "ram") return Number(b.ramGB) - Number(a.ramGB);
    if (sort === "cpu") return Number(b.vcpu) - Number(a.vcpu);
    if (sort === "traffic") return (Number(b.transferTB) || 0) - (Number(a.transferTB) || 0);
    return annualEffective(a) - annualEffective(b);
  });
  return list;
}

function renderMetrics() {
  const providers = new Set(plans.map((plan) => plan.provider));
  const lowest = plans.length ? Math.min(...plans.map(annualEffective)) : 0;
  const lowBudgetCount = plans.filter((plan) => annualEffective(plan) <= 20).length;
  $("#metricPlans").textContent = plans.length;
  $("#metricBudget").textContent = lowBudgetCount;
  $("#metricLowest").textContent = money(lowest);
  $("#favoriteCount").textContent = favorites.size;
}
function renderPlans() {
  const list = getFilteredPlans();
  const annualLimit = $("#annualFilter").value;
  $("#resultCount").textContent = "找到 " + list.length + " 个套餐" + (annualLimit ? " · 年付总预算 ≤ $" + annualLimit : "");
  $("#emptyState").hidden = list.length !== 0;
  $(".table-shell").hidden = list.length === 0;
  $("#plansBody").innerHTML = list.map((plan) => {
    const monthly = monthlyEffective(plan);
    const annual = annualEffective(plan);
    const region = esc(plan.region);
    const providerClass = slug(plan.provider);
    const ipLabel = plan.includedIpv4 > 0 ? '<strong>' + plan.includedIpv4 + '</strong> 个' : (Number(plan.firstIpv4Fee || 0) > 0 ? '<strong>' + money(plan.firstIpv4Fee) + '/月</strong>' : '<strong>按需</strong>');
    const ipExtra = plan.maxAdditionalIpv4 > 0 ? '<small>可加 ' + plan.maxAdditionalIpv4 + ' 个</small>' : (plan.maxAdditionalIpv4 === 0 ? '<small>仅 1 个</small>' : (Number(plan.firstIpv4Fee || 0) > 0 ? '<small>首个 IP 另计</small>' : '<small>额外 IP 未核验</small>'));
    const traffic = plan.transferLabel || (plan.transferTB == null ? "未注明 / 不限" : (Number(plan.transferTB) >= 1 ? Number(plan.transferTB).toLocaleString("en-US") + " TB" : (Number(plan.transferTB) * 1024).toFixed(0) + " GB"));
    const speed = plan.bandwidthMbps ? '<small>' + (plan.bandwidthMbps >= 1000 ? (plan.bandwidthMbps / 1000) + ' Gbps' : plan.bandwidthMbps + ' Mbps') + '</small>' : "";
    const primaryPrice = plan.billing === "year" ? money(annual) + " / 年" : money(monthly) + " / 月";
    const secondaryPrice = plan.billing === "year" ? "≈ " + money(monthly) + " / 月 · 年付" : "年化约 " + money(annual) + " / 年";
    const availability = plan.availability ? '<small class="stock-note">' + esc(plan.availability) + '</small>' : '<small>' + esc(plan.priceType || billingText(plan)) + '</small>';
    const lowTag = annual <= 20 ? '<small class="low-price-tag">低价年付</small>' : "";
    return '<tr>' +
      '<td><div class="plan-cell"><span class="provider-mark ' + providerClass + '">' + esc(initials(plan.provider)) + '</span><div><strong>' + esc(plan.provider) + '</strong><small>' + esc(plan.plan) + '</small></div></div></td>' +
      '<td><span class="region-pill">' + region + '</span></td>' +
      '<td><div class="specs"><span><b>' + esc(plan.vcpu) + '</b> vCPU</span><span><b>' + esc(plan.ramGB) + '</b> GB</span><span><b>' + esc(plan.storageGB) + '</b> GB ' + esc(plan.storageType || "SSD") + '</span></div></td>' +
      '<td><div class="traffic-cell">' + esc(traffic) + speed + '</div></td>' +
      '<td><div class="ip-cell">' + ipLabel + ipExtra + '</div></td>' +
      '<td><div class="price-cell"><strong>' + primaryPrice + '</strong><small>' + secondaryPrice + '</small>' + lowTag + availability + '</div></td>' +
      '<td><button class="compare-toggle ' + (compared.includes(plan.id) ? "selected" : "") + '" data-compare="' + esc(plan.id) + '">' + (compared.includes(plan.id) ? "✓ 已加入" : "+ 对比") + '</button></td>' +
      '<td><div class="row-actions"><button class="icon-button ' + (favorites.has(plan.id) ? "favorited" : "") + '" data-favorite="' + esc(plan.id) + '" aria-label="收藏套餐">' + (favorites.has(plan.id) ? "★" : "☆") + '</button><a class="source-link" href="' + esc(plan.sourceUrl || "#") + '" target="_blank" rel="noreferrer" aria-label="打开套餐来源">↗</a></div></td>' +
      '</tr>';
  }).join("");
}
function renderCompareDock() {
  $("#compareDock").hidden = compared.length === 0;
  $("#dockCount").textContent = compared.length;
  $("#compareCount").textContent = compared.length + " / 4";
  $("#dockNames").textContent = compared.map((id) => { const p = findPlan(id); return p ? p.provider + " " + p.plan : ""; }).filter(Boolean).join("  ·  ");
}
function renderCompareTable() {
  const selected = compared.map(findPlan).filter(Boolean);
  if (!selected.length) {
    $("#compareSection").hidden = true;
    return;
  }
  const rows = [
    ["服务商 / 套餐", (p) => "<strong>" + esc(p.provider) + "</strong><br>" + esc(p.plan)],
    ["首年实付 / 月均（含首个 IPv4）", (p) => "<strong>" + money(annualEffective(p)) + " / 年</strong><br>≈ " + money(monthlyEffective(p)) + " / 月 · " + esc(billingText(p))],
    ["机房区域", (p) => esc(p.region)],
    ["vCPU / 内存", (p) => esc(p.vcpu) + " vCPU · " + esc(p.ramGB) + " GB"],
    ["存储", (p) => esc(p.storageGB) + " GB " + esc(p.storageType || "")],
    ["月流量", (p) => p.transferTB == null ? "未注明 / 不限（以官网为准）" : esc(p.transferTB) + " TB"],
    ["网络端口", (p) => p.bandwidthMbps ? (p.bandwidthMbps >= 1000 ? (p.bandwidthMbps / 1000) + " Gbps" : p.bandwidthMbps + " Mbps") : "未注明"],
    ["IPv4", (p) => esc(p.ipv4Policy || (p.includedIpv4 + " 个"))],
    ["架构 / 虚拟化", (p) => esc(p.architecture || "未注明") + " · " + esc(p.virtualization || "未注明")],
    ["库存提示", (p) => esc(p.availability || "未核验")],
    ["数据核验", (p) => esc(p.checkedAt || "未注明")],
    ["官方来源", (p) => '<a href="' + esc(p.sourceUrl || "#") + '" target="_blank" rel="noreferrer">打开来源 ↗</a>']
  ];
  let html = '<table class="compare-table"><tbody>';
  rows.forEach((row, index) => {
    html += "<tr><th>" + row[0] + "</th>";
    selected.forEach((plan) => { html += "<td>" + row[1](plan) + (index === 0 ? '<button class="compare-remove" data-remove-compare="' + esc(plan.id) + '" aria-label="移除">×</button>' : "") + "</td>"; });
    html += "</tr>";
  });
  html += "</tbody></table>";
  $("#compareTable").innerHTML = html;
  $("#compareSection").hidden = false;
}
function renderCalculator() {
  const options = plans.slice().sort((a,b) => a.provider.localeCompare(b.provider)).map((p) => '<option value="' + esc(p.id) + '">' + esc(p.provider + " · " + p.plan) + '</option>').join("");
  $("#calcRows").innerHTML = calculatorRows.map((row, index) => {
    const plan = findPlan(row.planId) || plans[0];
    return '<div class="calc-row" data-row="' + index + '">' +
      '<select class="calc-plan-select" data-calc-plan aria-label="选择套餐">' + options + '</select>' +
      '<input class="calc-input" data-calc-qty type="number" min="1" step="1" value="' + esc(row.qty) + '" aria-label="节点数量">' +
      '<input class="calc-input" data-calc-ips type="number" min="0" step="1" value="' + esc(row.ips) + '" aria-label="每台 IPv4 数量">' +
      '<input class="calc-input" data-calc-extra type="number" min="0" step="0.01" value="' + esc(row.extraFee !== "" ? row.extraFee : (plan.extraIpv4Monthly ?? "")) + '" placeholder="待补价" aria-label="额外 IPv4 月费">' +
      '<strong class="calc-row-cost">' + money(monthlyEffective(plan) * Number(row.qty || 1)) + '</strong>' +
      '<button class="remove-row" data-remove-row aria-label="删除组合">×</button>' +
      '</div>';
  }).join("");
  $$(".calc-row").forEach((element, index) => {
    const select = $("[data-calc-plan]", element);
    select.value = calculatorRows[index].planId;
  });
  updateCalculatorSummary();
}
function updateCalculatorSummary() {
  let total = 0, nodeCount = 0, ipCount = 0, pendingRows = 0, unsupportedRows = 0;
  $$(".calc-row").forEach((element) => {
    const plan = findPlan($("[data-calc-plan]", element).value);
    if (!plan) return;
    const qty = Math.max(1, Number($("[data-calc-qty]", element).value || 1));
    const ips = Math.max(0, Number($("[data-calc-ips]", element).value || 0));
    const extraRaw = $("[data-calc-extra]", element).value.trim();
    const extraFeeKnown = extraRaw !== "";
    const extraFee = extraFeeKnown ? Math.max(0, Number(extraRaw)) : 0;
    const firstFee = ips > 0 ? Number(plan.firstIpv4Fee || 0) : 0;
    const firstIpv4Covered = Number(plan.includedIpv4 || 0) + (Number(plan.firstIpv4Fee || 0) > 0 ? 1 : 0);
    const extraCount = Math.max(0, ips - firstIpv4Covered);
    const unsupported = plan.maxAdditionalIpv4 === 0 && extraCount > 0;
    const hasUnknownFee = extraCount > 0 && !extraFeeKnown;
    const perNode = monthlyBase(plan) + firstFee + (hasUnknownFee || unsupported ? 0 : extraCount * extraFee);
    const rowTotal = perNode * qty;
    total += rowTotal;
    nodeCount += qty;
    ipCount += qty * ips;
    if (hasUnknownFee) pendingRows += 1;
    if (unsupported) unsupportedRows += 1;
    $(".calc-row-cost", element).textContent = unsupported ? "不支持多 IP" : (hasUnknownFee ? "待补 IP 价格" : money(rowTotal));
  });
  const prefix = pendingRows ? "≥ " : "";
  $("#calcMonthly").textContent = unsupportedRows ? "组合无效" : prefix + money(total);
  $("#calcAnnual").textContent = unsupportedRows ? "组合无效" : prefix + money(total * 12);
  $("#calcNodes").textContent = nodeCount + " 台";
  $("#calcIps").textContent = ipCount + " 个";
  $("#calcPerIp").textContent = unsupportedRows ? "—" : (ipCount ? prefix + money(total / ipCount) : "$—");
  $("#calcPending").textContent = unsupportedRows ? unsupportedRows + " 组不支持多 IP" : (pendingRows ? pendingRows + " 组待核价" : "已完整计价");
}
function renderSources() {
  const providers = [];
  plans.forEach((plan) => {
    if (!providers.some((item) => item.provider === plan.provider)) providers.push(plan);
  });
  $("#sourceGrid").innerHTML = providers.map((plan) => {
    const count = plans.filter((item) => item.provider === plan.provider).length;
    return '<div class="source-card"><span class="provider-mark ' + slug(plan.provider) + '">' + esc(initials(plan.provider)) + '</span><div class="source-card-copy"><strong>' + esc(plan.provider) + ' <span style="color:#9aa5b2;font-weight:500">· ' + count + ' 个套餐</span></strong><small>核验日期 ' + esc(plan.checkedAt || "待核验") + ' · ' + esc(plan.sourceName || "官方来源") + '</small></div><a href="' + esc(plan.sourceUrl || "#") + '" target="_blank" rel="noreferrer" aria-label="打开官方来源">↗</a></div>';
  }).join("");
}
function renderAll() {
  renderMetrics();
  renderPlans();
  renderCompareDock();
  renderCompareTable();
  renderSources();
}
function toggleCompare(id) {
  if (compared.includes(id)) compared = compared.filter((item) => item !== id);
  else if (compared.length < 4) compared.push(id);
  else alert("最多同时比较 4 个套餐。");
  renderPlans();
  renderCompareDock();
  renderCompareTable();
}
function toggleFavorite(id) {
  if (favorites.has(id)) favorites.delete(id); else favorites.add(id);
  saveFavorites();
  renderMetrics();
  renderPlans();
}
function exportData() {
  const blob = new Blob([JSON.stringify(plans, null, 2)], {type:"application/json;charset=utf-8"});
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "vps-deals-plans-" + new Date().toISOString().slice(0,10) + ".json";
  anchor.click();
  URL.revokeObjectURL(url);
}
function openModal() {
  $("#manageModal").hidden = false;
  document.body.style.overflow = "hidden";
}
function closeModal() {
  $("#manageModal").hidden = true;
  document.body.style.overflow = "";
}
function resetFilters() {
  $("#searchInput").value = "";
  $("#regionFilter").value = "";
  $("#billingFilter").value = "";
  $("#ipFilter").value = "";
  $("#sortFilter").value = "price";
  $("#annualFilter").value = "20";
  showFavoritesOnly = false;
  $("#favoritesToggle").classList.remove("active-filter");
  renderPlans();
}
function bindEvents() {
  ["searchInput","regionFilter","annualFilter","billingFilter","ipFilter","sortFilter"].forEach((id) => {
    $("#" + id).addEventListener(id === "searchInput" ? "input" : "change", renderPlans);
  });
  $("#plansBody").addEventListener("click", (event) => {
    const compare = event.target.closest("[data-compare]");
    const favorite = event.target.closest("[data-favorite]");
    if (compare) toggleCompare(compare.dataset.compare);
    if (favorite) toggleFavorite(favorite.dataset.favorite);
  });
  $("#favoritesToggle").addEventListener("click", () => {
    showFavoritesOnly = !showFavoritesOnly;
    $("#favoritesToggle").classList.toggle("active-filter", showFavoritesOnly);
    renderPlans();
  });
  $("#clearFilters").addEventListener("click", resetFilters);
  $("#clearCompare").addEventListener("click", () => { compared = []; renderAll(); });
  $("#dockClear").addEventListener("click", () => { compared = []; renderAll(); });
  $("#openCompare").addEventListener("click", () => {
    $("#compareSection").hidden = compared.length === 0;
    renderCompareTable();
    $("#compareSection").scrollIntoView({behavior:"smooth",block:"start"});
  });
  $("#compareTable").addEventListener("click", (event) => {
    const remove = event.target.closest("[data-remove-compare]");
    if (remove) { compared = compared.filter((id) => id !== remove.dataset.removeCompare); renderAll(); }
  });
  $("#addCalcRow").addEventListener("click", () => {
    calculatorRows.push({planId:plans[0]?.id,qty:1,ips:1,extraFee:""});
    renderCalculator();
  });
  $("#calcRows").addEventListener("input", updateCalculatorSummary);
  $("#calcRows").addEventListener("change", (event) => {
    if (event.target.matches("[data-calc-plan]")) {
      const selectedPlan = findPlan(event.target.value);
      const row = event.target.closest(".calc-row");
      $("[data-calc-extra]", row).value = selectedPlan?.extraIpv4Monthly ?? "";
      updateCalculatorSummary();
    }
  });
  $("#calcRows").addEventListener("click", (event) => {
    const remove = event.target.closest("[data-remove-row]");
    if (!remove) return;
    const index = Number(remove.closest(".calc-row").dataset.row);
    calculatorRows.splice(index,1);
    if (!calculatorRows.length) calculatorRows.push({planId:plans[0]?.id,qty:1,ips:1,extraFee:""});
    renderCalculator();
  });
  $("#copyEstimate").addEventListener("click", async () => {
    const lines = ["VPS Deals 成本估算", "月成本: " + $("#calcMonthly").textContent, "节点数量: " + $("#calcNodes").textContent, "IPv4 总数: " + $("#calcIps").textContent, "额外 IPv4: " + $("#calcPending").textContent, "平均每个 IPv4: " + $("#calcPerIp").textContent, "12 个月折算: " + $("#calcAnnual").textContent];
    try { await navigator.clipboard.writeText(lines.join("\n")); $("#copyEstimate").textContent = "已复制 ✓"; setTimeout(() => $("#copyEstimate").textContent = "复制成本明细 ↗",1800); }
    catch { alert(lines.join("\n")); }
  });
  $("#exportBtn").addEventListener("click", exportData);
  $("#modalExport").addEventListener("click", exportData);
  $("#manageBtn").addEventListener("click", openModal);
  $("#manageSourcesBtn").addEventListener("click", openModal);
  $("#closeModal").addEventListener("click", closeModal);
  $("#manageModal").addEventListener("click", (event) => { if (event.target === $("#manageModal")) closeModal(); });
  $("#resetData").addEventListener("click", () => {
    if (!confirm("恢复初始套餐目录？这会覆盖当前浏览器保存的自定义数据。")) return;
    plans = seedPlans.slice();
    savePlans();
    renderAll();
    closeModal();
  });
  $("#importFile").addEventListener("change", (event) => {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const imported = JSON.parse(reader.result);
        if (!Array.isArray(imported) || !imported.every((p) => p.id && p.provider && p.plan && Number(p.price) > 0)) throw new Error("JSON 格式不正确，需为套餐数组。");
        plans = imported;
        savePlans();
        compared = compared.filter((id) => plans.some((p) => p.id === id));
        renderAll();
        $("#formMessage").textContent = "导入成功，共 " + plans.length + " 个套餐。";
      } catch (error) { $("#formMessage").textContent = error.message; }
      event.target.value = "";
    };
    reader.readAsText(file);
  });
  $("#planForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const provider = String(form.get("provider")).trim();
    const planName = String(form.get("plan")).trim();
    const id = "custom-" + slug(provider + "-" + planName) + "-" + (++customId);
    const transferValue = String(form.get("transferTB") || "").trim();
    const custom = {
      id, provider, plan:planName, region:String(form.get("region")).trim(), regionGroup:String(form.get("regionGroup")),
      price:Number(form.get("price")), billing:String(form.get("billing")), currency:"USD", vcpu:Number(form.get("vcpu")),
      ramGB:Number(form.get("ramGB")), storageGB:Number(form.get("storageGB")), storageType:"SSD",
      transferTB:transferValue ? Number(transferValue) : null, bandwidthMbps:null,
      includedIpv4:Number(form.get("includedIpv4") || 0), firstIpv4Fee:Number(form.get("firstIpv4Fee") || 0),
      maxAdditionalIpv4:null, ipv4Policy:"自定义数据，请自行核验", architecture:"未注明", virtualization:"未注明",
      priceType:"自定义", priceNote:"用户自行录入，尚未由系统核验。", sourceUrl:String(form.get("sourceUrl") || "").trim(),
      sourceName:"自定义来源", checkedAt:new Date().toISOString().slice(0,10)
    };
    plans.push(custom);
    savePlans();
    renderAll();
    event.currentTarget.reset();
    $("#formMessage").textContent = "已添加 " + provider + " · " + planName;
  });
  $("#mobileMenu").addEventListener("click", () => $(".main-nav").classList.toggle("open"));
  $$(".main-nav a").forEach((link) => link.addEventListener("click", () => $(".main-nav").classList.remove("open")));
  document.addEventListener("keydown", (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") { event.preventDefault(); $("#searchInput").focus(); }
    if (event.key === "Escape" && !$("#manageModal").hidden) closeModal();
  });
}

document.addEventListener("DOMContentLoaded", async () => {
  await loadPlans();
  calculatorRows = [{planId:plans.find((p) => p.id === "racknerd-2g")?.id || plans[0]?.id,qty:10,ips:1,extraFee:""}];
  renderCalculator();
  bindEvents();
});