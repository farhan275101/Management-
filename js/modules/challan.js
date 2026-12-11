import {
  STORAGE_KEYS,
  getData,
  getOrdersList,
  getChallansList,
  getFinishedStock,
  createChallan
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

function formatDisplayDate(dateStr = "") {
  if (!dateStr || !dateStr.includes("-")) return dateStr || "-";
  const [y, m, d] = dateStr.split("-");
  return `${d}-${m}-${y}`;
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
  }, 3400);
}

/**
 * WEAVORA Official Letterhead par Challan Print Preview dikhata hai
 */
function openChallanPrintView(challan) {
  const printArea = document.getElementById("print-area");
  if (!printArea) return;

  printArea.innerHTML = `
    <div class="print-modal-box">
      <div class="print-actions no-print">
        <button type="button" id="triggerChallanPrintBtn" class="btn-primary" style="flex:none;">
          Print Challan
        </button>
        <button type="button" id="closeChallanPrintBtn" class="btn-secondary">
          Close
        </button>
      </div>

      <div class="letterhead-sheet">
        <div class="lh-header">
          <div>
            <div class="lh-brand">WEAVORA</div>
            <div class="lh-tagline">Saree Wholesale Management &bull; A Product of Simplicity</div>
          </div>
          <div class="lh-doc-title">
            <h2>Delivery Challan</h2>
            <p><strong>Challan No:</strong> ${escapeHTML(challan.challanNo)}</p>
            <p><strong>Date:</strong> ${escapeHTML(formatDisplayDate(challan.date))}</p>
          </div>
        </div>

        <div class="lh-party-row">
          <div>
            <strong>To Party:</strong> M/s ${escapeHTML(challan.partyName)}
          </div>
          <div>
            <strong>Order Ref:</strong> ${escapeHTML(challan.orderId)}
          </div>
        </div>

        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Sr.</th>
                <th>Brand / Design</th>
                <th>Qty (Pcs)</th>
                <th>Rate (&#8377;)</th>
                <th>Amount (&#8377;)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>1</td>
                <td><strong>${escapeHTML(challan.brandDesign)}</strong></td>
                <td><strong>${escapeHTML(challan.qty)} Pcs</strong></td>
                <td>&#8377; ${escapeHTML(Number(challan.rate || 0).toFixed(2))}</td>
                <td><strong>&#8377; ${escapeHTML(Number(challan.amount || 0).toFixed(2))}</strong></td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="lh-footer">
          <div>
            <p>Goods dispatched in good condition.</p>
            <p>Thank you for your business with WEAVORA.</p>
          </div>
          <div class="lh-sign">
            <div class="lh-sign-line"></div>
            <strong>For WEAVORA</strong><br />
            <small>Authorized Signatory</small>
          </div>
        </div>
      </div>
    </div>
  `;

  printArea.classList.add("show");
  printArea.setAttribute("aria-hidden", "false");

  document
    .getElementById("triggerChallanPrintBtn")
    .addEventListener("click", () => window.print());

  const closeModal = () => {
    printArea.classList.remove("show");
    printArea.setAttribute("aria-hidden", "true");
  };

  document
    .getElementById("closeChallanPrintBtn")
    .addEventListener("click", closeModal);

  printArea.onclick = (e) => {
    if (e.target === printArea) closeModal();
  };
}

function updateFinishedStockBadge() {
  const badge = document.getElementById("chFinishedStockVal");
  if (badge) {
    badge.textContent = `${getFinishedStock()} Pcs`;
  }
}

function populatePendingOrders(selectedPartyName) {
  const orderSelect = document.getElementById("chOrderSelect");
  const qtyInput = document.getElementById("chQty");
  if (!orderSelect) return;

  const orders = getOrdersList();
  const pending = orders.filter(
    (o) =>
      o.partyName === selectedPartyName && Number(o.balanceQty || 0) > 0
  );

  if (pending.length === 0) {
    orderSelect.innerHTML = `<option value="">-- Is party ka koi pending order nahi --</option>`;
    if (qtyInput) {
      qtyInput.value = "";
      qtyInput.removeAttribute("max");
    }
    return;
  }

  orderSelect.innerHTML = pending
    .map(
      (o) =>
        `<option value="${escapeHTML(o.id)}" data-balance="${escapeHTML(o.balanceQty)}">${escapeHTML(o.orderId)} — ${escapeHTML(o.brandDesign)} (Balance: ${escapeHTML(o.balanceQty)} Pcs)</option>`
    )
    .join("");

  const syncMaxQty = () => {
    const opt = orderSelect.options[orderSelect.selectedIndex];
    const bal = opt ? Number(opt.dataset.balance || 0) : 0;
    if (qtyInput && bal > 0) {
      qtyInput.max = bal;
      qtyInput.placeholder = `Max ${bal} Pcs`;
    }
  };

  orderSelect.onchange = syncMaxQty;
  syncMaxQty();
}

function renderChallanTable() {
  const tbody = document.getElementById("challanTableBody");
  const countEl = document.getElementById("challanSummaryCount");
  if (!tbody || !countEl) return;

  const list = getChallansList();
  const totalQty = list.reduce((s, c) => s + Number(c.qty || 0), 0);
  countEl.textContent = `${list.length} Challans • Dispatched: ${totalQty} Pcs`;

  if (list.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="6" class="empty-state">
          Abhi tak koi Challan generate nahi hua hai. Upar form se naya challan banayein.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = list
    .map(
      (item) => `
      <tr>
        <td><strong>${escapeHTML(item.challanNo)}</strong></td>
        <td>${escapeHTML(formatDisplayDate(item.date))}</td>
        <td><span class="type-badge">${escapeHTML(item.orderId)}</span></td>
        <td>
          <div><strong>${escapeHTML(item.partyName)}</strong></div>
          <small style="color:var(--muted)">${escapeHTML(item.brandDesign)}</small>
        </td>
        <td><strong>${escapeHTML(item.qty)} Pcs</strong></td>
        <td>
          <button type="button" class="btn-sm primary print-ch-btn" data-id="${item.id}">
            Print Challan
          </button>
        </td>
      </tr>
    `
    )
    .join("");

  tbody.querySelectorAll(".print-ch-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const challan = getChallansList().find((c) => c.id === btn.dataset.id);
      if (challan) openChallanPrintView(challan);
    });
  });
}

export function renderChallan() {
  const appContent = document.getElementById("app-content");
  const parties = getData(STORAGE_KEYS.PARTIES, []);
  const orders = getOrdersList();

  // Unique party names (Masters + existing Orders)
  const partyNamesSet = new Set();
  parties.forEach((p) => partyNamesSet.add(p.name));
  orders.forEach((o) => partyNamesSet.add(o.partyName));
  const partyNames = Array.from(partyNamesSet);

  const partyOptions =
    partyNames.length > 0
      ? partyNames
          .map((name) => {
            const pendingCount = orders.filter(
              (o) => o.partyName === name && Number(o.balanceQty) > 0
            ).length;
            return `<option value="${escapeHTML(name)}">${escapeHTML(name)} (${pendingCount} Pending)</option>`;
          })
          .join("")
      : `<option value="">-- Pehle Party aur Order add karein --</option>`;

  const html = `
    <div class="module-topbar">
      <div>
        <p class="workspace-kicker">DISPATCH &amp; BILLING</p>
        <h1 class="workspace-title">Delivery Challan</h1>
      </div>

      <div class="stock-pill">
        <span>Available Finished Stock:</span>
        <strong id="chFinishedStockVal">${getFinishedStock()} Pcs</strong>
      </div>
    </div>

    <div class="stock-stack">
      <!-- Create Challan Form -->
      <div class="panel-card">
        <h2 class="panel-card-title">Create Dispatch Challan</h2>

        <form id="challanForm" class="stock-form">
          <div class="stock-form-grid">
            <div class="input-group">
              <label for="chPartySelect">Select Party *</label>
              <select id="chPartySelect" required>
                ${partyOptions}
              </select>
            </div>

            <div class="input-group">
              <label for="chOrderSelect">Pending Order *</label>
              <select id="chOrderSelect" required></select>
            </div>

            <div class="input-group">
              <label for="chQty">Dispatch Qty (Pcs) *</label>
              <input
                type="number"
                id="chQty"
                min="1"
                placeholder="Enter qty"
                required
              />
            </div>

            <div class="input-group">
              <label for="chDate">Challan Date *</label>
              <input
                type="date"
                id="chDate"
                value="${getTodayDate()}"
                required
              />
            </div>
          </div>

          <div class="stock-form-footer">
            <button type="submit" class="btn-primary stock-save-btn">
              Create Challan
            </button>
          </div>
        </form>
      </div>

      <!-- Challan History Register -->
      <div class="panel-card">
        <div class="table-toolbar">
          <h2 class="panel-card-title table-title-inline">Challan Register</h2>
          <span id="challanSummaryCount" class="record-count"></span>
        </div>

        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Challan No</th>
                <th>Date</th>
                <th>Order ID</th>
                <th>Party &amp; Item</th>
                <th>Qty</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody id="challanTableBody"></tbody>
          </table>
        </div>
      </div>
    </div>
  `;

  if (appContent) {
    appContent.innerHTML = html;

    const partySelect = document.getElementById("chPartySelect");
    populatePendingOrders(partySelect.value);

    partySelect.addEventListener("change", () => {
      populatePendingOrders(partySelect.value);
    });

    const form = document.getElementById("challanForm");
    form.addEventListener("submit", (e) => {
      e.preventDefault();

      const orderRecordId = document.getElementById("chOrderSelect").value;
      const qty = Number(document.getElementById("chQty").value);
      const date = document.getElementById("chDate").value;

      if (!orderRecordId) {
        showToast("Koi Pending Order selected nahi hai!", true);
        return;
      }
      if (!qty || qty <= 0) return;

      const result = createChallan({ orderRecordId, qty, date });

      if (!result.success) {
        showToast(result.message, true);
        return;
      }

      showToast(
        `Challan ${result.challan.challanNo} created! Stock & Order Balance updated.`
      );

      // Re-render module to refresh party pending counts, stock pill & table
      renderChallan();
    });

    updateFinishedStockBadge();
    renderChallanTable();
  }

  return html;
}
