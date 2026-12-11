import {
  getOrdersList,
  getChallansList,
  getFinishedStock,
  exportBackupData,
  restoreBackupData
} from "../db.js";

function escapeHTML(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getTodayDate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function showToast(message, isError = false) {
  let toast = document.getElementById("weavoraToast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "weavoraToast";
    toast.className = "toast-notification";
    document.body.appendChild(toast);
  }

  toast.className = `toast-notification${isError ? " error" : ""}`;
  toast.innerHTML = `<span class="toast-check" aria-hidden="true">${isError ? "!" : "&#10003;"}</span><span>${escapeHTML(message)}</span>`;
  toast.classList.add("show");

  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => {
    toast.classList.remove("show");
  }, 3200);
}

function buildPartySummary() {
  const orders = getOrdersList();
  const challans = getChallansList();
  const map = new Map();

  const ensureParty = (name) => {
    const key = name || "Unknown Party";
    if (!map.has(key)) {
      map.set(key, {
        partyName: key,
        orderedQty: 0,
        dispatchedQty: 0,
        balanceQty: 0,
        challanCount: 0,
        totalAmount: 0
      });
    }
    return map.get(key);
  };

  orders.forEach((o) => {
    const row = ensureParty(o.partyName);
    row.orderedQty += Number(o.qty || 0);
    row.balanceQty += Number(o.balanceQty || 0);
  });

  challans.forEach((c) => {
    const row = ensureParty(c.partyName);
    row.dispatchedQty += Number(c.qty || 0);
    row.challanCount += 1;
    row.totalAmount += Number(c.amount || 0);
  });

  return Array.from(map.values()).sort(
    (a, b) => b.dispatchedQty - a.dispatchedQty
  );
}

function renderPartySummaryRows(query = "") {
  const tbody = document.getElementById("partySummaryBody");
  const countEl = document.getElementById("partySummaryCount");
  if (!tbody || !countEl) return;

  const summary = buildPartySummary();
  const q = query.trim().toLowerCase();
  const filtered = q
    ? summary.filter((p) => p.partyName.toLowerCase().includes(q))
    : summary;

  countEl.textContent = `${filtered.length} Parties`;

  if (filtered.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="6" class="empty-state">
          Koi Party summary data nahi mila. Orders aur Challan banane ke baad yahan report dikhegi.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = filtered
    .map(
      (row) => `
      <tr>
        <td><strong>${escapeHTML(row.partyName)}</strong></td>
        <td>${escapeHTML(row.orderedQty)} Pcs</td>
        <td><strong style="color:var(--maroon)">${escapeHTML(row.dispatchedQty)} Pcs</strong></td>
        <td>
          <span class="status-badge ${row.balanceQty > 0 ? "status-pending" : "status-completed"}">
            ${escapeHTML(row.balanceQty)} Pcs
          </span>
        </td>
        <td>${escapeHTML(row.challanCount)}</td>
        <td><strong>&#8377; ${escapeHTML(row.totalAmount.toFixed(2))}</strong></td>
      </tr>
    `
    )
    .join("");
}

export function renderReports() {
  const appContent = document.getElementById("app-content");
  const orders = getOrdersList();
  const challans = getChallansList();
  const finishedStock = getFinishedStock();

  const totalDispatched = challans.reduce((s, c) => s + Number(c.qty || 0), 0);
  const totalPendingOrders = orders.reduce(
    (s, o) => s + Number(o.balanceQty || 0),
    0
  );
  const totalSalesAmount = challans.reduce(
    (s, c) => s + Number(c.amount || 0),
    0
  );

  const html = `
    <div class="module-topbar">
      <div>
        <p class="workspace-kicker">ANALYTICS &amp; DATA SAFETY</p>
        <h1 class="workspace-title">Reports &amp; Backup</h1>
      </div>
    </div>

    <!-- Top Overview Stats -->
    <div class="stat-cards-grid">
      <div class="stat-card">
        <p class="stat-label">Finished Stock</p>
        <div class="stat-value">${finishedStock} Pcs</div>
        <p class="stat-sub">Dispatch ke liye available</p>
      </div>

      <div class="stat-card">
        <p class="stat-label">Total Dispatched</p>
        <div class="stat-value">${totalDispatched} Pcs</div>
        <p class="stat-sub">${challans.length} Challans created</p>
      </div>

      <div class="stat-card">
        <p class="stat-label">Pending Order Qty</p>
        <div class="stat-value">${totalPendingOrders} Pcs</div>
        <p class="stat-sub">${orders.length} Total orders</p>
      </div>

      <div class="stat-card">
        <p class="stat-label">Dispatched Value</p>
        <div class="stat-value">&#8377; ${totalSalesAmount.toFixed(0)}</div>
        <p class="stat-sub">Total challan billing</p>
      </div>
    </div>

    <div class="stock-stack">
      <!-- Party-wise Dispatch Summary -->
      <div class="panel-card">
        <div class="table-toolbar">
          <div>
            <h2 class="panel-card-title table-title-inline">Party Summary (Kis Party ko Kitna Maal Gaya)</h2>
            <span id="partySummaryCount" class="record-count"></span>
          </div>
          <input
            type="search"
            id="reportPartySearch"
            class="search-input"
            placeholder="Search party..."
          />
        </div>

        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Party Name</th>
                <th>Total Ordered</th>
                <th>Maal Gaya (Dispatched)</th>
                <th>Balance Qty</th>
                <th>Challans</th>
                <th>Total Amount</th>
              </tr>
            </thead>
            <tbody id="partySummaryBody"></tbody>
          </table>
        </div>
      </div>

      <!-- Data Backup & Restore -->
      <div class="panel-card">
        <h2 class="panel-card-title">Backup &amp; Restore (JSON)</h2>
        <p class="workspace-desc" style="margin-bottom:18px;">
          Apne poore WEAVORA data (Parties, Karigers, Stock IN, Job Work,
          Orders, Barcodes, Challans aur Finished Stock) ko ek JSON file me
          safe rakhein ya purane backup se wapas restore karein.
        </p>

        <div class="backup-actions-row">
          <button type="button" id="downloadBackupBtn" class="btn-primary" style="flex:none;">
            Download Backup (.json)
          </button>

          <label class="file-upload-label">
            <input type="file" id="restoreBackupInput" accept=".json,application/json" />
            <span>Restore Backup (.json)</span>
          </label>
        </div>
      </div>
    </div>
  `;

  if (appContent) {
    appContent.innerHTML = html;

    // Live party search
    const searchInput = document.getElementById("reportPartySearch");
    searchInput.addEventListener("input", (e) => {
      renderPartySummaryRows(e.target.value);
    });

    // Download Backup (JSON)
    document
      .getElementById("downloadBackupBtn")
      .addEventListener("click", () => {
        const backupObj = exportBackupData();
        const jsonStr = JSON.stringify(backupObj, null, 2);
        const blob = new Blob([jsonStr], { type: "application/json" });
        const url = URL.createObjectURL(blob);

        const a = document.createElement("a");
        a.href = url;
        a.download = `weavora-backup-${getTodayDate()}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);

        showToast("Backup JSON file download ho gayi!");
      });

    // Restore Backup (JSON)
    document
      .getElementById("restoreBackupInput")
      .addEventListener("change", (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
          try {
            const parsed = JSON.parse(event.target.result);
            const ok = restoreBackupData(parsed);

            if (!ok) {
              showToast("Invalid backup file! Sahi WEAVORA JSON file chunein.", true);
              return;
            }

            showToast("Backup data successfully restore ho gaya!");
            renderReports();
          } catch (err) {
            console.error("Restore failed:", err);
            showToast("JSON file padhne me error aaya!", true);
          }
        };
        reader.readAsText(file);
        e.target.value = "";
      });

    renderPartySummaryRows();
  }

  return html;
}
