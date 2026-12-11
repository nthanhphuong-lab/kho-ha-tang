let STATE = {
  devices: [],
  movements: [],
  loans: [],
  documents: [],
  purchaseBatches: [],
  categories: [],
  categoryUnits: {},
  locations: [],
  usageLocations: [],
  currentUser: null
};

let selectedCodes = new Set();
let html5QrCode = null;

// Gán dữ liệu an toàn cho thẻ input và select
function setElementValueSafe(id, val, isSelect = false) {
  const el = document.getElementById(id);
  if (!el) return;
  if (isSelect && el.tagName === "SELECT") {
    if (val && !Array.from(el.options).some(o => o.value === val)) {
      el.add(new Option(val, val, true, true));
    }
    el.value = val || (el.options[0] ? el.options[0].value : "");
  } else {
    el.value = val || "";
  }
}

// Bật Modal chắc chắn hiển thị (vượt qua mọi xung đột CSS)
function showModalById(id) {
  const m = document.getElementById(id);
  if (!m) return;
  m.classList.remove("hidden");
  m.classList.add("active");
  m.style.setProperty("display", "flex", "important");
}

// Đóng Modal an toàn
function closeModal(id) {
  const m = document.getElementById(id);
  if (!m) return;
  m.classList.add("hidden");
  m.classList.remove("active");
  m.style.setProperty("display", "none", "important");
}

// BỘ ĐIỀU PHỐI SỰ KIỆN CLICK TOÀN CỤC (LOẠI BỎ 100% LỖI CÚ PHÁP CHUỖI)
document.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-act]");
  if (!btn) return;

  const act = btn.getAttribute("data-act");
  const val = btn.getAttribute("data-val") || "";

  if (act === "loan-return") { returnLoan(val);
  } else if (act === "loan-delete") { deleteLoan(val);
  } else if (act === "loan-close-form") { document.getElementById("loanFormPanel")?.classList.add("hidden");
  } else if (act === "loan-create-submit") { createLoan();
  } else if (act === "entity-inventory") {
    openEntityInventory(btn.getAttribute("data-type") || "", val);
  } else if (act === "entity-inventory-export") {
    exportEntityInventory();
  } else if (act === "entity-inventory-close") {
    closeEntityInventory();
  } else if (act === "device-history") {
    openDeviceHistory(val);
  } else if (act === "device-history-close") {
    const panel = document.getElementById("deviceHistoryPanel");
    if (panel) { panel.classList.add("hidden"); panel.innerHTML = ""; }
  } else if (act === "edit-dev") {
    openDeviceModal(val);
  } else if (act === "quick-mov") {
    openMovementModal(val);
  } else if (act === "del-dev") {
    deleteDeviceByCode(val);
  } else if (act === "rename-loc") {
    renameLocation(val);
  } else if (act === "del-loc") {
    deleteLocation(val);
  } else if (act === "rename-cat") {
    renameCategory(val);
  } else if (act === "del-cat") {
    deleteCategory(val);
  } else if (act === "unit-cat") {
    editCategoryUnit(val);
  } else if (act === "dashboard-location") {
    openDashboardLocation(val);
  } else if (act === "dashboard-usage-location") {
    openDashboardUsageLocation(val);
  } else if (act === "dashboard-usage-close") {
    const detail = document.getElementById("dashboardUsageDetail");
    if (detail) { detail.classList.add("hidden"); detail.innerHTML = ""; }
  } else if (act === "edit-usage-loc") {
    openUsageLocationModal(val);
  } else if (act === "del-usage-loc") {
    deleteUsageLocation(val);
  } else if (act === "view-movement") {
    viewMovement(val);
  } else if (act === "edit-movement") {
    editMovement(val);
  } else if (act === "print-loan-handover") {
    printLoanHandover(val);
  } else if (act === "document-from-movement") {
    openTransactionDocumentForm(btn.getAttribute("data-source") === "loan" ? "loan" : "movement", val);
  } else if (act === "document-from-loan-return") {
    createLoanReturnDocument(val);
  } else if (act === "document-save") {
    saveTransactionDocument();
  } else if (act === "document-print") {
    printTransactionDocument(val);
  } else if (act === "document-edit") {
    editTransactionDocument(val);
  } else if (act === "document-delete") {
    deleteTransactionDocument(val);
  } else if (act === "view-loan") {
    viewLoan(val);
  } else if (act === "edit-loan") {
    editLoan(val);
  } else if (act === "cancel-movement") {
    cancelMovement(val);
  } else if (act === "delete-movement") {
    deleteMovementHistory(val);
  } else if (act === "dashboard-location-close") {
    const detail = document.getElementById("dashboardLocationDetail");
    if (detail) { detail.classList.add("hidden"); detail.innerHTML = ""; }
  }
});

// LẮNG NGHE SỰ KIỆN CHỌN CHECKBOX THIẾT BỊ
document.addEventListener("input", (e) => {
  if (e.target && e.target.id === "entityInventorySearch") renderEntityInventoryRows();
  if (e.target && e.target.id === "stocktakeSearch") renderStocktake();
  if (e.target && e.target.matches("[data-stocktake-code]")) {
    const code=e.target.getAttribute("data-stocktake-code");
    if (e.target.hasAttribute("data-stocktake-qty")) setStocktakeCount(code, e.target.value, false);
    if (e.target.hasAttribute("data-stocktake-note")) setStocktakeNote(code, e.target.value, false);
    updateStocktakeSummary();
  }
});
document.addEventListener("change", (e) => { if (e.target && e.target.matches("[data-stocktake-qty]")) renderStocktake(); });

document.addEventListener("change", (e) => {
  const chk = e.target.closest("input.dev-check");
  if (chk) toggleSelectDevice(chk.value, chk.checked);
  const bulkChk = e.target.closest("input.bulk-pick-check");
  if (bulkChk) {
    if (bulkChk.checked) selectedCodes.add(bulkChk.value); else selectedCodes.delete(bulkChk.value);
    updateBulkPickerCount(); updateFloatingBar();
  }
});

// Sidebar: trạng thái chỉ lưu trên trình duyệt đang sử dụng.
function applySidebarState(collapsed) {
  const app = document.getElementById("app");
  const btn = document.getElementById("sidebarToggle");
  if (!app || !btn) return;
  app.classList.toggle("sidebar-collapsed", !!collapsed);
  const isMobile = window.matchMedia("(max-width: 900px)").matches;
  btn.setAttribute("aria-expanded", String(!collapsed));
  btn.setAttribute("aria-label", collapsed ? "Mở rộng menu" : "Thu gọn menu");
  btn.setAttribute("title", collapsed ? "Mở rộng menu" : "Thu gọn menu");
  const label = btn.querySelector(".toggle-label");
  const glyph = btn.querySelector(".toggle-glyph");
  if (label) label.textContent = isMobile ? (collapsed ? "Mở menu" : "Đóng menu") : (collapsed ? "Mở rộng" : "Thu gọn");
  if (glyph) glyph.textContent = isMobile ? (collapsed ? "☰" : "×") : (collapsed ? "›" : "‹");
}

function toggleSidebar() {
  const app = document.getElementById("app");
  if (!app) return;
  const collapsed = !app.classList.contains("sidebar-collapsed");
  applySidebarState(collapsed);
  try { localStorage.setItem("kho_sidebar_collapsed", collapsed ? "1" : "0"); } catch (_) {}
}

function initSidebar() {
  let collapsed = window.matchMedia("(max-width: 900px)").matches;
  try {
    const saved = localStorage.getItem("kho_sidebar_collapsed");
    if (saved === "1") collapsed = true;
    else if (saved === "0") collapsed = false;
  } catch (_) {}
  applySidebarState(collapsed);
  window.addEventListener("resize", () => {
    const app = document.getElementById("app");
    if (app) applySidebarState(app.classList.contains("sidebar-collapsed"));
  });
}

document.addEventListener("DOMContentLoaded", () => {
  if (!window.history.state || !window.history.state.khoView) {
    window.history.replaceState({ khoView: "dashboard", khoViewIndex: 0 }, "", `${window.location.pathname}${window.location.search}#dashboard`);
  }
  window.__khoViewMaxIndex = Number.isInteger(window.history.state?.khoViewIndex) ? window.history.state.khoViewIndex : 0;
  window.addEventListener("popstate", event => {
    const viewId = event.state?.khoView;
    if (viewId && document.getElementById(viewId)) {
      showView(viewId, { history: false });
      updateViewHistoryButtons();
    }
  });
  initSidebar();
  const token = localStorage.getItem("kho_token");
  const cachedUser = localStorage.getItem("kho_user");

  if (token && cachedUser) {
    try {
      STATE.currentUser = JSON.parse(cachedUser);
      showApp();
      loadState();
    } catch (e) {
      handleLogout();
    }
  } else {
    document.getElementById("login")?.classList.remove("hidden");
    document.getElementById("app")?.classList.add("hidden");
  }
});

const VIEW_TITLES = {
  dashboard: "Tổng quan",
  devices: "Danh sách tài sản & vật tư",
  locations: "Kho lưu trữ",
  usageLocations: "Nơi sử dụng",
  categories: "Danh mục thiết bị",
  movements: "Lịch sử điều chuyển & sự cố",
  documents: "Biên bản giao dịch",
  disposition: "Theo dõi hỏng / sửa chữa / thanh lý",
  loans: "Cho mượn – Trả thiết bị",
  reports: "Báo cáo & Nhập Excel",
  users: "Quản trị người dùng",
  guide: "Hướng dẫn nghiệp vụ"
};

function navigateViewHistory(direction) {
  if (direction < 0) window.history.back();
  else window.history.forward();
}

function updateViewHistoryButtons() {
  const back = document.getElementById("viewBackBtn");
  const forward = document.getElementById("viewForwardBtn");
  const state = window.history.state || {};
  if (back) back.disabled = !(Number.isInteger(state.khoViewIndex) && state.khoViewIndex > 0);
  if (forward) forward.disabled = !(Number.isInteger(state.khoViewIndex) && state.khoViewIndex < (window.__khoViewMaxIndex || state.khoViewIndex));
}

function showOverviewTab(tab = "inventory") {
  const tabs = { inventory: ["overviewInventoryPanel","overviewInventoryTab"], loans: ["overviewLoansPanel","overviewLoansTab"], categoryStats: ["overviewCategoryStatsPanel","overviewCategoryTab"], purchaseBatchStats: ["overviewPurchaseBatchStatsPanel","overviewPurchaseBatchTab"] };
  Object.entries(tabs).forEach(([key, ids]) => {
    const panel=document.getElementById(ids[0]), button=document.getElementById(ids[1]);
    panel?.classList.toggle("hidden", key!==tab); button?.classList.toggle("active",key===tab); button?.setAttribute("aria-selected",String(key===tab));
  });
  if (tab === "loans") renderLoans();
  if (tab === "categoryStats") renderCategoryDashboard();
  if (tab === "purchaseBatchStats") renderPurchaseBatchDashboard();
}

function showView(viewId, options = {}) {
  if (viewId === "loans") {
    showView("dashboard", options);
    showOverviewTab("loans");
    return;
  }
  if (!document.getElementById(viewId)) return;
  if (options.history !== false) {
    const currentState = window.history.state || {};
    let index = Number.isInteger(currentState.khoViewIndex) ? currentState.khoViewIndex + 1 : 1;
    window.__khoViewMaxIndex = index;
    window.history.pushState({ khoView: viewId, khoViewIndex: index }, "", `#${viewId}`);
  }
  document.querySelectorAll(".view").forEach(v => {
    v.classList.add("hidden");
    v.style.display = "none";
  });
  document.querySelectorAll(".nav-btn").forEach(b => b.classList.remove("active"));

  const target = document.getElementById(viewId);
  if (target) {
    target.classList.remove("hidden");
    target.style.display = "block";
  }

  const btn = Array.from(document.querySelectorAll(".nav-btn")).find(b => b.getAttribute("onclick")?.includes(viewId));
  if (btn) btn.classList.add("active");

  const title = VIEW_TITLES[viewId] || "Kho";
  const titleEl = document.getElementById("pageTitle");
  const labelEl = document.getElementById("currentViewLabel");
  if (titleEl) titleEl.innerText = title;
  if (labelEl) labelEl.innerText = title;
  updateViewHistoryButtons();

  if (viewId === "dashboard") showOverviewTab("inventory");
  if (viewId === "users") loadUsers();
  if (viewId === "categories") renderCategories();
  if (viewId === "locations") renderLocations();
  if (viewId === "usageLocations") renderUsageLocations();
  if (viewId === "reports") renderCustodyReport();
  if (viewId === "loans") renderLoans();
}

async function handleLogin(e) {
  e.preventDefault();
  const username = document.getElementById("username").value.trim();
  const password = document.getElementById("password").value;
  const errBox = document.getElementById("loginError");
  errBox.classList.add("hidden");

  try {
    const res = await fetch(`${API_BASE_URL}/api/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password })
    });

    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Đăng nhập thất bại");

    localStorage.setItem("kho_token", data.token);
    localStorage.setItem("kho_user", JSON.stringify(data.user));
    STATE.currentUser = data.user;

    showApp();
    loadState();
  } catch (err) {
    errBox.innerText = err.message;
    errBox.classList.remove("hidden");
  }
}

function showApp() {
  document.getElementById("login")?.classList.add("hidden");
  document.getElementById("app")?.classList.remove("hidden");
  const nameEl = document.getElementById("currentUserName");
  if (nameEl) nameEl.innerText = STATE.currentUser.displayName || STATE.currentUser.username;
  const badgeEl = document.getElementById("userRoleBadge");
  if (badgeEl) badgeEl.innerText = STATE.currentUser.role === "admin" ? "Quản trị viên" : "Người xem (Viewer)";

  const isAdmin = STATE.currentUser.role === "admin";
  document.querySelectorAll(".admin-only").forEach(el => {
    el.style.display = isAdmin ? "" : "none";
  });
}

function handleLogout() {
  localStorage.removeItem("kho_token");
  localStorage.removeItem("kho_user");
  location.reload();
}

async function loadState() {
  const token = localStorage.getItem("kho_token");
  const statusEl = document.getElementById("syncStatus");
  if (statusEl) statusEl.innerText = "Đang tải...";

  try {
    const res = await fetch(`${API_BASE_URL}/api/state`, {
      headers: { Authorization: "Bearer " + token }
    });

    if (res.status === 401) return handleLogout();
    const data = await res.json();

    STATE.devices = data.devices || [];
    STATE.movements = data.movements || [];
    STATE.loans = Array.isArray(data.loans) ? data.loans : [];
    STATE.documents = Array.isArray(data.documents) ? data.documents : [];
    STATE.purchaseBatches = Array.isArray(data.purchaseBatches) ? data.purchaseBatches : [];
    STATE.categories = data.categories || [];
    STATE.categoryUnits = data.categoryUnits || {};
    STATE.locations = data.locations || [
      "Kho kỹ thuật - Tầng 1",
      "Kho thiết bị dự phòng",
      "Kho thanh lý / Chờ xử lý",
      "Tủ Rack Server - Trung tâm dữ liệu"
    ];
    STATE.usageLocations = Array.isArray(data.usageLocations) ? data.usageLocations.map(l => typeof l === "string" ? { id: l, name: l, department: "", manager: "", address: "" } : l) : [];
    // Giữ hiển thị các địa điểm của tài sản cũ đang sử dụng để không làm mất khả năng thu hồi; admin có thể chuẩn hóa vào danh mục.
    const knownUsageNames = new Set(STATE.usageLocations.map(l => String(l.name || l).trim().toLowerCase()));
    for (const d of STATE.devices) {
      const oldPlace = d.status === "Đang sử dụng" ? String(d.usageLocation || d.location || "").trim() : "";
      if (oldPlace && !knownUsageNames.has(oldPlace.toLowerCase())) {
        STATE.usageLocations.push({ id: "", name: oldPlace, department: "", manager: "", address: "", legacy: true });
        knownUsageNames.add(oldPlace.toLowerCase());
      }
      if (d.trackingMode === "quantity") for (const oldPlaceQty of Object.keys(d.usageByLocation || {})) {
        if (Number(d.usageByLocation[oldPlaceQty] || 0) > 0 && !knownUsageNames.has(oldPlaceQty.toLowerCase())) {
          STATE.usageLocations.push({ id: "", name: oldPlaceQty, department: "", manager: "", address: "", legacy: true });
          knownUsageNames.add(oldPlaceQty.toLowerCase());
        }
      }
    }

    renderDashboard();
    populateSelects();
    renderDevices();
    renderMovements();
    renderLoans();
    renderTransactionDocuments();
    populateCategoryDashboardSelect();
    renderCategoryDashboard();
    renderDisposition();
    renderCategories();
    renderLocations();
    renderUsageLocations();
    renderCustodyReport();
  renderStocktake();

    if (statusEl) statusEl.innerText = "Đã đồng bộ";
  } catch (err) {
    if (statusEl) statusEl.innerText = "Lỗi kết nối";
  }
}

function sumQtyMap(map) { return Object.values(map || {}).reduce((sum, n) => sum + (Number(n) || 0), 0); }
function deviceStockQuantity(d) { return d.trackingMode === "quantity" ? sumQtyMap(d.stockByLocation) : (d.status === "Trong kho" ? 1 : 0); }
function deviceUsageQuantity(d) { return d.trackingMode === "quantity" ? sumQtyMap(d.usageByLocation) : (d.status === "Đang sử dụng" ? 1 : 0); }
function deviceDamagedQuantity(d) { return d.trackingMode === "quantity" ? sumQtyMap(d.damagedByLocation) + sumQtyMap(d.usageDamagedByLocation) + sumQtyMap(d.repairByLocation) + sumQtyMap(d.usageRepairByLocation) : (/Hỏng|Bảo hành|Đang sửa chữa/i.test(d.status || "") ? 1 : 0); }

// Phân trang dùng chung: mặc định 10 dòng, cho phép 10/25/50 dòng mỗi trang.
const TABLE_PAGE_SIZE = 10;
const tablePageState = Object.create(null);

function applyTablePagination(tbodyId, key, defaultPageSize = TABLE_PAGE_SIZE) {
  const tbody = document.getElementById(tbodyId);
  const table = tbody?.closest("table");
  if (!tbody || !table) return;
  const rows = Array.from(tbody.querySelectorAll("tr"));
  const dataRows = rows.filter(row => !row.querySelector(".empty-state") && !row.querySelector("[data-empty-row]") && !row.querySelector("td[colspan]"));
  const host = table.closest(".table-card") || table.parentElement;
  if (!host) return;
  let pager = host.querySelector(`.table-pagination[data-page-key="${key}"]`);
  if (!pager) {
    pager = document.createElement("div");
    pager.className = "table-pagination";
    pager.dataset.pageKey = key;
    host.appendChild(pager);
  }
  if (!tablePageState[key]) tablePageState[key] = { page: 1, size: defaultPageSize };
  const state = tablePageState[key];
  const size = Math.max(1, Number(state.size) || defaultPageSize);
  const total = dataRows.length;
  const pages = Math.max(1, Math.ceil(total / size));
  state.page = Math.min(Math.max(1, Number(state.page) || 1), pages);

  if (total <= size) {
    dataRows.forEach(row => row.style.display = "");
    rows.filter(row => !dataRows.includes(row)).forEach(row => row.style.display = "");
    pager.innerHTML = `<span class="pagination-summary">${total ? `Hiển thị ${total} dòng` : "Không có dữ liệu"}</span>`;
    pager.classList.toggle("pagination-empty", total === 0);
    return;
  }
  const start = (state.page - 1) * size;
  const end = Math.min(start + size, total);
  dataRows.forEach((row, index) => row.style.display = index >= start && index < end ? "" : "none");
  rows.filter(row => !dataRows.includes(row)).forEach(row => row.style.display = "");
  pager.classList.remove("pagination-empty");
  pager.innerHTML = `
    <span class="pagination-summary">Dòng ${start + 1}–${end} / ${total}</span>
    <label class="pagination-size">Mỗi trang
      <select aria-label="Số dòng mỗi trang" data-page-size="${key}">
        ${[10,25,50].map(n => `<option value="${n}" ${size === n ? "selected" : ""}>${n}</option>`).join("")}
      </select>
    </label>
    <div class="pagination-buttons">
      <button type="button" class="secondary" data-page-action="first" data-page-key="${key}" ${state.page <= 1 ? "disabled" : ""} aria-label="Trang đầu">«</button>
      <button type="button" class="secondary" data-page-action="prev" data-page-key="${key}" ${state.page <= 1 ? "disabled" : ""}>Trước</button>
      <span class="pagination-current">Trang ${state.page} / ${pages}</span>
      <button type="button" class="secondary" data-page-action="next" data-page-key="${key}" data-pages="${pages}" ${state.page >= pages ? "disabled" : ""}>Sau</button>
      <button type="button" class="secondary" data-page-action="last" data-page-key="${key}" data-pages="${pages}" ${state.page >= pages ? "disabled" : ""} aria-label="Trang cuối">»</button>
    </div>`;
  if (!pager.dataset.bound) {
    pager.dataset.bound = "1";
    pager.addEventListener("click", event => {
      const button = event.target.closest("[data-page-action]");
      if (!button || button.disabled) return;
      const k = button.dataset.pageKey, s = tablePageState[k];
      if (!s) return;
      const max = Number(button.dataset.pages) || Math.max(1, Math.ceil((document.getElementById(tbodyId)?.querySelectorAll("tr")?.length || 0) / s.size));
      if (button.dataset.pageAction === "first") s.page = 1;
      if (button.dataset.pageAction === "prev") s.page = Math.max(1, s.page - 1);
      if (button.dataset.pageAction === "next") s.page = Math.min(max, s.page + 1);
      if (button.dataset.pageAction === "last") s.page = max;
      applyTablePagination(tbodyId, k, defaultPageSize);
    });
    pager.addEventListener("change", event => {
      const select = event.target.closest("[data-page-size]");
      if (!select) return;
      const k = select.dataset.pageSize;
      if (!tablePageState[k]) tablePageState[k] = { page: 1, size: defaultPageSize };
      tablePageState[k].size = Number(select.value) || defaultPageSize;
      tablePageState[k].page = 1;
      applyTablePagination(tbodyId, k, defaultPageSize);
    });
  }
}


function renderDashboardAlerts() {
  const grid = document.getElementById("dashboardAlertsGrid");
  if (!grid) return;
  const low = STATE.devices.filter(d => d.trackingMode === "quantity" && deviceStockQuantity(d) > 0 && deviceStockQuantity(d) <= 2);
  const noGood = STATE.devices.filter(d => d.trackingMode === "quantity" && deviceStockQuantity(d) <= 0 &&
    (deviceUsageQuantity(d) + deviceDamagedQuantity(d) + sumQtyMap(d.repairByLocation) + sumQtyMap(d.usageRepairByLocation) > 0));
  const damaged = STATE.devices.filter(d => d.trackingMode === "quantity"
    ? sumQtyMap(d.damagedByLocation) + sumQtyMap(d.usageDamagedByLocation) > 0
    : /hỏng|bảo hành/i.test(d.status || ""));
  const repair = STATE.devices.filter(d => d.trackingMode === "quantity"
    ? sumQtyMap(d.repairByLocation) + sumQtyMap(d.usageRepairByLocation) > 0
    : /đang sửa chữa/i.test(d.status || ""));
  const cards = [
    {key:"low", icon:"📉", title:"Vật tư sắp hết", detail:"Tồn tốt từ 1–2 đơn vị", count:low.length, tone:"warning"},
    {key:"empty", icon:"📦", title:"Hết tồn tốt", detail:"Không còn hàng tốt để cấp phát", count:noGood.length, tone:"danger"},
    {key:"damaged", icon:"⚠️", title:"Hỏng / bảo hành", detail:"Cần xử lý hoặc theo dõi", count:damaged.length, tone:"danger"},
    {key:"repair", icon:"🛠️", title:"Đang sửa chữa", detail:"Đang sửa hoặc chờ bảo hành", count:repair.length, tone:"info"}
  ];
  grid.innerHTML = cards.map(c => `<button type="button" class="dashboard-alert-card alert-${c.tone}" data-dashboard-alert="${c.key}">
    <span class="dashboard-alert-icon" aria-hidden="true">${c.icon}</span>
    <span class="dashboard-alert-copy"><strong>${c.title}</strong><small>${c.detail}</small></span>
    <span class="dashboard-alert-count">${Number(c.count).toLocaleString("vi-VN")}</span>
  </button>`).join("");
}

function openDashboardAlert(kind) {
  if (kind === "low" || kind === "empty") {
    showView("devices");
    const status = document.getElementById("filterDeviceStatus");
    if (status) status.value = kind === "low" ? "lowStock" : "noGoodStock";
    ["deviceSearch","filterCategory","filterLocation"].forEach(id => { const el=document.getElementById(id); if(el) el.value=""; });
    renderDevices();
    return;
  }
  showView("disposition");
  const type = document.getElementById("dispositionTypeFilter");
  if (type) type.value = kind === "damaged" ? "Hỏng / Bảo hành" : "Đang sửa chữa";
  ["dispositionSearch","dispositionLocationFilter"].forEach(id => { const el=document.getElementById(id); if(el) el.value=""; });
  renderDisposition();
}

function renderDashboard() {
  const total = document.getElementById("statTotalDevices");
  const qtyOf = d => Number.isFinite(Number(d.quantity)) && d.quantity !== "" ? Number(d.quantity) : 1;
  if (total) total.innerText = STATE.devices.reduce((sum, d) => sum + (d.status === "Thanh lý" ? 0 : qtyOf(d)), 0).toLocaleString("vi-VN");
  const inStock = document.getElementById("statInStock");
  if (inStock) inStock.innerText = STATE.devices.reduce((sum, d) => sum + deviceStockQuantity(d), 0).toLocaleString("vi-VN");
  const inUse = document.getElementById("statInUse");
  if (inUse) inUse.innerText = STATE.devices.reduce((sum, d) => sum + deviceUsageQuantity(d), 0).toLocaleString("vi-VN");
  const faulty = document.getElementById("statFaulty");
  if (faulty) faulty.innerText = STATE.devices.reduce((sum, d) => sum + deviceDamagedQuantity(d), 0).toLocaleString("vi-VN");
  // Số lượng đang mượn là số còn phải trả của các phiếu mượn chưa đóng.
  const loaned = document.getElementById("statLoaned");
  if (loaned) {
    const activeLoanQty = (STATE.loans || []).reduce((sum, loan) => {
      const remaining = Math.max(0, Number(loan.quantity || 0) - Number(loan.returnedQuantity || 0));
      const closed = ["Đã trả", "Đã hoàn tất", "Đã hủy", "Đã xóa"].includes(String(loan.status || "").trim());
      return sum + (closed ? 0 : remaining);
    }, 0);
    loaned.innerText = activeLoanQty.toLocaleString("vi-VN");
  }
  renderDashboardLocations();
  renderDashboardUsageLocations();
  renderDashboardAlerts();
  renderDashboardRecentMovements();
}

function renderDashboardRecentMovements() {
  const body = document.getElementById("dashboardRecentMovements");
  if (!body) return;
  const rows = (STATE.movements || []).slice(0, 3);
  body.innerHTML = rows.map(m => {
    const cancelled = Boolean(m.cancelled || m.cancelledAt);
    const from = m.fromLocation || m.fromUsageLocation || "—";
    const to = m.toLocation || m.usageLocation || "—";
    return `<tr>
      <td>${m.createdAt ? escapeHtml(new Date(m.createdAt).toLocaleString("vi-VN")) : "—"}</td>
      <td><strong>${escapeHtml(m.deviceCode || "—")}</strong></td>
      <td>${escapeHtml(m.type || "Giao dịch")}</td>
      <td>${escapeHtml(from)} <span class="muted">→</span> ${escapeHtml(to)}</td>
      <td>${escapeHtml(m.createdBy || "—")}</td>
      <td><span class="badge ${cancelled ? "badge-danger" : "badge-primary"}">${cancelled ? "Đã hủy" : "Hoàn tất"}</span></td>
    </tr>`;
  }).join("") || `<tr><td colspan="6" class="muted empty-state">Chưa có giao dịch nào. Khi tạo phiếu nhập, xuất hoặc sự cố, lịch sử sẽ hiển thị tại đây.</td></tr>`;
}

function getDeviceQuantityAtLocation(device, location) {
  const qty = Number(device.quantity);
  if (device.trackingMode === "quantity") {
    return Math.max(0, Number((device.stockByLocation || {})[location] || 0) + Number((device.damagedByLocation || {})[location] || 0) + Number((device.usageByLocation || {})[location] || 0) + Number((device.usageDamagedByLocation || {})[location] || 0) + Number((device.usageRepairByLocation || {})[location] || 0) + Number((device.disposedByLocation || {})[location] || 0));
  }
  const same = String(device.location || "").trim().toLowerCase() === String(location || "").trim().toLowerCase();
  return same ? (Number.isFinite(qty) && qty > 0 ? qty : 1) : 0;
}

function getWarehouseQuantityAtLocation(device, location) {
  if (device.trackingMode === "quantity") return Math.max(0, Number((device.stockByLocation || {})[location] || 0) + Number((device.damagedByLocation || {})[location] || 0) + Number((device.repairByLocation || {})[location] || 0) + Number((device.disposedByLocation || {})[location] || 0));
  if (device.status === "Đang sử dụng") return 0;
  return String(device.location || "").trim().toLowerCase() === String(location || "").trim().toLowerCase() ? 1 : 0;
}
function displayDeviceStatus(d) {
  if (d.trackingMode !== "quantity") return d.status || "Chưa xác định";
  const stock = sumQtyMap(d.stockByLocation), use = sumQtyMap(d.usageByLocation), damaged = sumQtyMap(d.damagedByLocation) + sumQtyMap(d.usageDamagedByLocation), repair = sumQtyMap(d.repairByLocation) + sumQtyMap(d.usageRepairByLocation);
  const labels = [];
  if (stock > 0) labels.push(`Tốt trong kho: ${stock.toLocaleString("vi-VN")}`);
  if (use > 0) labels.push(`Đang sử dụng: ${use.toLocaleString("vi-VN")}`);
  if (damaged > 0) labels.push(`Hỏng/chờ xử lý: ${damaged.toLocaleString("vi-VN")}`);
  if (repair > 0) labels.push(`Đang sửa: ${repair.toLocaleString("vi-VN")}`);
  const disposed = sumQtyMap(d.disposedByLocation); if (disposed > 0) labels.push(`Thanh lý: ${disposed.toLocaleString("vi-VN")}`);
  return labels.join(" / ") || "Hết tồn";
}

function renderDashboardLocations() {
  const container = document.getElementById("dashboardLocations");
  if (!container) return;
  const usageNames = (STATE.usageLocations || []).map(l => l.name || l);
  const locations = [...new Set([...(STATE.locations || []).filter(loc => !usageNames.includes(loc) || STATE.devices.some(d => getWarehouseQuantityAtLocation(d, loc) > 0)), ...STATE.devices.map(d => d.location).filter(loc => loc && !usageNames.includes(loc))])];
  if (!locations.length) {
    container.innerHTML = '<div class="muted">Chưa có vị trí/kho. Hãy thêm vị trí trong mục Danh bạ Vị trí & Kho.</div>';
    return;
  }
  container.style.gridTemplateColumns = "repeat(auto-fit, minmax(210px, 1fr))";
  container.innerHTML = locations.map(loc => {
    const records = STATE.devices.filter(d => getWarehouseQuantityAtLocation(d, loc) > 0);
    const qty = records.reduce((sum, d) => sum + getWarehouseQuantityAtLocation(d, loc), 0);
    const damaged = records.reduce((sum, d) => sum + (d.trackingMode === "quantity" ? Number((d.damagedByLocation || {})[loc] || 0) + Number((d.repairByLocation || {})[loc] || 0) : (/Hỏng|Bảo hành|Đang sửa chữa|Thanh lý/i.test(d.status || "") ? getWarehouseQuantityAtLocation(d, loc) : 0)), 0);
    return `<button type="button" data-act="dashboard-location" data-val="${escapeAttr(loc)}" class="card" style="text-align:left; cursor:pointer; border:1px solid var(--border-color, #dbe2ea); padding:14px; background:var(--card-bg, #fff); color:inherit; min-height:120px;">
      <div style="font-size:22px; margin-bottom:8px;">📦</div>
      <div style="font-weight:700; line-height:1.35;">${escapeHtml(loc)}</div>
      <div style="font-size:22px; font-weight:800; margin-top:8px;">${qty.toLocaleString("vi-VN")}</div>
      <div class="muted" style="font-size:12px;">${records.length} mã tài sản/vật tư${damaged ? ` · ${damaged.toLocaleString("vi-VN")} hỏng/thanh lý` : ""}</div>
      <div style="font-size:12px; color:#2563eb; margin-top:8px;">Xem danh sách →</div>
    </button>`;
  }).join("");
}

function getDeviceUsageAtLocation(device, location) {
  if (device.trackingMode === "quantity") return Math.max(0, Number((device.usageByLocation || {})[location] || 0) + Number((device.usageDamagedByLocation || {})[location] || 0) + Number((device.usageRepairByLocation || {})[location] || 0));
  return device.status === "Đang sử dụng" && String(device.usageLocation || device.location || "").trim().toLowerCase() === String(location || "").trim().toLowerCase() ? 1 : 0;
}
function renderDashboardUsageLocations() {
  const container = document.getElementById("dashboardUsageLocations"); if (!container) return;
  const places = (STATE.usageLocations || []).map(l => l.name || l);
  if (!places.length) { container.innerHTML = '<div class="muted">Chưa có nơi sử dụng. Hãy khai báo cơ sở, tòa nhà, phòng hoặc công trình.</div>'; return; }
  container.style.gridTemplateColumns = "repeat(auto-fit, minmax(210px, 1fr))";
  container.innerHTML = places.map(loc => {
    const records = STATE.devices.filter(d => getDeviceUsageAtLocation(d, loc) > 0);
    const qty = records.reduce((sum, d) => sum + getDeviceUsageAtLocation(d, loc), 0);
    return `<button type="button" data-act="dashboard-usage-location" data-val="${escapeAttr(loc)}" class="card" style="text-align:left; cursor:pointer; border:1px solid var(--border-color, #dbe2ea); padding:14px; background:var(--card-bg, #fff); color:inherit; min-height:120px;"><div style="font-size:22px; margin-bottom:8px;">📍</div><div style="font-weight:700; line-height:1.35;">${escapeHtml(loc)}</div><div style="font-size:22px; font-weight:800; margin-top:8px;">${qty.toLocaleString("vi-VN")}</div><div class="muted" style="font-size:12px;">${records.length} mã tài sản/vật tư</div><div style="font-size:12px; color:#2563eb; margin-top:8px;">Xem danh sách →</div></button>`;
  }).join("");
}
function openDashboardUsageLocation(location) {
  const detail = document.getElementById("dashboardUsageDetail"); if (!detail) return;
  const records = STATE.devices.filter(d => getDeviceUsageAtLocation(d, location) > 0);
  const rows = records.map(d => `<tr><td><b>${escapeHtml(d.code || "-")}</b></td><td>${escapeHtml(d.name || d.code || "-")}</td><td>${escapeHtml(d.category || "-")}</td><td>${getDeviceUsageAtLocation(d, location).toLocaleString("vi-VN")} ${escapeHtml(d.unit || "cái")}</td><td>${escapeHtml(displayDeviceStatus(d))}</td></tr>`).join("");
  const total = records.reduce((sum,d) => sum + getDeviceUsageAtLocation(d, location), 0);
  detail.innerHTML = `<div style="display:flex; justify-content:space-between; align-items:start; gap:10px; flex-wrap:wrap;"><div><h3 style="margin:0 0 5px;">📍 ${escapeHtml(location)}</h3><div class="muted">${records.length} mã · tổng ${total.toLocaleString("vi-VN")}</div></div><div style="display:flex; gap:8px;"><button type="button" class="primary" onclick="showDevicesAtLocation('${escapeJs(location)}')">Mở danh sách đầy đủ</button><button type="button" class="secondary" data-act="dashboard-usage-close">Đóng</button></div></div>${records.length ? `<div style="overflow-x:auto; margin-top:12px;"><table class="table"><thead><tr><th>Mã</th><th>Tên</th><th>Danh mục</th><th>Số lượng tại nơi dùng</th><th>Tình trạng</th></tr></thead><tbody>${rows}</tbody></table></div>` : '<p class="muted">Chưa có tài sản/vật tư được ghi nhận tại đây.</p>'}`;
  detail.classList.remove("hidden"); detail.scrollIntoView({behavior:"smooth", block:"start"});
}

function openDashboardLocation(location) {
  const detail = document.getElementById("dashboardLocationDetail");
  if (!detail) return;
  const records = STATE.devices.filter(d => getWarehouseQuantityAtLocation(d, location) > 0);
  const rows = records.map(d => {
    const qty = getWarehouseQuantityAtLocation(d, location);
    return `<tr><td><b>${escapeHtml(d.code || "-")}</b></td><td>${escapeHtml(d.name || d.code || "-")}</td><td>${escapeHtml(d.category || "-")}</td><td>${qty.toLocaleString("vi-VN")} ${escapeHtml(d.unit || "cái")}</td><td>${escapeHtml(displayDeviceStatus(d))}</td></tr>`;
  }).join("");
  detail.innerHTML = `<div style="display:flex; justify-content:space-between; align-items:start; gap:10px; flex-wrap:wrap;"><div><h3 style="margin:0 0 5px;">📍 ${escapeHtml(location)}</h3><div class="muted">${records.length} mã tài sản/vật tư · tổng số lượng ${records.reduce((sum,d) => sum + getWarehouseQuantityAtLocation(d, location),0).toLocaleString("vi-VN")}</div></div><div style="display:flex; gap:8px;"><button type="button" class="primary" onclick="showDevicesAtLocation('${escapeJs(location)}')">Mở danh sách đầy đủ</button><button type="button" class="secondary" data-act="dashboard-location-close">Đóng</button></div></div>${records.length ? `<div style="overflow-x:auto; margin-top:12px;"><table class="table"><thead><tr><th>Mã</th><th>Tên tài sản/vật tư</th><th>Danh mục</th><th>Số lượng tại kho</th><th>Tình trạng</th></tr></thead><tbody>${rows}</tbody></table></div>` : '<p class="muted">Kho này hiện chưa có thiết bị/vật tư được ghi nhận.</p>'}`;
  detail.classList.remove("hidden");
  detail.scrollIntoView({behavior:"smooth", block:"start"});
}

function showDevicesAtLocation(location) {
  showView("devices");
  const filter = document.getElementById("filterLocation");
  if (filter) {
    if (![...filter.options].some(o => o.value === location)) filter.add(new Option(location, location));
    filter.value = location;
  }
  renderDevices();
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;", "'":"&#39;"}[ch]));
}
function escapeAttr(value) { return escapeHtml(value).replace(/`/g, "&#96;"); }
function escapeJs(value) { return String(value ?? "").replace(/\\/g, "\\\\").replace(/'/g, "\\'").replace(/[\r\n]/g, " "); }

// BỘ LỌC ĐA NĂNG
function deviceMatchesStatusFilter(d, filter) {
  const stock = deviceStockQuantity(d);
  const usage = deviceUsageQuantity(d);
  const damaged = d.trackingMode === "quantity"
    ? sumQtyMap(d.damagedByLocation) + sumQtyMap(d.usageDamagedByLocation)
    : (/hỏng|bảo hành/i.test(d.status || "") ? 1 : 0);
  const repair = d.trackingMode === "quantity"
    ? sumQtyMap(d.repairByLocation) + sumQtyMap(d.usageRepairByLocation)
    : (/đang sửa chữa/i.test(d.status || "") ? 1 : 0);
  const disposed = d.trackingMode === "quantity" ? sumQtyMap(d.disposedByLocation) : (/thanh lý/i.test(d.status || "") ? 1 : 0);
  if (!filter) return true;
  if (filter === "stock") return stock > 0;
  if (filter === "usage") return usage > 0;
  if (filter === "damaged") return damaged > 0;
  if (filter === "repair") return repair > 0;
  if (filter === "disposed") return disposed > 0;
  if (filter === "empty") return stock + usage + damaged + repair <= 0;
  if (filter === "lowStock") return d.trackingMode === "quantity" && stock > 0 && stock <= 2;
  if (filter === "noGoodStock") return d.trackingMode === "quantity" && stock <= 0 && (usage + damaged + repair > 0);
  return true;
}

function getFilteredDevices() {
  const q = (document.getElementById("deviceSearch")?.value || "").toLowerCase().trim();
  const cat = document.getElementById("filterCategory")?.value || "";
  const loc = document.getElementById("filterLocation")?.value || "";
  const status = document.getElementById("filterDeviceStatus")?.value || "";

  return STATE.devices.filter(d => {
    const searchable = [d.code, d.name, d.model, d.serial, d.category, d.location, d.usageLocation, d.status, d.notes,
      ...Object.keys(d.stockByLocation || {}), ...Object.keys(d.usageByLocation || {}),
      ...Object.keys(d.damagedByLocation || {}), ...Object.keys(d.repairByLocation || {}), ...Object.keys(d.disposedByLocation || {})]
      .map(v => String(v || "").toLowerCase());
    const matchQ = !q || searchable.some(v => v.includes(q));
    const matchCat = !cat || d.category === cat;
    const matchLoc = !loc || getDeviceQuantityAtLocation(d, loc) > 0;
    const matchStatus = deviceMatchesStatusFilter(d, status);
    return matchQ && matchCat && matchLoc && matchStatus;
  });
}
function resetFilters() {
  const q = document.getElementById("deviceSearch"); if (q) q.value = "";
  const cat = document.getElementById("filterCategory"); if (cat) cat.value = "";
  const loc = document.getElementById("filterLocation"); if (loc) loc.value = "";
  const status = document.getElementById("filterDeviceStatus"); if (status) status.value = "";
  renderDevices();
}

function renderDevices() {
  const filtered = getFilteredDevices();
  const tbody = document.getElementById("deviceTableBody");
  const countEl = document.getElementById("filterResultCount");
  const isAdmin = STATE.currentUser?.role === "admin";
  if (countEl) countEl.innerText = `Đang hiển thị ${filtered.length} / ${STATE.devices.length} mã tài sản/vật tư`;
  if (!tbody) return;

  tbody.innerHTML = filtered.map(d => {
    const isChecked = selectedCodes.has(d.code);
    const codeText = escapeHtml(d.code || "—");
    const codeAttr = escapeAttr(d.code || "");
    const unitText = escapeHtml(d.unit || "cái");
    let locationText = d.usageLocation || d.location || "—";
    let locationTitle = String(locationText || "—");
    if (d.trackingMode === "quantity") {
      const parts = [];
      const addMap = (map, prefix = "") => Object.entries(map || {}).filter(([, qty]) => Number(qty) > 0)
        .forEach(([loc, qty]) => parts.push(`${prefix}${loc}: ${Number(qty).toLocaleString("vi-VN")} ${d.unit || "cái"}`));
      addMap(d.stockByLocation);
      addMap(d.usageByLocation, "Đang dùng — ");
      addMap(d.damagedByLocation, "Hỏng — ");
      addMap(d.usageDamagedByLocation, "Hỏng tại nơi dùng — ");
      addMap(d.repairByLocation, "Đang sửa — ");
      addMap(d.usageRepairByLocation, "Đang sửa tại nơi dùng — ");
      addMap(d.disposedByLocation, "Thanh lý — ");
      locationTitle = parts.join("; ") || String(d.location || "—");
      const first = parts[0] || String(d.location || "—");
      locationText = parts.length > 1 ? `${first} <span class="location-more">+${parts.length - 1} vị trí/trạng thái</span>` : escapeHtml(first);
    } else {
      locationTitle = String(locationText || "—");
      locationText = `<span class="location-compact">${escapeHtml(locationTitle)}</span>`;
    }
    const locationTitleAttr = escapeAttr(locationTitle);
    const status = displayDeviceStatus(d);
    const statusClass = d.trackingMode === "quantity"
      ? (deviceStockQuantity(d) > 0 ? "badge-primary" : (deviceDamagedQuantity(d) > 0 ? "badge-danger" : "badge-secondary"))
      : (d.status === "Trong kho" ? "badge-primary" : (d.status === "Đang sử dụng" ? "badge-secondary" : "badge-danger"));
    return `
      <tr>
        <td>${isAdmin ? `<input type="checkbox" class="dev-check" value="${codeAttr}" ${isChecked ? "checked" : ""} aria-label="Chọn ${codeText}">` : ""}</td>
        <td><b>${codeText}</b></td>
        <td><div><b>${escapeHtml(d.name || d.code || "—")}</b></div>
          ${d.notes ? `<small class="muted device-note">${escapeHtml(d.notes)}</small>` : ""}
        </td>
        <td>${escapeHtml(d.model || "—")}</td>
        <td><code>${escapeHtml(d.serial || "—")}</code></td>
        <td>${escapeHtml(d.category || "—")}</td>
        <td class="device-location-cell"><b title="${locationTitleAttr}">${locationText}</b></td>
        <td><b>${d.trackingMode === "quantity" ? Number(d.quantity || 0).toLocaleString("vi-VN") : "1"} ${unitText}</b></td>
        <td><span class="badge ${statusClass}">${escapeHtml(status)}</span></td>
        <td class="device-actions">
          <button type="button" class="secondary" data-act="device-history" data-val="${codeAttr}">Lịch sử</button>
          ${isAdmin ? `<button type="button" data-act="quick-mov" data-val="${codeAttr}">Chuyển / Sự cố</button>
          <button type="button" data-act="edit-dev" data-val="${codeAttr}">Sửa</button>
          <button type="button" class="danger-text" data-act="del-dev" data-val="${codeAttr}">Xóa</button>` : ""}
        </td>
      </tr>`;
  }).join("") || `<tr><td colspan="10" class="muted empty-state">Không tìm thấy tài sản/vật tư phù hợp. Hãy thử bỏ bớt bộ lọc hoặc tìm theo mã quản lý.</td></tr>`;
  applyTablePagination("deviceTableBody", "devices");
  updateFloatingBar();
}
function toggleSelectDevice(code, isChecked) {
  if (isChecked) selectedCodes.add(code);
  else selectedCodes.delete(code);
  updateFloatingBar();
}

function toggleSelectAllFiltered(masterCheckbox) {
  const filtered = getFilteredDevices();
  filtered.forEach(d => {
    if (masterCheckbox.checked) selectedCodes.add(d.code);
    else selectedCodes.delete(d.code);
  });
  renderDevices();
}

function clearSelected() {
  selectedCodes.clear();
  const master = document.getElementById("selectAllCheckbox");
  if (master) master.checked = false;
  renderDevices();
}

function updateFloatingBar() {
  const bar = document.getElementById("floatingBar");
  const countEl = document.getElementById("selectedCount");
  if (!bar) return;

  if (selectedCodes.size > 0 && STATE.currentUser?.role === "admin") {
    if (countEl) countEl.innerText = selectedCodes.size;
    bar.classList.remove("hidden");
    bar.style.setProperty("display", "flex", "important");
  } else {
    bar.classList.add("hidden");
    bar.style.setProperty("display", "none", "important");
  }
}

// ----------------------------------------------------
// THAO TÁC THIẾT BỊ
// ----------------------------------------------------
function categoryPrefix(category) {
  const name = String(category || "TS").trim();
  const known = [
    [/cáp|cap/i, "CAP"], [/dây nhảy|patchcord/i, "DNQ"], [/odf/i, "ODF"],
    [/switch|thiết bị mạng/i, "SW"], [/router/i, "RTR"], [/firewall/i, "FW"],
    [/camera/i, "CAM"], [/máy tính|laptop|computer/i, "MT"], [/máy in|printer/i, "MPR"],
    [/ups|lưu điện/i, "UPS"], [/server|máy chủ/i, "SRV"], [/hộp phối quang/i, "HPQ"],
    [/vật tư/i, "VT"]
  ];
  const hit = known.find(([re]) => re.test(name));
  if (hit) return hit[1];
  const words = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").toUpperCase().match(/[A-Z0-9]+/g) || ["TS"];
  return words.length > 1 ? words.slice(0, 3).map(w => w[0]).join("") : words[0].slice(0, 4);
}

function suggestDeviceCode(force = false) {
  const codeEl = document.getElementById("devCode");
  const category = document.getElementById("devCategory")?.value || "";
  if (!codeEl || codeEl.readOnly) return;
  if (!force && codeEl.value.trim() && codeEl.dataset.manual === "true") return;
  const prefix = categoryPrefix(category);
  const re = new RegExp("^" + prefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "-(\\d+)$", "i");
  let max = 0;
  STATE.devices.forEach(d => {
    const m = String(d.code || "").match(re);
    if (m) max = Math.max(max, Number(m[1]));
  });
  let next = max + 1;
  let candidate = `${prefix}-${String(next).padStart(4, "0")}`;
  while (STATE.devices.some(d => String(d.code).toLowerCase() === candidate.toLowerCase())) {
    next++;
    candidate = `${prefix}-${String(next).padStart(4, "0")}`;
  }
  codeEl.value = candidate;
  codeEl.dataset.manual = force ? "false" : "auto";
}

function markDeviceCodeManual() {
  const el = document.getElementById("devCode");
  if (el && !el.readOnly) el.dataset.manual = "true";
}

function defaultUnitForCategory(category) {
  const cat = String(category || "").toLowerCase();
  if (/cáp|cap|dây điện|dây mạng|dây quang|dây dẫn/i.test(cat)) return "mét";
  if (/dây nhảy|patch.?cord|jumper/i.test(cat)) return "sợi";
  if (/odf|switch|router|firewall|camera|máy tính|laptop|máy in|ups|lưu điện|server|máy chủ|hộp phối quang|thiết bị|đầu nối|connector|adapter|vật tư/i.test(cat)) return "cái";
  return "cái";
}

function unitForCategory(category) {
  const key = String(category || "").trim();
  return String(STATE.categoryUnits?.[key] || defaultUnitForCategory(key));
}

function handleDeviceCategoryChange() {
  const codeEl = document.getElementById("devCode");
  if (codeEl && (!codeEl.value.trim() || codeEl.dataset.manual !== "true")) suggestDeviceCode(false);
  const selectedCategory = String(document.getElementById("devCategory")?.value || "");
  const unitEl = document.getElementById("devUnit");
  if (unitEl && selectedCategory) unitEl.value = unitForCategory(selectedCategory);
  const cat = selectedCategory.toLowerCase();
  const mode = /cáp|cap|dây nhảy|patchcord|vật tư|dây điện|đầu nối|hộp phối quang/i.test(cat) ? "quantity" : "individual";
  const modeEl = document.getElementById("devTrackingMode");
  if (modeEl && !document.getElementById("devCode")?.readOnly) modeEl.value = mode;
  handleTrackingModeChange();
}

function handleTrackingModeChange() {
  const batchQty = document.getElementById("devPurchaseBatchQty");
  if (batchQty?.dataset.autoDefault === "true") batchQty.value = document.getElementById("devQuantity")?.value || "1";
  const mode = document.getElementById("devTrackingMode")?.value || "individual";
  const serialWrap = document.getElementById("devSerialWrap");
  const qtyWrap = document.getElementById("devQuantityWrap");
  const qty = document.getElementById("devQuantity");
  const unit = document.getElementById("devUnit");
  if (serialWrap) serialWrap.style.display = mode === "individual" ? "block" : "none";
  if (qtyWrap) qtyWrap.style.display = "grid";
  if (qty) {
    qty.required = true;
    if (mode === "individual") { qty.value = "1"; qty.readOnly = true; }
    else qty.readOnly = false;
  }
  if (unit && mode === "individual" && !unit.value) unit.value = "cái";
}

let devicePurchaseBatchPendingLinks = [];
let devicePurchaseBatchExistingLinks = [];
let devicePurchaseBatchUnlinkIds = [];
function renderDevicePurchaseBatchLinks() {
  const existing = document.getElementById("devPurchaseBatchExisting");
  const pending = document.getElementById("devPurchaseBatchPending");
  const fmt = x => `${escapeHtml(x.code || "") } — ${escapeHtml(x.name || "")} (${Number(x.requestedQuantity || 0)} ${escapeHtml(x.unit || "")})`;
  if (existing) existing.innerHTML = devicePurchaseBatchExistingLinks.length
    ? `<div><b>Đã liên kết:</b><ul>${devicePurchaseBatchExistingLinks.map(x => `<li>${fmt(x)} <button type="button" class="secondary" style="padding:2px 7px;margin-left:6px" onclick="removeDevicePurchaseBatchLink('${escapeAttr(x.batchId)}')">Gỡ liên kết</button></li>`).join("")}</ul></div>`
    : `<span>Chưa liên kết phiếu đề nghị mua nào.</span>`;
  if (pending) pending.innerHTML = devicePurchaseBatchPendingLinks.length
    ? `<div><b>Sẽ bổ sung khi lưu:</b><ul>${devicePurchaseBatchPendingLinks.map(x => `<li>${fmt(x)}</li>`).join("")}</ul></div>` : "";
}

function removeDevicePurchaseBatchLink(batchId) {
  if (STATE.currentUser?.role !== "admin") return alert("Chỉ Admin được gỡ liên kết phiếu đề nghị mua.");
  const link = devicePurchaseBatchExistingLinks.find(x => String(x.batchId) === String(batchId));
  if (!link) return;
  if (!confirm(`Gỡ liên kết thiết bị khỏi phiếu ${link.code}? Lịch sử nhập kho và tồn kho sẽ được giữ nguyên.`)) return;
  devicePurchaseBatchExistingLinks = devicePurchaseBatchExistingLinks.filter(x => String(x.batchId) !== String(batchId));
  if (!devicePurchaseBatchUnlinkIds.includes(batchId)) devicePurchaseBatchUnlinkIds.push(batchId);
  renderDevicePurchaseBatchLinks();
}

function addDevicePurchaseBatchLinkDraft() {
  if (STATE.currentUser?.role !== "admin") return alert("Chỉ Admin được liên kết phiếu đề nghị mua.");
  const batchId = document.getElementById("devPurchaseBatchId")?.value || "";
  const requestedQuantity = Number(document.getElementById("devPurchaseBatchQty")?.value || 0);
  const code = document.getElementById("devCode")?.value.trim() || "";
  if (!batchId) return alert("Vui lòng chọn phiếu đề nghị mua.");
  if (!Number.isInteger(requestedQuantity) || requestedQuantity <= 0) return alert("Số lượng đề nghị phải là số nguyên lớn hơn 0.");
  const batch = (STATE.purchaseBatches || []).find(x => String(x.id) === String(batchId));
  if (!batch) return alert("Không tìm thấy phiếu đề nghị mua.");
  if ((batch.items || []).some(x => !x.unlinkedAt && String(x.deviceCode).toLowerCase() === code.toLowerCase()) || devicePurchaseBatchPendingLinks.some(x => x.batchId === batchId)) return alert("Thiết bị đã có trong phiếu này hoặc đã được thêm vào danh sách chờ.");
  devicePurchaseBatchPendingLinks.push({ batchId, code: batch.code, name: batch.name, requestedQuantity, unit: document.getElementById("devUnit")?.value || "cái" });
  document.getElementById("devPurchaseBatchId").value = "";
  document.getElementById("devPurchaseBatchQty").value = document.getElementById("devQuantity")?.value || "1";
  handleDevicePurchaseBatchChange();
  renderDevicePurchaseBatchLinks();
}

function populateDevicePurchaseBatchSelect() {
  const select = document.getElementById("devPurchaseBatchId");
  if (!select) return;
  const batches = (STATE.purchaseBatches || []).slice().sort((a, b) => String(b.requestDate || "").localeCompare(String(a.requestDate || "")));
  select.innerHTML = '<option value="">Chọn phiếu đề nghị mua...</option>' + batches.map(b => `<option value="${escapeAttr(b.id)}">${escapeHtml(b.code)} — ${escapeHtml(b.name)} (${escapeHtml(b.requestDate || "")})</option>`).join("");
}

function handleDevicePurchaseBatchChange() {
  const selected = !!document.getElementById("devPurchaseBatchId")?.value;
  const qtyWrap = document.getElementById("devPurchaseBatchQtyWrap");
  const qty = document.getElementById("devPurchaseBatchQty");
  if (qtyWrap) qtyWrap.classList.toggle("hidden", !selected);
  if (qty) {
    qty.required = selected;
    if (selected && (!qty.value || Number(qty.value) <= 0 || qty.dataset.autoDefault !== "false")) { qty.value = document.getElementById("devQuantity")?.value || "1"; qty.dataset.autoDefault = "true"; }
  }
}

function openDeviceModal(deviceCode = null) {
  populateSelects();
  showModalById("deviceModal");
  const titleEl = document.getElementById("deviceModalTitle");
  const codeEl = document.getElementById("devCode");
  if (deviceCode) {
    const clean = String(deviceCode).trim().toLowerCase();
    const dev = STATE.devices.find(d => String(d.code).trim().toLowerCase() === clean);
    if (dev) {
      if (titleEl) titleEl.innerText = "Chỉnh sửa tài sản / vật tư";
      codeEl.value = dev.code || "";
      codeEl.readOnly = true;
      codeEl.dataset.manual = "true";
      setElementValueSafe("devName", dev.name || "");
      setElementValueSafe("devModel", dev.model || "");
      setElementValueSafe("devSerial", dev.serial || "");
      setElementValueSafe("devCategory", dev.category || "", true);
      setElementValueSafe("devLocation", dev.location || "", true);
      setElementValueSafe("devStatus", dev.status || "Trong kho", true);
      setElementValueSafe("devTrackingMode", dev.trackingMode || (dev.quantity > 1 && !dev.serial ? "quantity" : "individual"), true);
      setElementValueSafe("devQuantity", dev.quantity ?? 1);
      setElementValueSafe("devUnit", dev.unit || "cái");
      setElementValueSafe("devNotes", dev.notes || "");
      const batchWrap = document.getElementById("devPurchaseBatchWrap");
      if (batchWrap) batchWrap.classList.toggle("hidden", STATE.currentUser?.role !== "admin");
      populateDevicePurchaseBatchSelect();
      devicePurchaseBatchPendingLinks = [];
      devicePurchaseBatchUnlinkIds = [];
      devicePurchaseBatchExistingLinks = (STATE.purchaseBatches || []).flatMap(b => (b.items || []).filter(x => !x.unlinkedAt && String(x.deviceCode).toLowerCase() === clean).map(x => ({ batchId: b.id, code: b.code, name: b.name, requestedQuantity: x.requestedQuantity, unit: x.unit || dev.unit || "cái" })));
      const batchSelect = document.getElementById("devPurchaseBatchId"); if (batchSelect) batchSelect.value = "";
      const batchQty = document.getElementById("devPurchaseBatchQty"); if (batchQty) { batchQty.value = "1"; batchQty.required = false; batchQty.dataset.autoDefault = "true"; }
      handleDevicePurchaseBatchChange(); renderDevicePurchaseBatchLinks();
      handleTrackingModeChange();
      return;
    }
  }
  if (titleEl) titleEl.innerText = "Thêm tài sản / vật tư";
  codeEl.value = "";
  codeEl.readOnly = false;
  codeEl.dataset.manual = "false";
  setElementValueSafe("devName", "");
  setElementValueSafe("devModel", "");
  setElementValueSafe("devSerial", "");
  setElementValueSafe("devCategory", STATE.categories[0] || "", true);
  setElementValueSafe("devLocation", STATE.locations[0] || "", true);
  setElementValueSafe("devStatus", "Trong kho", true);
  setElementValueSafe("devTrackingMode", "individual", true);
  setElementValueSafe("devQuantity", "1");
  setElementValueSafe("devUnit", "cái");
  setElementValueSafe("devNotes", "");
  const batchWrap = document.getElementById("devPurchaseBatchWrap");
  const batchSelect = document.getElementById("devPurchaseBatchId");
  if (batchWrap) batchWrap.classList.toggle("hidden", STATE.currentUser?.role !== "admin");
  devicePurchaseBatchPendingLinks = []; devicePurchaseBatchExistingLinks = []; devicePurchaseBatchUnlinkIds = []; renderDevicePurchaseBatchLinks();
  populateDevicePurchaseBatchSelect();
  if (batchSelect) batchSelect.value = "";
  const batchQty = document.getElementById("devPurchaseBatchQty");
  if (batchQty) { batchQty.value = "1"; batchQty.required = false; batchQty.dataset.autoDefault = "true"; }
  handleDevicePurchaseBatchChange();
  handleDeviceCategoryChange();
}

function scanForDeviceSerial() {
  window._scanTarget = "serial";
  openScannerModal();
}
function scanBulkAssetCode() {
  window._scanTarget = "bulk";
  openScannerModal();
}

function deleteDeviceByCode(code) {
  if (STATE.currentUser?.role !== "admin") return alert("Chỉ Admin mới được xóa tài sản/vật tư.");
  if (STATE.movements.some(m => String(m.deviceCode || "").toLowerCase() === String(code).toLowerCase())) {
    return alert(`Không thể xóa ${code} vì đã có lịch sử giao dịch. Để giữ tính toàn vẹn dữ liệu, hãy giữ mã tài sản này hoặc sao lưu và xử lý lịch sử trước.`);
  }
  if (!confirm(`Bạn có chắc chắn muốn xóa tài sản/vật tư [${code}]? Thao tác không thể hoàn tác.`)) return;
  callMutate("device.delete", { code }).then(() => loadState());
}

async function handleSaveDevice(e) {
  e.preventDefault();
  const code = (document.getElementById("devCode")?.value || "").trim();
  const name = (document.getElementById("devName")?.value || "").trim();
  const model = (document.getElementById("devModel")?.value || "").trim();
  const serial = (document.getElementById("devSerial")?.value || "").trim();
  const category = document.getElementById("devCategory")?.value || "";
  const location = document.getElementById("devLocation")?.value || "";
  const status = document.getElementById("devStatus")?.value || "Trong kho";
  const trackingMode = document.getElementById("devTrackingMode")?.value || "individual";
  const quantity = trackingMode === "individual" ? 1 : Number(document.getElementById("devQuantity")?.value || 0);
  const unit = (document.getElementById("devUnit")?.value || "cái").trim() || "cái";
  const notes = (document.getElementById("devNotes")?.value || "").trim();
  const isEdit = document.getElementById("devCode")?.readOnly;
  if (!code || !name || !category) return alert("Vui lòng nhập mã, tên và chọn danh mục.");
  if (!isEdit && STATE.devices.some(d => String(d.code).toLowerCase() === code.toLowerCase())) return alert("Mã quản lý đã tồn tại. Hãy tạo mã khác.");
  if (trackingMode === "quantity" && (!Number.isFinite(quantity) || quantity <= 0)) return alert("Số lượng phải lớn hơn 0.");
  if (trackingMode === "individual" && quantity !== 1) return alert("Tài sản quản lý từng chiếc phải có số lượng bằng 1. Muốn nhập nhiều, hãy chọn quản lý theo số lượng.");
  const selectedBatchId = document.getElementById("devPurchaseBatchId")?.value || "";
  const selectedBatchQty = Number(document.getElementById("devPurchaseBatchQty")?.value || 0);
  if (selectedBatchId && (!Number.isInteger(selectedBatchQty) || selectedBatchQty <= 0)) return alert("Số lượng đề nghị trong phiếu phải là số nguyên lớn hơn 0.");
  const pendingLinks = devicePurchaseBatchPendingLinks.slice();
  if (selectedBatchId) {
    const b = (STATE.purchaseBatches || []).find(x => String(x.id) === String(selectedBatchId));
    if (b && !pendingLinks.some(x => x.batchId === selectedBatchId)) pendingLinks.push({ batchId: selectedBatchId, requestedQuantity: selectedBatchQty });
  }
  const purchaseBatchId = !isEdit && STATE.currentUser?.role === "admin" ? (pendingLinks[0]?.batchId || "") : "";
  const purchaseBatchRequestedQuantity = purchaseBatchId ? Number(pendingLinks[0]?.requestedQuantity || 0) : 0;
  const purchaseBatchLinks = isEdit && STATE.currentUser?.role === "admin" ? pendingLinks : [];
  const purchaseBatchUnlinks = isEdit && STATE.currentUser?.role === "admin" ? devicePurchaseBatchUnlinkIds.slice() : [];
  const action = isEdit ? "device.update" : "device.add";
  const result = await callMutate(action, { code, name, model, serial: trackingMode === "individual" ? serial : "", category, location, status, notes, trackingMode, quantity, unit, purchaseBatchId, purchaseBatchRequestedQuantity, purchaseBatchLinks, purchaseBatchUnlinks });
  if (result && result.error) return;
  closeModal("deviceModal");
  await loadState();
}

// ----------------------------------------------------
// ĐIỀU CHUYỂN / BÁO SỰ CỐ
// ----------------------------------------------------
function openMovementModal(deviceCode = null) {
  const searchBox = document.getElementById("movDeviceSearch"); if (searchBox) searchBox.value = "";
  populateSelects(); showModalById("movementModal");
  setElementValueSafe("movType", "Xuất kho sử dụng", true);
  ["movNote", "movDepartment", "movRecipient", "movReferenceNo"].forEach(id => setElementValueSafe(id, ""));
  setElementValueSafe("movPurchaseBatchId", "");
  if (deviceCode) setElementValueSafe("movDeviceCode", deviceCode, true);
  const chosen = STATE.devices.find(d => String(d.code).toLowerCase() === String(document.getElementById("movDeviceCode")?.value).toLowerCase());
  if (chosen?.status === "Đang sử dụng") setElementValueSafe("movType", "Điều chuyển nơi sử dụng", true);
  else if (/Hỏng|Bảo hành/i.test(chosen?.status || "")) setElementValueSafe("movType", "Đã sửa xong / Nhập lại kho", true);
  else if (chosen?.trackingMode === "quantity" && sumQtyMap(chosen.stockByLocation) <= 0 && sumQtyMap(chosen.usageByLocation) > 0) setElementValueSafe("movType", "Thu hồi về kho", true);
  handleSelectDeviceForMovement();
}
function handleSelectDeviceForMovement() {
  const dev = STATE.devices.find(d => String(d.code).toLowerCase() === String(document.getElementById("movDeviceCode")?.value).toLowerCase());
  const qtyWrap = document.getElementById("movQuantityWrap"); if (qtyWrap) qtyWrap.classList.toggle("hidden", dev?.trackingMode !== "quantity");
  if (dev?.trackingMode === "quantity") setElementValueSafe("movQuantity", "1");
  const fromW = document.getElementById("movFromLocation");
  if (fromW) { const map = dev?.stockByLocation || {}; const opts = STATE.locations.filter(l => dev?.trackingMode !== "quantity" || Number(map[l] || 0) > 0); fromW.innerHTML = (opts.length ? opts : STATE.locations).map(l => `<option value="${escapeAttr(l)}">${escapeHtml(l)}${dev?.trackingMode === "quantity" ? ` — còn ${Number(map[l] || 0).toLocaleString("vi-VN")} ${escapeHtml(dev.unit || "cái")}` : ""}</option>`).join(""); if (dev?.location && Array.from(fromW.options).some(o => o.value === dev.location)) fromW.value = dev.location; }
  const fromU = document.getElementById("movFromUsageLocation");
  if (fromU) { const map = dev?.usageByLocation || {}; const places = STATE.usageLocations.map(l => l.name || l); const opts = places.filter(l => dev?.trackingMode !== "quantity" || Number(map[l] || 0) > 0); fromU.innerHTML = (opts.length ? opts : places).map(l => `<option value="${escapeAttr(l)}">${escapeHtml(l)}${dev?.trackingMode === "quantity" ? ` — đang dùng ${Number(map[l] || 0).toLocaleString("vi-VN")} ${escapeHtml(dev.unit || "cái")}` : ""}</option>`).join(""); const currentUse = dev?.usageLocation || (dev?.status === "Đang sử dụng" ? dev.location : "") || Object.keys(map).find(l => Number(map[l]) > 0); if (currentUse && Array.from(fromU.options).some(o => o.value === currentUse)) fromU.value = currentUse; }
  const sourceType = document.getElementById("movDamageSourceType");
  if (sourceType && dev) {
    const hasUsage = dev.trackingMode === "quantity" ? sumQtyMap(dev.usageByLocation) > 0 : dev.status === "Đang sử dụng";
    sourceType.value = hasUsage && (dev.status === "Đang sử dụng" || sumQtyMap(dev.stockByLocation) <= 0) ? "usage" : "warehouse";
  }
  handleMovementTypeChange();
}

function populateMovementPurchaseBatchSelect() {
  const select = document.getElementById("movPurchaseBatchId");
  if (!select) return;
  const deviceCode = document.getElementById("movDeviceCode")?.value || "";
  const current = select.value;
  const batches = (STATE.purchaseBatches || []).filter(batch =>
    (batch.items || []).some(item => String(item.deviceCode || "").toLowerCase() === String(deviceCode).toLowerCase())
  );
  select.innerHTML = `<option value="">Không gắn với đợt mua</option>` + batches.map(batch => {
    const item = (batch.items || []).find(x => String(x.deviceCode || "").toLowerCase() === String(deviceCode).toLowerCase());
    const requested = Math.max(0, Number(item?.requestedQuantity) || 0);
    const received = Math.max(0, Number(item?.receivedQuantity) || 0);
    const remaining = Math.max(0, requested - received);
    return `<option value="${escapeAttr(batch.id)}">${escapeHtml(batch.code)} – ${escapeHtml(batch.name)} (còn đề nghị nhập: ${remaining})</option>`;
  }).join("");
  if (batches.some(batch => batch.id === current)) select.value = current;
  updateMovementPurchaseBatchHint();
}
function updateMovementPurchaseBatchHint() {
  const select = document.getElementById("movPurchaseBatchId");
  const hint = document.getElementById("movPurchaseBatchHint");
  if (!select || !hint) return;
  const batch = (STATE.purchaseBatches || []).find(x => x.id === select.value);
  const code = document.getElementById("movDeviceCode")?.value || "";
  const item = batch?.items?.find(x => String(x.deviceCode || "").toLowerCase() === String(code).toLowerCase());
  if (!batch || !item) {
    hint.textContent = "Chỉ chọn đợt mua khi hàng nhập thuộc đề nghị mua đã lập.";
    return;
  }
  const requested = Math.max(0, Number(item.requestedQuantity) || 0);
  const received = Math.max(0, Number(item.receivedQuantity) || 0);
  hint.textContent = `Đề nghị: ${requested} ${item.unit || "cái"} · Đã nhập: ${received} · Còn có thể nhập: ${Math.max(0, requested - received)}.`;
}

function handleMovementTypeChange() {
  const type = document.getElementById("movType")?.value || "Xuất kho sử dụng";
  const isIn = type === "Nhập kho", isUseOut = type === "Xuất kho sử dụng", isTransfer = type === "Điều chuyển kho", isReturn = type === "Thu hồi về kho", isUseTransfer = type === "Điều chuyển nơi sử dụng", isRepair = type === "Đã sửa xong / Nhập lại kho", isSendRepair = type === "Chuyển sang sửa chữa", isDamage = type === "Báo hỏng / Đi bảo hành", isDispose = type === "Báo thanh lý";
  const purchaseBatchWrap = document.getElementById("movPurchaseBatchWrap");
  if (purchaseBatchWrap) purchaseBatchWrap.classList.toggle("hidden", !isIn);
  if (isIn) populateMovementPurchaseBatchSelect();
  const sourceTypeEl = document.getElementById("movDamageSourceType");
  let sourceType = sourceTypeEl?.value || "warehouse";
  if (isDamage && !["warehouse", "usage"].includes(sourceType)) { sourceType = "warehouse"; if (sourceTypeEl) sourceTypeEl.value = sourceType; }
  if (sourceTypeEl) Array.from(sourceTypeEl.options).forEach(opt => { if (["damaged", "repair"].includes(opt.value)) opt.hidden = !isDispose; });
  const needsSourceChoice = isDamage || isDispose;
  document.getElementById("movDamageSourceWrap")?.classList.toggle("hidden", !needsSourceChoice);
  const showFromW = !isIn && !isReturn && !isUseTransfer && (!needsSourceChoice || sourceType === "warehouse" || (isDispose && ["damaged", "repair"].includes(sourceType)));
  const showFromU = isReturn || isUseTransfer || (needsSourceChoice && sourceType === "usage");
  const showToW = isIn || isTransfer || isReturn || isDamage || isRepair || isSendRepair || isDispose;
  const showUsage = isUseOut || isUseTransfer;
  document.getElementById("movFromWarehouseWrap")?.classList.toggle("hidden", !showFromW);
  document.getElementById("movFromUsageWrap")?.classList.toggle("hidden", !showFromU);
  document.getElementById("movToWarehouseWrap")?.classList.toggle("hidden", !showToW);
  document.getElementById("movUsageWrap")?.classList.toggle("hidden", !showUsage);
  const to = document.getElementById("movToLocation"); if (to) to.required = showToW;
  const use = document.getElementById("movUsageLocation"); if (use) use.required = showUsage;
  const fw = document.getElementById("movFromLocation"); if (fw) fw.required = showFromW;
  const fu = document.getElementById("movFromUsageLocation"); if (fu) fu.required = isReturn || isUseTransfer || (needsSourceChoice && sourceType === "usage");
  const dev = STATE.devices.find(d => d.code === document.getElementById("movDeviceCode")?.value);
  if (dev?.trackingMode === "quantity") {
    const map = isRepair ? (Number((dev.repairByLocation || {})[fw?.value] || 0) > 0 ? dev.repairByLocation : (dev.damagedByLocation || {})) : isSendRepair ? (dev.damagedByLocation || {}) : (isDispose && sourceType === "damaged") ? (dev.damagedByLocation || {}) : (isDispose && sourceType === "repair") ? (dev.repairByLocation || {}) : (dev.stockByLocation || {});
    const opts = STATE.locations.filter(l => Number(map[l] || 0) > 0);
    if (fw) { const previous = fw.value; fw.innerHTML = (opts.length ? opts : STATE.locations).map(l => `<option value="${escapeAttr(l)}">${escapeHtml(l)}${opts.length ? ` — ${isRepair ? "đang sửa/hỏng" : isSendRepair ? "hàng hỏng" : "còn"} ${Number(map[l] || 0).toLocaleString("vi-VN")} ${escapeHtml(dev.unit || "cái")}` : ""}</option>`).join(""); if (opts.includes(previous)) fw.value = previous; }
  }
  if ((isIn || isTransfer || isReturn || isRepair || isDispose) && to && !to.value) setElementValueSafe("movToLocation", STATE.locations[0] || "", true);
  if (isUseTransfer) { const targetUse = document.getElementById("movUsageLocation"); const sourceUse = document.getElementById("movFromUsageLocation")?.value; const alternative = STATE.usageLocations.map(l => l.name || l).find(l => l !== sourceUse); if (targetUse && alternative && targetUse.value === sourceUse) targetUse.value = alternative; }
  const note = document.getElementById("movNote"); if (note) note.placeholder = isIn ? "Nguồn nhập, số hóa đơn/biên bản..." : isUseOut ? "Mục đích cấp phát, công trình..." : isDamage ? "Mô tả hư hỏng..." : "Ghi chú / lý do giao dịch...";
  const label = document.getElementById("movAvailableQty");
  if (label && dev?.trackingMode === "quantity") { const source = (isReturn || isUseTransfer || (needsSourceChoice && sourceType === "usage")) ? Number((dev.usageByLocation || {})[fu?.value] || 0) : (isRepair ? Number(((Number((dev.repairByLocation || {})[fw?.value] || 0) > 0 ? dev.repairByLocation : dev.damagedByLocation) || {})[fw?.value] || 0) : isSendRepair || (isDispose && sourceType === "damaged") ? Number((dev.damagedByLocation || {})[fw?.value] || 0) : (isDispose && sourceType === "repair") ? Number((dev.repairByLocation || {})[fw?.value] || 0) : Number((dev.stockByLocation || {})[fw?.value] || 0)); label.textContent = `Số dư nguồn hiện tại: ${source.toLocaleString("vi-VN")} ${dev.unit || "cái"}`; } else if (label) label.textContent = "";
}
async function handleSaveMovement(e) {
  e.preventDefault();
  const deviceCode = document.getElementById("movDeviceCode")?.value, type = document.getElementById("movType")?.value;
  const dev = STATE.devices.find(d => d.code === deviceCode); if (!dev) return alert("Không tìm thấy mặt hàng.");
  const isIn = type === "Nhập kho", isUseOut = type === "Xuất kho sử dụng", isTransfer = type === "Điều chuyển kho", isReturn = type === "Thu hồi về kho", isUseTransfer = type === "Điều chuyển nơi sử dụng", isRepair = type === "Đã sửa xong / Nhập lại kho", isSendRepair = type === "Chuyển sang sửa chữa", isDamage = type === "Báo hỏng / Đi bảo hành", isDispose = type === "Báo thanh lý";
  const fromLocation = document.getElementById("movFromLocation")?.value || "", toLocation = document.getElementById("movToLocation")?.value || "", usageLocation = document.getElementById("movUsageLocation")?.value || "", fromUsage = document.getElementById("movFromUsageLocation")?.value || "";
  const quantity = dev.trackingMode === "quantity" ? Number(document.getElementById("movQuantity")?.value) : 1;
  let sourceUsage = (isReturn || isUseTransfer) ? fromUsage : "";
  const damageSourceType = document.getElementById("movDamageSourceType")?.value || "warehouse";
  if ((isDamage || isDispose) && damageSourceType === "usage") {
    if (dev.trackingMode === "quantity") {
      const availableAtUse = Number((dev.usageByLocation || {})[fromUsage] || 0);
      if (availableAtUse < quantity) return alert(`Không đủ số lượng tại nơi sử dụng ${fromUsage}. Hiện có ${availableAtUse} ${dev.unit || "cái"}.`);
      sourceUsage = fromUsage;
    } else {
      if (dev.status !== "Đang sử dụng") return alert("Tài sản cá thể không ở trạng thái đang sử dụng.");
      sourceUsage = dev.usageLocation || dev.location || fromUsage;
    }
  }
  const purchaseBatchId = isIn ? (document.getElementById("movPurchaseBatchId")?.value || "") : "";
  const payload = { deviceCode, type, purchaseBatchId, sourceMode: damageSourceType, fromLocation: (isIn || isReturn || isUseTransfer || sourceUsage) ? "" : fromLocation, toLocation: (isUseOut || isUseTransfer) ? "" : toLocation, usageLocation: (isUseOut || isUseTransfer) ? usageLocation : "", fromUsageLocation: sourceUsage, quantity, department: document.getElementById("movDepartment")?.value.trim() || "", recipient: document.getElementById("movRecipient")?.value.trim() || "", referenceNo: document.getElementById("movReferenceNo")?.value.trim() || "", note: document.getElementById("movNote")?.value.trim() || "" };
  try { await callMutate("movement.create", payload); closeModal("movementModal"); await loadState(); } catch (err) { /* server validation already shown */ }
}

function getFilteredMovements() {
  const query = (document.getElementById("movementSearch")?.value || "").trim().toLowerCase();
  const type = document.getElementById("movementTypeFilter")?.value || "";
  const status = document.getElementById("movementStatusFilter")?.value || "";
  return (STATE.movements || []).filter(m => {
    const cancelled = Boolean(m.cancelled || m.cancelledAt);
    const haystack = [m.id, m.batchId, m.deviceCode, m.type, m.fromLocation, m.fromUsageLocation, m.toLocation, m.usageLocation,
      m.note, m.department, m.recipient, m.referenceNo, m.createdBy, m.cancelledBy, m.cancelReason]
      .map(v => String(v || "").toLowerCase());
    return (!type || m.type === type) && (!status || (status === "cancelled" ? cancelled : !cancelled)) && (!query || haystack.some(v => v.includes(query)));
  });
}

function resetMovementFilters() {
  ["movementSearch", "movementTypeFilter", "movementStatusFilter"].forEach(id => { const el = document.getElementById(id); if (el) el.value = ""; });
  renderMovements();
}

function renderMovements() {
  const tbody = document.getElementById("movementTableBody");
  if (!tbody) return;
  const isAdmin = STATE.currentUser?.role === "admin";
  const filteredMovements = getFilteredMovements();
  const resultCount = document.getElementById("movementResultCount");
  if (resultCount) resultCount.textContent = `Hiển thị ${filteredMovements.length} / ${STATE.movements.length} bản ghi`;
  tbody.innerHTML = filteredMovements.map(m => {
    const isCancelled = Boolean(m.cancelled || m.cancelledAt);
    const canCancel = isAdmin && !isCancelled && Boolean(m.id && m.deviceBefore && m.deviceAfter && m.deviceCode);
    const stateBadge = isCancelled
      ? `<div><span class="badge badge-danger">ĐÃ HỦY</span><small style="display:block;margin-top:4px;">${escapeHtml(m.cancelledBy || "-")} · ${m.cancelledAt ? new Date(m.cancelledAt).toLocaleString("vi-VN") : ""}</small><small style="display:block;">${escapeHtml(m.cancelReason || "")}</small></div>`
      : `<span class="badge ${m.type && (m.type.includes('hỏng') || m.type.includes('thanh lý')) ? 'badge-danger' : 'badge-secondary'}">${escapeHtml(m.type || "Giao dịch")}</span>`;
    return `
    <tr style="${isCancelled ? "opacity:.72;background:#f8fafc;" : ""}">
      <td>${m.createdAt ? new Date(m.createdAt).toLocaleString("vi-VN") : "-"}</td>
      <td><button type="button" class="link-button record-code-link" data-act="view-movement" data-val="${escapeAttr(m.id)}" title="Bấm để xem chi tiết phiếu"><b>${escapeHtml(m.deviceCode || "-")}</b></button>${m.batchId ? `<small style="display:block;color:#64748b;">${escapeHtml(m.batchId)}</small>` : ""}</td>
      <td>${stateBadge}${isCancelled ? `<small style="display:block;text-decoration:line-through;color:#64748b;margin-top:3px;">${escapeHtml(m.type || "Giao dịch")}</small>` : ""}</td>
      <td>${escapeHtml(m.fromLocation || m.fromUsageLocation || "-")}</td>
      <td><b>${escapeHtml(m.toLocation || m.usageLocation || "-")}</b></td>
      <td><small>${Number(m.quantity || 1).toLocaleString("vi-VN")} ${escapeHtml(m.unit || "cái")}${m.department ? ` · ${escapeHtml(m.department)}` : ""}${m.recipient ? ` · Người nhận: ${escapeHtml(m.recipient)}` : ""}${m.referenceNo ? ` · Phiếu: ${escapeHtml(m.referenceNo)}` : ""}${m.note ? ` · ${escapeHtml(m.note)}` : ""}</small></td>
      <td>${escapeHtml(m.createdBy || "-")}</td>
      ${isAdmin ? `<td class="movement-actions-cell"><div class="record-action-icons movement-action-icons"><button type="button" class="icon-action" data-act="document-from-movement" data-val="${escapeAttr(m.id)}" title="Lập biên bản từ giao dịch" aria-label="Lập biên bản">▤</button><button type="button" class="icon-action" data-act="edit-movement" data-val="${escapeAttr(m.id)}" aria-label="Sửa chi tiết" title="Sửa chi tiết">✎</button>${canCancel ? `<button type="button" class="icon-action icon-action-danger" data-act="cancel-movement" data-val="${escapeAttr(m.id)}" aria-label="Hủy và hoàn tác" title="Hủy & hoàn tác">↶</button>` : isCancelled ? `<span class="muted" title="Phiếu đã hủy">—</span>` : `<button type="button" class="icon-action" disabled title="Phiếu cũ thiếu ảnh chụp dữ liệu trước/sau, không thể hoàn tác an toàn" aria-label="Không thể hoàn tác">↶</button>`}<button type="button" class="icon-action" data-act="delete-movement" data-val="${escapeAttr(m.id)}" aria-label="Xóa lịch sử" title="Xóa lịch sử (không thay đổi dữ liệu thiết bị)">⌫</button></div></td>` : ""}
    </tr>`;
  }).join("") || `<tr><td colspan="8" class="muted empty-state">Không tìm thấy phiếu phù hợp với bộ lọc.</td></tr>`;
  applyTablePagination("movementTableBody", "movements");
  const table = tbody.closest("table");
  const headRow = table?.querySelector("thead tr");
  if (headRow) {
    const hasAction = headRow.querySelector('[data-movement-action-header="1"]');
    if (isAdmin && !hasAction) headRow.insertAdjacentHTML("beforeend", '<th class="admin-only" data-movement-action-header="1">Thao tác</th>');
    if (!isAdmin && hasAction) hasAction.remove();
  }
}

function showRecordDialog(title, body) {
  let el=document.getElementById('recordDetailDialog');
  if(!el){el=document.createElement('div');el.id='recordDetailDialog';el.className='modal';document.body.appendChild(el);}
  el.innerHTML=`<div class="modal-card card" style="max-width:760px;max-height:85vh;overflow:auto"><div style="display:flex;justify-content:space-between;gap:12px;align-items:center"><h3>${escapeHtml(title)}</h3><button type="button" class="secondary" onclick="document.getElementById('recordDetailDialog').classList.remove('active')">Đóng</button></div>${body}</div>`;
  el.classList.add('active');
}
function viewMovement(id){const m=STATE.movements.find(x=>String(x.id)===String(id));if(!m)return alert('Không tìm thấy phiếu.');
 const rows=[['Mã phiếu',m.id],['Loại nghiệp vụ',m.type],['Thời gian',m.createdAt?new Date(m.createdAt).toLocaleString('vi-VN'):''],['Mã thiết bị',m.deviceCode],['Tên thiết bị',m.deviceName],['Số lượng',`${m.quantity||1} ${m.unit||'cái'}`],['Từ',m.fromLocation||m.fromUsageLocation],['Đến',m.toLocation||m.usageLocation],['Đơn vị',m.department],['Người nhận',m.recipient],['Số phiếu tham chiếu',m.referenceNo],['Người thực hiện',m.createdBy||m.performedBy],['Ghi chú',m.note],['Trạng thái',m.cancelled?'Đã hủy':m.status]];
 showRecordDialog(`Chi tiết phiếu ${m.id}`,`<div class="form-grid">${rows.map(([k,v])=>`<div><label>${escapeHtml(k)}</label><div style="padding:8px 0;overflow-wrap:anywhere">${escapeHtml(v||'—')}</div></div>`).join('')}</div>`);}
function editMovement(id){if(STATE.currentUser?.role!=='admin')return alert('Chỉ Admin được sửa phiếu.');const m=STATE.movements.find(x=>String(x.id)===String(id));if(!m)return alert('Không tìm thấy phiếu.');
 showRecordDialog(`Sửa chi tiết phiếu ${m.id}`,`<p class="muted">Để bảo đảm không làm sai tồn kho, mã thiết bị, loại nghiệp vụ, số lượng và vị trí không sửa tại đây. Chỉ sửa thông tin mô tả.</p><form id="editMovementRecordForm"><label>Đơn vị / bộ phận<input name="department" value="${escapeAttr(m.department||'')}"></label><label>Người giao / nhận<input name="recipient" value="${escapeAttr(m.recipient||'')}"></label><label>Số phiếu tham chiếu<input name="referenceNo" value="${escapeAttr(m.referenceNo||'')}"></label><label>Ghi chú / lý do<textarea name="note" rows="3">${escapeHtml(m.note||'')}</textarea></label><div class="modal-actions"><button type="button" class="secondary" onclick="document.getElementById('recordDetailDialog').classList.remove('active')">Hủy</button><button class="primary" type="submit">Lưu thay đổi</button></div></form>`);
 document.getElementById('editMovementRecordForm').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);try{await callMutate('movement.edit',{id,department:f.get('department'),recipient:f.get('recipient'),referenceNo:f.get('referenceNo'),note:f.get('note')});document.getElementById('recordDetailDialog').classList.remove('active');await loadState();alert('Đã cập nhật chi tiết phiếu.');}catch(_){} };}
const TRANSACTION_DOCUMENT_TYPES = [
  "Xuất kho / cấp phát", "Thu hồi / trả thiết bị", "Bàn giao sửa chữa / bảo hành", "Nhập kho", "Kiểm tra thiết bị hư hỏng", "Kiểm kê tài sản", "Điều chuyển tài sản", "Thanh lý tài sản"
];
function transactionDocType(source) {
  const t=String(source?.type||"").toLowerCase();
  if(t.includes("nhập kho")||t.includes("nhập lại kho")) return "Nhập kho";
  if(t.includes("thu hồi")||t.includes("trả thiết bị")) return "Thu hồi / trả thiết bị";
  if(t.includes("sửa")||t.includes("bảo hành")||t.includes("hỏng")) return "Bàn giao sửa chữa / bảo hành";
  if(t.includes("thanh lý")) return "Thanh lý tài sản";
  if(t.includes("điều chuyển")) return "Điều chuyển tài sản";
  if(t.includes("xuất kho")||t.includes("sử dụng")||t.includes("cho mượn")) return "Xuất kho / cấp phát";
  return "Kiểm tra thiết bị hư hỏng";
}
function openTransactionDocumentForm(sourceType,id,existingDoc=null) {
  if(STATE.currentUser?.role==="viewer") return alert("Tài khoản chỉ xem không được lập hoặc chỉnh sửa biên bản.");
  const isLoan=sourceType==="loan"||sourceType==="loan-return";
  const source=isLoan?(STATE.loans||[]).find(x=>String(x.id)===String(id)):(STATE.movements||[]).find(x=>String(x.id)===String(id));
  if(!existingDoc && !source) return alert("Không tìm thấy giao dịch nguồn.");
  const isLoanReturn=sourceType==="loan-return", device=(STATE.devices||[]).find(d=>String(d.code)===String(source?.deviceCode))||{};
  const idDoc="BB-"+new Date().toISOString().replace(/[-:TZ.]/g,"").slice(0,14)+"-"+Math.random().toString(36).slice(2,5).toUpperCase();
  const sourceTypeLabel=existingDoc?(existingDoc.sourceLabel||(isLoanReturn?"Lịch sử trả phiếu mượn":(isLoan?"Phiếu mượn – trả":"Phiếu giao dịch kho"))):(isLoanReturn?"Lịch sử trả phiếu mượn":(isLoan?"Phiếu mượn – trả":"Phiếu giao dịch kho"));
  const movementText=String(source?.type||"").toLowerCase();
  const isReturnToWarehouse=isLoanReturn || (!isLoan && (movementText.includes("thu hồi")||movementText.includes("trả thiết bị")||movementText.includes("nhập lại kho")||movementText.includes("nhập kho")));
  const returnRows=isLoanReturn?(Array.isArray(source?.returns)?source.returns:[]):[];
  const returnedQty=isLoanReturn?Number(source?.returnedQuantity||returnRows.reduce((n,r)=>n+Number(r.quantity||0),0)):0;
  const returnDates=returnRows.map(r=>String(r.returnDate||"")).filter(Boolean).sort();
  const returnDetails=returnRows.map(r=>[r.returnDate,`${Number(r.quantity||0)} ${source?.unit||device.unit||"cái"}`,r.condition,r.note].filter(Boolean).join(" – ")).join("\n");
  const fields=existingDoc?{...existingDoc,items:Array.isArray(existingDoc.items)?existingDoc.items:[]}:{docId:idDoc,docType:isLoanReturn?"Thu hồi / trả thiết bị":(isLoan?"Xuất kho / cấp phát":transactionDocType(source)),sourceType,sourceId:String(source.id),sourceLabel:sourceTypeLabel,docDate:(isLoanReturn?(returnDates[returnDates.length-1]||new Date().toISOString().slice(0,10)):new Date().toISOString().slice(0,10)),place:"Trường Đại học An Giang",sender:isLoanReturn?(source.borrower||""):(isReturnToWarehouse?(source.recipient||source.department||""):(source.createdBy||source.handoverBy||STATE.currentUser?.displayName||STATE.currentUser?.username||"")),senderTitle:"",senderPhone:"",recipient:isReturnToWarehouse?("Phòng Quản trị thiết bị"):(isLoan?(source.borrower||""):(source.recipient||"")),department:isReturnToWarehouse?("Kho / Phòng Quản trị thiết bị"):(source.department||""),recipientTitle:"",recipientPhone:"",receivePlace:isLoanReturn?(source.sourceLocation||source.receivePlace||"Kho / Phòng Quản trị thiết bị"):(isReturnToWarehouse?(source.toLocation||"Kho"):(source.receivePlace||source.department||source.toLocation||"")),usePlace:source.usePlace||source.usageLocation||source.fromLocation||source.toLocation||source.place||"",purpose:isLoanReturn?"Tiếp nhận thiết bị người mượn trả về kho":(source.purpose||source.note||""),note:isLoanReturn?(returnDetails||source.note||"Lập từ lịch sử trả của phiếu mượn."):(source.note||""),packaging:"",items:[{code:source.deviceCode||"",name:source.deviceName||device.name||"",quantity:isLoanReturn?returnedQty:Number(source.quantity||1),unit:source.unit||device.unit||"cái",condition:isLoanReturn?(returnDetails||"Đã ghi nhận trả theo lịch sử phiếu mượn"):(source.condition||source.type||""),accessories:source.accessories||""}]};
  if(!fields.items.length) fields.items=[{code:"",name:"",quantity:1,unit:"cái",condition:"",accessories:""}];
  let modal=document.getElementById("transactionDocumentModal"); if(!modal){modal=document.createElement("div");modal.id="transactionDocumentModal";modal.className="modal hidden";modal.style.cssText="position:fixed;inset:0;z-index:10000;background:#0008;align-items:center;justify-content:center;padding:16px";document.body.appendChild(modal);}
  modal.innerHTML=`<div class="card" style="width:min(900px,96vw);max-height:90vh;overflow:auto"><div class="toolbar"><div><h2 style="margin:0">${existingDoc?"Chỉnh sửa biên bản":"Lập biên bản từ giao dịch"}</h2><p class="muted">Nguồn: ${escapeHtml(sourceTypeLabel)} ${escapeHtml(fields.sourceId)}</p></div><button class="secondary" onclick="closeModal('transactionDocumentModal')">Đóng</button></div><form id="transactionDocumentForm"><input type="hidden" name="docId" value="${escapeAttr(fields.docId)}"><input type="hidden" name="sourceType" value="${sourceType}"><input type="hidden" name="sourceId" value="${escapeAttr(fields.sourceId)}"><div class="form-grid"><label>Loại biên bản<select name="docType">${TRANSACTION_DOCUMENT_TYPES.map(t=>`<option ${t===fields.docType?'selected':''}>${escapeHtml(t)}</option>`).join('')}</select></label><label>Ngày lập<input type="date" name="docDate" value="${fields.docDate}" required></label><label>Nơi lập biên bản<input name="place" value="${escapeAttr(fields.place)}"></label><label>Người giao / người lập<input name="sender" value="${escapeAttr(fields.sender)}"></label><label>Chức vụ bên giao<input name="senderTitle" value="${escapeAttr(fields.senderTitle||'')}" placeholder="Nhập chức vụ"></label><label>Số điện thoại bên giao<input name="senderPhone" value="${escapeAttr(fields.senderPhone||'')}" placeholder="Nhập số điện thoại"></label><label>Người nhận / đại diện<input name="recipient" value="${escapeAttr(fields.recipient)}"></label><label>Đơn vị nhận<input name="department" value="${escapeAttr(fields.department)}"></label><label>Chức vụ bên nhận<input name="recipientTitle" value="${escapeAttr(fields.recipientTitle||'')}" placeholder="Nhập chức vụ"></label><label>Số điện thoại bên nhận<input name="recipientPhone" value="${escapeAttr(fields.recipientPhone||'')}" placeholder="Nhập số điện thoại"></label><label>Nơi nhận<input name="receivePlace" value="${escapeAttr(fields.receivePlace)}"></label><label>Nơi sử dụng / vị trí kiểm tra<input name="usePlace" value="${escapeAttr(fields.usePlace)}"></label><label style="grid-column:1/-1">Mục đích / nội dung<input name="purpose" value="${escapeAttr(fields.purpose)}"></label><label style="grid-column:1/-1">Đóng gói / đánh số thùng, thiết bị<textarea name="packaging" rows="2" placeholder="Ví dụ: Thùng 01: thiết bị số ...">${escapeHtml(fields.packaging||"")}</textarea></label><label style="grid-column:1/-1">Ghi chú / kết luận<textarea name="note" rows="2">${escapeHtml(fields.note)}</textarea></label></div><h3>Thiết bị từ giao dịch nguồn</h3><div class="table-card"><table class="table"><thead><tr><th>Mã</th><th>Tên thiết bị</th><th>Số lượng</th><th>Đơn vị</th><th>Tình trạng / nội dung</th></tr></thead><tbody><tr><td>${escapeHtml(fields.items[0].code)}</td><td>${escapeHtml(fields.items[0].name)}</td><td>${fields.items[0].quantity}</td><td>${escapeHtml(fields.items[0].unit)}</td><td>${escapeHtml(fields.items[0].condition)}</td></tr></tbody></table></div><p class="muted">Biên bản lưu ảnh chụp thông tin giao dịch tại thời điểm lập; không thay đổi tồn kho hoặc giao dịch gốc.</p><div style="display:flex;justify-content:flex-end;gap:8px"><button type="button" class="secondary" onclick="closeModal('transactionDocumentModal')">Hủy</button><button type="submit" class="primary">${existingDoc?"Lưu thay đổi":"Lưu biên bản"}</button></div></form></div>`;
  showModalById("transactionDocumentModal");document.getElementById("transactionDocumentForm").onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);const doc={...fields};for(const k of ["docType","docDate","place","sender","senderTitle","senderPhone","recipient","department","recipientTitle","recipientPhone","receivePlace","usePlace","purpose","packaging","note"])doc[k]=String(f.get(k)||"").trim();doc.createdAt=fields.createdAt||new Date().toISOString();doc.createdBy=fields.createdBy||STATE.currentUser?.displayName||STATE.currentUser?.username||"";doc.updatedAt=new Date().toISOString();doc.updatedBy=STATE.currentUser?.username||"";doc.items=fields.items;try{await callMutate("document.save",{document:doc});closeModal("transactionDocumentModal");await loadState();showView("documents");alert(existingDoc?"Đã cập nhật biên bản. Bạn có thể in lại bản đã chỉnh sửa.":"Đã lưu biên bản. Có thể in lại trong mục Biên bản giao dịch.");}catch(_){} };
}
function createLoanReturnDocument(id){
  const loan=(STATE.loans||[]).find(x=>String(x.id)===String(id));
  if(!loan)return alert("Không tìm thấy phiếu mượn.");
  const returned=Number(loan.returnedQuantity||0);
  if(returned<=0)return alert("Phiếu này chưa có số lượng trả. Hãy kiểm tra lịch sử trả trước khi lập biên bản.");
  const existing=(STATE.documents||[]).find(d=>d.sourceType==="loan-return"&&String(d.sourceId)===String(id));
  if(existing){if(confirm("Phiếu này đã có biên bản trả về kho. Bạn muốn mở biên bản hiện có để chỉnh sửa/in lại?"))editTransactionDocument(existing.docId);return;}
  openTransactionDocumentForm("loan-return",id);
}
function editTransactionDocument(id){const d=(STATE.documents||[]).find(x=>String(x.docId)===String(id));if(!d)return alert("Không tìm thấy biên bản.");openTransactionDocumentForm(d.sourceType,d.sourceId,d);}
function renderTransactionDocuments(){const body=document.getElementById("transactionDocumentsBody");if(!body)return;const docs=(STATE.documents||[]).slice().sort((a,b)=>String(b.createdAt||"").localeCompare(String(a.createdAt||"")));body.innerHTML=docs.map(d=>`<tr><td>${escapeHtml(d.docDate||"—")}</td><td><b>${escapeHtml(d.docId||"—")}</b></td><td>${escapeHtml(d.docType||"—")}</td><td>${escapeHtml(d.sourceLabel||"")} ${escapeHtml(d.sourceId||"")}</td><td>${escapeHtml(d.recipient||"")}<small style="display:block">${escapeHtml(d.department||"")}</small></td><td>${escapeHtml(d.createdBy||"")}</td><td><div class="record-action-icons"><button class="icon-action" data-act="document-edit" data-val="${escapeAttr(d.docId)}" title="Chỉnh sửa thông tin biên bản" aria-label="Chỉnh sửa biên bản">✎</button><button class="icon-action" data-act="document-print" data-val="${escapeAttr(d.docId)}" title="In / lưu PDF">▤</button>${STATE.currentUser?.role==="admin"?`<button class="icon-action icon-action-danger" data-act="document-delete" data-val="${escapeAttr(d.docId)}" title="Xóa biên bản">⌫</button>`:""}</div></td></tr>`).join("")||'<tr><td colspan="7" class="muted empty-state">Chưa có biên bản. Lập từ giao dịch trong lịch sử kho; phiếu mượn – trả đã có chức năng in biên bản bàn giao riêng.</td></tr>';}

function printTransactionDocument(id){
 const d=(STATE.documents||[]).find(x=>String(x.docId)===String(id));if(!d)return alert("Không tìm thấy biên bản.");
 const esc=escapeHtml, returnDoc=/thu hồi|trả thiết bị|bàn giao.*về kho|nhập lại kho/i.test(String(d.docType||""));
 const items=(d.items||[]).map((it,i)=>`<tr><td style="text-align:center">${i+1}</td><td><b>${esc(it.name||"")}</b><br>Mã thiết bị: ${esc(it.code||"")}<br><small>Phiếu nguồn: ${esc(d.sourceId||"")}</small></td><td style="text-align:center">${Number(it.quantity||0).toLocaleString("vi-VN")} ${esc(it.unit||"cái")}</td><td>${esc(it.condition||"")}</td><td>${esc(it.accessories||"")}</td></tr>`).join("");
 const senderLabel=returnDoc?"BÊN GIAO (ĐƠN VỊ / NGƯỜI BÀN GIAO TRẢ)":"BÊN GIAO (ĐƠN VỊ BÀN GIAO)", recipientLabel=returnDoc?"BÊN NHẬN (KHO / PHÒNG QUẢN TRỊ THIẾT BỊ)":"BÊN NHẬN (ĐƠN VỊ TIẾP NHẬN)";
 const signLeft=returnDoc?"BÊN NHẬN (KHO)":"BÊN GIAO", signRight=returnDoc?"BÊN GIAO (ĐƠN VỊ TRẢ)":"BÊN NHẬN", signLeftName=returnDoc?d.recipient:d.sender, signRightName=returnDoc?d.sender:d.recipient;
 const w=window.open("","_blank","width=900,height=800");if(!w)return alert("Hãy cho phép cửa sổ pop-up để in biên bản.");
 w.document.write(`<!doctype html><html lang="vi"><meta charset="utf-8"><title>${esc(d.docId)}</title><style>@page{size:A4;margin:18mm}body{font:13pt/1.4 'Times New Roman',serif;color:#111}h1{text-align:center;font-size:16pt;text-transform:uppercase}.center{text-align:center}.party{margin:12px 0}.line{margin:5px 0}table{width:100%;border-collapse:collapse;margin:12px 0}th,td{border:1px solid #333;padding:6px;vertical-align:top}th{text-align:center}.toolbar{font:12px Arial;text-align:center;margin-bottom:18px}@media print{.toolbar{display:none}}.sign{display:grid;grid-template-columns:1fr 1fr;gap:30px;text-align:center;margin-top:35px;page-break-inside:avoid}.space{height:80px}</style><body><div class="toolbar"><button onclick="print()">In / Lưu PDF</button> <button onclick="close()">Đóng</button></div><div class="center"><b>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM<br>Độc lập - Tự do - Hạnh phúc</b><br>---------------</div><h1>${returnDoc?"BIÊN BẢN BÀN GIAO THIẾT BỊ VỀ KHO":esc(d.docType)}</h1><p class="center">Số: ${esc(d.docId)} · Giao dịch nguồn: ${esc(d.sourceId)}</p><p>(V/v: ${esc(d.purpose||d.docType)})</p><p>Hôm nay, ngày <b>${esc(d.docDate)}</b>, tại ${esc(d.place)}, chúng tôi gồm có:</p><div class="party"><b>I. ${senderLabel}</b><div class="line">Đơn vị / đại diện: ${esc(d.sender)}　Chức vụ: ${esc(d.senderTitle)}</div><div class="line">Số điện thoại: ${esc(d.senderPhone)}</div></div><div class="party"><b>II. ${recipientLabel}</b><div class="line">Đơn vị: ${esc(d.department||d.recipient)}　Đại diện: ${esc(d.recipient)}</div><div class="line">Chức vụ: ${esc(d.recipientTitle)}　Số điện thoại: ${esc(d.recipientPhone)}</div><div class="line">Nơi tiếp nhận: ${esc(d.receivePlace)}</div><div class="line">Nơi sử dụng / vị trí kiểm tra trước khi bàn giao: ${esc(d.usePlace)}</div></div><p>Hai bên cùng tiến hành giao nhận thiết bị với nội dung chi tiết như sau:</p><b>I. DANH MỤC THIẾT BỊ BÀN GIAO</b><table><thead><tr><th>STT</th><th>Tên tài sản / thiết bị</th><th>Số lượng</th><th>Tình trạng</th><th>Phụ kiện đi kèm</th></tr></thead><tbody>${items}</tbody></table>${d.packaging?`<p><b>Chi tiết đóng gói / đánh số thiết bị:</b><br>${esc(d.packaging).replace(/\n/g,"<br>")}</p>`:""}<p><b>Nội dung / mục đích:</b> ${esc(d.purpose||"—")}</p><p><b>Ghi chú / kết luận:</b> ${esc(d.note||"—")}</p><b>II. ĐIỀU KHOẢN VÀ TRÁCH NHIỆM QUẢN LÝ</b><p>1. Bên giao xác nhận bàn giao thiết bị, phụ kiện theo số lượng và tình trạng thực tế ghi tại biên bản.</p><p>2. Bên nhận kiểm tra, tiếp nhận và ghi nhận tình trạng thiết bị tại thời điểm bàn giao.</p><p>3. Biên bản được lập thành 02 bản có giá trị như nhau, mỗi bên giữ 01 bản để làm căn cứ theo dõi và quản lý.</p><div class="sign"><div><b>${signLeft}</b><br><i>(Ký, ghi rõ họ tên)</i><div class="space"></div><b>${esc(signLeftName||"")}</b></div><div><b>${signRight}</b><br><i>(Ký, ghi rõ họ tên)</i><div class="space"></div><b>${esc(signRightName||"")}</b></div></div></body></html>`);w.document.close();
}
async function deleteTransactionDocument(id){if(STATE.currentUser?.role!=="admin")return alert("Chỉ Admin được xóa biên bản.");if(!confirm(`Xóa biên bản ${id}? Giao dịch kho gốc không bị thay đổi.`))return;try{await callMutate("document.delete",{docId:id});await loadState();}catch(_){}}

function printLoanHandover(ids){
 const wanted=(Array.isArray(ids)?ids:[ids]).map(String);
 const loans=wanted.map(id=>(STATE.loans||[]).find(x=>String(x.id)===id)).filter(Boolean);
 if(!loans.length)return alert('Không tìm thấy phiếu mượn.');
 const borrowerKey=v=>String(v||'').trim().toLocaleLowerCase('vi');
 if(new Set(loans.map(l=>borrowerKey(l.borrower))).size>1)return alert('Chỉ có thể gộp biên bản các phiếu của cùng một người mượn. Hãy chọn lại các phiếu cùng người mượn.');
 const first=loans[0], esc=v=>escapeHtml(v==null?'':String(v));
 const today=new Date(), place=first.signingPlace||'Trường Đại học An Giang';
 const idsText=loans.map(l=>l.id).join(', ');
 const w=window.open('','_blank','width=980,height=800');
 if(!w)return alert('Trình duyệt đã chặn cửa sổ in. Hãy cho phép pop-up.');
 const items=loans.map((l,i)=>{const d=(STATE.devices||[]).find(x=>String(x.code)===String(l.deviceCode))||{};return `<tr><td class="center">${String(i+1).padStart(2,'0')}</td><td><b>${esc(l.deviceName||d.name||'')}</b><br>Mã thiết bị/danh mục: ${esc(l.deviceCode||'')}<br><small>Mã phiếu: ${esc(l.id)}</small></td><td class="center">${Number(l.quantity||0).toLocaleString('vi-VN')} ${esc(l.unit||d.unit||'cái')}</td><td>${esc(l.condition||'Hoạt động tốt')}</td><td>${esc(l.accessories||'')}</td></tr>`}).join('');
 const receivePlace=first.receivePlace||first.department||'', usePlace=first.usePlace||first.place||'';
 w.document.open();w.document.write(`<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Biên bản bàn giao ${esc(idsText)}</title><style>
 @page{size:A4;margin:18mm 17mm}*{box-sizing:border-box}body{font-family:"Times New Roman",serif;color:#111;font-size:13pt;line-height:1.35;margin:0}h1{font-size:16pt;text-align:center;margin:18px 0 4px;text-transform:uppercase}h2{font-size:13pt;text-align:center;margin:0 0 18px;font-weight:normal}.national{text-align:center;font-weight:bold}.sub{text-align:center}.center{text-align:center}.meta{margin:12px 0}.party{margin:10px 0 14px;page-break-inside:avoid}.party-title{font-weight:bold;text-transform:uppercase;margin-bottom:4px}.line{margin:3px 0}.section{font-weight:bold;margin:15px 0 7px}table{width:100%;border-collapse:collapse;margin:7px 0 12px}th,td{border:1px solid #333;padding:6px 7px;vertical-align:top}th{text-align:center}.terms p{margin:5px 0}.signatures{display:grid;grid-template-columns:1fr 1fr;gap:35px;margin-top:26px;text-align:center;page-break-inside:avoid}.sign-title{font-weight:bold;text-transform:uppercase}.sign-space{height:85px}.sign-name{font-weight:bold}.toolbar{font-family:Arial,sans-serif;margin:0 auto 18px;display:flex;gap:8px;justify-content:center}.toolbar button{padding:9px 14px;cursor:pointer}input{font:inherit;border:0;border-bottom:1px dotted #888;background:transparent;padding:0 2px}input:focus{outline:1px solid #aaa}@media print{.toolbar{display:none}input{border-bottom:0}}
 </style></head><body><div class="toolbar"><button onclick="window.print()">In / Lưu PDF</button><button onclick="window.close()">Đóng</button></div>
 <div class="national">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</div><div class="national">Độc lập - Tự do - Hạnh phúc</div><div class="sub">--------------------</div>
 <h1>Biên bản bàn giao tài sản / thiết bị</h1><h2>(V/v: Bàn giao thiết bị theo ${loans.length>1?'các phiếu':'phiếu'} ${esc(idsText)})</h2>
 <div class="meta">Hôm nay, ngày <b>${esc(loanDate(first.loanDate))}</b>, tại <input value="${esc(place)}" style="width:55%">, chúng tôi gồm có:</div>
 <div class="party"><div class="party-title">1. BÊN GIAO (PHÒNG QUẢN TRỊ THIẾT BỊ)</div><div class="line">Đại diện: <input value="${esc(first.handoverBy||STATE.currentUser?.displayName||STATE.currentUser?.username||'')}" style="width:75%"></div><div class="line">Chức vụ: <input placeholder="Nhập chức vụ bên giao" style="width:75%"></div><div class="line">Số điện thoại: <input placeholder="Nhập số điện thoại bên giao" style="width:70%"></div></div>
 <div class="party"><div class="party-title">2. BÊN NHẬN</div><div class="line">Đơn vị: <input value="${esc(first.department||'')}" style="width:80%"></div><div class="line">Đại diện: <input value="${esc(first.borrower||'')}" style="width:75%"></div><div class="line">Chức vụ: <input placeholder="Nhập chức vụ bên nhận" style="width:75%"></div><div class="line">Số điện thoại: <input placeholder="Nhập số điện thoại bên nhận" style="width:70%"></div></div>
 <p>Hai bên tiến hành giao nhận thiết bị với nội dung chi tiết như sau:</p><div class="section">I. DANH MỤC THIẾT BỊ BÀN GIAO</div>
 <table><thead><tr><th style="width:7%">STT</th><th>Tên tài sản / thiết bị</th><th style="width:15%">Số lượng</th><th style="width:20%">Tình trạng</th><th style="width:22%">Phụ kiện đi kèm</th></tr></thead><tbody>${items}</tbody></table>
 <div class="line"><b>Mã phiếu mượn:</b> ${esc(idsText)}</div><div class="line"><b>Nguồn bàn giao:</b> ${esc([...new Set(loans.map(l=>l.sourceLocation||''))].filter(Boolean).join('; '))}</div>
 <div class="line"><b>Nơi nhận:</b> <input value="${esc(receivePlace)}" style="width:78%"></div><div class="line"><b>Nơi sử dụng:</b> <input value="${esc(usePlace)}" style="width:78%"></div><div class="line"><b>Mục đích:</b> <input value="${esc(first.purpose||'')}" style="width:82%"></div>
 <div class="line"><b>Hạn trả:</b> ${esc([...new Set(loans.map(l=>loanDate(l.dueDate)))].join('; '))} &nbsp; <b>Ghi chú:</b> ${esc([...new Set(loans.map(l=>l.note||'').filter(Boolean))].join('; ')||'—')}</div>
 <div class="section">II. ĐIỀU KHOẢN VÀ TRÁCH NHIỆM QUẢN LÝ</div><div class="terms"><p>1. Bên nhận xác nhận đã kiểm tra và nhận số lượng thiết bị, phụ kiện theo tình trạng thực tế ghi tại biên bản.</p><p>2. Bên nhận có trách nhiệm quản lý, sử dụng thiết bị đúng mục đích và bảo quản theo quy định của đơn vị.</p><p>3. Khi phát sinh sự cố kỹ thuật, mất mát hoặc hư hỏng, bên nhận thông báo kịp thời cho bên giao để phối hợp xử lý.</p><p>4. Biên bản này gắn với các phiếu mượn ${esc(idsText)}; việc hoàn trả được ghi nhận theo từng phiếu trả tương ứng.</p></div><p>Biên bản được lập thành 02 bản, mỗi bên giữ 01 bản để theo dõi và thực hiện.</p>
 <div class="signatures"><div><div class="sign-title">ĐẠI DIỆN BÊN GIAO</div><div>(Ký, ghi rõ họ tên)</div><div class="sign-space"></div><div class="sign-name">${esc(first.handoverBy||STATE.currentUser?.displayName||STATE.currentUser?.username||'')}</div></div><div><div class="sign-title">ĐẠI DIỆN BÊN NHẬN</div><div>(Ký, ghi rõ họ tên)</div><div class="sign-space"></div><div class="sign-name">${esc(first.borrower||'')}</div></div></div></body></html>`);w.document.close();
}
function printSelectedLoanHandover(){
 const ids=[...document.querySelectorAll('.loan-merge-check:checked')].map(el=>el.value);
 if(ids.length<2)return alert('Hãy chọn ít nhất 2 phiếu mượn để gộp biên bản.');
 const selected=ids.map(id=>(STATE.loans||[]).find(l=>String(l.id)===String(id))).filter(Boolean);
 const key=v=>String(v||'').trim().toLocaleLowerCase('vi');
 if(new Set(selected.map(l=>key(l.borrower))).size>1)return alert('Các phiếu được chọn phải cùng một người mượn.');
 printLoanHandover(ids);
}
function toggleLoanMergeChecks(master){document.querySelectorAll('.loan-merge-check').forEach(el=>el.checked=master.checked);}

function viewLoan(id){const l=(STATE.loans||[]).find(x=>String(x.id)===String(id));if(!l)return alert('Không tìm thấy phiếu mượn.');const rows=[['Mã phiếu',l.id],['Thiết bị',`${l.deviceCode||''} — ${l.deviceName||''}`],['Nguồn',`${l.sourceType==='usage'?'Phòng/nơi sử dụng':'Kho'}: ${l.sourceLocation||''}`],['Người mượn',l.borrower],['Đơn vị',l.department],['Ngày mượn',loanDate(l.loanDate)],['Hạn trả',loanDate(l.dueDate)],['Số lượng mượn',l.quantity],['Đã trả',l.returnedQuantity||0],['Còn phải trả',loanActiveQty(l)],['Mục đích',l.purpose],['Nơi nhận',l.receivePlace||l.department],['Nơi sử dụng',l.usePlace||l.place],['Người bàn giao',l.handoverBy],['Ghi chú',l.note],['Lịch sử trả',(l.returns||[]).map(r=>`${r.returnDate||''}: ${r.quantity} ${l.unit||'cái'}; ${r.condition||''}; ${r.note||''}`).join('\n')]];showRecordDialog(`Chi tiết phiếu mượn ${l.id}`,`<div class="form-grid">${rows.map(([k,v])=>`<div><label>${escapeHtml(k)}</label><div style="padding:8px 0;white-space:pre-wrap;overflow-wrap:anywhere">${escapeHtml(v||'—')}</div></div>`).join('')}</div>`);}
function editLoan(id){if(STATE.currentUser?.role!=='admin')return alert('Chỉ Admin được sửa phiếu mượn.');const l=(STATE.loans||[]).find(x=>String(x.id)===String(id));if(!l)return alert('Không tìm thấy phiếu mượn.');
 showRecordDialog(`Sửa chi tiết phiếu mượn ${l.id}`,`<p class="muted">Để tránh sai lệch tồn kho, không thể sửa thiết bị, nguồn, số lượng mượn hoặc lịch sử trả ở màn hình này.</p><form id="editLoanRecordForm"><label>Người mượn<input name="borrower" required value="${escapeAttr(l.borrower||'')}"></label><label>Đơn vị / phòng ban<input name="department" value="${escapeAttr(l.department||'')}"></label><label>Ngày mượn<input type="date" name="loanDate" value="${escapeAttr(l.loanDate||'')}"></label><label>Hạn trả<input type="date" name="dueDate" value="${escapeAttr(l.dueDate||'')}"></label><label>Mục đích<input name="purpose" value="${escapeAttr(l.purpose||'')}"></label><label>Nơi nhận<input name="receivePlace" value="${escapeAttr(l.receivePlace||l.department||'')}"></label><label>Nơi sử dụng<input name="usePlace" value="${escapeAttr(l.usePlace||l.place||'')}"></label><label>Người bàn giao<input name="handoverBy" value="${escapeAttr(l.handoverBy||'')}"></label><label>Ghi chú<textarea name="note" rows="3">${escapeHtml(l.note||'')}</textarea></label><div class="modal-actions"><button type="button" class="secondary" onclick="document.getElementById('recordDetailDialog').classList.remove('active')">Hủy</button><button class="primary" type="submit">Lưu thay đổi</button></div></form>`);
 document.getElementById('editLoanRecordForm').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);const loanDate=f.get('loanDate'),dueDate=f.get('dueDate');if(dueDate&&loanDate&&dueDate<loanDate)return alert('Hạn trả không được trước ngày mượn.');try{await callMutate('loan.edit',{loanId:id,borrower:f.get('borrower'),department:f.get('department'),loanDate,dueDate,purpose:f.get('purpose'),receivePlace:f.get('receivePlace'),usePlace:f.get('usePlace'),place:f.get('usePlace'),handoverBy:f.get('handoverBy'),note:f.get('note')});document.getElementById('recordDetailDialog').classList.remove('active');await loadState();alert('Đã cập nhật chi tiết phiếu mượn.');}catch(_){} };}

async function deleteMovementHistory(id) {
  if (STATE.currentUser?.role !== "admin") return alert("Chỉ Admin mới được xóa lịch sử.");
  const record = STATE.movements.find(m => String(m.id) === String(id));
  if (!record) return alert("Không tìm thấy bản ghi lịch sử.");
  const isBatch = Boolean(record.batchId);
  const scope = isBatch ? `toàn bộ nhật ký của phiếu hàng loạt ${record.batchId}` : `bản ghi ${record.id}`;
  if (!confirm(`XÓA LỊCH SỬ?

Bạn sắp xóa ${scope}.

Thao tác này chỉ xóa nhật ký, KHÔNG thay đổi trạng thái, vị trí hoặc số lượng thiết bị. Không thể khôi phục lịch sử đã xóa.

Bạn đã sao lưu dữ liệu chưa?`)) return;
  try {
    await callMutate("movement.delete", { id });
    await loadState();
    alert("Đã xóa nhật ký. Dữ liệu thiết bị/kho không bị thay đổi.");
  } catch (e) { /* API hiển thị lỗi */ }
}

async function cancelMovement(id) {
  if (!id) return alert("Phiếu này thiếu mã định danh nên không thể hủy an toàn.");
  const record = STATE.movements.find(m => String(m.id) === String(id));
  if (!record) return alert("Không tìm thấy phiếu. Hãy tải lại trang.");
  if (record.cancelled || record.cancelledAt) return alert("Phiếu này đã được hủy.");
  if (!record.deviceBefore || !record.deviceAfter) return alert("Phiếu cũ không có dữ liệu trước/sau giao dịch. Không thể hoàn tác an toàn.");
  const scope = record.batchId ? `Toàn bộ phiếu hàng loạt ${record.batchId}` : `Phiếu ${record.id}`;
  const reason = prompt(`${scope}
${record.type || "Giao dịch"} · ${record.deviceCode || "Không rõ mã"}

Nhập lý do hủy (bắt buộc):`, "Tạo nhầm phiếu trong giai đoạn thử nghiệm");
  if (reason === null) return;
  if (reason.trim().length < 3) return alert("Lý do hủy phải có ít nhất 3 ký tự.");
  if (!confirm(`XÁC NHẬN HỦY VÀ HOÀN TÁC?

${scope}
${record.type || "Giao dịch"}

Hệ thống sẽ kiểm tra toàn bộ tài sản trước khi thay đổi. Nếu có giao dịch tiếp theo hoặc dữ liệu không khớp, toàn bộ thao tác sẽ bị từ chối. Nhật ký sẽ được giữ lại và đánh dấu ĐÃ HỦY.`)) return;
  try {
    await callMutate("movement.cancel", { id, reason: reason.trim() });
    await loadState();
    alert("Đã hủy phiếu và hoàn tác dữ liệu. Lịch sử được giữ lại.");
  } catch (e) { /* API hiển thị lỗi */ }
}

// THEO DÕI THIẾT BỊ HỎNG, SỬA CHỮA, THANH LÝ
function dispositionRows() {
  const rows = [];
  for (const d of STATE.devices) {
    if (d.trackingMode === "quantity") {
      for (const [loc, qty] of Object.entries(d.damagedByLocation || {})) if (Number(qty) > 0) rows.push({ code:d.code, name:d.name, category:d.category, type:"Hỏng / Bảo hành", location:loc, quantity:Number(qty), unit:d.unit||"cái", status:"Chờ xử lý", note:d.notes||"" });
      for (const [loc, qty] of Object.entries(d.usageDamagedByLocation || {})) if (Number(qty) > 0) rows.push({ code:d.code, name:d.name, category:d.category, type:"Hỏng tại nơi sử dụng", location:loc, quantity:Number(qty), unit:d.unit||"cái", status:"Chờ xử lý", note:d.notes||"" });
      for (const [loc, qty] of Object.entries(d.repairByLocation || {})) if (Number(qty) > 0) rows.push({ code:d.code, name:d.name, category:d.category, type:"Đang sửa chữa", location:loc, quantity:Number(qty), unit:d.unit||"cái", status:"Đang sửa chữa", note:d.notes||"" });
      for (const [loc, qty] of Object.entries(d.usageRepairByLocation || {})) if (Number(qty) > 0) rows.push({ code:d.code, name:d.name, category:d.category, type:"Sửa chữa tại nơi sử dụng", location:loc, quantity:Number(qty), unit:d.unit||"cái", status:"Đang sửa chữa", note:d.notes||"" });
      for (const [loc, qty] of Object.entries(d.disposedByLocation || {})) if (Number(qty) > 0) rows.push({ code:d.code, name:d.name, category:d.category, type:"Thanh lý", location:loc, quantity:Number(qty), unit:d.unit||"cái", status:"Thanh lý / Chờ bàn giao", note:d.notes||"" });
    } else {
      if (/hỏng|bảo hành/i.test(d.status || "")) rows.push({ code:d.code, name:d.name, category:d.category, type:"Hỏng / Bảo hành", location:d.location || d.usageLocation || "Chưa xác định", quantity:1, unit:d.unit||"cái", status:d.status, note:d.notes||"" });
      if (/đang sửa chữa/i.test(d.status || "")) rows.push({ code:d.code, name:d.name, category:d.category, type:"Đang sửa chữa", location:d.location || "Chưa xác định", quantity:1, unit:d.unit||"cái", status:d.status, note:d.notes||"" });
      if (/thanh lý/i.test(d.status || "")) rows.push({ code:d.code, name:d.name, category:d.category, type:"Thanh lý", location:d.location || "Chưa xác định", quantity:1, unit:d.unit||"cái", status:d.status, note:d.notes||"" });
    }
  }
  return rows;
}
function getFilteredDispositionRows() {
  const query = (document.getElementById("dispositionSearch")?.value || "").trim().toLowerCase();
  const type = document.getElementById("dispositionTypeFilter")?.value || "";
  const location = document.getElementById("dispositionLocationFilter")?.value || "";
  return dispositionRows().filter(r => (!type || r.type === type) && (!location || r.location === location) && (!query || [r.code,r.name,r.category,r.location,r.status,r.note,r.type].some(v => String(v||"").toLowerCase().includes(query))));
}
function resetDispositionFilters() {
  ["dispositionSearch", "dispositionTypeFilter", "dispositionLocationFilter"].forEach(id => { const el = document.getElementById(id); if (el) el.value = ""; });
  renderDisposition();
}
function renderDisposition() {
  const body = document.getElementById("dispositionTableBody"); if (!body) return;
  const all = dispositionRows();
  const locationSelect = document.getElementById("dispositionLocationFilter");
  if (locationSelect) {
    const current = locationSelect.value;
    const locations = [...new Set(all.map(r => r.location).filter(Boolean))].sort((a,b) => a.localeCompare(b, "vi"));
    locationSelect.innerHTML = `<option value="">-- Tất cả kho/vị trí --</option>` + locations.map(loc => `<option value="${escapeAttr(loc)}">${escapeHtml(loc)}</option>`).join("");
    if (locations.includes(current)) locationSelect.value = current;
  }
  const filtered = getFilteredDispositionRows();
  const counts = { total: all.reduce((n,r)=>n+r.quantity,0), disposed: all.filter(r=>r.type==="Thanh lý").reduce((n,r)=>n+r.quantity,0), damaged: all.filter(r=>r.type.toLowerCase().includes("hỏng")||r.type.includes("Bảo hành")).reduce((n,r)=>n+r.quantity,0), repair: all.filter(r=>r.type.toLowerCase().includes("sửa chữa")).reduce((n,r)=>n+r.quantity,0) };
  const set = (id,val) => { const el=document.getElementById(id); if(el) el.textContent=Number(val).toLocaleString("vi-VN"); };
  set("dispositionTotal", counts.total); set("dispositionDisposed", counts.disposed); set("dispositionDamaged", counts.damaged); set("dispositionRepair", counts.repair);
  body.innerHTML = filtered.map(r => {
    let action = `<span class="muted" title="Không có thao tác phù hợp cho trạng thái này">—</span>`;
    if (r.type === "Hỏng / Bảo hành" || r.type === "Đang sửa chữa") {
      // Hiện cả hai thao tác để cho phép quy trình đầy đủ hoặc nhận lại trực tiếp nếu bỏ qua bước chuyển sửa chữa.
      action = `<div class="disposition-actions">
        <button type="button" class="icon-action" title="Chuyển sang sửa chữa" aria-label="Chuyển sang sửa chữa" onclick="openRepairStartMovement('${escapeAttr(r.code)}','${escapeAttr(r.type)}','${escapeAttr(r.location)}')">🛠</button>
        <button type="button" class="icon-action" title="Nhận lại sau sửa chữa/bảo hành" aria-label="Nhận lại sau sửa chữa/bảo hành" onclick="openRepairReturnMovement('${escapeAttr(r.code)}','${escapeAttr(r.type)}','${escapeAttr(r.location)}')">↩</button>
      </div>`;
    }
    return `<tr><td><b>${escapeHtml(r.code)}</b></td><td>${escapeHtml(r.name||"")}</td><td>${escapeHtml(r.category||"")}</td><td><span class="badge ${r.type==="Thanh lý"?"badge-danger":"badge-secondary"}">${escapeHtml(r.type)}</span></td><td><b>${escapeHtml(r.location)}</b></td><td>${Number(r.quantity).toLocaleString("vi-VN")} ${escapeHtml(r.unit)}</td><td>${escapeHtml(r.status)}</td><td>${escapeHtml(r.note)}</td><td>${action}</td></tr>`;
  }).join("") || `<tr><td colspan="9" class="muted" style="text-align:center;padding:20px;">Không có thiết bị/vật tư phù hợp.</td></tr>`;
  const count = document.getElementById("dispositionResultCount"); if(count) count.textContent=`Hiển thị ${filtered.length} dòng quản lý xử lý`;
  applyTablePagination("dispositionTableBody", "disposition");
}
// Mở sẵn phiếu chuyển thiết bị từ trạng thái hỏng/bảo hành sang đang sửa chữa.
function openRepairStartMovement(deviceCode, rowType, location) {
  const dev = STATE.devices.find(d => String(d.code).toLowerCase() === String(deviceCode).toLowerCase());
  if (!dev) return alert("Không tìm thấy thiết bị. Hãy tải lại dữ liệu rồi thử lại.");
  openMovementModal(dev.code);
  setElementValueSafe("movType", "Chuyển sang sửa chữa", true);
  const source = document.getElementById("movDamageSourceType");
  if (source) source.value = "damaged";
  handleMovementTypeChange();
  const from = document.getElementById("movFromLocation");
  if (from && Array.from(from.options).some(o => o.value === location)) from.value = location;
  const note = document.getElementById("movNote");
  if (note && !note.value) note.value = `Chuyển sang sửa chữa/bảo hành (${rowType})`;
  const title = document.getElementById("movementModalTitle");
  if (title) title.textContent = `Chuyển sang sửa chữa — ${dev.code}`;
}

// Mở sẵn phiếu nhận lại sau sửa chữa/bảo hành từ danh sách theo dõi.
function openRepairReturnMovement(deviceCode, rowType, location) {
  const dev = STATE.devices.find(d => String(d.code).toLowerCase() === String(deviceCode).toLowerCase());
  if (!dev) return alert("Không tìm thấy thiết bị. Hãy tải lại dữ liệu rồi thử lại.");
  openMovementModal(dev.code);
  setElementValueSafe("movType", "Đã sửa xong / Nhập lại kho", true);
  const source = document.getElementById("movDamageSourceType");
  if (source) source.value = "warehouse";
  // Chọn vị trí nguồn nếu vị trí này là kho đang theo dõi hỏng/sửa chữa.
  const from = document.getElementById("movFromLocation");
  if (from && Array.from(from.options).some(o => o.value === location)) from.value = location;
  const note = document.getElementById("movNote");
  if (note && !note.value) note.value = `Nhận lại sau sửa chữa/bảo hành (${rowType})`;
  const title = document.getElementById("movementModalTitle");
  if (title) title.textContent = `Nhận lại sau sửa chữa/bảo hành — ${dev.code}`;
  handleMovementTypeChange();
  // handleMovementTypeChange có thể làm mới danh sách nguồn; đặt lại nguồn sau khi cập nhật.
  if (from && Array.from(from.options).some(o => o.value === location)) from.value = location;
}
function exportDispositionCSV() {
  const rows = getFilteredDispositionRows();
  const out = [["Mã thiết bị/vật tư","Tên","Danh mục","Nghiệp vụ","Kho/vị trí quản lý","Số lượng","Đơn vị","Trạng thái","Ghi chú"], ...rows.map(r=>[r.code,r.name,r.category,r.type,r.location,r.quantity,r.unit,r.status,r.note])];
  downloadCSV(`theo_doi_hong_sua_chua_thanh_ly_${new Date().toISOString().slice(0,10)}.csv`, out);
}

// ----------------------------------------------------
// XEM CHI TIẾT TÀI SẢN THEO KHO / DANH MỤC / NƠI SỬ DỤNG
// ----------------------------------------------------
let entityInventoryState = { type: "", key: "", rows: [] };
function entityInventoryContainer(type) {
  return document.getElementById(type === "warehouse" ? "warehouseInventoryDetail" : type === "usage" ? "usageInventoryDetail" : "categoryInventoryDetail");
}
function entityInventoryQuantity(device, type, key) {
  if (type === "warehouse") return getWarehouseQuantityAtLocation(device, key);
  if (type === "usage") return getDeviceUsageAtLocation(device, key);
  if (device.trackingMode === "quantity") return Math.max(0, sumQtyMap(device.stockByLocation) + sumQtyMap(device.usageByLocation) + sumQtyMap(device.damagedByLocation) + sumQtyMap(device.usageDamagedByLocation) + sumQtyMap(device.repairByLocation) + sumQtyMap(device.usageRepairByLocation) + sumQtyMap(device.disposedByLocation));
  return Number(device.quantity) > 0 ? Number(device.quantity) : 1;
}
function openEntityInventory(type, key) {
  if (!["warehouse", "usage", "category"].includes(type)) return;
  entityInventoryState = { type, key, rows: [] };
  ["warehouse", "usage", "category"].forEach(t => { const el = entityInventoryContainer(t); if (el) { el.classList.add("hidden"); el.innerHTML = ""; } });
  const el = entityInventoryContainer(type); if (!el) return;
  const title = type === "warehouse" ? "Kho lưu trữ" : type === "usage" ? "Nơi sử dụng" : "Danh mục thiết bị";
  el.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:start;gap:12px;flex-wrap:wrap"><div><h3 style="margin:0 0 5px">${title}: ${escapeHtml(key)}</h3><p class="muted" style="margin:0">Danh sách tài sản/vật tư được ghi nhận trong mục này. Số lượng được tính theo trạng thái và vị trí tương ứng.</p></div><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="primary" data-act="entity-inventory-export">Xuất báo cáo CSV</button><button type="button" class="secondary" data-act="entity-inventory-close">Đóng</button></div></div><div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:12px 0"><input id="entityInventorySearch" type="search" placeholder="Tìm mã, tên, model, serial..." style="max-width:360px;flex:1"><span id="entityInventoryCount" class="muted"></span></div><div style="overflow-x:auto"><table class="table"><thead><tr><th>STT</th><th>Mã quản lý</th><th>Tên thiết bị/vật tư</th><th>Danh mục</th><th>Model / Serial</th><th>Số lượng tại mục</th><th>Đơn vị</th><th>Tình trạng</th></tr></thead><tbody id="entityInventoryRows"></tbody></table></div>`;
  el.classList.remove("hidden");
  const devices = (STATE.devices || []).filter(d => {
    const qty = entityInventoryQuantity(d, type, key);
    return type === "category" ? String(d.category || "").trim().toLowerCase() === String(key).trim().toLowerCase() : qty > 0;
  });
  entityInventoryState.rows = devices.map(d => ({ device:d, quantity: entityInventoryQuantity(d,type,key) }));
  renderEntityInventoryRows();
  el.scrollIntoView({behavior:"smooth",block:"start"});
}
function renderEntityInventoryRows() {
  const body = document.getElementById("entityInventoryRows"); if (!body) return;
  const q = String(document.getElementById("entityInventorySearch")?.value || "").trim().toLowerCase();
  const rows = entityInventoryState.rows.filter(({device:d}) => !q || [d.code,d.name,d.model,d.serial,d.category,d.notes].some(v => String(v || "").toLowerCase().includes(q)));
  body.innerHTML = rows.map(({device:d,quantity},i) => `<tr><td>${i+1}</td><td><b>${escapeHtml(d.code || "—")}</b></td><td>${escapeHtml(d.name || d.code || "—")}</td><td>${escapeHtml(d.category || "—")}</td><td>${escapeHtml([d.model,d.serial].filter(Boolean).join(" / ") || "—")}</td><td>${Number(quantity || 0).toLocaleString("vi-VN")}</td><td>${escapeHtml(d.unit || "cái")}</td><td>${escapeHtml(displayDeviceStatus(d))}</td></tr>`).join("") || `<tr><td colspan="8" class="muted">Không có thiết bị phù hợp với điều kiện tìm kiếm.</td></tr>`;
  const count = document.getElementById("entityInventoryCount"); if (count) count.textContent = `${rows.length} / ${entityInventoryState.rows.length} mã · Tổng số lượng: ${rows.reduce((s,r)=>s+Number(r.quantity||0),0).toLocaleString("vi-VN")}`;
}
function exportEntityInventory() {
  const q = String(document.getElementById("entityInventorySearch")?.value || "").trim().toLowerCase();
  const rows = entityInventoryState.rows.filter(({device:d}) => !q || [d.code,d.name,d.model,d.serial,d.category,d.notes].some(v => String(v || "").toLowerCase().includes(q)));
  const typeName = entityInventoryState.type === "warehouse" ? "Kho lưu trữ" : entityInventoryState.type === "usage" ? "Nơi sử dụng" : "Danh mục";
  const data = [["Loại báo cáo",typeName],["Tên mục",entityInventoryState.key],["Ngày xuất",new Date().toLocaleString("vi-VN")],[],["Mã quản lý","Tên tài sản/vật tư","Danh mục","Model","Serial/MAC","Số lượng tại mục","Đơn vị tính","Tình trạng","Ghi chú"], ...rows.map(({device:d,quantity})=>[d.code||"",d.name||"",d.category||"",d.model||"",d.serial||"",quantity,d.unit||"cái",displayDeviceStatus(d),d.notes||""])];
  downloadCSV(`bao_cao_${entityInventoryState.type}_${new Date().toISOString().slice(0,10)}.csv`,data);
}
function closeEntityInventory() {
  ["warehouse","usage","category"].forEach(t=>{const el=entityInventoryContainer(t);if(el){el.classList.add("hidden");el.innerHTML="";}});
  entityInventoryState={type:"",key:"",rows:[]};
}

// ----------------------------------------------------
// VỊ TRÍ & KHO (LOCATIONS)
// ----------------------------------------------------
function renderLocations() {
  const tbody = document.getElementById("locationTableBody"); if (!tbody) return;
  const isAdmin = STATE.currentUser?.role === "admin";
  tbody.innerHTML = STATE.locations.map((loc, idx) => {
    const count = STATE.devices.reduce((sum, d) => sum + (d.trackingMode === "quantity" ? Number((d.stockByLocation || {})[loc] || 0) + Number((d.damagedByLocation || {})[loc] || 0) + Number((d.repairByLocation || {})[loc] || 0) + Number((d.disposedByLocation || {})[loc] || 0) : (d.status !== "Đang sử dụng" && d.location === loc ? 1 : 0)), 0);
    return `<tr><td>${idx + 1}</td><td><button type="button" class="link-button" data-act="entity-inventory" data-type="warehouse" data-val="${escapeAttr(loc)}" title="Xem danh sách thiết bị trong kho"><b>${escapeHtml(loc)}</b> ↗</button></td><td><span class="badge badge-secondary">${count.toLocaleString("vi-VN")} đơn vị</span></td>${isAdmin ? `<td style="text-align:right;"><button type="button" data-act="rename-loc" data-val="${escapeAttr(loc)}">Đổi tên</button> <button type="button" data-act="del-loc" data-val="${escapeAttr(loc)}" style="color:red">Xóa</button></td>` : `<td></td>`}</tr>`;
  }).join("");
  applyTablePagination("locationTableBody", "locations");
}
async function openAddLocationModal() { const name = prompt("Nhập tên kho lưu trữ mới:"); if (!name || !name.trim()) return; try { await callMutate("location.add", { name: name.trim() }); await loadState(); } catch(e) {} }
async function renameLocation(oldName) { const newName = prompt(`Đổi tên kho "${oldName}" thành:`, oldName); if (!newName || !newName.trim() || newName.trim() === oldName) return; try { await callMutate("location.update", { oldName, newName: newName.trim() }); await loadState(); } catch(e) {} }
async function deleteLocation(name) { if (!confirm(`Bạn có chắc muốn xóa kho "${name}"?`)) return; try { await callMutate("location.delete", { name }); await loadState(); } catch(e) {} }
function renderUsageLocations() {
  const tbody = document.getElementById("usageLocationTableBody"); if (!tbody) return;
  const isAdmin = STATE.currentUser?.role === "admin";
  tbody.innerHTML = STATE.usageLocations.map((l, idx) => { const name = l.name || l; const qty = STATE.devices.reduce((sum,d) => sum + getDeviceUsageAtLocation(d,name),0); return `<tr><td>${idx+1}</td><td><button type="button" class="link-button" data-act="entity-inventory" data-type="usage" data-val="${escapeAttr(name)}" title="Xem thiết bị tại nơi sử dụng"><b>${escapeHtml(name)}</b> ↗</button></td><td>${escapeHtml(l.department || "-")}</td><td>${escapeHtml(l.manager || "-")}</td><td>${escapeHtml(l.address || "-")}</td><td><span class="badge badge-secondary">${qty.toLocaleString("vi-VN")}</span></td><td>${isAdmin ? (l.legacy ? `<button type="button" data-act="edit-usage-loc" data-val="${escapeAttr(name)}">Khai báo</button>` : `<button type="button" data-act="edit-usage-loc" data-val="${escapeAttr(l.id || name)}">Sửa</button> <button type="button" data-act="del-usage-loc" data-val="${escapeAttr(l.id || name)}" style="color:#b91c1c">Xóa</button>`) : (l.legacy ? `<span class="badge badge-danger">Chưa chuẩn hóa</span>` : "")}</td></tr>`; }).join("") || `<tr><td colspan="7" class="muted">Chưa có nơi sử dụng.</td></tr>`;
  applyTablePagination("usageLocationTableBody", "usageLocations");
}
function openUsageLocationModal(idOrName = null) {
  const found = idOrName ? STATE.usageLocations.find(l => String(l.id || l.name || l) === String(idOrName) || String(l.name || l) === String(idOrName)) : null;
  const title = document.getElementById("usageLocationModalTitle"); if (title) title.innerText = found ? "Sửa nơi sử dụng" : "Thêm nơi sử dụng";
  setElementValueSafe("usageLocationId", found?.id || ""); setElementValueSafe("usageLocationOldName", found?.name || found || ""); setElementValueSafe("usageLocationName", found?.name || found || "");
  setElementValueSafe("usageLocationDepartment", found?.department || ""); setElementValueSafe("usageLocationManager", found?.manager || ""); setElementValueSafe("usageLocationAddress", found?.address || ""); showModalById("usageLocationModal");
}
async function saveUsageLocation(e) { e.preventDefault(); const id = document.getElementById("usageLocationId").value, oldName = document.getElementById("usageLocationOldName").value; const found = STATE.usageLocations.find(l => String(l.name || l).toLowerCase() === String(oldName).toLowerCase()); const payload = { id, oldName, name: document.getElementById("usageLocationName").value.trim(), department: document.getElementById("usageLocationDepartment").value.trim(), manager: document.getElementById("usageLocationManager").value.trim(), address: document.getElementById("usageLocationAddress").value.trim() }; const action = found?.legacy || (!id && !oldName) ? "usage-location.add" : "usage-location.update"; try { await callMutate(action, payload); closeModal("usageLocationModal"); await loadState(); } catch(e) {} }
async function deleteUsageLocation(idOrName) { const found = STATE.usageLocations.find(l => String(l.id || l.name || l) === String(idOrName) || String(l.name || l) === String(idOrName)); if (!found || !confirm(`Xóa nơi sử dụng "${found.name || found}"? Chỉ xóa được khi không còn hàng tại đây.`)) return; try { await callMutate("usage-location.delete", { id: found.id || "", name: found.name || found }); await loadState(); } catch(e) {} }

// ----------------------------------------------------
// DANH MỤC (CATEGORIES)
// ----------------------------------------------------
function renderCategories() {
  const tbody = document.getElementById("categoryTableBody");
  if (!tbody) return;
  const isAdmin = STATE.currentUser?.role === "admin";

  tbody.innerHTML = STATE.categories.map((cat, idx) => {
    const count = STATE.devices.filter(d => String(d.category).trim().toLowerCase() === String(cat).trim().toLowerCase()).reduce((sum, d) => sum + (Number(d.quantity) || 1), 0);
    return `
      <tr>
        <td>${idx + 1}</td>
        <td><button type="button" class="link-button" data-act="entity-inventory" data-type="category" data-val="${escapeAttr(cat)}" title="Xem thiết bị thuộc danh mục này"><b>${escapeHtml(cat)}</b> ↗</button></td>
        <td><b>${escapeHtml(unitForCategory(cat))}</b></td>
        <td><span class="badge badge-secondary">${count} thiết bị</span></td>
        ${isAdmin ? `
          <td style="text-align:right;">
            <button type="button" data-act="unit-cat" data-val="${cat}" style="cursor:pointer; margin-right:5px;">Đổi đơn vị</button>
            <button type="button" data-act="rename-cat" data-val="${cat}" style="cursor:pointer; margin-right:5px;">Đổi tên</button>
            <button type="button" data-act="del-cat" data-val="${cat}" style="color:red; cursor:pointer;">Xóa</button>
          </td>` : `<td></td>`}
      </tr>
    `;
  }).join("");
  applyTablePagination("categoryTableBody", "categories");
}

async function openAddCategoryModal() {
  const name = prompt("Nhập tên danh mục mới:");
  if (!name || !name.trim()) return;
  const unit = prompt("Đơn vị tính mặc định cho danh mục này:", defaultUnitForCategory(name.trim()));
  if (!unit || !unit.trim()) return;
  await callMutate("category.add", { name: name.trim(), unit: unit.trim() });
  await loadState();
}

async function editCategoryUnit(category) {
  const current = unitForCategory(category);
  const unit = prompt(`Đơn vị tính mặc định của danh mục "${category}":`, current);
  if (!unit || !unit.trim()) return;
  const result = await callMutate("category.unit.update", { name: category, unit: unit.trim() });
  if (result && result.error) return;
  await loadState();
}

async function renameCategory(oldName) {
  const newName = prompt(`Đổi tên danh mục "${oldName}" thành:`, oldName);
  if (!newName || !newName.trim() || newName.trim() === oldName) return;
  await callMutate("category.update", { oldName, newName: newName.trim() });
  await loadState();
}

async function deleteCategory(name) {
  if (!confirm(`Bạn có chắc muốn xóa danh mục "${name}"?`)) return;
  await callMutate("category.delete", { name });
  await loadState();
}

// NẠP DỮ LIỆU SELECT DROPDOWN
function populateSelects() {
  const catOptions = STATE.categories.map(c => `<option value="${escapeAttr(c)}">${escapeHtml(c)}</option>`).join("");
  const devCat = document.getElementById("devCategory"); if (devCat) devCat.innerHTML = catOptions;
  const filterCat = document.getElementById("filterCategory"); if (filterCat) filterCat.innerHTML = `<option value="">-- Tất cả danh mục --</option>` + catOptions;
  const locOptions = STATE.locations.map(l => `<option value="${escapeAttr(l)}">${escapeHtml(l)}</option>`).join("");
  const devLoc = document.getElementById("devLocation"); if (devLoc) devLoc.innerHTML = locOptions;
  ["movToLocation","movFromLocation","bulkToLocation"].forEach(id => { const el = document.getElementById(id); if (el) el.innerHTML = locOptions; });
  const usageOptions = STATE.usageLocations.map(l => `<option value="${escapeAttr(l.name || l)}">${escapeHtml(l.name || l)}</option>`).join("");
  ["movUsageLocation","movFromUsageLocation","bulkUsageLocation"].forEach(id => { const el = document.getElementById(id); if (el) el.innerHTML = usageOptions; });
  const filterLoc = document.getElementById("filterLocation"); if (filterLoc) filterLoc.innerHTML = `<option value="">-- Tất cả vị trí & kho --</option>` + locOptions + usageOptions;
  const movDev = document.getElementById("movDeviceCode"); if (movDev) { movDev.innerHTML = STATE.devices.map(d => `<option value="${escapeAttr(d.code)}">${escapeHtml(d.code)} - ${escapeHtml(d.name || d.code)} (${escapeHtml(d.usageLocation || d.location || "Chưa gán")})</option>`).join(""); filterMovementDevices(); }
}

// ĐIỀU CHUYỂN HÀNG LOẠT
function openBulkMovementModal() {
  if (STATE.currentUser?.role !== "admin") return alert("Chỉ quản trị viên được lập phiếu hàng loạt.");
  const before = selectedCodes.size;
  selectedCodes = new Set([...selectedCodes].filter(code => {
    const d = STATE.devices.find(x => x.code === code);
    return d && d.trackingMode !== "quantity";
  }));
  const excluded = before - selectedCodes.size;
  showModalById("bulkMovementModal");
  const search = document.getElementById("bulkSearch"); if (search) search.value = "";
  const paste = document.getElementById("bulkCodesPaste"); if (paste) paste.value = "";
  const desc = document.getElementById("bulkModalDesc");
  if (desc) desc.innerText = `${selectedCodes.size} tài sản đã chọn sẵn. Tìm kiếm và chọn thêm; ${excluded ? `đã bỏ ${excluded} mã quản lý theo số lượng vì cần nhập số lượng riêng.` : ""}`;
  renderBulkPicker(); handleBulkTypeChange();
}

function getBulkFilteredDevices() {
  const q = (document.getElementById("bulkSearch")?.value || "").trim().toLowerCase();
  return STATE.devices.filter(d => d.trackingMode !== "quantity" && (!q || [d.code,d.name,d.model,d.serial,d.category,d.location,d.usageLocation,d.status].some(v => String(v || "").toLowerCase().includes(q))));
}
function renderBulkPicker() {
  const box = document.getElementById("bulkPickerResults"); if (!box) return;
  const filtered = getBulkFilteredDevices();
  box.innerHTML = filtered.slice(0, 500).map(d => `<label style="display:flex;gap:10px;align-items:flex-start;padding:8px;border-bottom:1px solid var(--border-color,#e5e7eb);cursor:pointer;"><input class="bulk-pick-check" type="checkbox" value="${escapeAttr(d.code)}" ${selectedCodes.has(d.code) ? "checked" : ""} style="margin-top:4px;"><span style="flex:1;min-width:0;"><b>${escapeHtml(d.code)} — ${escapeHtml(d.name || d.code)}</b><small style="display:block;color:var(--muted,#64748b);">${escapeHtml(d.category || "Chưa phân loại")} · ${escapeHtml(d.serial || "Không serial")} · ${escapeHtml(d.usageLocation || d.location || "Chưa rõ vị trí")}</small><small style="display:block;">${escapeHtml(d.status || "Chưa xác định")}</small></span></label>`).join("") || `<p class="muted" style="padding:12px;">Không có tài sản cá thể phù hợp.</p>`;
  if (filtered.length > 500) box.insertAdjacentHTML("beforeend", `<p class="muted" style="padding:8px;">Đang hiển thị 500/${filtered.length} kết quả đầu tiên. Hãy lọc hẹp hơn để chọn chính xác.</p>`);
  updateBulkPickerCount();
}
function updateBulkPickerCount() {
  const desc = document.getElementById("bulkModalDesc");
  if (desc) desc.innerText = `Đã chọn ${selectedCodes.size} tài sản có mã riêng. Mỗi phiếu tối đa 500 mã; có thể chọn từ menu Xuất / Nhập / Sự cố, tìm kiếm, dán mã hoặc quét QR.`;
}
function selectAllBulkFiltered(checked) {
  getBulkFilteredDevices().slice(0,500).forEach(d => checked ? selectedCodes.add(d.code) : selectedCodes.delete(d.code));
  renderBulkPicker(); updateFloatingBar();
}
function clearBulkSelection() { selectedCodes.clear(); renderBulkPicker(); updateFloatingBar(); }
function addPastedBulkCodes() {
  const raw = document.getElementById("bulkCodesPaste")?.value || "";
  const codes = raw.split(/[\s,;\t]+/).map(x => x.trim()).filter(Boolean);
  const found = [], missing = [];
  for (const code of codes) {
    const d = STATE.devices.find(x => x.code.toLowerCase() === code.toLowerCase());
    if (!d) missing.push(code); else if (d.trackingMode === "quantity") missing.push(`${code} (quản lý số lượng — cần phiếu riêng)`); else { selectedCodes.add(d.code); found.push(d.code); }
  }
  renderBulkPicker(); updateFloatingBar();
  alert(`Đã thêm ${found.length} mã.${missing.length ? ` Không thêm được ${missing.length} mã: ${missing.slice(0,15).join(", ")}${missing.length>15?"…":""}` : ""}`);
}
function handleBulkTypeChange() {
  const type = document.getElementById("bulkType")?.value || "Điều chuyển kho";
  const warehouseWrap = document.getElementById("bulkWarehouseWrap");
  const usageWrap = document.getElementById("bulkUsageWrap");
  const damageWrap = document.getElementById("bulkDamageSourceWrap");
  const needsWarehouse = ["Nhập kho", "Điều chuyển kho", "Báo hỏng / Đi bảo hành", "Thu hồi về kho", "Chuyển sang sửa chữa", "Báo thanh lý"].includes(type);
  const needsUsage = ["Xuất kho sử dụng", "Điều chuyển nơi sử dụng"].includes(type);
  if (warehouseWrap) warehouseWrap.classList.toggle("hidden", !needsWarehouse);
  if (usageWrap) usageWrap.classList.toggle("hidden", !needsUsage);
  if (damageWrap) damageWrap.classList.toggle("hidden", type !== "Báo hỏng / Đi bảo hành");
  const dest = document.getElementById("bulkToLocation"); if (dest) dest.required = needsWarehouse;
  const use = document.getElementById("bulkUsageLocation"); if (use) use.required = needsUsage;
  const defaultDamaged = STATE.locations.find(l => l.toLowerCase().includes("hỏng")) || STATE.locations[0] || "";
  if (type === "Báo hỏng / Đi bảo hành" && dest && defaultDamaged && !dest.value) dest.value = defaultDamaged;
}

async function handleSaveBulkMovement(e) {
  e?.preventDefault?.();
  const codes = Array.from(selectedCodes);
  if (!codes.length) return alert("Chưa chọn tài sản.");
  if (codes.length > 500) return alert("Mỗi phiếu tối đa 500 tài sản. Hãy chia thành nhiều phiếu.");
  const type = document.getElementById("bulkType")?.value;
  const toLocation = document.getElementById("bulkToLocation")?.value || "";
  const usageLocation = document.getElementById("bulkUsageLocation")?.value || "";
  const sourceMode = document.getElementById("bulkSourceMode")?.value || "warehouse";
  const note = (document.getElementById("bulkNote")?.value || "").trim();
  const department = (document.getElementById("bulkDepartment")?.value || "").trim();
  const recipient = (document.getElementById("bulkRecipient")?.value || "").trim();
  const referenceNo = (document.getElementById("bulkReferenceNo")?.value || "").trim();
  const summary = `Xác nhận ${type} cho ${codes.length} tài sản?\n${type.includes("nơi sử dụng") || type === "Xuất kho sử dụng" ? `Nơi sử dụng: ${usageLocation}` : `Kho đích: ${toLocation}`}\nNếu một mã không hợp lệ, toàn bộ phiếu sẽ bị từ chối.`;
  if (!confirm(summary)) return;
  try {
    await callMutate("movement.bulk_create", { codes, type, toLocation, usageLocation, sourceMode, note, department, recipient, referenceNo });
    closeModal("bulkMovementModal"); clearSelected(); await loadState();
    alert(`Đã ghi nhận phiếu ${type} cho ${codes.length} tài sản.`);
  } catch (err) { /* API trả lỗi, không đóng modal để người dùng sửa lựa chọn */ }
}

function filterMovementDevices() {
  const q = (document.getElementById("movDeviceSearch")?.value || "").trim().toLowerCase();
  const sel = document.getElementById("movDeviceCode"); if (!sel) return;
  const current = sel.value;
  const rows = STATE.devices.filter(d => !q || [d.code,d.name,d.model,d.serial,d.category,d.location,d.usageLocation].some(v => String(v || "").toLowerCase().includes(q)));
  sel.innerHTML = rows.map(d => `<option value="${escapeAttr(d.code)}">${escapeHtml(d.code)} - ${escapeHtml(d.name || d.code)} (${escapeHtml(d.usageLocation || d.location || "Chưa gán")})</option>`).join("");
  if (rows.some(d => d.code === current)) sel.value = current;
  handleSelectDeviceForMovement();
}

async function bulkDeleteDevices() {
  if (STATE.currentUser?.role !== "admin") return alert("Chỉ Admin mới được xóa tài sản/vật tư.");
  if (!selectedCodes.size) return alert("Chưa chọn tài sản/vật tư.");
  const withHistory = [...selectedCodes].filter(code => STATE.movements.some(m => String(m.deviceCode || "").toLowerCase() === String(code).toLowerCase()));
  if (withHistory.length) return alert(`Không thể xóa hàng loạt vì các mã sau đã có lịch sử: ${withHistory.slice(0, 10).join(", ")}${withHistory.length > 10 ? "…" : ""}. Không có mã nào bị xóa.`);
  if (!confirm(`Bạn có chắc chắn muốn xóa vĩnh viễn ${selectedCodes.size} tài sản/vật tư đã chọn? Thao tác không thể hoàn tác.`)) return;
  await callMutate("device.delete", { codes: Array.from(selectedCodes) });
  clearSelected();
  await loadState();
}

// NHẬP CSV
function triggerImportCSV() {
  document.getElementById("csvFileInput")?.click();
}

function handleFileSelect(e) {
  const file = e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = async function(evt) {
    parseAndImportCSV(evt.target.result);
  };
  reader.readAsText(file, "UTF-8");
  e.target.value = "";
}

function parseCSVText(csvText) {
  const text = String(csvText || "").replace(/^\uFEFF/, "");
  const rows = [];
  let row = [], field = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"' && field.length === 0) quoted = true;
    else if (ch === ',') { row.push(field); field = ""; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = "";
      if (row.some(value => String(value).trim() !== "")) rows.push(row);
      row = [];
    } else field += ch;
  }
  if (quoted) throw new Error("CSV có dấu ngoặc kép chưa đóng.");
  if (field.length || row.length) { row.push(field); if (row.some(value => String(value).trim() !== "")) rows.push(row); }
  return rows;
}

async function parseAndImportCSV(csvText) {
  let parsed;
  try { parsed = parseCSVText(csvText); }
  catch (err) { return alert(err.message || "Không đọc được định dạng CSV."); }
  if (parsed.length < 2) return alert("File CSV rỗng hoặc thiếu tiêu đề.");
  const headers = parsed[0].map(v => String(v || "").trim().toLowerCase());
  const findCol = (candidates, fallback) => {
    const idx = headers.findIndex(h => candidates.some(c => h === c || h.includes(c)));
    return idx >= 0 ? idx : fallback;
  };
  // Ưu tiên tiêu đề chuẩn của file mẫu; vẫn hỗ trợ CSV cũ theo thứ tự cột.
  const col = {
    code: findCol(["mã quản lý", "mã thiết bị", "mã tài sản", "mã"], 0),
    name: findCol(["tên tài sản", "tên thiết bị", "tên vật tư", "tên"], 1),
    model: findCol(["hãng/model", "model/hãng", "quy cách", "model"], 2),
    serial: findCol(["serial", "mac", "sê-ri"], 3),
    category: findCol(["danh mục", "loại thiết bị"], 4),
    location: findCol(["vị trí", "kho lưu trữ", "kho"], 5),
    status: findCol(["tình trạng", "trạng thái"], 6),
    notes: findCol(["ghi chú", "mô tả"], 7),
    trackingMode: findCol(["cách quản lý", "tracking mode"], 8),
    quantity: findCol(["số lượng", "quantity"], 9),
    unit: findCol(["đơn vị", "đơn vị tính"], 10)
  };
  const items = [];
  for (let i = 1; i < parsed.length; i++) {
    const cols = parsed[i].map(v => String(v ?? "").trim());
    const get = key => cols[col[key]] || "";
    const code = get("code");
    if (!code) continue;
    const serial = get("serial");
    let quantityRaw = get("quantity").replace(/\s/g, "");
    if (quantityRaw.includes(",") && quantityRaw.includes(".")) quantityRaw = quantityRaw.replace(/,/g, "");
    else if (quantityRaw.includes(",")) quantityRaw = quantityRaw.replace(",", ".");
    const quantity = Number(quantityRaw || 1);
    if (!Number.isFinite(quantity) || quantity < 0) return alert(`Dòng ${i + 1}: số lượng không hợp lệ (${get("quantity")}).`);
    items.push({
      code,
      name: get("name") || code,
      model: get("model"),
      serial,
      category: get("category") || (STATE.categories[0] || "Khác"),
      location: get("location") || (STATE.locations[0] || "Kho kỹ thuật"),
      status: get("status") || "Trong kho",
      notes: get("notes"),
      trackingMode: get("trackingMode") || (serial ? "individual" : "quantity"),
      quantity,
      unit: get("unit") || "cái"
    });
  }
  if (items.length === 0) return alert("Không tìm thấy dòng dữ liệu có mã quản lý hợp lệ.");
  const codes = items.map(x => x.code.toLowerCase());
  const duplicates = [...new Set(codes.filter((code, index) => codes.indexOf(code) !== index))];
  if (duplicates.length) return alert(`File có mã bị trùng: ${duplicates.slice(0, 10).join(", ")}${duplicates.length > 10 ? "…" : ""}. Hãy sửa file trước khi nhập.`);
  if (!confirm(`Đã đọc ${items.length} dòng dữ liệu. Tiếp tục nạp vào hệ thống?\n\nLưu ý: kiểm tra mã trùng với dữ liệu đang có trước khi xác nhận.`)) return;
  const statusEl = document.getElementById("syncStatus");
  if (statusEl) statusEl.innerText = "Đang nạp dữ liệu...";
  try {
    await callMutate("device.bulk_add", { items });
    alert(`Đã nạp thành công ${items.length} dòng dữ liệu.`);
    await loadState();
  } catch (err) {
    if (statusEl) statusEl.innerText = "Lỗi nhập dữ liệu";
  }
}
function downloadSampleCSV() {
  const headers = ["Mã quản lý", "Tên tài sản/vật tư", "Hãng/Model/Quy cách", "Serial/MAC", "Danh mục", "Vị trí", "Tình trạng", "Ghi chú", "Cách quản lý", "Số lượng", "Đơn vị"];
  const loc1 = STATE.locations[0] || "Kho kỹ thuật";
  const loc2 = STATE.locations.find(l => l !== loc1) || loc1;
  const cat1 = STATE.categories[0] || "Khác";
  const cat2 = STATE.categories.find(c => c !== cat1) || cat1;
  const rows = [headers,
    ["SW-TEST-0001", "Switch 24 port mẫu", "Cisco C9200", "SERIAL-MAU-001", cat1, loc1, "Trong kho", "Dòng mẫu — sửa/xóa trước khi nhập", "individual", 1, "cái"],
    ["CAP-TEST-0001", "Cáp mạng Cat6 mẫu", "Cat6", "", cat2, loc2, "Trong kho", "Dòng mẫu — sửa/xóa trước khi nhập", "quantity", 100, "mét"]
  ];
  downloadCSV("mau_nhap_thiet_bi.csv", rows);
}
// QUÉT QR
function openScannerModal() {
  showModalById("scannerModal");
  if (!html5QrCode) html5QrCode = new Html5Qrcode("qr-reader");

  html5QrCode.start(
    { facingMode: "environment" },
    { fps: 10, qrbox: 250 },
    (decodedText) => {
      closeScannerModal();
      const decoded = decodedText.trim();
      if (window._scanTarget === "serial") {
        const serialInput = document.getElementById("devSerial");
        if (serialInput) serialInput.value = decoded;
        window._scanTarget = null;
        return;
      }
      if (window._scanTarget === "bulk") {
        const d = STATE.devices.find(x => String(x.code).toLowerCase() === decoded.toLowerCase() || String(x.serial || "").toLowerCase() === decoded.toLowerCase());
        if (d && d.trackingMode !== "quantity") { selectedCodes.add(d.code); renderBulkPicker(); updateFloatingBar(); alert(`Đã chọn ${d.code}`); }
        else alert(d ? "Mã này quản lý theo số lượng; hãy lập phiếu vật tư riêng." : `Không tìm thấy mã/serial ${decoded}`);
        window._scanTarget = null;
        return;
      }
      handleScannedResult(decoded);
    },
    () => {}
  ).catch(err => {
    alert("Không thể khởi động camera: " + err);
    closeScannerModal();
  });
}

function closeScannerModal() {
  if (html5QrCode && html5QrCode.isScanning) {
    html5QrCode.stop().then(() => {
      closeModal("scannerModal");
    }).catch(() => {
      closeModal("scannerModal");
    });
  } else {
    closeModal("scannerModal");
  }
}

function handleScannedResult(code) {
  const cleanCode = String(code).trim().toLowerCase();
  const dev = STATE.devices.find(d => 
    String(d.code).trim().toLowerCase() === cleanCode || 
    (d.serial && String(d.serial).trim().toLowerCase() === cleanCode)
  );

  if (dev) {
    openMovementModal(dev.code);
  } else {
    if (confirm(`Mã [${code}] chưa có trong hệ thống. Bạn có muốn thêm mới thiết bị với mã này không?`)) {
      openDeviceModal(code);
    }
  }
}

async function callMutate(action, payload) {
  const token = localStorage.getItem("kho_token");
  const res = await fetch(`${API_BASE_URL}/api/mutate`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + token
    },
    body: JSON.stringify({ action, payload })
  });

  const data = await res.json();
  if (!res.ok) {
    const message = data.error || `Thao tác thất bại (HTTP ${res.status})`;
    alert(message);
    throw new Error(message);
  }
  return data;
}

// QUẢN LÝ CHO MƯỢN – TRẢ THIẾT BỊ
function loanActiveQty(loan) { return Math.max(0, Number(loan.quantity || 0) - Number(loan.returnedQuantity || 0)); }
function loanDate(value) { if (!value) return "Không xác định"; const d = new Date(value + (String(value).length === 10 ? "T00:00:00" : "")); return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString("vi-VN"); }
function renderLoans() {
  const body = document.getElementById("loanTableBody"); if (!body) return;
  const today = new Date().toISOString().slice(0,10);
  const all = STATE.loans || [];
  const active = all.filter(l => loanActiveQty(l) > 0);
  const qty = active.reduce((s,l)=>s+loanActiveQty(l),0);
  const noDue = active.filter(l=>!l.dueDate).length;
  const overdue = active.filter(l=>l.dueDate && l.dueDate < today).length;
  const put=(id,v)=>{const el=document.getElementById(id);if(el)el.textContent=String(v)};
  put("loanStatActive",active.length);put("loanStatQty",qty);put("loanStatNoDue",noDue);put("loanStatOverdue",overdue);
  const q=(document.getElementById("loanSearch")?.value||"").toLowerCase().trim();
  const sf=document.getElementById("loanStatusFilter")?.value||"";
  const rows=all.filter(l=>{const isActive=loanActiveQty(l)>0;if(sf==="active"&&!isActive)return false;if(sf==="returned"&&isActive)return false;return !q||[l.id,l.deviceCode,l.deviceName,l.borrower,l.department,l.purpose].some(x=>String(x||"").toLowerCase().includes(q));});
  if(!rows.length){body.innerHTML='<tr><td colspan="9" class="muted">Chưa có phiếu cho mượn phù hợp.</td></tr>';return;}
  body.innerHTML=rows.slice().reverse().map(l=>{const remaining=loanActiveQty(l);const status=remaining<=0?'Đã trả đủ':(l.dueDate&&l.dueDate<today?'Quá hạn':(!l.dueDate?'Đang mượn · Không hạn':'Đang mượn'));return `<tr><td><input class="loan-merge-check" type="checkbox" value="${escapeAttr(l.id)}" aria-label="Chọn phiếu ${escapeAttr(l.id)} để gộp biên bản"></td><td><button class="link-button record-code-link" data-act="view-loan" data-val="${escapeAttr(l.id)}" title="Bấm để xem chi tiết phiếu"><b>${escapeHtml(l.id||'')}</b></button></td><td><button class="link-button record-code-link" data-act="view-loan" data-val="${escapeAttr(l.id)}" title="Bấm để xem chi tiết phiếu">${escapeHtml(l.deviceCode||'')}</button><br>${escapeHtml(l.deviceName||'')}<br><small>${escapeHtml(l.unit||'cái')}</small></td><td class="loan-borrower-cell"><div class="loan-borrower-name" title="${escapeAttr(l.borrower||'')}">${escapeHtml(l.borrower||'')}</div><div class="loan-borrower-department" title="${escapeAttr(l.department||'')}">${escapeHtml(l.department||'')}</div></td><td>${escapeHtml(loanDate(l.loanDate))}</td><td>${escapeHtml(loanDate(l.dueDate))}</td><td>${Number(l.returnedQuantity||0).toLocaleString('vi-VN')} / ${Number(l.quantity||0).toLocaleString('vi-VN')}<br><small>Còn ${remaining.toLocaleString('vi-VN')}</small></td><td><span class="status-pill">${escapeHtml(status)}</span></td><td><div class="record-action-icons loan-action-icons"><button class="icon-action" data-act="print-loan-handover" data-val="${escapeAttr(l.id)}" title="In biên bản bàn giao" aria-label="In biên bản bàn giao">▤</button>${Number(l.returnedQuantity||0)>0&&STATE.currentUser?.role!=='viewer'?`<button class="icon-action" data-act="document-from-loan-return" data-val="${escapeAttr(l.id)}" title="Lập biên bản trả thiết bị về kho" aria-label="Lập biên bản trả về kho">⇩</button>`:''}${STATE.currentUser?.role==='admin'?`<button class="icon-action" data-act="edit-loan" data-val="${escapeAttr(l.id)}" title="Sửa chi tiết" aria-label="Sửa chi tiết">✎</button>`:''}${remaining>0&&STATE.currentUser?.role!=='viewer'?`<button class="icon-action icon-action-primary" data-act="loan-return" data-val="${escapeAttr(l.id)}" title="Nhận trả" aria-label="Nhận trả">↩</button>`:''}${STATE.currentUser?.role==='admin'?`<button class="icon-action icon-action-danger" data-act="loan-delete" data-val="${escapeAttr(l.id)}" title="Xóa phiếu" aria-label="Xóa phiếu">⌫</button>`:''}</div></td></tr>`}).join('');
}
function openLoanForm(){
 const panel=document.getElementById('loanFormPanel');if(!panel)return;
 const available=(STATE.devices||[]).filter(d=>d.trackingMode==='quantity'?(Object.values(d.stockByLocation||{}).some(n=>Number(n)>0)||Object.values(d.usageByLocation||{}).some(n=>Number(n)>0)):(d.status==='Trong kho'||d.status==='Đang sử dụng'));
 const usageNames=(STATE.usageLocations||[]).map(l=>l.name||l);
 panel.classList.remove('hidden');
 panel.innerHTML=`<div class="dashboard-section-heading"><div><h3>Lập phiếu cho mượn</h3><p class="muted">Có thể mượn từ kho hoặc từ phòng/nơi đang sử dụng. Nguồn máy sẽ được ghi nhận để trả về đúng nơi; hạn trả không bắt buộc.</p></div><button class="secondary" data-act="loan-close-form">Đóng</button></div><div class="form-grid"><label>Thiết bị / vật tư<select id="loanDeviceCode" required onchange="refreshLoanSourceOptions()">${available.map(d=>`<option value="${escapeAttr(d.code)}">${escapeHtml(d.code)} — ${escapeHtml(d.name)}</option>`).join('')}</select></label><label>Nguồn thiết bị<select id="loanSourceType" onchange="refreshLoanSourceOptions()"><option value="warehouse">Kho lưu trữ</option><option value="usage">Phòng / Nơi sử dụng</option></select></label><label>Kho / Phòng nguồn<select id="loanSourceLocation" required></select></label><label>Số lượng<input id="loanQuantity" type="number" min="0.0001" step="any" value="1" required></label><label>Người mượn<input id="loanBorrower" required placeholder="Họ tên người mượn"></label><label>Đơn vị / phòng ban<input id="loanDepartment" placeholder="Đơn vị"></label><label>Ngày mượn<input id="loanDate" type="date" value="${new Date().toISOString().slice(0,10)}" required></label><label>Hạn trả (không bắt buộc)<input id="loanDueDate" type="date"><small class="muted">Có thể để trống nếu chưa xác định.</small></label><label>Mục đích mượn<input id="loanPurpose" placeholder="Hội nghị, giảng dạy, công tác..."></label><label>Nơi nhận<input id="loanReceivePlace" placeholder="Đơn vị/phòng/địa điểm nhận thiết bị"></label><label>Nơi sử dụng<input id="loanUsePlace" placeholder="Địa điểm thực tế sử dụng"></label><label>Người bàn giao<input id="loanHandoverBy" value="${escapeAttr(STATE.currentUser?.displayName||STATE.currentUser?.username||'')}"></label><label>Ghi chú lúc giao<textarea id="loanNote" rows="2" placeholder="Tình trạng, phụ kiện kèm theo..."></textarea></label></div><div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px"><button class="primary" data-act="loan-create-submit">Xác nhận bàn giao</button></div>`;
 refreshLoanSourceOptions();
 if(!available.length)panel.insertAdjacentHTML('beforeend','<p class="warning">Không có thiết bị đang tồn trong kho hoặc đang sử dụng tại phòng để cho mượn.</p>');
}
function refreshLoanSourceOptions(){
 const code=document.getElementById('loanDeviceCode')?.value, type=document.getElementById('loanSourceType')?.value||'warehouse', select=document.getElementById('loanSourceLocation'); if(!select)return;
 const d=(STATE.devices||[]).find(x=>x.code===code); let map={}, names=[];
 if(type==='usage'){map=d?.usageByLocation||{};names=(STATE.usageLocations||[]).map(l=>l.name||l);}
 else {map=d?.stockByLocation||{};names=STATE.locations||[];}
 if(d?.trackingMode!=='quantity'&&d){const loc=type==='usage'?(d.usageLocation||(d.status==='Đang sử dụng'?d.location:'')):d.location;names=loc?[loc]:[];}
 names=names.filter(n=>d?.trackingMode!=='quantity'||Number(map[n]||0)>0);
 select.innerHTML=names.map(n=>`<option value="${escapeAttr(n)}">${escapeHtml(n)}${d?.trackingMode==='quantity'?` — còn ${Number(map[n]||0).toLocaleString('vi-VN')} ${escapeHtml(d.unit||'cái')}`:''}</option>`).join('');
 if(!names.length)select.innerHTML='<option value="">Không có số lượng khả dụng tại nguồn này</option>';
}
async function createLoan(){
 const val=id=>document.getElementById(id)?.value?.trim()||'';
 const code=val('loanDeviceCode'),dev=STATE.devices.find(d=>d.code===code);if(!dev)return alert('Không tìm thấy thiết bị hoặc không còn trong kho.');
 const quantity=Number(val('loanQuantity'));if(!Number.isFinite(quantity)||quantity<=0)return alert('Số lượng phải lớn hơn 0.');
 if(dev.trackingMode!=='quantity'&&quantity!==1)return alert('Tài sản quản lý theo từng mã chỉ được cho mượn 1 đơn vị mỗi mã.');
 if(val('loanDueDate')&&val('loanDueDate')<val('loanDate'))return alert('Hạn trả không được trước ngày mượn.');
 const payload={deviceCode:code,quantity,sourceType:val('loanSourceType'),sourceLocation:val('loanSourceLocation'),borrower:val('loanBorrower'),department:val('loanDepartment'),loanDate:val('loanDate'),dueDate:val('loanDueDate'),purpose:val('loanPurpose'),receivePlace:val('loanReceivePlace'),usePlace:val('loanUsePlace'),place:val('loanUsePlace'),handoverBy:val('loanHandoverBy'),note:val('loanNote')};
 if(!payload.borrower)return alert('Vui lòng nhập người mượn.');if(!payload.sourceLocation)return alert('Không có nguồn thiết bị khả dụng. Hãy chọn nguồn khác.');
 try{await callMutate('loan.create',payload);document.getElementById('loanFormPanel')?.classList.add('hidden');await loadState();showView('loans');const created=(STATE.loans||[]).slice().reverse().find(l=>String(l.deviceCode)===String(code)&&String(l.borrower||'')===String(payload.borrower)&&Number(l.quantity)===Number(quantity)&&String(l.loanDate||'')===String(payload.loanDate));if(created&&confirm(`Đã lập phiếu mượn ${created.id}. Bạn có muốn tạo/in Biên bản bàn giao tài sản ngay không?`))printLoanHandover(created.id);}catch(e){}
}
async function returnLoan(id){
 const loan=(STATE.loans||[]).find(l=>l.id===id);if(!loan)return alert('Không tìm thấy phiếu mượn.');const remaining=loanActiveQty(loan);if(remaining<=0)return alert('Phiếu này đã trả đủ.');
 const qtyText=prompt(`Phiếu ${id}\nThiết bị: ${loan.deviceCode} — ${loan.deviceName}\nSố còn phải trả: ${remaining} ${loan.unit||'cái'}\nNhập số lượng nhận trả lần này:` ,String(remaining));if(qtyText===null)return;const quantity=Number(qtyText);if(!Number.isFinite(quantity)||quantity<=0||quantity>remaining)return alert('Số lượng trả phải lớn hơn 0 và không vượt số còn phải trả.');
 const condition=prompt('Tình trạng khi nhận lại (Tốt / Hỏng / Thiếu phụ kiện):','Tốt');if(condition===null)return;const note=prompt('Ghi chú khi nhận trả (không bắt buộc):','')||'';
 try{await callMutate('loan.return',{loanId:id,quantity,returnDate:new Date().toISOString().slice(0,10),condition,note,receivedBy:STATE.currentUser?.displayName||STATE.currentUser?.username||''});await loadState();}catch(e){}
}
async function deleteLoan(id){
 const loan=(STATE.loans||[]).find(l=>l.id===id);if(!loan)return alert('Không tìm thấy phiếu mượn.');
 if(STATE.currentUser?.role!=='admin')return alert('Chỉ quản trị viên mới được xóa phiếu mượn.');
 const returned=Number(loan.returnedQuantity||0);
 const ok=confirm(`XÓA TOÀN BỘ PHIẾU MƯỢN ${id}?\nThiết bị: ${loan.deviceCode} — ${loan.deviceName}\nSố lượng mượn: ${loan.quantity}; đã trả: ${returned}; còn mượn: ${loanActiveQty(loan)}\n\nHệ thống sẽ hoàn tác các lần trả, phục hồi số lượng/trạng thái về nguồn ban đầu và xóa các giao dịch liên quan. Chỉ thực hiện khi phiếu được nhập nhầm. Không thể hoàn tác thao tác này.`);if(!ok)return;
 try{await callMutate('loan.delete',{loanId:id});await loadState();showView('loans');alert('Đã xóa phiếu mượn và hoàn tác các giao dịch liên quan.');}catch(e){}
}
function exportLoansCSV(){const rows=[['Mã phiếu','Mã thiết bị','Tên thiết bị','Người mượn','Đơn vị','Ngày mượn','Hạn trả','Số lượng mượn','Đã trả','Còn lại','Mục đích','Nơi sử dụng','Người bàn giao','Ghi chú']];for(const l of STATE.loans||[])rows.push([l.id,l.deviceCode,l.deviceName,l.borrower,l.department,l.loanDate,l.dueDate||'Không xác định',l.quantity,l.returnedQuantity||0,loanActiveQty(l),l.purpose,l.place,l.handoverBy,l.note]);downloadCSV('bao-cao-cho-muon-tra.csv',rows);}

// DASHBOARD THỐNG KÊ DANH MỤC + XUẤT BÁO CÁO
function qtyMapSum(map){return Object.values(map||{}).reduce((s,v)=>s+Math.max(0,Number(v)||0),0)}
function categoryUsageAllocationText(d){
 const unit=d.unit||'cái';
 if(d.trackingMode==='quantity'){
  const map=d.usageByLocation||{};
  const parts=Object.entries(map).filter(([,q])=>Number(q)>0).map(([loc,q])=>`${loc}: ${Number(q).toLocaleString('vi-VN')} ${unit}`);
  const damaged=Object.entries(d.usageDamagedByLocation||{}).filter(([,q])=>Number(q)>0).map(([loc,q])=>`${loc} (hỏng): ${Number(q).toLocaleString('vi-VN')} ${unit}`);
  const repair=Object.entries(d.usageRepairByLocation||{}).filter(([,q])=>Number(q)>0).map(([loc,q])=>`${loc} (sửa chữa): ${Number(q).toLocaleString('vi-VN')} ${unit}`);
  return [...parts,...damaged,...repair].join('; ')||'—';
 }
 return d.status==='Đang sử dụng' ? `${d.usageLocation||d.location||'Chưa xác định'}: 1 ${unit}` : '—';
}
function categoryDashboardRows(){
 const sel=document.getElementById('categoryDashboardSelect'); const category=sel?.value || 'Laptop';
 return (STATE.devices||[]).filter(d=>String(d.category||'').trim().toLowerCase()===String(category).trim().toLowerCase()).map(d=>{
  const individual=d.trackingMode!=='quantity';
  let stock=individual?(d.status==='Trong kho'?1:0):qtyMapSum(d.stockByLocation);
  let used=individual?(d.status==='Đang sử dụng'?1:0):qtyMapSum(d.usageByLocation);
  let loaned=individual?(d.status==='Đang cho mượn'?1:0):qtyMapSum((()=>{const m={};for(const l of STATE.loans||[])if(String(l.deviceCode)===String(d.code))m[l.id]=Math.max(0,Number(l.quantity||0)-Number(l.returnedQuantity||0));return m})());
  let damaged=individual?(/hỏng|bảo hành/i.test(d.status||'')?1:0):qtyMapSum(d.damagedByLocation)+qtyMapSum(d.usageDamagedByLocation);
  let repair=individual?(/đang sửa chữa/i.test(d.status||'')?1:0):qtyMapSum(d.repairByLocation)+qtyMapSum(d.usageRepairByLocation);
  let total=individual?1:(stock+used+loaned+damaged+repair);
  return {device:d,stock,used,usageDetails:categoryUsageAllocationText(d),loaned,damaged,repair,total,status:displayDeviceStatus(d)};
 });
}
function populateCategoryDashboardSelect(){const el=document.getElementById('categoryDashboardSelect');if(!el)return;const cats=[...new Set([...(STATE.categories||[]),...(STATE.devices||[]).map(d=>d.category).filter(Boolean)])].sort((a,b)=>String(a).localeCompare(String(b),'vi'));const previous=el.value;el.innerHTML=cats.map(c=>`<option value="${escapeAttr(c)}">${escapeHtml(c)}</option>`).join('');const preferred=cats.find(c=>String(c).trim().toLowerCase()==='laptop');el.value=(previous&&cats.includes(previous))?previous:(preferred||cats[0]||'');}
function resetCategoryDashboard(){const el=document.getElementById('categoryDashboardSelect');if(el){const opt=[...el.options].find(o=>o.value.trim().toLowerCase()==='laptop');if(opt)el.value=opt.value;}renderCategoryDashboard();}
function renderCategoryDashboard(){
 const sel=document.getElementById('categoryDashboardSelect');if(!sel)return; if(!sel.options.length)populateCategoryDashboardSelect();
 const rows=categoryDashboardRows(),sum=k=>rows.reduce((s,r)=>s+r[k],0),vals=[['Tổng ghi nhận',sum('total')],['Còn trong kho',sum('stock')],['Đã cấp sử dụng',sum('used')],['Đang cho mượn',sum('loaned')],['Hỏng',sum('damaged')],['Đang sửa chữa',sum('repair')]];
 const stats=document.getElementById('categoryDashboardStats');if(stats)stats.innerHTML=vals.map(([label,value])=>`<div class="card stat-card"><span class="muted">${label}</span><h2>${Number(value).toLocaleString('vi-VN')}</h2></div>`).join('');
 const body=document.getElementById('categoryDashboardRows');if(body)body.innerHTML=rows.map(r=>{const alloc=String(r.usageDetails||'').split(';').map(x=>x.trim()).filter(x=>x&&x!=='—');const compact=alloc.length?`<details class="usage-allocation-details"><summary>${alloc.length} vị trí · Xem chi tiết</summary><ul>${alloc.map(x=>`<li>${escapeHtml(x)}</li>`).join('')}</ul></details>`:'—';return `<tr><td><b>${escapeHtml(r.device.code||'—')}</b></td><td>${escapeHtml(r.device.name||'')}</td><td>${r.stock}</td><td>${r.used}</td><td>${compact}</td><td>${r.loaned}</td><td>${r.damaged}</td><td>${r.repair}</td><td><b>${r.total}</b></td><td>${escapeHtml(r.status)}</td></tr>`}).join('')||'<tr><td colspan="10" class="muted">Danh mục này chưa có thiết bị.</td></tr>';
 const loans=(STATE.loans||[]).filter(l=>rows.some(r=>String(r.device.code)===String(l.deviceCode)));const lb=document.getElementById('categoryDashboardLoans');if(lb)lb.innerHTML=loans.slice().reverse().map(l=>{const rem=Math.max(0,Number(l.quantity||0)-Number(l.returnedQuantity||0));return `<tr><td>${escapeHtml(l.id)}</td><td>${escapeHtml(l.deviceCode)} — ${escapeHtml(l.deviceName)}</td><td>${escapeHtml((l.sourceType==='usage'?'Nơi sử dụng: ':'Kho: ')+(l.sourceLocation||''))}</td><td>${escapeHtml(l.borrower||'')}</td><td>${escapeHtml(loanDate(l.loanDate))}</td><td>${Number(l.quantity||0)}</td><td>${Number(l.returnedQuantity||0)}</td><td>${rem}</td><td>${rem?'Đang mượn':'Đã trả đủ'}</td></tr>`}).join('')||'<tr><td colspan="9" class="muted">Chưa có phiếu mượn thuộc danh mục.</td></tr>';
}
function exportCategoryDashboardReport(){
 const category=document.getElementById('categoryDashboardSelect')?.value||'Laptop',rows=categoryDashboardRows();
 const out=[['BÁO CÁO THỐNG KÊ DANH MỤC THIẾT BỊ'],['Danh mục',category],['Ngày xuất',new Date().toLocaleString('vi-VN')],[],['Tổng ghi nhận',rows.reduce((s,r)=>s+r.total,0)],['Còn trong kho',rows.reduce((s,r)=>s+r.stock,0)],['Đã cấp sử dụng',rows.reduce((s,r)=>s+r.used,0)],['Đang cho mượn',rows.reduce((s,r)=>s+r.loaned,0)],['Hỏng',rows.reduce((s,r)=>s+r.damaged,0)],['Đang sửa chữa',rows.reduce((s,r)=>s+r.repair,0)],[],['Mã','Tên','Danh mục','Kho còn','Đã cấp sử dụng','Chi tiết cấp sử dụng theo phòng/nơi','Đang mượn','Hỏng','Sửa chữa','Tổng ghi nhận','Tình trạng','Vị trí','Đơn vị']];
 rows.forEach(r=>out.push([r.device.code,r.device.name,r.device.category,r.stock,r.used,r.usageDetails,r.loaned,r.damaged,r.repair,r.total,r.status,r.device.usageLocation||r.device.location||'',r.device.unit||'cái']));
 out.push([],['PHIẾU MƯỢN – TRẢ'],['Mã phiếu','Mã thiết bị','Tên thiết bị','Nguồn','Vị trí nguồn','Người mượn','Đơn vị','Ngày mượn','Hạn trả','Số lượng','Đã trả','Còn phải trả','Mục đích','Nơi sử dụng','Người bàn giao','Ghi chú']);
 for(const l of (STATE.loans||[]).filter(l=>rows.some(r=>String(r.device.code)===String(l.deviceCode))))out.push([l.id,l.deviceCode,l.deviceName,l.sourceType==='usage'?'Nơi sử dụng':'Kho',l.sourceLocation,l.borrower,l.department,l.loanDate,l.dueDate||'Không xác định',l.quantity,l.returnedQuantity||0,Math.max(0,Number(l.quantity||0)-Number(l.returnedQuantity||0)),l.purpose,l.place,l.handoverBy,l.note]);
 downloadCSV(`bao-cao-danh-muc-${category.replace(/[^\w\-]+/g,'_')}.csv`,out);
}

// QUẢN LÝ ĐỢT MUA + THỐNG KÊ THEO ĐỢT
let purchaseBatchDraftItems = [];
let purchaseBatchEditingId = "";
function nextPurchaseBatchCode(){
 const year=new Date().getFullYear(), prefix=`DM-${year}-`;
 const nums=(STATE.purchaseBatches||[]).map(b=>String(b.code||"")).filter(c=>c.startsWith(prefix)).map(c=>Number(c.slice(prefix.length))).filter(Number.isFinite);
 return `${prefix}${String(Math.max(0,...nums)+1).padStart(3,"0")}`;
}
function getPurchaseBatchCategories(){
 const names=[...new Set((STATE.devices||[]).map(d=>String(d.category||"").trim()||"Chưa phân nhóm"))];
 return names.sort((a,b)=>a.localeCompare(b,"vi"));
}
function filterPurchaseBatchDevicesByCategory(){
 const categoryEl=document.getElementById("purchaseBatchCategory");
 const deviceEl=document.getElementById("purchaseBatchDevice");
 if(!categoryEl||!deviceEl)return;
 const category=categoryEl.value;
 const devices=(STATE.devices||[]).filter(d=>(String(d.category||"").trim()||"Chưa phân nhóm")===category)
  .sort((a,b)=>String(a.name||"").localeCompare(String(b.name||""),"vi"));
 const previous=deviceEl.value;
 deviceEl.innerHTML=devices.map(d=>`<option value="${escapeAttr(d.code)}">${escapeHtml(d.code)} — ${escapeHtml(d.name)}</option>`).join("");
 if(devices.some(d=>String(d.code)===previous))deviceEl.value=previous;
}
function openPurchaseBatchForm(){
 purchaseBatchEditingId="";
 const title=document.getElementById("purchaseBatchModalTitle");if(title)title.textContent="Tạo đợt mua";
 if(STATE.currentUser?.role!=="admin")return alert("Chỉ quản trị viên mới được tạo đợt mua.");
 const devices=(STATE.devices||[]).slice();
 const categorySelect=document.getElementById("purchaseBatchCategory");
 if(categorySelect){
  const categories=getPurchaseBatchCategories();
  categorySelect.innerHTML=categories.map(x=>`<option value="${escapeAttr(x)}">${escapeHtml(x)}</option>`).join("");
  categorySelect.value=categories[0]||"";
 }
 filterPurchaseBatchDevicesByCategory();
 ["purchaseBatchName","purchaseBatchDecision","purchaseBatchContract","purchaseBatchPurchaseDate","purchaseBatchFunding","purchaseBatchValue","purchaseBatchNote"].forEach(id=>{const el=document.getElementById(id);if(el)el.value="";});
 const date=document.getElementById("purchaseBatchDate");if(date)date.value=new Date().toISOString().slice(0,10);
 const qty=document.getElementById("purchaseBatchQty");if(qty)qty.value="1";
 purchaseBatchDraftItems=[];renderPurchaseBatchDraftRows();showModalById("purchaseBatchModal");
}
function openPurchaseBatchItemsForm(id){
 if(STATE.currentUser?.role!=="admin")return alert("Chỉ quản trị viên mới được bổ sung thiết bị.");
 const batch=(STATE.purchaseBatches||[]).find(x=>x.id===id);if(!batch)return;
 purchaseBatchEditingId=batch.id;
 const fields={purchaseBatchName:batch.name||"",purchaseBatchDate:batch.requestDate||"",purchaseBatchDecision:batch.decisionNo||"",purchaseBatchContract:batch.contractNo||"",purchaseBatchPurchaseDate:batch.purchaseDate||"",purchaseBatchFunding:batch.fundingSource||"",purchaseBatchValue:batch.value||"",purchaseBatchNote:batch.note||""};
 Object.entries(fields).forEach(([id,value])=>{const el=document.getElementById(id);if(el)el.value=value;});
 const categories=getPurchaseBatchCategories(),categorySelect=document.getElementById("purchaseBatchCategory");
 if(categorySelect){categorySelect.innerHTML=categories.map(x=>`<option value="${escapeAttr(x)}">${escapeHtml(x)}</option>`).join("");categorySelect.value=categories[0]||"";}
 filterPurchaseBatchDevicesByCategory();
 purchaseBatchDraftItems=(batch.items||[]).filter(x=>!x.unlinkedAt).map(x=>({...x}));
 renderPurchaseBatchDraftRows();
 const title=document.getElementById("purchaseBatchModalTitle");if(title)title.textContent=`Bổ sung thiết bị – ${batch.code}`;
 showModalById("purchaseBatchModal");
}
function addPurchaseBatchItemDraft(){
 const code=document.getElementById("purchaseBatchDevice")?.value, qty=Number(document.getElementById("purchaseBatchQty")?.value);
 const d=(STATE.devices||[]).find(x=>String(x.code)===String(code));
 if(!d)return alert("Vui lòng chọn thiết bị.");
 if(!Number.isInteger(qty)||qty<=0)return alert("Số lượng đề nghị phải là số nguyên lớn hơn 0.");
 const old=purchaseBatchDraftItems.find(x=>x.deviceCode===code);
 if(old)old.requestedQuantity+=qty;else purchaseBatchDraftItems.push({deviceCode:d.code,deviceName:d.name,category:d.category,unit:d.unit||"cái",requestedQuantity:qty});
 renderPurchaseBatchDraftRows();
}
function removePurchaseBatchDraftItem(code){const existing=(STATE.purchaseBatches||[]).find(x=>x.id===purchaseBatchEditingId);const old=(existing?.items||[]).find(x=>!x.unlinkedAt&&String(x.deviceCode)===String(code));if(old&&Number(old.receivedQuantity)>0&&!confirm(`Thiết bị ${code} đã ghi nhận nhập kho. Gỡ khỏi danh sách đợt mua nhưng giữ nguyên lịch sử nhập kho và tồn kho?`))return;purchaseBatchDraftItems=purchaseBatchDraftItems.filter(x=>x.deviceCode!==code);renderPurchaseBatchDraftRows();}
function renderPurchaseBatchDraftRows(){
 const body=document.getElementById("purchaseBatchDraftRows");if(!body)return;
 body.innerHTML=purchaseBatchDraftItems.map(x=>`<tr><td>${escapeHtml(x.deviceCode)}</td><td>${escapeHtml(x.deviceName)}</td><td>${escapeHtml(x.category||"Chưa phân nhóm")}</td><td>${x.requestedQuantity} ${escapeHtml(x.unit)}</td><td><button class="icon-action icon-action-danger" type="button" onclick="removePurchaseBatchDraftItem('${escapeAttr(x.deviceCode)}')" title="Bỏ thiết bị">⌫</button></td></tr>`).join("")||'<tr><td colspan="5" class="muted">Chưa thêm thiết bị.</td></tr>';
}
async function savePurchaseBatch(){
 const name=document.getElementById("purchaseBatchName")?.value.trim(),date=document.getElementById("purchaseBatchDate")?.value;
 if(!name||!date)return alert("Vui lòng nhập Tên đợt mua và Ngày đề nghị mua.");
const existing=(STATE.purchaseBatches||[]).find(x=>x.id===purchaseBatchEditingId);
 const batch={id:existing?.id||`PB-${Date.now()}`,code:existing?.code||nextPurchaseBatchCode(),name,requestDate:date,decisionNo:document.getElementById("purchaseBatchDecision")?.value.trim()||"",contractNo:document.getElementById("purchaseBatchContract")?.value.trim()||"",purchaseDate:document.getElementById("purchaseBatchPurchaseDate")?.value||"",fundingSource:document.getElementById("purchaseBatchFunding")?.value.trim()||"",value:Number(document.getElementById("purchaseBatchValue")?.value)||0,note:document.getElementById("purchaseBatchNote")?.value.trim()||"",items:purchaseBatchDraftItems.map(x=>{const old=(existing?.items||[]).find(y=>String(y.deviceCode)===String(x.deviceCode));return {...x,receivedQuantity:Math.max(Number(x.receivedQuantity)||0,Number(old?.receivedQuantity)||0)};}),createdAt:existing?.createdAt||new Date().toISOString()};
 try{await callMutate("purchase-batch.save",{batch});await loadState();closeModal("purchaseBatchModal");showOverviewTab("purchaseBatchStats");alert(purchaseBatchDraftItems.length ? `Đã lưu đợt mua ${batch.code}.` : `Đã tạo đợt mua ${batch.code}. Bạn có thể mở lại để bổ sung thiết bị sau.`);}catch(e){}
}
function populatePurchaseBatchSelect(){
 const el=document.getElementById("purchaseBatchSelect");if(!el)return;
 const previous=el.value;
 const batches=(STATE.purchaseBatches||[]).slice().sort((a,b)=>String(b.requestDate||"").localeCompare(String(a.requestDate||"")));
 el.innerHTML=batches.map(b=>`<option value="${escapeAttr(b.id)}">${escapeHtml(b.code)} — ${escapeHtml(b.name)}</option>`).join("");
 if(previous&&batches.some(b=>b.id===previous))el.value=previous;else if(batches.length)el.value=batches[0].id;
}
function getPurchaseBatchItemCurrentStats(batch, item) {
 const code=String(item.deviceCode||"");
 const activeBatches=(STATE.purchaseBatches||[]).filter(b=>(b.items||[]).some(x=>!x.unlinkedAt&&String(x.deviceCode||"")===code&&Number(x.receivedQuantity||0)>0));
 // Không thể gán tồn hiện tại cho một đợt cụ thể nếu cùng mã thiết bị có nhiều nguồn mua.
 if(activeBatches.length!==1 || String(activeBatches[0].id)!==String(batch.id)) return {known:false,issued:null,usage:null,remaining:null,damaged:null};
 const d=(STATE.devices||[]).find(x=>String(x.code||"")===code);
 if(!d) return {known:false,issued:null,usage:null,remaining:null,damaged:null};
 const received=Math.max(0,Number(item.receivedQuantity)||0);
 const stock=Math.max(0,deviceStockQuantity(d));
 const usage=Math.max(0,deviceUsageQuantity(d));
 const damaged=Math.max(0,deviceDamagedQuantity(d));
 const cap=n=>Math.min(received,n);
 return {known:true,issued:cap(Math.max(0,received-stock)),usage:cap(usage),remaining:cap(stock),damaged:cap(damaged)};
}
function renderPurchaseBatchDashboard(){
 const select=document.getElementById("purchaseBatchSelect");if(!select)return;
 populatePurchaseBatchSelect();
 const batch=(STATE.purchaseBatches||[]).find(b=>b.id===select.value);
 const info=document.getElementById("purchaseBatchInfo"),stats=document.getElementById("purchaseBatchStats"),body=document.getElementById("purchaseBatchRows"),loansBody=document.getElementById("purchaseBatchLoans"),receiptsBody=document.getElementById("purchaseBatchReceipts");
 if(!batch){
  if(info)info.innerHTML='<span class="muted">Chưa có đợt mua. Bấm “Tạo đợt mua” để bắt đầu theo dõi.</span>';
  if(stats)stats.innerHTML="";if(body)body.innerHTML='<tr><td colspan="11" class="muted">Chưa có dữ liệu đợt mua.</td></tr>';if(loansBody)loansBody.innerHTML="";if(receiptsBody)receiptsBody.innerHTML="";return;
 }
 const items=(batch.items||[]).filter(x=>!x.unlinkedAt);
 const total=items.reduce((s,x)=>s+Math.max(0,Number(x.requestedQuantity)||0),0);
 if(info)info.innerHTML=`<div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap"><div><h3 style="margin:0 0 6px">${escapeHtml(batch.name)}</h3><div class="muted">Mã đợt: <b>${escapeHtml(batch.code)}</b> · Ngày đề nghị mua: ${escapeHtml(batch.requestDate||"—")}</div><div class="muted">Quyết định: ${escapeHtml(batch.decisionNo||"—")} · Hợp đồng: ${escapeHtml(batch.contractNo||"—")} · Nguồn kinh phí: ${escapeHtml(batch.fundingSource||"—")}</div></div><div style="display:flex;gap:8px;flex-wrap:wrap">${STATE.currentUser?.role==="admin"?`<button class="primary" onclick="openPurchaseBatchItemsForm('${escapeAttr(batch.id)}')">＋ Bổ sung thiết bị</button><button class="secondary" onclick="deletePurchaseBatch('${escapeAttr(batch.id)}')">Xóa đợt mua</button>`:""}</div></div>`;
 const receivedTotal=items.reduce((s,x)=>s+Math.max(0,Number(x.receivedQuantity)||0),0);
 const remainingTotal=Math.max(0,total-receivedTotal);
 const itemStats=items.map(x=>({item:x,stats:getPurchaseBatchItemCurrentStats(batch,x)}));
 const known=itemStats.filter(x=>x.stats.known);
 const sum=k=>known.reduce((n,x)=>n+(Number(x.stats[k])||0),0);
 const unknown=itemStats.length-known.length;
 const cards=[["Số mặt hàng",items.length],["Tổng số lượng đề nghị",total],["Đã nhập theo đợt",receivedTotal],["Còn phải nhập",remainingTotal],["Đã cấp phát",sum("issued")],["Đang sử dụng",sum("usage")],["Còn trong kho",sum("remaining")],["Hư hỏng / sửa chữa",sum("damaged")]];
 if(stats)stats.innerHTML=cards.map(([label,value])=>`<div class="card stat-card"><span class="muted">${label}</span><h2 style="font-size:1.5rem">${Number(value).toLocaleString("vi-VN")}</h2></div>`).join("");
 if(body)body.innerHTML=itemStats.map(({item:x,stats:t})=>{const requested=Math.max(0,Number(x.requestedQuantity)||0),received=Math.max(0,Number(x.receivedQuantity)||0);return `<tr><td><b>${escapeHtml(x.deviceCode)}</b></td><td>${escapeHtml(x.deviceName)}</td><td>${requested}</td><td>${received}</td><td>${Math.max(0,requested-received)}</td><td>${t.known?t.issued:"Chưa phân bổ"}</td><td>${t.known?t.usage:"Chưa phân bổ"}</td><td>${t.known?t.remaining:"Chưa phân bổ"}</td><td>${t.known?t.damaged:"Chưa phân bổ"}</td><td>${escapeHtml(x.unit||"cái")}</td><td>${escapeHtml(x.category||"")}</td></tr>`;}).join("")||'<tr><td colspan="11" class="muted">Đợt mua chưa có thiết bị.</td></tr>';
 if(unknown&&info) info.insertAdjacentHTML("beforeend",`<p class="muted" style="margin:10px 0 0">Có ${unknown} mặt hàng chưa thể phân bổ trạng thái hiện tại vì cùng mã thiết bị xuất hiện ở nhiều đợt mua hoặc chưa có đủ dữ liệu nhập theo đợt. Các dòng này không được cộng vào tổng trạng thái để tránh thống kê trùng.</p>`);
 const linkedReceipts=(STATE.movements||[]).filter(m=>m.type==="Nhập kho"&&m.purchaseBatchId===batch.id&&!(m.cancelled||m.cancelledAt));
 const initialReceipts=items.filter(x=>Number(x.initialReceivedQuantity)>0&&String(x.initialReceiptSource||"").startsWith("device."));
 const receiptRows=[...initialReceipts.map(x=>`<tr><td>${x.initialReceivedAt?new Date(x.initialReceivedAt).toLocaleString("vi-VN"):"—"}</td><td>${escapeHtml(x.deviceCode||"")}</td><td>${Number(x.initialReceivedQuantity||0).toLocaleString("vi-VN")} ${escapeHtml(x.unit||"cái")}</td><td>${escapeHtml(x.initialReceivedLocation||"")}</td><td>${escapeHtml(x.initialReceivedBy||"")} <span class="muted">(Tạo/liên kết thiết bị ban đầu)</span></td></tr>`),...linkedReceipts.map(m=>`<tr><td>${m.createdAt?new Date(m.createdAt).toLocaleString("vi-VN"):"—"}</td><td>${escapeHtml(m.deviceCode||"")}</td><td>${Number(m.quantity||0).toLocaleString("vi-VN")} ${escapeHtml(m.unit||"cái")}</td><td>${escapeHtml(m.toLocation||"")}</td><td>${escapeHtml(m.createdBy||"")}</td></tr>`)];
 if(receiptsBody)receiptsBody.innerHTML=receiptRows.join("")||'<tr><td colspan="5" class="muted">Chưa có số lượng nhận hàng được ghi nhận cho đợt mua này.</td></tr>';
 const codes=new Set(items.map(x=>String(x.deviceCode)));
 const loans=(STATE.loans||[]).filter(l=>codes.has(String(l.deviceCode)));
 if(loansBody)loansBody.innerHTML=loans.map(l=>`<tr><td>${escapeHtml(l.id)}</td><td>${escapeHtml(l.deviceCode)} — ${escapeHtml(l.deviceName)}</td><td>${escapeHtml(l.borrower||"")}</td><td>${escapeHtml(l.department||"")}</td><td>${escapeHtml(loanDate(l.loanDate))}</td><td>${Number(l.quantity)||0}</td><td>${Number(l.returnedQuantity)||0}</td><td>${loanActiveQty(l)}</td></tr>`).join("")||'<tr><td colspan="8" class="muted">Chưa có phiếu mượn liên quan.</td></tr>';
}

async function deletePurchaseBatch(id){
 if(STATE.currentUser?.role!=="admin")return alert("Chỉ quản trị viên mới được xóa đợt mua.");
 const batch=(STATE.purchaseBatches||[]).find(b=>b.id===id);if(!batch)return;
 if(!confirm(`Xóa đợt mua ${batch.code} – ${batch.name}? Thao tác này chỉ xóa hồ sơ đợt mua, không xóa thiết bị hoặc giao dịch kho.`))return;
 try{await callMutate("purchase-batch.delete",{batchId:id});await loadState();renderPurchaseBatchDashboard();}catch(e){}
}
function exportPurchaseBatchReport(){
 const batch=(STATE.purchaseBatches||[]).find(b=>b.id===document.getElementById("purchaseBatchSelect")?.value);
 if(!batch)return alert("Chưa có đợt mua để xuất báo cáo.");
 const rows=[["BÁO CÁO ĐỢT MUA"],["Mã đợt",batch.code],["Tên đợt",batch.name],["Ngày đề nghị mua",batch.requestDate],["Quyết định",batch.decisionNo||""],["Hợp đồng",batch.contractNo||""],["Ngày mua",batch.purchaseDate||""],["Nguồn kinh phí",batch.fundingSource||""],["Giá trị",batch.value||""],[],["Mã thiết bị","Tên thiết bị","Danh mục","Số lượng đề nghị","Đã nhập theo đợt","Còn phải nhập","Đã cấp phát","Đang sử dụng","Còn trong kho","Hư hỏng/sửa chữa","Đơn vị"]];
 (batch.items||[]).filter(x=>!x.unlinkedAt).forEach(x=>{const req=Math.max(0,Number(x.requestedQuantity)||0),rec=Math.max(0,Number(x.receivedQuantity)||0),t=getPurchaseBatchItemCurrentStats(batch,x);rows.push([x.deviceCode,x.deviceName,x.category,req,rec,Math.max(0,req-rec),t.known?t.issued:"Chưa phân bổ",t.known?t.usage:"Chưa phân bổ",t.known?t.remaining:"Chưa phân bổ",t.known?t.damaged:"Chưa phân bổ",x.unit]);});
 rows.push([], ["GHI CHÚ","Trạng thái hiện tại chỉ được tổng hợp khi mã thiết bị có nguồn thuộc duy nhất một đợt mua. Nếu cùng mã thiết bị xuất hiện ở nhiều đợt, báo cáo ghi Chưa phân bổ để tránh gán nhầm hoặc tính trùng. Đây là thống kê hiện trạng, không phải tổng lũy kế lịch sử cấp phát."]);
 downloadCSV(`bao-cao-${batch.code}.csv`,rows);
}

// BÁO CÁO CSV
function downloadCSV(filename, rows) {
  const processRow = function (row) {
    let finalVal = '';
    for (let j = 0; j < row.length; j++) {
      let innerValue = row[j] === null || row[j] === undefined ? '' : row[j].toString();
      // Ngăn Excel diễn giải dữ liệu nhập từ người dùng thành công thức CSV.
      if (typeof row[j] === "string" && /^[\s]*[=+@\-\t\r]/.test(innerValue)) innerValue = "'" + innerValue;
      let result = innerValue.replace(/"/g, '""');
      if (result.search(/("|,|\n)/g) >= 0) result = '"' + result + '"';
      if (j > 0) finalVal += ',';
      finalVal += result;
    }
    return finalVal + '\n';
  };

  let csvFile = '\uFEFF';
  for (let i = 0; i < rows.length; i++) csvFile += processRow(rows[i]);

  const blob = new Blob([csvFile], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function formatQtyMap(map, unit) {
  return Object.entries(map || {}).filter(([, qty]) => Number(qty) > 0)
    .map(([location, qty]) => `${location}: ${Number(qty).toLocaleString("vi-VN")} ${unit || "cái"}`).join("; ");
}

// ----------------------------------------------------
// BÁO CÁO THEO ĐƠN VỊ / PHÒNG BAN / NGƯỜI ĐANG GIỮ
// ----------------------------------------------------
function custodyLocationInfo(location) {
  const key = String(location || "").trim().toLowerCase();
  return (STATE.usageLocations || []).find(item => String(item.name || item).trim().toLowerCase() === key) || null;
}

function latestCustodyMovement(device, usageLocation) {
  const code = String(device.code || "").trim().toLowerCase();
  const loc = String(usageLocation || "").trim().toLowerCase();
  return (STATE.movements || [])
    .filter(m => String(m.deviceCode || "").trim().toLowerCase() === code
      && !(m.cancelled || m.cancelledAt)
      && ["Xuất kho sử dụng", "Điều chuyển nơi sử dụng"].includes(String(m.type || ""))
      && String(m.usageLocation || m.toUsageLocation || "").trim().toLowerCase() === loc)
    .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime())[0] || null;
}

function buildCustodyReportRows() {
  const rows = [];
  const pushRow = (d, location, status, quantity, holderOverride = "", departmentOverride = "") => {
    const info = custodyLocationInfo(location);
    const movement = status === "Đang sử dụng" ? latestCustodyMovement(d, location) : null;
    const department = String(departmentOverride || movement?.department || info?.department || "").trim() || "Chưa xác định";
    const holder = String(holderOverride || movement?.recipient || (status === "Đang sử dụng" ? info?.manager : "") || "").trim() || "Chưa xác định";
    rows.push({
      code: String(d.code || ""),
      name: String(d.name || d.code || ""),
      model: String(d.model || ""),
      serial: String(d.serial || ""),
      category: String(d.category || "Chưa phân loại"),
      status,
      location: String(location || "Chưa xác định"),
      department,
      holder,
      quantity: Math.max(0, Number(quantity) || 0),
      unit: String(d.unit || "cái"),
      trackingMode: d.trackingMode || "individual"
    });
  };

  for (const d of STATE.devices || []) {
    if (d.trackingMode !== "quantity") {
      const status = String(d.status || "Chưa xác định");
      const location = status === "Đang sử dụng" ? (d.usageLocation || d.location || "") : (d.location || d.usageLocation || "");
      const info = custodyLocationInfo(location);
      const movement = status === "Đang sử dụng" ? latestCustodyMovement(d, location) : null;
      const department = String(movement?.department || info?.department || "").trim() || "Chưa xác định";
      const holder = String(movement?.recipient || (status === "Đang sử dụng" ? info?.manager : "") || "").trim() || "Chưa xác định";
      pushRow(d, location, status, 1, holder, department);
      continue;
    }

    const groups = [
      ["stockByLocation", "Trong kho"],
      ["usageByLocation", "Đang sử dụng"],
      ["damagedByLocation", "Hỏng / Bảo hành"],
      ["usageDamagedByLocation", "Hỏng / Bảo hành"],
      ["repairByLocation", "Đang sửa chữa"],
      ["usageRepairByLocation", "Đang sửa chữa"],
      ["disposedByLocation", "Thanh lý"]
    ];
    for (const [mapName, status] of groups) {
      for (const [location, rawQty] of Object.entries(d[mapName] || {})) {
        const quantity = Number(rawQty) || 0;
        if (quantity <= 0) continue;
        pushRow(d, location, status, quantity);
      }
    }
    // Keep zero-stock SKU visible only if there is no location/status balance at all.
    if (!rows.some(r => r.code.toLowerCase() === String(d.code || "").toLowerCase())) {
      pushRow(d, d.location || "Chưa xác định", "Hết tồn", 0);
    }
  }
  return rows;
}

function getFilteredCustodyReportRows() {
  const q = String(document.getElementById("custodySearch")?.value || "").trim().toLowerCase();
  const department = document.getElementById("custodyDepartmentFilter")?.value || "";
  const holder = document.getElementById("custodyHolderFilter")?.value || "";
  const status = document.getElementById("custodyStatusFilter")?.value || "";
  return buildCustodyReportRows().filter(r => {
    const text = [r.code,r.name,r.model,r.serial,r.category,r.location,r.department,r.holder,r.status]
      .map(v => String(v || "").toLowerCase());
    return (!q || text.some(v => v.includes(q)))
      && (!department || r.department === department)
      && (!holder || r.holder === holder)
      && (!status || r.status === status);
  });
}

function refreshCustodyReportFilters(rows) {
  const update = (id, key, placeholder) => {
    const select = document.getElementById(id);
    if (!select) return;
    const current = select.value;
    const values = [...new Set(rows.map(r => r[key]).filter(Boolean))].sort((a,b) => a.localeCompare(b, "vi"));
    select.innerHTML = `<option value="">${placeholder}</option>` + values.map(v => `<option value="${escapeAttr(v)}">${escapeHtml(v)}</option>`).join("");
    if (values.includes(current)) select.value = current;
  };
  update("custodyDepartmentFilter", "department", "Tất cả đơn vị/phòng ban");
  update("custodyHolderFilter", "holder", "Tất cả người giữ/phụ trách");
}

// ----------------------------------------------------
// LỊCH SỬ THEO TỪNG TÀI SẢN + KIỂM KÊ THỰC TẾ
// ----------------------------------------------------
const stocktakeDraft = (() => { try { return JSON.parse(localStorage.getItem("khoStocktakeDraftV529") || "{}"); } catch (_) { return Object.create(null); } })();
function persistStocktakeDraft() { try { localStorage.setItem("khoStocktakeDraftV529", JSON.stringify(stocktakeDraft)); } catch (_) {} }
function currentBookQuantity(d) {
  if (d.trackingMode !== "quantity") return /Thanh lý/i.test(d.status || "") ? 0 : 1;
  return Math.max(0, sumQtyMap(d.stockByLocation) + sumQtyMap(d.usageByLocation) + sumQtyMap(d.damagedByLocation) + sumQtyMap(d.usageDamagedByLocation) + sumQtyMap(d.repairByLocation) + sumQtyMap(d.usageRepairByLocation));
}
function openDeviceHistory(code) {
  const d=(STATE.devices||[]).find(x=>String(x.code)===String(code));
  const panel=document.getElementById("deviceHistoryPanel"); if(!panel) return;
  if(!d) { alert("Không tìm thấy tài sản/vật tư."); return; }
  const rows=(STATE.movements||[]).filter(m=>String(m.deviceCode||"").toLowerCase()===String(code).toLowerCase()).sort((a,b)=>new Date(a.createdAt||0)-new Date(b.createdAt||0));
  panel.innerHTML=`<div class="toolbar"><div><h2>Lịch sử tài sản: ${escapeHtml(d.code||code)} — ${escapeHtml(d.name||"")}</h2><p class="muted">Danh mục: ${escapeHtml(d.category||"—")} · Tình trạng hiện tại: ${escapeHtml(displayDeviceStatus(d))} · Số lượng hiện tại: ${currentBookQuantity(d).toLocaleString("vi-VN")} ${escapeHtml(d.unit||"cái")}</p></div><button type="button" class="secondary" data-act="device-history-close">Đóng</button></div>
  <div class="table-card"><table class="table"><thead><tr><th>Thời gian</th><th>Nghiệp vụ</th><th>Từ vị trí</th><th>Đến vị trí</th><th>Số lượng</th><th>Người nhận / đơn vị</th><th>Người thực hiện</th><th>Trạng thái</th><th>Ghi chú / phiếu</th></tr></thead><tbody>${rows.map(m=>`<tr><td>${m.createdAt?new Date(m.createdAt).toLocaleString("vi-VN"):"—"}</td><td>${escapeHtml(m.type||"Giao dịch")}</td><td>${escapeHtml(m.fromLocation||m.fromUsageLocation||"—")}</td><td>${escapeHtml(m.toLocation||m.usageLocation||"—")}</td><td>${Number(m.quantity||1).toLocaleString("vi-VN")} ${escapeHtml(m.unit||d.unit||"cái")}</td><td>${escapeHtml([m.recipient,m.department].filter(Boolean).join(" · ")||"—")}</td><td>${escapeHtml(m.createdBy||"—")}</td><td>${m.cancelled||m.cancelledAt?"Đã hủy":"Có hiệu lực"}</td><td>${escapeHtml([m.referenceNo,m.note,m.cancelReason].filter(Boolean).join(" · ")||"—")}</td></tr>`).join("")||`<tr><td colspan="9" class="muted">Chưa có lịch sử giao dịch được ghi nhận cho mã này.</td></tr>`}</tbody></table></div>`;
  panel.classList.remove("hidden"); panel.scrollIntoView({behavior:"smooth",block:"start"});
}
function setStocktakeCount(code, value, rerender=true) {
  stocktakeDraft[code]=stocktakeDraft[code]||{};
  if(value==="" || value===null || value===undefined) delete stocktakeDraft[code].actual;
  else { const n=Number(value); if(Number.isFinite(n)&&n>=0) stocktakeDraft[code].actual=n; }
  if(!Object.keys(stocktakeDraft[code]).length) delete stocktakeDraft[code];
  persistStocktakeDraft();
  if(rerender) renderStocktake();
}
function setStocktakeNote(code, value, rerender=true) {
  stocktakeDraft[code]=stocktakeDraft[code]||{}; stocktakeDraft[code].note=String(value||"");
  persistStocktakeDraft();
  if(rerender) renderStocktake();
}
function renderStocktake() {
  const body=document.getElementById("stocktakeBody"); if(!body) return;
  const q=String(document.getElementById("stocktakeSearch")?.value||"").trim().toLowerCase();
  const mode=document.getElementById("stocktakeDiffFilter")?.value||"all";
  const rows=(STATE.devices||[]).map(d=>({d,expected:currentBookQuantity(d),draft:stocktakeDraft[d.code]||{}})).filter(r=>!q||[r.d.code,r.d.name,r.d.category,r.d.model,r.d.serial,r.d.location,r.d.usageLocation].some(v=>String(v||"").toLowerCase().includes(q))).filter(r=>mode==="missing"?r.draft.actual===undefined:mode==="diff"?r.draft.actual!==undefined&&Number(r.draft.actual)!==r.expected:true);
  body.innerHTML=rows.map(({d,expected,draft})=>{const actual=draft.actual;const diff=actual===undefined?null:Number(actual)-expected;const loc=d.trackingMode==="quantity"?[...Object.entries(d.stockByLocation||{}).filter(([,n])=>Number(n)>0).map(([k])=>k),...Object.entries(d.usageByLocation||{}).filter(([,n])=>Number(n)>0).map(([k])=>k)].join(", "):d.usageLocation||d.location||"—";return `<tr><td><b>${escapeHtml(d.code||"")}</b></td><td>${escapeHtml(d.name||d.code||"")}<small class="muted" style="display:block">${escapeHtml(d.category||"")}</small></td><td>${escapeHtml(loc||"—")}</td><td>${expected.toLocaleString("vi-VN")} ${escapeHtml(d.unit||"cái")}</td><td><input type="number" min="0" step="any" data-stocktake-code="${escapeAttr(d.code)}" data-stocktake-qty value="${actual===undefined?"":escapeAttr(actual)}" placeholder="Nhập thực tế" style="width:130px"></td><td>${diff===null?"Chưa kiểm":`<b style="color:${diff===0?'#15803d':'#b91c1c'}">${diff>0?'+':''}${diff.toLocaleString("vi-VN")}</b>`}</td><td><input type="text" data-stocktake-code="${escapeAttr(d.code)}" data-stocktake-note value="${escapeAttr(draft.note||"")}" placeholder="Ghi chú" style="min-width:150px"></td></tr>`;}).join("")||`<tr><td colspan="7" class="muted">Không có tài sản phù hợp.</td></tr>`;
  updateStocktakeSummary();
}
function updateStocktakeSummary() {
  const el=document.getElementById("stocktakeSummary"); if(!el) return;
  const all=STATE.devices||[]; const counted=all.filter(d=>stocktakeDraft[d.code]?.actual!==undefined); const diffs=counted.filter(d=>Number(stocktakeDraft[d.code].actual)!==currentBookQuantity(d));
  el.textContent=`Đã kiểm ${counted.length}/${all.length} mã · Chênh lệch ${diffs.length} mã`;
}
function resetStocktake() {
  if(!confirm("Xóa toàn bộ số lượng kiểm đếm và ghi chú của phiên kiểm kê trên trình duyệt này? Dữ liệu tồn kho hệ thống không bị thay đổi.")) return;
  Object.keys(stocktakeDraft).forEach(k=>delete stocktakeDraft[k]); persistStocktakeDraft(); renderStocktake();
}
function exportStocktakeCSV() {
  const rows=(STATE.devices||[]).map(d=>{const draft=stocktakeDraft[d.code]||{};const expected=currentBookQuantity(d);const actual=draft.actual;return {d,expected,actual,diff:actual===undefined?"":Number(actual)-expected,note:draft.note||""};});
  const data=[["Biên bản kiểm kê","Quản lý tài sản/vật tư"],["Ngày xuất",new Date().toLocaleString("vi-VN")],[],["Mã","Tên","Danh mục","Vị trí","Số lượng hệ thống","Số lượng thực tế","Chênh lệch","Đơn vị","Ghi chú","Trạng thái kiểm kê"],...rows.map(({d,expected,actual,diff,note})=>[d.code||"",d.name||"",d.category||"",d.usageLocation||d.location||"",expected,actual===undefined?"":actual,diff,d.unit||"cái",note,actual===undefined?"Chưa kiểm":Number(diff)===0?"Khớp":"Chênh lệch"] )];
  downloadCSV(`bien_ban_kiem_ke_${new Date().toISOString().slice(0,10)}.csv`,data);
}

function renderCustodyReport() {
  const body = document.getElementById("custodyReportBody");
  if (!body) return;
  const allRows = buildCustodyReportRows();
  refreshCustodyReportFilters(allRows);
  const rows = getFilteredCustodyReportRows();
  const fmt = value => Number(value || 0).toLocaleString("vi-VN");
  const set = (id, value) => { const el = document.getElementById(id); if (el) el.textContent = fmt(value); };
  set("custodyKpiRows", rows.length);
  set("custodyKpiUsage", rows.filter(r => r.status === "Đang sử dụng").reduce((n,r) => n + r.quantity, 0));
  set("custodyKpiNoHolder", rows.filter(r => r.status === "Đang sử dụng" && r.holder === "Chưa xác định").length);
  set("custodyKpiDepartments", new Set(rows.map(r => r.department).filter(d => d !== "Chưa xác định")).size);

  body.innerHTML = rows.map(r => `<tr>
    <td><strong>${escapeHtml(r.code || "—")}</strong></td>
    <td><div><strong>${escapeHtml(r.name || "—")}</strong></div>${r.serial ? `<small class="muted">${escapeHtml(r.serial)}</small>` : (r.model ? `<small class="muted">${escapeHtml(r.model)}</small>` : "")}</td>
    <td>${escapeHtml(r.category)}</td>
    <td><span class="badge ${r.status === "Hỏng / Bảo hành" || r.status === "Thanh lý" ? "badge-danger" : r.status === "Đang sử dụng" ? "badge-secondary" : r.status === "Đang sửa chữa" ? "badge-danger" : "badge-primary"}">${escapeHtml(r.status)}</span></td>
    <td>${escapeHtml(r.location)}</td>
    <td>${escapeHtml(r.department)}</td>
    <td>${escapeHtml(r.holder)}</td>
    <td><strong>${fmt(r.quantity)}</strong></td>
    <td>${escapeHtml(r.unit)}</td>
  </tr>`).join("") || `<tr><td colspan="9" class="muted empty-state">Không có tài sản/vật tư phù hợp với bộ lọc.</td></tr>`;
  const count = document.getElementById("custodyReportCount");
  if (count) count.textContent = `Hiển thị ${rows.length.toLocaleString("vi-VN")} / ${allRows.length.toLocaleString("vi-VN")} dòng báo cáo`;
  const deptBody = document.getElementById("custodyDepartmentBody");
  if (deptBody) {
    const grouped = new Map();
    rows.forEach(r => {
      const key = r.department || "Chưa xác định";
      if (!grouped.has(key)) grouped.set(key, { department:key, codes:new Set(), quantity:0, usage:0, exception:0 });
      const g = grouped.get(key);
      g.codes.add(r.code);
      g.quantity += r.quantity;
      if (r.status === "Đang sử dụng") g.usage += r.quantity;
      if (["Hỏng / Bảo hành","Đang sửa chữa","Thanh lý"].includes(r.status)) g.exception += r.quantity;
    });
    deptBody.innerHTML = [...grouped.values()].sort((a,b) => b.quantity - a.quantity).map(g => `<tr>
      <td><strong>${escapeHtml(g.department)}</strong></td><td>${fmt(g.codes.size)}</td><td>${fmt(g.quantity)}</td><td>${fmt(g.usage)}</td><td>${fmt(g.exception)}</td>
    </tr>`).join("") || `<tr><td colspan="5" class="muted empty-state">Không có dữ liệu tổng hợp.</td></tr>`;
  }
  applyTablePagination("custodyReportBody", "custodyReport");
  applyTablePagination("custodyDepartmentBody", "custodyDepartment");
}

function resetCustodyReportFilters() {
  ["custodySearch","custodyDepartmentFilter","custodyHolderFilter","custodyStatusFilter"].forEach(id => { const el=document.getElementById(id); if(el) el.value=""; });
  renderCustodyReport();
}

function exportCustodyReportCSV() {
  const rows = getFilteredCustodyReportRows();
  const csv = [["Mã tài sản/vật tư","Tên","Model","Serial/MAC","Danh mục","Tình trạng","Vị trí hiện tại","Đơn vị/phòng ban","Người giữ/phụ trách","Số lượng","Đơn vị tính"],
    ...rows.map(r => [r.code,r.name,r.model,r.serial,r.category,r.status,r.location,r.department,r.holder,r.quantity,r.unit])];
  downloadCSV(`bao_cao_tai_san_theo_don_vi_nguoi_giu_${new Date().toISOString().slice(0,10)}.csv`, csv);
}

function exportDevicesCSV() {
  const headers = ["Mã quản lý", "Tên tài sản/vật tư", "Hãng/Model/Quy cách", "Serial/MAC", "Danh mục", "Cách quản lý", "Số lượng hoạt động", "Đơn vị", "Vị trí chính", "Tồn kho theo kho", "Đang sử dụng theo nơi", "Hỏng/bảo hành theo vị trí", "Sửa chữa theo vị trí", "Thanh lý theo kho", "Tình trạng", "Ghi chú"];
  const rows = [headers];
  STATE.devices.forEach(d => {
    const individualLocation = d.usageLocation || d.location || "";
    rows.push([
      d.code || "", d.name || "", d.model || "", d.serial || "", d.category || "",
      d.trackingMode || "individual", d.quantity ?? 1, d.unit || "cái", individualLocation,
      formatQtyMap(d.stockByLocation, d.unit),
      formatQtyMap(d.usageByLocation, d.unit),
      [formatQtyMap(d.damagedByLocation, d.unit), formatQtyMap(d.usageDamagedByLocation, d.unit)].filter(Boolean).join("; "),
      [formatQtyMap(d.repairByLocation, d.unit), formatQtyMap(d.usageRepairByLocation, d.unit)].filter(Boolean).join("; "),
      formatQtyMap(d.disposedByLocation, d.unit), displayDeviceStatus(d), d.notes || ""
    ]);
  });
  downloadCSV(`danh_sach_thiet_bi_${new Date().toISOString().slice(0,10)}.csv`, rows);
}
function exportMovementsCSV() {
  exportMovementRowsCSV(getFilteredMovements(), "lich_su_dieu_chuyen_da_loc");
}
function exportAllMovementsCSV() {
  exportMovementRowsCSV(STATE.movements || [], "lich_su_dieu_chuyen_toan_bo");
}
function exportMovementRowsCSV(movements, prefix) {
  const headers = ["Thời gian", "Mã thiết bị", "Loại giao dịch", "Từ kho", "Từ nơi sử dụng", "Đến kho", "Đến nơi sử dụng", "Số lượng", "Đơn vị", "Đơn vị nhận", "Người nhận", "Số phiếu/công trình", "Lý do/Ghi chú", "Người thực hiện", "Trạng thái phiếu", "Lý do hủy"];
  const rows = [headers];
  movements.forEach(m => {
    rows.push([m.createdAt || "", m.deviceCode, m.type, m.fromLocation || "", m.fromUsageLocation || "", m.toLocation || "", m.usageLocation || "", m.quantity ?? 1, m.unit || "cái", m.department || "", m.recipient || "", m.referenceNo || "", m.note || "", m.createdBy || "", (m.cancelled || m.cancelledAt) ? "Đã hủy" : "Hoàn tất", m.cancelReason || ""]);
  });
  downloadCSV(`${prefix}_${new Date().toISOString().slice(0,10)}.csv`, rows);
}

// USER
async function loadUsers() {
  const token = localStorage.getItem("kho_token");
  try {
    const res = await fetch(`${API_BASE_URL}/api/users`, {
      headers: { Authorization: "Bearer " + token }
    });
    if (!res.ok) return;
    const data = await res.json();
    const tbody = document.getElementById("userTableBody");
    if (!tbody) return;

    tbody.innerHTML = data.users.map(u => `
      <tr>
        <td><b>${u.username}</b></td>
        <td>${u.displayName || ""}</td>
        <td><span class="badge ${u.role === 'admin' ? 'badge-primary' : 'badge-secondary'}">${u.role === 'admin' ? 'Quản trị viên' : 'Chỉ xem (Viewer)'}</span></td>
        <td style="text-align:right;">
          ${u.username.toLowerCase() !== 'admin' ? `
            <button type="button" onclick="deleteUser('${u.username}')" style="color:red; cursor:pointer;">Xóa</button>
          ` : '<small class="muted">Tài khoản chính</small>'}
        </td>
      </tr>
    `).join("");
    applyTablePagination("userTableBody", "users");
  } catch (e) {
    console.error("Lỗi nạp users:", e);
  }
}

function openUserModal() {
  showModalById("userModal");
  const u = document.getElementById("usrUsername"); if (u) { u.value = ""; u.readOnly = false; }
  const p = document.getElementById("usrPassword"); if (p) p.value = "";
  const d = document.getElementById("usrDisplayName"); if (d) d.value = "";
  const r = document.getElementById("usrRole"); if (r) r.value = "viewer";
}

async function handleSaveUser(e) {
  e.preventDefault();
  const username = (document.getElementById("usrUsername")?.value || "").trim();
  const password = document.getElementById("usrPassword")?.value || "";
  const displayName = (document.getElementById("usrDisplayName")?.value || "").trim();
  const role = document.getElementById("usrRole")?.value || "viewer";

  const token = localStorage.getItem("kho_token");
  const res = await fetch(`${API_BASE_URL}/api/users`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + token
    },
    body: JSON.stringify({
      action: "add",
      user: { username, password, displayName, role }
    })
  });

  const data = await res.json();
  if (res.ok) {
    alert("Lưu thông tin người dùng thành công!");
    closeModal("userModal");
    loadUsers();
  } else {
    alert("Lỗi: " + (data.error || "Không thể lưu"));
  }
}

async function deleteUser(username) {
  if (!confirm(`Bạn có chắc muốn xóa [${username}]?`)) return;
  const token = localStorage.getItem("kho_token");
  const res = await fetch(`${API_BASE_URL}/api/users`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + token
    },
    body: JSON.stringify({ action: "delete", username })
  });

  const data = await res.json();
  if (res.ok) {
    alert("Đã xóa người dùng!");
    loadUsers();
  } else {
    alert("Lỗi: " + (data.error || "Không thể xóa"));
  }
}
document.addEventListener("click", function (event) {
  const button = event.target.closest("[data-dashboard-alert]");
  if (button) openDashboardAlert(button.dataset.dashboardAlert);
});
