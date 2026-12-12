import {
  getStockInList,
  getJobWorkList,
  getOrdersList,
  getChallansList,
  getFinishedStock,
  exportBackupData,
  restoreBackupData
} from "../db.js";

import {
  esc,
  getTodayIso,
  fmtDate,
  formatTrail,
  buildJobWorkSnapshot,
  openPrintModal
} from "./jobworkData.js";

/* ================================
   MODULE STATE
   ================================ */
const state = {
  view: "menu", // "menu" | "daybook" | "party-summary" | "party-ledger" | "stock-summary" | "backup"
  menuIdx: 0,
  dayDateFrom: "",
  dayDateTo: "",
  dayTypeFilter: "All",
  partySearchQ: "",
  selectedPartyName: ""
};

function showToast(message, isError = false) {
  let toast = document.getElementById("weavoraToast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "weavoraToast";
    toast.className = "toast-notification";
    document.body.appendChild(toast);
  }
  toast.className = `toast-notification${isError ? " error" : ""}`;
  toast.innerHTML = `<span class="toast-check" aria-hidden="true">${isError ? "!" : "&#10003;"}</span><span>${esc(message)}</span>`;
  toast.classList.add("show");
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => toast.classList.remove("show"), 3200);
}

function goView(nextView) {
  state.view = nextView;
  state.menuIdx = 0;
  renderReports();
}

function shellHtml(title, backLabel, hint, bodyHtml, showBack = true) {
  return `
    <div id="repHubRoot" class="jw-hub">
      <div class="jw-topbar">
        <div class="jw-topbar-left">
          ${
            showBack
              ? `<button type="button" id="repBackBtn" class="jw-btn-back">${esc(backLabel)}</button>`
              : ""
          }
          <h2 class="jw-topbar-title">${esc(title)}</h2>
          <span class="jw-topbar-pill">Reports &amp; Ledger</span>
        </div>
        <div class="jw-topbar-actions">
          <span class="jw-hint">${esc(hint)}</span>
        </div>
      </div>
      <div class="jw-body-pad">${bodyHtml}</div>
    </div>
  `;
}

/* ================================
   DATA BUILDERS
   ================================ */
function buildDayBookEntries() {
  const entries = [];

  // 1. Stock IN
  getStockInList().forEach((s) => {
    entries.push({
      date: s.date || (s.createdAt ? s.createdAt.slice(0, 10) : ""),
      type: "Stock IN",
      ref: s.lotNo || "-",
      party: s.sourceName || "-",
      detail: `${s.sourceType || "Inward"} • ${s.design || "-"}`,
      qty: `${s.qty || 0} Pcs`
    });
  });

  // 2. Job Work
  getJobWorkList().forEach((jw) => {
    const items = jw.items || [];
    const tot = items.reduce((sum, i) => sum + Number(i.qty || 0), 0);
    entries.push({
      date: jw.date || (jw.createdAt ? jw.createdAt.slice(0, 10) : ""),
      type: "Job Work",
      ref: jw.jwNo || (jw.dir === "out" ? "JW-OUT" : "JW-IN"),
      party: jw.workerName || "-",
      detail: `${jw.dir === "out" ? "OUT" : "IN"} (${jw.stageLabel || jw.workGroup || "-"}) • ${items.length} Batch`,
      qty: `${tot} Pcs`
    });
  });

  // 3. Orders
  getOrdersList().forEach((o) => {
    entries.push({
      date: o.date || (o.createdAt ? o.createdAt.slice(0, 10) : ""),
      type: "Order",
      ref: o.orderId || "-",
      party: o.partyName || "-",
      detail: `${o.brandDesign || "-"} @ ₹${o.rate || 0} (${o.source || "Form"})`,
      qty: `${o.qty || 0} Pcs`
    });
  });

  // 4. Challans
  getChallansList().forEach((c) => {
    entries.push({
      date: c.date || (c.createdAt ? c.createdAt.slice(0, 10) : ""),
      type: "Challan",
      ref: c.challanNo || "-",
      party: c.partyName || "-",
      detail: `Ref: ${c.orderId || "-"} • ${c.brandDesign || "-"}`,
      qty: `${c.qty || 0} Pcs`
    });
  });

  return entries.sort((a, b) => String(b.date).localeCompare(String(a.date)));
}

function buildPartySummary() {
  const orders = getOrdersList();
  const challans = getChallansList();
  const map = new Map();

  const ensure = (name) => {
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
    const row = ensure(o.partyName);
    row.orderedQty += Number(o.qty || 0);
    row.balanceQty += Number(o.balanceQty || 0);
  });

  challans.forEach((c) => {
    const row = ensure(c.partyName);
    row.dispatchedQty += Number(c.qty || 0);
    row.challanCount += 1;
    row.totalAmount += Number(c.amount || 0);
  });

  return Array.from(map.values()).sort(
    (a, b) => b.dispatchedQty - a.dispatchedQty
  );
}

/* ================================
   SCREEN RENDERERS
   ================================ */
function renderMenuScreen() {
  const orders = getOrdersList();
  const challans = getChallansList();
  const finishedStock = getFinishedStock();
  const snap = buildJobWorkSnapshot();

  const totalDispatched = challans.reduce((s, c) => s + Number(c.qty || 0), 0);
  const totalPendingOrders = orders.reduce(
    (s, o) => s + Number(o.balanceQty || 0),
    0
  );
  const totalSales = challans.reduce((s, c) => s + Number(c.amount || 0), 0);

  const items = [
    {
      sec: "Tally Reports",
      key: "d",
      view: "daybook",
      label: `<span class="jw-menu-key">D</span>ay Book (Daily Transactions)`,
      val: `${buildDayBookEntries().length} Entries`
    },
    {
      key: "p",
      view: "party-summary",
      label: `<span class="jw-menu-key">P</span>arty Summary &amp; Ledger Passbook`,
      val: `${buildPartySummary().length} Parties`
    },
    {
      key: "s",
      view: "stock-summary",
      label: `<span class="jw-menu-key">S</span>tock Summary (WIP / Finished / Lott)`,
      val: `${snap.totals.total} Pcs`
    },
    {
      sec: "Data Safety",
      key: "b",
      view: "backup",
      label: `<span class="jw-menu-key">B</span>ackup &amp; Restore (JSON)`,
      val: `Export / Import`
    }
  ];

  if (state.menuIdx >= items.length || state.menuIdx < 0) state.menuIdx = 0;

  const menuRows = items
    .map((it, i) => {
      const secHtml = it.sec
        ? `<div class="jw-sec-lbl ${i === 0 ? "first" : ""}">${esc(it.sec)}</div>`
        : "";
      return `
        ${secHtml}
        <button type="button" class="jw-menu-item ${i === state.menuIdx ? "active" : ""}" data-idx="${i}" data-go="${it.view}" data-key="${it.key}">
          <span>${it.label}</span>
          <span class="jw-menu-val">${esc(it.val)}</span>
        </button>
      `;
    })
    .join("");

  return shellHtml(
    "Reports & Analytics",
    "",
    "[↑ ↓] Chunein · [Enter] Kholein · [D/P/S/B] · [Esc] Gateway",
    `
      <div class="jw-kpi-grid jw-kpi-4" style="margin-bottom:16px;">
        <div class="jw-kpi-cell"><small>Finished Stock</small><strong>${finishedStock} Pcs</strong></div>
        <div class="jw-kpi-cell"><small>Total Dispatched</small><strong>${totalDispatched} Pcs</strong></div>
        <div class="jw-kpi-cell"><small>Pending Orders</small><strong>${totalPendingOrders} Pcs</strong></div>
        <div class="jw-kpi-cell"><small>Dispatch Value</small><strong>&#8377; ${totalSales.toFixed(0)}</strong></div>
      </div>

      <div class="jw-menu-shell">
        <div class="jw-menu-head">
          <span>Display Reports</span>
          <span style="font-size:0.75rem;opacity:0.88;">WEAVORA</span>
        </div>
        ${menuRows}
        <div class="jw-menu-footer">
          <span>[&uarr; &darr;] + [Enter] Open</span>
          <span>[Esc] Gateway of WEAVORA</span>
        </div>
      </div>
    `,
    false
  );
}

function renderDayBookScreen() {
  const all = buildDayBookEntries();
  const filtered = all.filter((e) => {
    if (state.dayDateFrom && (!e.date || e.date < state.dayDateFrom)) return false;
    if (state.dayDateTo && (!e.date || e.date > state.dayDateTo)) return false;
    if (state.dayTypeFilter !== "All" && e.type !== state.dayTypeFilter) return false;
    return true;
  });

  const types = ["All", "Stock IN", "Job Work", "Order", "Challan"];

  return shellHtml(
    "Day Book — Daily Register",
    "← [Esc] Reports Menu",
    "Date Range & Voucher Type Filter",
    `
      <div class="jw-filter-bar">
        <strong style="font-size:0.78rem;color:var(--maroon);">From:</strong>
        <input type="date" id="repDayFrom" class="jw-inp" style="width:142px;" value="${esc(state.dayDateFrom)}" />
        <strong style="font-size:0.78rem;color:var(--maroon);">To:</strong>
        <input type="date" id="repDayTo" class="jw-inp" style="width:142px;" value="${esc(state.dayDateTo)}" />
        <select id="repDayType" class="jw-inp" style="width:140px;">
          ${types
            .map(
              (t) =>
                `<option value="${t}" ${state.dayTypeFilter === t ? "selected" : ""}>${t}</option>`
            )
            .join("")}
        </select>
        <button type="button" id="repDayTodayBtn" class="btn-sm">Today</button>
        <button type="button" id="repDayAllBtn" class="btn-sm">All Dates</button>
        <button type="button" id="repDayPrintBtn" class="btn-sm primary" style="margin-left:auto;">Print Day Book</button>
      </div>

      <div class="panel-card">
        <div class="table-toolbar">
          <span class="record-count">Showing ${filtered.length} Transactions</span>
        </div>
        <div class="table-wrap" style="max-height:calc(100vh - 280px);overflow-y:auto;">
          <table class="data-table jw-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Voucher Type</th>
                <th>Ref / No</th>
                <th>Party / Worker</th>
                <th>Particulars</th>
                <th class="jw-num">Qty</th>
              </tr>
            </thead>
            <tbody>
              ${
                filtered.length
                  ? filtered
                      .map(
                        (row) => `
                    <tr>
                      <td>${esc(fmtDate(row.date))}</td>
                      <td><span class="type-badge">${esc(row.type)}</span></td>
                      <td><strong>${esc(row.ref)}</strong></td>
                      <td><strong>${esc(row.party)}</strong></td>
                      <td>${esc(row.detail)}</td>
                      <td class="jw-maroon-num">${esc(row.qty)}</td>
                    </tr>
                  `
                      )
                      .join("")
                  : `<tr><td colspan="6" class="empty-state">Is filter me koi transaction nahi mili.</td></tr>`
              }
            </tbody>
          </table>
        </div>
      </div>
    `
  );
}

function renderPartySummaryScreen() {
  const list = buildPartySummary();
  const q = state.partySearchQ.trim().toLowerCase();
  const filtered = q
    ? list.filter((p) => p.partyName.toLowerCase().includes(q))
    : list;

  if (state.menuIdx >= filtered.length || state.menuIdx < 0) {
    state.menuIdx = Math.max(0, filtered.length - 1);
  }

  return shellHtml(
    "Party Summary (Click for Ledger)",
    "← [Esc] Reports Menu",
    "[↑ ↓] Party Chunein · [Enter] Ledger Passbook",
    `
      <div class="panel-card">
        <div class="table-toolbar">
          <span class="record-count">${filtered.length} Parties</span>
          <input
            type="search"
            id="repPartySearch"
            class="search-input"
            placeholder="Search Party..."
            value="${esc(state.partySearchQ)}"
          />
        </div>

        <div class="table-wrap" style="max-height:calc(100vh - 260px);overflow-y:auto;">
          <table class="data-table jw-table">
            <thead>
              <tr>
                <th>Party Name</th>
                <th class="jw-num">Ordered</th>
                <th class="jw-num">Maal Gaya (Dispatched)</th>
                <th>Balance</th>
                <th class="jw-num">Challans</th>
                <th class="jw-num">Amount (&#8377;)</th>
                <th style="text-align:right;">Ledger</th>
              </tr>
            </thead>
            <tbody>
              ${
                filtered.length
                  ? filtered
                      .map(
                        (row, i) => `
                    <tr class="jw-row ${i === state.menuIdx ? "active" : ""}" data-idx="${i}" data-pname="${esc(row.partyName)}">
                      <td><strong>${esc(row.partyName)}</strong></td>
                      <td class="jw-num">${row.orderedQty} Pcs</td>
                      <td class="jw-maroon-num">${row.dispatchedQty} Pcs</td>
                      <td>
                        <span class="status-badge ${row.balanceQty > 0 ? "status-pending" : "status-completed"}">
                          ${row.balanceQty} Pcs
                        </span>
                      </td>
                      <td class="jw-num">${row.challanCount}</td>
                      <td class="jw-maroon-num">&#8377; ${row.totalAmount.toFixed(2)}</td>
                      <td style="text-align:right;">Passbook &rarr;</td>
                    </tr>
                  `
                      )
                      .join("")
                  : `<tr><td colspan="7" class="empty-state">Koi Party data nahi mila.</td></tr>`
              }
            </tbody>
          </table>
        </div>
      </div>
    `
  );
}

function renderPartyLedgerScreen() {
  const party = state.selectedPartyName;
  const orders = getOrdersList().filter((o) => o.partyName === party);
  const challans = getChallansList().filter((c) => c.partyName === party);

  const ledger = [];
  orders.forEach((o) => {
    ledger.push({
      date: o.date || (o.createdAt ? o.createdAt.slice(0, 10) : ""),
      type: "Order Booked",
      ref: o.orderId,
      item: `${o.brandDesign} @ ₹${o.rate}`,
      ordQty: o.qty,
      dispQty: 0,
      amount: 0
    });
  });
  challans.forEach((c) => {
    ledger.push({
      date: c.date || (c.createdAt ? c.createdAt.slice(0, 10) : ""),
      type: "Challan Dispatch",
      ref: c.challanNo,
      item: `${c.brandDesign} (Order: ${c.orderId})`,
      ordQty: 0,
      dispQty: c.qty,
      amount: Number(c.amount || 0)
    });
  });

  ledger.sort((a, b) => String(b.date).localeCompare(String(a.date)));

  const totOrd = orders.reduce((s, o) => s + Number(o.qty || 0), 0);
  const totDisp = challans.reduce((s, c) => s + Number(c.qty || 0), 0);
  const totAmt = challans.reduce((s, c) => s + Number(c.amount || 0), 0);

  return shellHtml(
    `Party Ledger — ${party}`,
    "← [Esc] Party Summary",
    "Complete Orders & Challans Passbook",
    `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px;">
        <div><strong>M/s ${esc(party)}</strong></div>
        <button type="button" id="repPrintPartyBtn" class="btn-primary" style="flex:none;height:36px;">
          Print Party Statement
        </button>
      </div>

      <div class="jw-kpi-grid jw-kpi-4">
        <div class="jw-kpi-cell"><small>Total Ordered</small><strong>${totOrd} Pcs</strong></div>
        <div class="jw-kpi-cell"><small>Total Dispatched</small><strong>${totDisp} Pcs</strong></div>
        <div class="jw-kpi-cell"><small>Pending Balance</small><strong>${Math.max(0, totOrd - totDisp)} Pcs</strong></div>
        <div class="jw-kpi-cell"><small>Total Billing</small><strong>&#8377; ${totAmt.toFixed(2)}</strong></div>
      </div>

      <div class="panel-card">
        <div class="table-wrap">
          <table class="data-table jw-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Type</th>
                <th>Ref No</th>
                <th>Item / Design</th>
                <th class="jw-num">Ordered</th>
                <th class="jw-num">Dispatched</th>
                <th class="jw-num">Amount (&#8377;)</th>
              </tr>
            </thead>
            <tbody>
              ${
                ledger.length
                  ? ledger
                      .map(
                        (r) => `
                    <tr>
                      <td>${esc(fmtDate(r.date))}</td>
                      <td><span class="type-badge">${esc(r.type)}</span></td>
                      <td><strong>${esc(r.ref)}</strong></td>
                      <td>${esc(r.item)}</td>
                      <td class="jw-num">${r.ordQty ? `${r.ordQty} Pcs` : "-"}</td>
                      <td class="jw-maroon-num">${r.dispQty ? `${r.dispQty} Pcs` : "-"}</td>
                      <td class="jw-num">${r.amount ? `₹ ${r.amount.toFixed(2)}` : "-"}</td>
                    </tr>
                  `
                      )
                      .join("")
                  : `<tr><td colspan="7" class="empty-state">Koi passbook entry nahi hai.</td></tr>`
              }
            </tbody>
          </table>
        </div>
      </div>
    `
  );
}

function renderStockSummaryScreen() {
  const snap = buildJobWorkSnapshot();
  const t = snap.totals;

  return shellHtml(
    "Stock Summary (All Stages)",
    "← [Esc] Reports Menu",
    `Dispatch Ready Finished Stock: ${getFinishedStock()} Pcs`,
    `
      <div class="jw-kpi-grid jw-kpi-5" style="margin-bottom:16px;border:1px solid var(--border-strong);border-radius:8px;overflow:hidden;">
        <div class="jw-kpi-cell"><small>Godam WIP</small><strong>${t.raw} Pcs</strong></div>
        <div class="jw-kpi-cell"><small>Worker Pending</small><strong>${t.pending} Pcs</strong></div>
        <div class="jw-kpi-cell"><small>Finished (Trail)</small><strong>${t.finished} Pcs</strong></div>
        <div class="jw-kpi-cell"><small>Lott / Damage</small><strong>${t.lott} Pcs</strong></div>
        <div class="jw-kpi-cell"><small>Grand Total</small><strong>${t.total} Pcs</strong></div>
      </div>

      <div class="panel-card">
        <h3 class="panel-card-title">Godam Stock Breakdown (Lot &amp; Stage Wise)</h3>
        <div class="table-wrap" style="max-height:calc(100vh - 300px);overflow-y:auto;">
          <table class="data-table jw-table">
            <thead>
              <tr>
                <th>Lot No</th>
                <th>Design</th>
                <th>Maker / Source</th>
                <th>Bucket</th>
                <th>Stage Trail</th>
                <th class="jw-num">Qty</th>
              </tr>
            </thead>
            <tbody>
              ${
                snap.godamBatches.length
                  ? snap.godamBatches
                      .map(
                        (b) => `
                    <tr>
                      <td><span class="code-tag">${esc(b.lotNo)}</span></td>
                      <td><strong>${esc(b.design)}</strong></td>
                      <td>${esc(b.maker)}</td>
                      <td><span class="type-badge">${b.bucket === "finished" ? "Finished" : b.bucket === "lott" ? "Lott" : "Godam WIP"}</span></td>
                      <td class="${b.bucket === "finished" ? "jw-trail-done" : "jw-trail"}">${esc(formatTrail(b.doneStages, b.bucket))}</td>
                      <td class="jw-maroon-num">${b.pcs} Pcs</td>
                    </tr>
                  `
                      )
                      .join("")
                  : `<tr><td colspan="6" class="empty-state">Koi Godam stock batch nahi mila.</td></tr>`
              }
            </tbody>
          </table>
        </div>
      </div>
    `
  );
}

function renderBackupScreen() {
  return shellHtml(
    "Data Backup & Restore (JSON)",
    "← [Esc] Reports Menu",
    "Safe JSON Export & Import",
    `
      <div class="panel-card">
        <h2 class="panel-card-title">WEAVORA Local Data Backup</h2>
        <p class="workspace-desc" style="margin-bottom:20px;">
          Apne poore WEAVORA database (Parties, Karigars, Suppliers, Firms,
          Stock IN, Job Work Workers &amp; Vouchers, Orders, Barcodes, Challans,
          Bills aur Finished Stock) ko ek JSON file me download karke safe
          rakhein ya purane backup se wapas restore karein.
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
    `
  );
}

/* ================================
   PRINT HELPERS
   ================================ */
function printDayBook(entries) {
  const html = `
    <div class="letterhead-sheet">
      <div class="lh-header">
        <div>
          <div class="lh-brand">WEAVORA</div>
          <div class="lh-tagline">Day Book Register</div>
        </div>
        <div class="lh-doc-title">
          <h2>Day Book</h2>
          <p><strong>Printed:</strong> ${esc(fmtDate(getTodayIso()))}</p>
        </div>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Type</th>
              <th>Ref</th>
              <th>Party / Worker</th>
              <th>Particulars</th>
              <th class="jw-num">Qty</th>
            </tr>
          </thead>
          <tbody>
            ${entries
              .map(
                (r) => `
              <tr>
                <td>${esc(fmtDate(r.date))}</td>
                <td>${esc(r.type)}</td>
                <td>${esc(r.ref)}</td>
                <td>${esc(r.party)}</td>
                <td>${esc(r.detail)}</td>
                <td class="jw-num">${esc(r.qty)}</td>
              </tr>
            `
              )
              .join("")}
          </tbody>
        </table>
      </div>
    </div>
  `;
  openPrintModal("Print Day Book", html);
}

function printPartyStatement(partyName) {
  const orders = getOrdersList().filter((o) => o.partyName === partyName);
  const challans = getChallansList().filter((c) => c.partyName === partyName);
  const totOrd = orders.reduce((s, o) => s + Number(o.qty || 0), 0);
  const totDisp = challans.reduce((s, c) => s + Number(c.qty || 0), 0);
  const totAmt = challans.reduce((s, c) => s + Number(c.amount || 0), 0);

  const html = `
    <div class="letterhead-sheet">
      <div class="lh-header">
        <div>
          <div class="lh-brand">WEAVORA</div>
          <div class="lh-tagline">Party Statement &amp; Dispatch Ledger</div>
        </div>
        <div class="lh-doc-title">
          <h2>Party Ledger</h2>
          <p><strong>Date:</strong> ${esc(fmtDate(getTodayIso()))}</p>
        </div>
      </div>
      <div class="lh-party-row">
        <div><strong>Party:</strong> M/s ${esc(partyName)}</div>
        <div><strong>Ordered:</strong> ${totOrd} Pcs &bull; <strong>Dispatched:</strong> ${totDisp} Pcs &bull; <strong>Billed:</strong> &#8377;${totAmt.toFixed(2)}</div>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Challan No</th>
              <th>Order ID</th>
              <th>Item</th>
              <th class="jw-num">Qty</th>
              <th class="jw-num">Amount</th>
            </tr>
          </thead>
          <tbody>
            ${
              challans.length
                ? challans
                    .map(
                      (c) => `
                  <tr>
                    <td>${esc(fmtDate(c.date))}</td>
                    <td><strong>${esc(c.challanNo)}</strong></td>
                    <td>${esc(c.orderId)}</td>
                    <td>${esc(c.brandDesign)}</td>
                    <td class="jw-num">${c.qty} Pcs</td>
                    <td class="jw-num">&#8377; ${Number(c.amount || 0).toFixed(2)}</td>
                  </tr>
                `
                    )
                    .join("")
                : `<tr><td colspan="6" class="empty-state">Abhi koi dispatch challan nahi hai.</td></tr>`
            }
          </tbody>
        </table>
      </div>
    </div>
  `;
  openPrintModal("Print Party Statement", html);
}

/* ================================
   EVENTS & KEYBOARD
   ================================ */
function bindEvents() {
  const root = document.getElementById("repHubRoot");
  if (!root) return;

  const backBtn = document.getElementById("repBackBtn");
  if (backBtn) {
    backBtn.addEventListener("click", () => {
      if (state.view === "party-ledger") goView("party-summary");
      else goView("menu");
    });
  }

  root.querySelectorAll(".jw-menu-item").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.menuIdx = Number(btn.dataset.idx || 0);
      goView(btn.dataset.go);
    });
  });

  if (state.view === "daybook") {
    document.getElementById("repDayFrom")?.addEventListener("change", (e) => {
      state.dayDateFrom = e.target.value;
      renderReports();
    });
    document.getElementById("repDayTo")?.addEventListener("change", (e) => {
      state.dayDateTo = e.target.value;
      renderReports();
    });
    document.getElementById("repDayType")?.addEventListener("change", (e) => {
      state.dayTypeFilter = e.target.value;
      renderReports();
    });
    document.getElementById("repDayTodayBtn")?.addEventListener("click", () => {
      const t = getTodayIso();
      state.dayDateFrom = t;
      state.dayDateTo = t;
      renderReports();
    });
    document.getElementById("repDayAllBtn")?.addEventListener("click", () => {
      state.dayDateFrom = "";
      state.dayDateTo = "";
      state.dayTypeFilter = "All";
      renderReports();
    });
    document.getElementById("repDayPrintBtn")?.addEventListener("click", () => {
      const all = buildDayBookEntries().filter((e) => {
        if (state.dayDateFrom && (!e.date || e.date < state.dayDateFrom)) return false;
        if (state.dayDateTo && (!e.date || e.date > state.dayDateTo)) return false;
        if (state.dayTypeFilter !== "All" && e.type !== state.dayTypeFilter) return false;
        return true;
      });
      printDayBook(all);
    });
  }

  if (state.view === "party-summary") {
    const searchInput = document.getElementById("repPartySearch");
    searchInput?.addEventListener("input", (e) => {
      state.partySearchQ = e.target.value;
      renderReports();
      const el = document.getElementById("repPartySearch");
      if (el) {
        el.focus();
        el.setSelectionRange(el.value.length, el.value.length);
      }
    });

    root.querySelectorAll("tr.jw-row[data-pname]").forEach((tr) => {
      tr.addEventListener("click", () => {
        state.selectedPartyName = tr.dataset.pname;
        goView("party-ledger");
      });
    });
  }

  if (state.view === "party-ledger") {
    document
      .getElementById("repPrintPartyBtn")
      ?.addEventListener("click", () =>
        printPartyStatement(state.selectedPartyName)
      );
  }

  if (state.view === "backup") {
    document
      .getElementById("downloadBackupBtn")
      ?.addEventListener("click", () => {
        const backupObj = exportBackupData();
        const blob = new Blob([JSON.stringify(backupObj, null, 2)], {
          type: "application/json"
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `weavora-backup-${getTodayIso()}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        showToast("Backup JSON file download ho gayi!");
      });

    document
      .getElementById("restoreBackupInput")
      ?.addEventListener("change", (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
          try {
            const parsed = JSON.parse(ev.target.result);
            if (!restoreBackupData(parsed)) {
              showToast("Invalid WEAVORA backup file!", true);
              return;
            }
            showToast("Backup data successfully restore ho gaya!");
            renderReports();
          } catch {
            showToast("JSON file padhne me error aaya!", true);
          }
        };
        reader.readAsText(file);
        e.target.value = "";
      });
  }
}

function bindKeyboard() {
  if (window._repKeyHandler) {
    document.removeEventListener("keydown", window._repKeyHandler);
  }

  window._repKeyHandler = (e) => {
    const root = document.getElementById("repHubRoot");
    if (!root) return;

    const printArea = document.getElementById("print-area");
    if (printArea && printArea.classList.contains("show")) return;

    const tag = (e.target.tagName || "").toUpperCase();
    if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;

    const menuItems = root.querySelectorAll(".jw-menu-item");
    if (menuItems.length > 0) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        state.menuIdx = (state.menuIdx + 1) % menuItems.length;
        menuItems.forEach((el, idx) =>
          el.classList.toggle("active", idx === state.menuIdx)
        );
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        state.menuIdx = (state.menuIdx - 1 + menuItems.length) % menuItems.length;
        menuItems.forEach((el, idx) =>
          el.classList.toggle("active", idx === state.menuIdx)
        );
      } else if (e.key === "Enter") {
        e.preventDefault();
        menuItems[state.menuIdx]?.click();
      } else {
        const keyBtn = root.querySelector(
          `.jw-menu-item[data-key="${e.key.toLowerCase()}"]`
        );
        if (keyBtn) {
          e.preventDefault();
          keyBtn.click();
        }
      }
      return;
    }

    const rows = root.querySelectorAll("tbody tr.jw-row");
    if (rows.length > 0) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        state.menuIdx = (state.menuIdx + 1) % rows.length;
        rows.forEach((tr, idx) =>
          tr.classList.toggle("active", idx === state.menuIdx)
        );
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        state.menuIdx = (state.menuIdx - 1 + rows.length) % rows.length;
        rows.forEach((tr, idx) =>
          tr.classList.toggle("active", idx === state.menuIdx)
        );
      } else if (e.key === "Enter") {
        e.preventDefault();
        rows[state.menuIdx]?.click();
      }
    }
  };

  document.addEventListener("keydown", window._repKeyHandler);
}

/* ================================
   MAIN EXPORT
   ================================ */
export function renderReports() {
  const appContent = document.getElementById("app-content");
  if (!appContent) return "";

  let html = "";
  switch (state.view) {
    case "daybook":
      html = renderDayBookScreen();
      break;
    case "party-summary":
      html = renderPartySummaryScreen();
      break;
    case "party-ledger":
      html = renderPartyLedgerScreen();
      break;
    case "stock-summary":
      html = renderStockSummaryScreen();
      break;
    case "backup":
      html = renderBackupScreen();
      break;
    default:
      state.view = "menu";
      html = renderMenuScreen();
  }

  appContent.innerHTML = html;
  bindEvents();
  bindKeyboard();

  return html;
}
