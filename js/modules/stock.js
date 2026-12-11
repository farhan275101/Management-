import {
  STORAGE_KEYS,
  getStockInList,
  saveStockIn,
  deleteRecord
} from "../db.js";

function escapeHTML(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Aaj ki local date (YYYY-MM-DD) return karta hai
 */
function getTodayDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Date ko DD-MM-YYYY format me dikhane ke liye
 */
function formatDisplayDate(dateStr = "") {
  if (!dateStr || !dateStr.includes("-")) return dateStr || "-";
  const [y, m, d] = dateStr.split("-");
  return `${d}-${m}-${y}`;
}

/**
 * Auto-generate next Lot No (e.g., LOT-1001, LOT-1002...)
 */
function generateNextLotNo() {
  const list = getStockInList();
  let maxNum = 1000;

  list.forEach((item) => {
    const match = String(item.lotNo || "").match(/LOT-(\d+)/i);
    if (match) {
      const num = parseInt(match[1], 10);
      if (num > maxNum) maxNum = num;
    }
  });

  return `LOT-${maxNum + 1}`;
}

/**
 * Success Toast Notification
 */
function showToast(message) {
  let toast = document.getElementById("weavoraToast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "weavoraToast";
    toast.className = "toast-notification";
    document.body.appendChild(toast);
  }

  toast.innerHTML = `<span class="toast-check" aria-hidden="true">&#10003;</span><span>${escapeHTML(message)}</span>`;
  toast.classList.add("show");

  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => {
    toast.classList.remove("show");
  }, 3000);
}

/**
 * Stock IN list table render karta hai
 */
function renderStockTable() {
  const tbody = document.getElementById("stockTableBody");
  const summaryEl = document.getElementById("stockSummaryCount");
  if (!tbody || !summaryEl) return;

  const list = getStockInList();
  const totalQty = list.reduce((sum, item) => sum + Number(item.qty || 0), 0);

  summaryEl.textContent = `${list.length} Lots • Total ${totalQty} Pcs`;

  if (list.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="5" class="empty-state">
          Abhi tak koi Stock IN entry nahi hui hai. Upar wale form se naya stock add karein.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = list
    .map(
      (item) => `
      <tr>
        <td><strong>${escapeHTML(item.lotNo)}</strong></td>
        <td>${escapeHTML(formatDisplayDate(item.date))}</td>
        <td>
          <div><strong>${escapeHTML(item.sourceName)}</strong></div>
          <span class="type-badge">${escapeHTML(item.sourceType)}</span>
        </td>
        <td><strong>${escapeHTML(item.qty)} Pcs</strong></td>
        <td>
          <button type="button" class="btn-sm delete delete-stock-btn" data-id="${item.id}">
            Delete
          </button>
        </td>
      </tr>
    `
    )
    .join("");

  tbody.querySelectorAll(".delete-stock-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      deleteRecord(STORAGE_KEYS.STOCK_IN, btn.dataset.id);
      const lotInput = document.getElementById("stockLotNo");
      if (lotInput) lotInput.value = generateNextLotNo();
      renderStockTable();
    });
  });
}

/**
 * Stock IN Module render karta hai aur #app-content me daalta hai
 */
export function renderStockIn() {
  const appContent = document.getElementById("app-content");
  const today = getTodayDate();
  const nextLot = generateNextLotNo();

  const html = `
    <div class="module-topbar">
      <div>
        <p class="workspace-kicker">INVENTORY INWARD</p>
        <h1 class="workspace-title">Stock IN</h1>
      </div>
    </div>

    <div class="stock-stack">
      <!-- Top Card: Stock IN Entry Form -->
      <div class="panel-card">
        <h2 class="panel-card-title">New Stock Entry</h2>

        <form id="stockInForm" class="stock-form">
          <div class="stock-form-grid">
            <div class="input-group">
              <label for="stockLotNo">Lot No (Auto)</label>
              <input
                type="text"
                id="stockLotNo"
                name="lotNo"
                class="readonly-input"
                value="${escapeHTML(nextLot)}"
                readonly
              />
            </div>

            <div class="input-group">
              <label for="stockDate">Date *</label>
              <input
                type="date"
                id="stockDate"
                name="date"
                value="${today}"
                required
              />
            </div>

            <div class="input-group">
              <label for="stockSourceType">Source Type *</label>
              <select id="stockSourceType" name="sourceType" required>
                <option value="Kariger">Kariger</option>
                <option value="Direct Bulk">Direct Bulk</option>
              </select>
            </div>

            <div class="input-group">
              <label for="stockSourceName">Source Name *</label>
              <input
                type="text"
                id="stockSourceName"
                name="sourceName"
                placeholder="e.g., Rameshbhai Kariger / Surat Mill"
                required
              />
            </div>

            <div class="input-group">
              <label for="stockQty">Quantity (Pcs) *</label>
              <input
                type="number"
                id="stockQty"
                name="qty"
                min="1"
                placeholder="e.g., 120"
                required
              />
            </div>
          </div>

          <div class="stock-form-footer">
            <button type="submit" class="btn-primary stock-save-btn">
              Save Stock
            </button>
          </div>
        </form>
      </div>

      <!-- Bottom Card: Received Stock List Table -->
      <div class="panel-card">
        <div class="table-toolbar">
          <h2 class="panel-card-title table-title-inline">Stock IN Register</h2>
          <span id="stockSummaryCount" class="record-count"></span>
        </div>

        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Lot No</th>
                <th>Date</th>
                <th>Source</th>
                <th>Qty</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody id="stockTableBody"></tbody>
          </table>
        </div>
      </div>
    </div>
  `;

  if (appContent) {
    appContent.innerHTML = html;

    const form = document.getElementById("stockInForm");
    form.addEventListener("submit", (e) => {
      e.preventDefault();

      const lotNo = document.getElementById("stockLotNo").value.trim();
      const date = document.getElementById("stockDate").value;
      const sourceType = document.getElementById("stockSourceType").value;
      const sourceName = document.getElementById("stockSourceName").value.trim();
      const qty = Number(document.getElementById("stockQty").value);

      if (!sourceName || !qty || qty <= 0) return;

      saveStockIn({
        lotNo,
        date,
        sourceType,
        sourceName,
        qty
      });

      // Success toast & form reset
      showToast(`Stock saved successfully (${lotNo})`);
      form.reset();
      document.getElementById("stockDate").value = getTodayDate();
      document.getElementById("stockLotNo").value = generateNextLotNo();

      renderStockTable();
    });

    renderStockTable();
  }

  return html;
}
