import {
  STORAGE_KEYS,
  getData,
  getOrdersList,
  generateNextOrderId,
  saveOrder,
  deleteRecord
} from "../db.js";

import { esc, getTodayIso, fmtDate } from "./jobworkData.js";

let sideIdx = 0;
let selectedParty = null;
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
  toast._timer = setTimeout(() => toast.classList.remove("show"), 3000);
}

function renderPartyPicker(query = "") {
  const sideList = document.getElementById("ordSidePartyList");
  const sideCount = document.getElementById("ordSidePartyCount");
  if (!sideList || !sideCount) return [];

  const parties = getData(STORAGE_KEYS.PARTIES, []);
  const q = query.trim().toLowerCase();

  const matches = q
    ? parties.filter(
        (p) =>
          String(p.name || "").toLowerCase().includes(q) ||
          String(p.mobile || "").toLowerCase().includes(q) ||
          String(p.code || "").toLowerCase().includes(q)
      )
    : parties;

  sideCount.textContent = `${matches.length} Parties`;

  if (matches.length === 0) {
    sideList.innerHTML = `
      <div class="empty-state" style="padding:20px;">
        Koi Party nahi mili. Pehle <strong>Masters &rarr; Party</strong> me add karein.
      </div>
    `;
    return [];
  }

  if (sideIdx >= matches.length || sideIdx < 0) sideIdx = 0;

  sideList.innerHTML = matches
    .map(
      (p, i) => `
      <button
        type="button"
        class="jw-side-opt ${i === sideIdx ? "active" : ""}"
        data-pidx="${i}"
      >
        <div>
          <strong>${esc(p.name)}</strong>
          <div class="jw-trail" style="opacity:0.85;">
            ${esc(p.code || "")}${p.address ? ` &bull; ${esc(p.address)}` : ""}
          </div>
        </div>
        <small>${esc(p.type || "Direct")}</small>
      </button>
    `
    )
    .join("");

  const activeBtn = sideList.querySelector(".jw-side-opt.active");
  if (activeBtn) activeBtn.scrollIntoView({ block: "nearest" });

  sideList.querySelectorAll(".jw-side-opt").forEach((btn) => {
    btn.addEventListener("mousedown", (e) => {
      e.preventDefault();
      const idx = Number(btn.dataset.pidx);
      const chosen = matches[idx];
      if (!chosen) return;
      selectedParty = chosen;
      document.getElementById("ordPartyInput").value = chosen.name;
      document.getElementById("ordBrandDesign")?.focus();
    });
  });

  return matches;
}

function renderOrdersTable() {
  const tbody = document.getElementById("ordersTableBody");
  const countEl = document.getElementById("ordersSummaryCount");
  const topPill = document.getElementById("ordTopPendingPill");
  if (!tbody || !countEl) return;

  const list = getOrdersList();
  const totalBalance = list.reduce((s, o) => s + Number(o.balanceQty || 0), 0);
  if (topPill) topPill.textContent = `Pending: ${totalBalance} Pcs`;

  const q = searchQuery.trim().toLowerCase();
  const filtered = q
    ? list.filter((o) =>
        [o.orderId, o.partyName, o.brandDesign, o.source]
          .some((v) => String(v || "").toLowerCase().includes(q))
      )
    : list;

  countEl.textContent = `Showing ${filtered.length} of ${list.length} Orders • Pending Balance: ${totalBalance} Pcs`;

  if (filtered.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" class="empty-state">
          Koi Order nahi mila. Upar Tally form se naya order create karein.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = filtered
    .map((item) => {
      const isDone = Number(item.balanceQty) <= 0;
      const badgeClass = isDone ? "status-completed" : "status-pending";
      const dispDate = item.date || (item.createdAt ? item.createdAt.slice(0, 10) : "");

      return `
        <tr>
          <td><strong>${esc(item.orderId)}</strong></td>
          <td>${esc(fmtDate(dispDate))}</td>
          <td>
            <div><strong>${esc(item.partyName)}</strong></div>
            <small style="color:var(--muted)">
              ${esc(item.brandDesign)} &bull; &#8377;${esc(item.rate)} &bull; ${esc(item.source)}
            </small>
          </td>
          <td class="jw-num">${esc(item.qty)} Pcs</td>
          <td class="jw-num">${esc(item.dispatchedQty)} Pcs</td>
          <td>
            <span class="status-badge ${badgeClass}">
              ${esc(item.balanceQty)} Pcs
            </span>
          </td>
          <td style="text-align:right;">
            <button type="button" class="btn-sm delete delete-order-btn" data-id="${esc(item.id)}">
              Del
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
      showToast("Order deleted.");
    });
  });
}

export function renderOrders() {
  const appContent = document.getElementById("app-content");
  if (!appContent) return "";

  selectedParty = null;
  sideIdx = 0;
  acceptOpen = false;
  const nextOrderNo = generateNextOrderId();

  const html = `
    <div id="ordHubRoot" class="jw-hub">
      <div class="jw-topbar">
        <div class="jw-topbar-left">
          <h2 class="jw-topbar-title">Orders — Sales Booking</h2>
          <span id="ordTopPendingPill" class="jw-topbar-pill">Pending: 0 Pcs</span>
        </div>
        <div class="jw-topbar-actions">
          <span class="jw-hint">[↑ ↓] Party Chunein · [Enter] Agla Box · [Esc] Gateway</span>
        </div>
      </div>

      <div class="jw-body-pad">
        <!-- Tally Split: Left Order Voucher / Right Party Picker -->
        <div class="jw-split" style="border:1px solid var(--border-strong);border-radius:10px;overflow:hidden;margin-bottom:18px;">
          <div class="jw-pane-l">
            <div class="panel-card-header">
              <h3 class="panel-card-title">New Order Voucher</h3>
              <span id="ordCodeTag" class="code-tag">${esc(nextOrderNo)}</span>
            </div>

            <form id="ordersForm">
              <div class="jw-frow">
                <label>Order ID :</label>
                <input type="text" id="ordIdPreview" class="jw-inp readonly-input" value="${esc(nextOrderNo)}" readonly />
              </div>

              <div class="jw-frow">
                <label>Party Name * :</label>
                <input
                  type="text"
                  id="ordPartyInput"
                  class="jw-inp"
                  autocomplete="off"
                  placeholder="Type ya ↑↓ se Party chunein..."
                  required
                />
              </div>

              <div class="jw-frow">
                <label>Brand / Design * :</label>
                <input
                  type="text"
                  id="ordBrandDesign"
                  class="jw-inp"
                  placeholder="e.g., Kanjeevaram / D-205"
                  required
                />
              </div>

              <div class="jw-frow">
                <label>Quantity (Pcs) * :</label>
                <input
                  type="number"
                  id="ordQty"
                  class="jw-inp"
                  min="1"
                  placeholder="e.g., 50"
                  required
                />
              </div>

              <div class="jw-frow">
                <label>Rate (&#8377; / Pcs) * :</label>
                <input
                  type="number"
                  id="ordRate"
                  class="jw-inp"
                  min="0"
                  step="0.01"
                  placeholder="e.g., 850"
                  required
                />
              </div>

              <div class="jw-frow">
                <label>Source :</label>
                <select id="ordSource" class="jw-inp">
                  <option value="Form">Form</option>
                  <option value="Call">Call</option>
                </select>
              </div>

              <div style="display:flex;justify-content:flex-end;margin-top:10px;">
                <button type="button" id="ordAskSaveBtn" class="btn-primary" style="flex:none;">
                  Save Order [Ctrl+Enter]
                </button>
              </div>

              <div id="ordAcceptBar" class="jw-accept-bar" style="display:none;">
                <strong style="font-size:0.82rem;color:var(--maroon);">Accept? Order Save Karein?</strong>
                <div style="display:flex;gap:8px;">
                  <button type="button" id="ordConfirmYesBtn" class="btn-sm primary">Yes [Y / Enter]</button>
                  <button type="button" id="ordConfirmNoBtn" class="btn-sm">No [N]</button>
                </div>
              </div>
            </form>
          </div>

          <div class="jw-pane-r">
            <div class="jw-sidebox">
              <div class="jw-sidebox-head">
                <span>List of Parties (Masters)</span>
                <small id="ordSidePartyCount">0</small>
              </div>
              <div id="ordSidePartyList" class="jw-side-list" style="max-height:310px;"></div>
            </div>
          </div>
        </div>

        <!-- Bottom Orders Register -->
        <div class="panel-card">
          <div class="table-toolbar">
            <span id="ordersSummaryCount" class="record-count"></span>
            <input
              type="search"
              id="ordersSearchInput"
              class="search-input"
              placeholder="Search Order ID, Party, Design..."
              value="${esc(searchQuery)}"
            />
          </div>

          <div class="table-wrap" style="max-height:280px;overflow-y:auto;">
            <table class="data-table jw-table">
              <thead>
                <tr>
                  <th>Order ID</th>
                  <th>Date</th>
                  <th>Party &amp; Item</th>
                  <th class="jw-num">Qty</th>
                  <th class="jw-num">Dispatched</th>
                  <th>Balance Qty</th>
                  <th style="text-align:right;">Action</th>
                </tr>
              </thead>
              <tbody id="ordersTableBody"></tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  `;

  appContent.innerHTML = html;

  const partyInput = document.getElementById("ordPartyInput");
  const brandInput = document.getElementById("ordBrandDesign");
  const qtyInput = document.getElementById("ordQty");
  const rateInput = document.getElementById("ordRate");
  const sourceSelect = document.getElementById("ordSource");
  const acceptBar = document.getElementById("ordAcceptBar");
  const yesBtn = document.getElementById("ordConfirmYesBtn");

  let currentMatches = renderPartyPicker("");

  const openAccept = () => {
    const pName = partyInput.value.trim();
    const parties = getData(STORAGE_KEYS.PARTIES, []);
    const matched = parties.find(
      (p) => String(p.name || "").trim().toLowerCase() === pName.toLowerCase()
    );

    if (!matched) {
      alert("Party Master me nahi hai, pehle Masters -> Party me add karein!");
      partyInput.focus();
      return;
    }
    selectedParty = matched;

    if (!brandInput.value.trim() || Number(qtyInput.value) <= 0) {
      showToast("Brand/Design aur valid Qty daalein!", true);
      return;
    }

    acceptOpen = true;
    acceptBar.style.display = "flex";
    yesBtn.focus();
  };

  const closeAccept = () => {
    acceptOpen = false;
    acceptBar.style.display = "none";
    partyInput.focus();
  };

  const commitOrder = () => {
    if (!selectedParty) return;
    const updated = saveOrder({
      partyId: selectedParty.id,
      partyName: selectedParty.name,
      brandDesign: brandInput.value.trim(),
      qty: Number(qtyInput.value),
      rate: Number(rateInput.value || 0),
      source: sourceSelect.value
    });

    const createdId = updated[0]?.orderId || "";
    const nextId = generateNextOrderId();

    showToast(`Order saved (${createdId})`);
    document.getElementById("ordersForm").reset();
    document.getElementById("ordIdPreview").value = nextId;
    document.getElementById("ordCodeTag").textContent = nextId;

    selectedParty = null;
    acceptOpen = false;
    acceptBar.style.display = "none";
    currentMatches = renderPartyPicker("");
    renderOrdersTable();
    partyInput.focus();
  };

  // Party Smart Picker Events
  partyInput.addEventListener("input", () => {
    selectedParty = null;
    sideIdx = 0;
    currentMatches = renderPartyPicker(partyInput.value);
  });

  partyInput.addEventListener("keydown", (e) => {
    if (!currentMatches.length) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      sideIdx = (sideIdx + 1) % currentMatches.length;
      currentMatches = renderPartyPicker(partyInput.value);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      sideIdx = (sideIdx - 1 + currentMatches.length) % currentMatches.length;
      currentMatches = renderPartyPicker(partyInput.value);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const picked = currentMatches[sideIdx];
      if (picked) {
        selectedParty = picked;
        partyInput.value = picked.name;
        brandInput.focus();
      }
    }
  });

  // Tally Enter -> Next Box Navigation
  brandInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      qtyInput.focus();
    }
  });
  qtyInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      rateInput.focus();
    }
  });
  rateInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      sourceSelect.focus();
    }
  });
  sourceSelect.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      openAccept();
    }
  });

  document.getElementById("ordAskSaveBtn").addEventListener("click", openAccept);
  yesBtn.addEventListener("click", commitOrder);
  document.getElementById("ordConfirmNoBtn").addEventListener("click", closeAccept);

  // Accept Bar Y / N / Enter & Ctrl+Enter shortcuts
  const root = document.getElementById("ordHubRoot");
  root.addEventListener("keydown", (e) => {
    if (e.ctrlKey && e.key === "Enter") {
      e.preventDefault();
      openAccept();
      return;
    }
    if (acceptOpen) {
      if (e.key.toLowerCase() === "y") {
        e.preventDefault();
        commitOrder();
      } else if (e.key.toLowerCase() === "n") {
        e.preventDefault();
        closeAccept();
      }
    }
  });

  document.getElementById("ordersSearchInput").addEventListener("input", (e) => {
    searchQuery = e.target.value;
    renderOrdersTable();
  });

  renderOrdersTable();
  setTimeout(() => partyInput.focus(), 30);

  return html;
}
