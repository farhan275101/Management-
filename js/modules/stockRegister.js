import { getStockInList } from "../db.js";

// Module State (Default: Karigar Register)
let activeRegister = "karigar"; // "karigar" | "direct"
let searchQuery = "";

/* ================================
   HELPERS
   ================================ */
function escapeHTML(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatDisplayDate(dateStr = "") {
  if (!dateStr || !dateStr.includes("-")) return dateStr || "-";
  const [y, m, d] = dateStr.split("-");
  return `${d}-${m}-${y}`;
}

/**
 * Direct vs Karigar classification helper
 * (Purani 'Direct Bulk' aur nayi 'Direct IN' dono entries support karega)
 */
function isDirectEntry(item) {
  return String(item.sourceType || "").toLowerCase().includes("direct");
}

/**
 * Summary Cards ka math calculate aur update karta hai
 * Direct Qty + Karigar Qty = Total Qty
 */
function calculateStockTotals(list) {
  let directQty = 0;
  let karigarQty = 0;

  list.forEach((item) => {
    const qty = Number(item.qty || 0);
    if (isDirectEntry(item)) {
      directQty += qty;
    } else {
      karigarQty += qty;
    }
  });

  return {
    directQty,
    karigarQty,
    totalQty: directQty + karigarQty
  };
}

/**
 * Table rows ko Register filter + Search filter ke saath render karta hai
 */
function renderRegisterTable() {
  const tbody = document.getElementById("stockRegTableBody");
  const countEl = document.getElementById("stockRegCount");
  if (!tbody || !countEl) return;

  const allList = getStockInList();

  // 1. Register Tab Filter (Karigar vs Direct)
  const registerList = allList.filter((item) =>
    activeRegister === "direct" ? isDirectEntry(item) : !isDirectEntry(item)
  );

  // 2. Search Bar Filter (Lot No ya Source Name)
  const q = searchQuery.trim().toLowerCase();
  const filtered = q
    ? registerList.filter((item) => {
        const lotMatch = String(item.lotNo || "").toLowerCase().includes(q);
        const sourceMatch = String(item.sourceName || "")
          .toLowerCase()
          .includes(q);
        return lotMatch || sourceMatch;
      })
    : registerList;

  const shownQty = filtered.reduce((sum, i) => sum + Number(i.qty || 0), 0);
  const tabLabel =
    activeRegister === "direct" ? "Direct Entries" : "Karigar Entries";

  countEl.textContent = `Showing ${filtered.length} of ${registerList.length} ${tabLabel} (${shownQty} Pcs)`;

  if (filtered.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="6" class="empty-state">
          ${
            activeRegister === "direct"
              ? "Direct Register me koi entry nahi mili."
              : "Karigar Register me koi entry nahi mili."
          }
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = filtered
    .map(
      (item) => `
      <tr>
        <td>${escapeHTML(formatDisplayDate(item.date))}</td>
        <td><span class="code-tag">${escapeHTML(item.lotNo)}</span></td>
        <td>
          <strong>${escapeHTML(item.sourceName || "-")}</strong>
        </td>
        <td>${escapeHTML(item.design || "-")}</td>
        <td><strong>${escapeHTML(item.qty || 0)} Pcs</strong></td>
        <td>
          <button
            type="button"
            class="btn-sm view-reg-btn"
            data-id="${escapeHTML(item.id)}"
          >
            View
          </button>
        </td>
      </tr>
    `
    )
    .join("");

  // Action 'View' button (Abhi ke liye placeholder)
  tbody.querySelectorAll(".view-reg-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      // Future detail modal ke liye reserved
    });
  });
}

/* ================================
   MAIN EXPORT FUNCTION
   ================================ */
export function renderStockRegister() {
  const appContent = document.getElementById("app-content");
  const allStock = getStockInList();
  const totals = calculateStockTotals(allStock);

  const html = `
    <div class="masters-shell">
      <!-- Top Bar -->
      <div class="masters-topbar">
        <div>
          <p class="workspace-kicker">INVENTORY REGISTER</p>
          <h1 class="workspace-title" style="margin-bottom:0;">Stock Register</h1>
        </div>
      </div>

      <!-- 1. Top Section: 3 Summary Cards -->
      <div class="stat-cards-grid" style="margin-bottom:0;">
        <div class="stat-card" style="padding:12px 16px;">
          <p class="stat-label">Total Stock (Pcs)</p>
          <div id="srTotalStock" class="stat-value">${totals.totalQty} Pcs</div>
          <p class="stat-sub">Direct + Karigar Total</p>
        </div>

        <div class="stat-card" style="padding:12px 16px;">
          <p class="stat-label">Direct Bulk Stock (Pcs)</p>
          <div id="srDirectStock" class="stat-value">${totals.directQty} Pcs</div>
          <p class="stat-sub">Direct Supplier Inward</p>
        </div>

        <div class="stat-card" style="padding:12px 16px;">
          <p class="stat-label">Karigar Stock (Pcs)</p>
          <div id="srKarigarStock" class="stat-value">${totals.karigarQty} Pcs</div>
          <p class="stat-sub">Karigar Inward</p>
        </div>
      </div>

      <!-- 2. Filter Buttons (Default: Karigar Register) -->
      <div class="module-topbar" style="margin-bottom:0;">
        <div class="tab-bar" role="tablist">
          <button
            type="button"
            class="tab-btn sr-tab-btn ${activeRegister === "karigar" ? "active" : ""}"
            data-register="karigar"
          >
            Karigar Register
          </button>
          <button
            type="button"
            class="tab-btn sr-tab-btn ${activeRegister === "direct" ? "active" : ""}"
            data-register="direct"
          >
            Direct Register
          </button>
        </div>
      </div>

      <!-- 3. Search Bar & Scrollable Table -->
      <div class="panel-card">
        <div class="table-toolbar">
          <span id="stockRegCount" class="record-count"></span>
          <input
            type="search"
            id="stockRegSearch"
            class="search-input"
            placeholder="Search Lot No or Source Name..."
            value="${escapeHTML(searchQuery)}"
          />
        </div>

        <div
          class="masters-table-scroll"
          style="max-height: calc(100vh - 250px); overflow-y: auto;"
        >
          <table class="data-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Lot No</th>
                <th>Source Name (Karigar/Supplier)</th>
                <th>Design</th>
                <th>Total Qty</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody id="stockRegTableBody"></tbody>
          </table>
        </div>
      </div>
    </div>
  `;

  if (appContent) {
    appContent.innerHTML = html;

    // Filter Buttons (Karigar Register / Direct Register)
    appContent.querySelectorAll(".sr-tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeRegister = btn.dataset.register;
        appContent.querySelectorAll(".sr-tab-btn").forEach((b) =>
          b.classList.toggle("active", b.dataset.register === activeRegister)
        );
        renderRegisterTable();
      });
    });

    // Search Bar (Lot No ya Source Name)
    const searchInput = document.getElementById("stockRegSearch");
    searchInput.addEventListener("input", (e) => {
      searchQuery = e.target.value;
      renderRegisterTable();
    });

    renderRegisterTable();
  }

  return html;
}
