import {
  STORAGE_KEYS,
  getData,
  getOrdersList,
  saveOrder,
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
  }, 3000);
}

function renderOrdersTable() {
  const tbody = document.getElementById("ordersTableBody");
  const countEl = document.getElementById("ordersSummaryCount");
  if (!tbody || !countEl) return;

  const list = getOrdersList();
  const totalBalance = list.reduce((s, o) => s + Number(o.balanceQty || 0), 0);

  countEl.textContent = `${list.length} Orders • Pending Balance: ${totalBalance} Pcs`;

  if (list.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="6" class="empty-state">
          Abhi tak koi Order add nahi hua hai. Upar form se naya order create karein.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = list
    .map((item) => {
      const isDone = Number(item.balanceQty) <= 0;
      const badgeClass = isDone ? "status-completed" : "status-pending";

      return `
        <tr>
          <td><strong>${escapeHTML(item.orderId)}</strong></td>
          <td>
            <div><strong>${escapeHTML(item.partyName)}</strong></div>
            <small style="color:var(--muted)">
              ${escapeHTML(item.brandDesign)} &bull; &#8377;${escapeHTML(item.rate)} &bull; ${escapeHTML(item.source)}
            </small>
          </td>
          <td><strong>${escapeHTML(item.qty)} Pcs</strong></td>
          <td>${escapeHTML(item.dispatchedQty)} Pcs</td>
          <td>
            <span class="status-badge ${badgeClass}">
              ${escapeHTML(item.balanceQty)} Pcs
            </span>
          </td>
          <td>
            <button type="button" class="btn-sm delete delete-order-btn" data-id="${item.id}">
              Delete
            </button>
          </td>
        </tr>
      `;
    })
    .join("");

  tbody.querySelectorAll(".delete-order-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      deleteRecord(STORAGE_KEYS.ORDERS, btn.dataset.id);
      renderOrdersTable();
    });
  });
}

export function renderOrders() {
  const appContent = document.getElementById("app-content");
  const parties = getData(STORAGE_KEYS.PARTIES, []);

  const partyOptions =
    parties.length > 0
      ? parties
          .map(
            (p) =>
              `<option value="${escapeHTML(p.id)}" data-name="${escapeHTML(p.name)}">${escapeHTML(p.name)}${p.city ? ` (${escapeHTML(p.city)})` : ""}</option>`
          )
          .join("")
      : `<option value="">-- Pehle Masters me Party add karein --</option>`;

  const html = `
    <div class="module-topbar">
      <div>
        <p class="workspace-kicker">SALES &amp; BOOKING</p>
        <h1 class="workspace-title">Orders</h1>
      </div>
    </div>

    <div class="stock-stack">
      <!-- New Order Form -->
      <div class="panel-card">
        <h2 class="panel-card-title">New Party Order</h2>

        <form id="ordersForm" class="stock-form">
          <div class="stock-form-grid">
            <div class="input-group">
              <label for="ordParty">Party *</label>
              <select id="ordParty" required>
                ${partyOptions}
              </select>
            </div>

            <div class="input-group">
              <label for="ordBrandDesign">Brand / Design *</label>
              <input
                type="text"
                id="ordBrandDesign"
                placeholder="e.g., Kanjeevaram / D-205"
                required
              />
            </div>

            <div class="input-group">
              <label for="ordQty">Quantity (Pcs) *</label>
              <input
                type="number"
                id="ordQty"
                min="1"
                placeholder="e.g., 50"
                required
              />
            </div>

            <div class="input-group">
              <label for="ordRate">Rate (&#8377; / Pcs) *</label>
              <input
                type="number"
                id="ordRate"
                min="0"
                step="0.01"
                placeholder="e.g., 850"
                required
              />
            </div>

            <div class="input-group">
              <label for="ordSource">Order Source *</label>
              <select id="ordSource" required>
                <option value="Form">Form</option>
                <option value="Call">Call</option>
              </select>
            </div>
          </div>

          <div class="stock-form-footer">
            <button type="submit" class="btn-primary stock-save-btn">
              Save Order
            </button>
          </div>
        </form>
      </div>

      <!-- Orders Register Table -->
      <div class="panel-card">
        <div class="table-toolbar">
          <h2 class="panel-card-title table-title-inline">Orders Register</h2>
          <span id="ordersSummaryCount" class="record-count"></span>
        </div>

        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Order ID</th>
                <th>Party</th>
                <th>Qty</th>
                <th>Dispatched Qty</th>
                <th>Balance Qty</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody id="ordersTableBody"></tbody>
          </table>
        </div>
      </div>
    </div>
  `;

  if (appContent) {
    appContent.innerHTML = html;

    const form = document.getElementById("ordersForm");
    form.addEventListener("submit", (e) => {
      e.preventDefault();

      const partySelect = document.getElementById("ordParty");
      const partyId = partySelect.value;
      const selectedOpt = partySelect.options[partySelect.selectedIndex];
      const partyName = selectedOpt ? selectedOpt.dataset.name : "";

      if (!partyId || !partyName) {
        showToast("Pehle Masters me jakar ek Party add karein!", true);
        return;
      }

      const brandDesign = document.getElementById("ordBrandDesign").value.trim();
      const qty = Number(document.getElementById("ordQty").value);
      const rate = Number(document.getElementById("ordRate").value);
      const source = document.getElementById("ordSource").value;

      if (!brandDesign || !qty || qty <= 0) return;

      const updated = saveOrder({
        partyId,
        partyName,
        brandDesign,
        qty,
        rate,
        source
      });

      const createdOrderId = updated[0]?.orderId || "";
      showToast(`Order saved (${createdOrderId})`);
      form.reset();
      renderOrdersTable();
    });

    renderOrdersTable();
  }

  return html;
}
