import {
  STORAGE_KEYS,
  getData,
  getOrdersList,
  getChallansList,
  generateNextChallanNo,
  getFinishedStock,
  createChallan
} from "../db.js";

import {
  esc,
  getTodayIso,
  fmtDate,
  getFirmProfile,
  openPrintModal
} from "./jobworkData.js";

let rightMode = "party"; // "party" | "order"
let sideIdx = 0;
let selectedPartyName = "";
let selectedOrder = null;
let acceptOpen = false;
let searchQuery = "";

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
  toast._timer = setTimeout(() => toast.classList.remove("show"), 3400);
}

/**
 * WEAVORA Official Letterhead par Challan Print View kholta hai
 */
function openChallanPrintView(challan) {
  const firm = getFirmProfile();

  const sheetHtml = `
    <div class="letterhead-sheet">
      <div class="lh-header">
        <div>
          <div class="lh-brand">${esc(firm.name)}</div>
          <div class="lh-tagline">
            ${esc(firm.address || "Saree Wholesale Management")}
            ${firm.gst ? ` &bull; GST: ${esc(firm.gst)}` : ""}
            ${firm.mobile ? ` &bull; Mob: ${esc(firm.mobile)}` : ""}
          </div>
        </div>
        <div class="lh-doc-title">
          <h2>Delivery Challan</h2>
          <p><strong>Challan No:</strong> ${esc(challan.challanNo)}</p>
          <p><strong>Date:</strong> ${esc(fmtDate(challan.date))}</p>
        </div>
      </div>

      <div class="lh-party-row">
        <div><strong>To Party:</strong> M/s ${esc(challan.partyName)}</div>
        <div><strong>Order Ref:</strong> ${esc(challan.orderId)}</div>
      </div>

      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Sr.</th>
              <th>Brand / Design</th>
              <th class="jw-num">Qty (Pcs)</th>
              <th class="jw-num">Rate (&#8377;)</th>
              <th class="jw-num">Amount (&#8377;)</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>1</td>
              <td><strong>${esc(challan.brandDesign)}</strong></td>
              <td class="jw-num"><strong>${esc(challan.qty)} Pcs</strong></td>
              <td class="jw-num">&#8377; ${esc(Number(challan.rate || 0).toFixed(2))}</td>
              <td class="jw-maroon-num">&#8377; ${esc(Number(challan.amount || 0).toFixed(2))}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="lh-footer">
        <div>
          <p>Goods dispatched in good condition.</p>
          <p>Thank you for your business with ${esc(firm.name)}.</p>
        </div>
        <div class="lh-sign">
          <div class="lh-sign-line"></div>
          <strong>For ${esc(firm.name)}</strong><br />
          <small>Authorized Signatory</small>
        </div>
      </div>
    </div>
  `;

  openPrintModal("Print Challan", sheetHtml);
}

function getUniquePartyList() {
  const parties = getData(STORAGE_KEYS.PARTIES, []);
  const orders = getOrdersList();
  const namesSet = new Set();

  parties.forEach((p) => namesSet.add(p.name));
  orders.forEach((o) => namesSet.add(o.partyName));

  return Array.from(namesSet).map((name) => {
    const pendingOrders = orders.filter(
      (o) => o.partyName === name && Number(o.balanceQty || 0) > 0
    );
    const pendingPcs = pendingOrders.reduce(
      (s, o) => s + Number(o.balanceQty || 0),
      0
    );
    return { name, pendingCount: pendingOrders.length, pendingPcs };
  });
}

function renderRightPanel() {
  const sideTitle = document.getElementById("chSideTitle");
  const sideCount = document.getElementById("chSideCount");
  const sideList = document.getElementById("chSideList");
  const partyInput = document.getElementById("chPartyInput");
  if (!sideList || !sideTitle || !sideCount) return [];

  let activeItems = [];

  if (rightMode === "order" && selectedPartyName) {
    const orders = getOrdersList().filter(
      (o) =>
        o.partyName === selectedPartyName && Number(o.balanceQty || 0) > 0
    );
    activeItems = orders;
    sideTitle.textContent = `2. Pending Orders (${selectedPartyName})`;
    sideCount.textContent = `${orders.length} Pending`;

    if (orders.length === 0) {
      sideList.innerHTML = `
        <div class="empty-state" style="padding:20px;">
          Is party ka koi Pending Order nahi hai. Pehle <strong>Orders</strong> me booking karein.
        </div>
      `;
      return [];
    }

    if (sideIdx >= orders.length || sideIdx < 0) sideIdx = 0;

    sideList.innerHTML = orders
      .map(
        (o, i) => `
        <button type="button" class="jw-side-opt ${i === sideIdx ? "active" : ""}" data-sidx="${i}">
          <div>
            <strong>${esc(o.orderId)} &bull; ${esc(o.brandDesign)}</strong>
            <div class="jw-trail">Rate: &#8377;${esc(o.rate)} &bull; Ordered: ${o.qty} Pcs</div>
          </div>
          <span><strong>Bal: ${o.balanceQty} Pcs</strong></span>
        </button>
      `
      )
      .join("");
  } else {
    const q = (partyInput?.value || "").trim().toLowerCase();
    const allParties = getUniquePartyList().sort(
      (a, b) => b.pendingCount - a.pendingCount
    );
    activeItems = q
      ? allParties.filter((p) => p.name.toLowerCase().includes(q))
      : allParties;

    sideTitle.textContent = "1. Select Party";
    sideCount.textContent = `${activeItems.length} Parties`;

    if (activeItems.length === 0) {
      sideList.innerHTML = `
        <div class="empty-state" style="padding:20px;">
          Koi Party nahi mili. Pehle Masters &rarr; Party me add karein.
        </div>
      `;
      return [];
    }

    if (sideIdx >= activeItems.length || sideIdx < 0) sideIdx = 0;

    sideList.innerHTML = activeItems
      .map(
        (p, i) => `
        <button type="button" class="jw-side-opt ${i === sideIdx ? "active" : ""}" data-sidx="${i}">
          <span><strong>${esc(p.name)}</strong></span>
          <small>${p.pendingCount} Pending (${p.pendingPcs} Pcs)</small>
        </button>
      `
      )
      .join("");
  }

  const activeBtn = sideList.querySelector(".jw-side-opt.active");
  if (activeBtn) activeBtn.scrollIntoView({ block: "nearest" });

  sideList.querySelectorAll(".jw-side-opt").forEach((btn) => {
    btn.addEventListener("mousedown", (e) => {
      e.preventDefault();
      pickSideOption(Number(btn.dataset.sidx), activeItems);
    });
  });

  return activeItems;
}

function pickSideOption(idx, activeItems) {
  const item = activeItems[idx];
  if (!item) return;

  const partyInput = document.getElementById("chPartyInput");
  const orderInput = document.getElementById("chOrderPreview");
  const qtyInput = document.getElementById("chQty");

  if (rightMode === "party") {
    selectedPartyName = item.name;
    selectedOrder = null;
    partyInput.value = item.name;
    orderInput.value = "";
    rightMode = "order";
    sideIdx = 0;
    const pendingOrders = renderRightPanel();
    if (pendingOrders.length === 1) {
      // Ek hi pending order ho toh auto-select karke qty pe le jao
      pickSideOption(0, pendingOrders);
    } else {
      orderInput.focus();
    }
  } else if (rightMode === "order") {
    selectedOrder = item;
    orderInput.value = `${item.orderId} • ${item.brandDesign} (Bal: ${item.balanceQty} Pcs)`;
    const stockAvail = getFinishedStock();
    const suggested =
      stockAvail > 0
        ? Math.min(Number(item.balanceQty), stockAvail)
        : Number(item.balanceQty);
    qtyInput.value = suggested;
    qtyInput.max = item.balanceQty;
    qtyInput.focus();
    qtyInput.select();
  }
}

function renderChallanTable() {
  const tbody = document.getElementById("challanTableBody");
  const countEl = document.getElementById("challanSummaryCount");
  const stockPill = document.getElementById("chTopStockPill");
  if (!tbody || !countEl) return;

  if (stockPill) {
    stockPill.textContent = `Finished Stock: ${getFinishedStock()} Pcs`;
  }

  const list = getChallansList();
  const q = searchQuery.trim().toLowerCase();
  const filtered = q
    ? list.filter((c) =>
        [c.challanNo, c.orderId, c.partyName, c.brandDesign]
          .some((v) => String(v || "").toLowerCase().includes(q))
      )
    : list;

  const totalQty = list.reduce((s, c) => s + Number(c.qty || 0), 0);
  countEl.textContent = `Showing ${filtered.length} of ${list.length} Challans • Total Dispatched: ${totalQty} Pcs`;

  if (filtered.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="6" class="empty-state">
          Abhi tak koi Challan generate nahi hua hai. Upar Tally form se naya challan banayein.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = filtered
    .map(
      (item) => `
      <tr>
        <td><strong>${esc(item.challanNo)}</strong></td>
        <td>${esc(fmtDate(item.date))}</td>
        <td><span class="type-badge">${esc(item.orderId)}</span></td>
        <td>
          <div><strong>${esc(item.partyName)}</strong></div>
          <small style="color:var(--muted)">${esc(item.brandDesign)} &bull; &#8377;${esc(Number(item.amount || 0).toFixed(0))}</small>
        </td>
        <td class="jw-maroon-num">${esc(item.qty)} Pcs</td>
        <td style="text-align:right;">
          <button type="button" class="btn-sm primary print-ch-btn" data-id="${esc(item.id)}">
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
  if (!appContent) return "";

  rightMode = "party";
  sideIdx = 0;
  selectedPartyName = "";
  selectedOrder = null;
  acceptOpen = false;
  const nextChNo = generateNextChallanNo();

  const html = `
    <div id="chHubRoot" class="jw-hub">
      <div class="jw-topbar">
        <div class="jw-topbar-left">
          <h2 class="jw-topbar-title">Delivery Challan — Dispatch</h2>
          <span id="chTopStockPill" class="jw-topbar-pill">Finished Stock: ${getFinishedStock()} Pcs</span>
        </div>
        <div class="jw-topbar-actions">
          <span class="jw-hint">[↑ ↓] Party/Order Chunein · [Enter] Agla Box · [Esc] Gateway</span>
        </div>
      </div>

      <div class="jw-body-pad">
        <!-- Tally Split Form + Right Picker -->
        <div class="jw-split" style="border:1px solid var(--border-strong);border-radius:10px;overflow:hidden;margin-bottom:18px;">
          <div class="jw-pane-l">
            <div class="panel-card-header">
              <h3 class="panel-card-title">Create Dispatch Challan</h3>
              <span id="chCodeTag" class="code-tag">${esc(nextChNo)}</span>
            </div>

            <form id="challanForm">
              <div class="jw-frow">
                <label>Challan No :</label>
                <input type="text" id="chNoPreview" class="jw-inp readonly-input" value="${esc(nextChNo)}" readonly />
              </div>

              <div class="jw-frow">
                <label>Party Name * :</label>
                <input
                  type="text"
                  id="chPartyInput"
                  class="jw-inp"
                  autocomplete="off"
                  placeholder="Type ya ↑↓ se Party chunein..."
                  required
                />
              </div>

              <div class="jw-frow">
                <label>Pending Order * :</label>
                <input
                  type="text"
                  id="chOrderPreview"
                  class="jw-inp readonly-input"
                  readonly
                  placeholder="Right list se Pending Order chunein..."
                />
              </div>

              <div class="jw-frow">
                <label>Dispatch Qty * :</label>
                <input
                  type="number"
                  id="chQty"
                  class="jw-inp"
                  min="1"
                  placeholder="Enter qty (Pcs)"
                  required
                />
              </div>

              <div class="jw-frow">
                <label>Challan Date * :</label>
                <input
                  type="date"
                  id="chDate"
                  class="jw-inp"
                  value="${getTodayIso()}"
                  required
                />
              </div>

              <div style="display:flex;justify-content:flex-end;margin-top:10px;">
                <button type="button" id="chAskCreateBtn" class="btn-primary" style="flex:none;">
                  Create Challan [Ctrl+Enter]
                </button>
              </div>

              <div id="chAcceptBar" class="jw-accept-bar" style="display:none;">
                <strong style="font-size:0.82rem;color:var(--maroon);">Accept? Challan Create Karein?</strong>
                <div style="display:flex;gap:8px;flex-wrap:wrap;">
                  <button type="button" id="chConfirmYesBtn" class="btn-sm primary">Save [Y]</button>
                  <button type="button" id="chConfirmPrintBtn" class="btn-sm primary">Save &amp; Print [P]</button>
                  <button type="button" id="chConfirmNoBtn" class="btn-sm">No [N]</button>
                </div>
              </div>
            </form>
          </div>

          <div class="jw-pane-r">
            <div class="jw-sidebox">
              <div class="jw-sidebox-head">
                <span id="chSideTitle">1. Select Party</span>
                <small id="chSideCount">0</small>
              </div>
              <div id="chSideList" class="jw-side-list" style="max-height:290px;"></div>
            </div>
          </div>
        </div>

        <!-- Bottom Challan Register -->
        <div class="panel-card">
          <div class="table-toolbar">
            <span id="challanSummaryCount" class="record-count"></span>
            <input
              type="search"
              id="challanSearchInput"
              class="search-input"
              placeholder="Search Challan, Order, Party..."
              value="${esc(searchQuery)}"
            />
          </div>

          <div class="table-wrap" style="max-height:280px;overflow-y:auto;">
            <table class="data-table jw-table">
              <thead>
                <tr>
                  <th>Challan No</th>
                  <th>Date</th>
                  <th>Order ID</th>
                  <th>Party &amp; Item</th>
                  <th class="jw-num">Qty</th>
                  <th style="text-align:right;">Action</th>
                </tr>
              </thead>
              <tbody id="challanTableBody"></tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  `;

  appContent.innerHTML = html;

  const partyInput = document.getElementById("chPartyInput");
  const orderInput = document.getElementById("chOrderPreview");
  const qtyInput = document.getElementById("chQty");
  const dateInput = document.getElementById("chDate");
  const acceptBar = document.getElementById("chAcceptBar");
  const yesPrintBtn = document.getElementById("chConfirmPrintBtn");

  let activeItems = renderRightPanel();

  const openAccept = () => {
    if (!selectedOrder) {
      showToast("Pehle Party aur uska Pending Order chunein!", true);
      partyInput.focus();
      return;
    }
    const qty = Number(qtyInput.value || 0);
    if (!qty || qty <= 0) {
      showToast("Valid Dispatch Qty daalein!", true);
      qtyInput.focus();
      return;
    }
    acceptOpen = true;
    acceptBar.style.display = "flex";
    yesPrintBtn.focus();
  };

  const closeAccept = () => {
    acceptOpen = false;
    acceptBar.style.display = "none";
    qtyInput.focus();
  };

  const commitChallan = (withPrint = false) => {
    if (!selectedOrder) return;
    const qty = Number(qtyInput.value || 0);
    const date = dateInput.value || getTodayIso();

    const result = createChallan({
      orderRecordId: selectedOrder.id,
      qty,
      date
    });

    if (!result.success) {
      showToast(result.message, true);
      closeAccept();
      return;
    }

    showToast(
      `Challan ${result.challan.challanNo} created! Finished Stock & Order Balance updated.`
    );

    const nextNo = generateNextChallanNo();
    document.getElementById("challanForm").reset();
    dateInput.value = getTodayIso();
    document.getElementById("chNoPreview").value = nextNo;
    document.getElementById("chCodeTag").textContent = nextNo;

    selectedPartyName = "";
    selectedOrder = null;
    rightMode = "party";
    sideIdx = 0;
    acceptOpen = false;
    acceptBar.style.display = "none";

    activeItems = renderRightPanel();
    renderChallanTable();

    if (withPrint) {
      openChallanPrintView(result.challan);
    } else {
      partyInput.focus();
    }
  };

  // Party input events
  partyInput.addEventListener("focus", () => {
    rightMode = "party";
    sideIdx = 0;
    activeItems = renderRightPanel();
  });

  partyInput.addEventListener("input", () => {
    rightMode = "party";
    sideIdx = 0;
    selectedOrder = null;
    orderInput.value = "";
    activeItems = renderRightPanel();
  });

  const handlePickerKeys = (e) => {
    if (!activeItems.length) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      sideIdx = (sideIdx + 1) % activeItems.length;
      activeItems = renderRightPanel();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      sideIdx = (sideIdx - 1 + activeItems.length) % activeItems.length;
      activeItems = renderRightPanel();
    } else if (e.key === "Enter") {
      e.preventDefault();
      pickSideOption(sideIdx, activeItems);
      activeItems = renderRightPanel();
    }
  };

  partyInput.addEventListener("keydown", handlePickerKeys);

  orderInput.addEventListener("focus", () => {
    if (selectedPartyName) {
      rightMode = "order";
      sideIdx = 0;
      activeItems = renderRightPanel();
    }
  });
  orderInput.addEventListener("keydown", handlePickerKeys);

  qtyInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      dateInput.focus();
    }
  });

  dateInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      openAccept();
    }
  });

  document.getElementById("chAskCreateBtn").addEventListener("click", openAccept);
  document
    .getElementById("chConfirmYesBtn")
    .addEventListener("click", () => commitChallan(false));
  document
    .getElementById("chConfirmPrintBtn")
    .addEventListener("click", () => commitChallan(true));
  document
    .getElementById("chConfirmNoBtn")
    .addEventListener("click", closeAccept);

  const root = document.getElementById("chHubRoot");
  root.addEventListener("keydown", (e) => {
    if (e.ctrlKey && e.key === "Enter") {
      e.preventDefault();
      openAccept();
      return;
    }
    if (acceptOpen) {
      if (e.key.toLowerCase() === "y") {
        e.preventDefault();
        commitChallan(false);
      } else if (e.key.toLowerCase() === "p") {
        e.preventDefault();
        commitChallan(true);
      } else if (e.key.toLowerCase() === "n") {
        e.preventDefault();
        closeAccept();
      }
    }
  });

  document
    .getElementById("challanSearchInput")
    .addEventListener("input", (e) => {
      searchQuery = e.target.value;
      renderChallanTable();
    });

  renderChallanTable();
  setTimeout(() => partyInput.focus(), 30);

  return html;
}
