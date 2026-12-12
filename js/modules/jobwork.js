import {
  STORAGE_KEYS,
  getFirmsList,
  getJobWorkGroups,
  saveJobWorkGroup,
  deleteJobWorkGroup,
  getJwWorkersList,
  generateNextJwWorkerCode,
  saveJwWorker,
  deleteJwWorker,
  getJobWorkList,
  generateNextJwChallanNo,
  saveJobWorkVoucher,
  getFinalOutList,
  saveFinalOutVoucher,
  deleteFinalOutVoucher,
  getJwBillsList,
  saveJwBill,
  getJwPaymentsList,
  saveJwPayment,
  deleteJwPayment,
  deleteRecord,
  addFinishedStock,
  adjustFinishedStock
} from "../db.js";

import {
  esc,
  getTodayIso,
  fmtDate,
  formatTrail,
  getGroupLabel,
  getGroupObj,
  getFirmProfile,
  buildJobWorkSnapshot,
  printJobWorkVoucher,
  printWorkerStatement,
  printBillReceipt
} from "./jobworkData.js";

/* ================================
   MODULE STATE
   ================================ */
const state = {
  view: "gateway",
  menuIdx: 0,
  cursorMap: {},
  setupTab: "worker", // "worker" | "group"
  editWorkerId: null,
  setupSearchQ: "",
  groupKey: "cutting",
  workerId: "",
  ownerWorkerId: "",
  vchDir: "out",
  vchBatch: [],
  vchSelectedBatch: null,
  vchRightMode: "maker",
  vchSideIdx: 0,
  vchMeta: {
    date: "",
    firmId: "",
    firmName: "",
    jwNo: "",
    transport: "",
    lrNo: "",
    designNote: ""
  },
  vchAcceptOpen: false,
  foBatch: [],
  foSelectedBatch: null,
  foRightMode: "maker",
  foSideIdx: 0,
  regDateFrom: "",
  regDateTo: "",
  foDateFrom: "",
  foDateTo: "",
  billsMode: "pending",
  activeBillId: "",
  searchQ: ""
};

/* ================================
   TOAST & NAVIGATION HELPERS
   ================================ */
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

function goView(nextView, preserveCursor = false) {
  state.cursorMap[state.view] = state.menuIdx;
  state.view = nextView;
  state.menuIdx = preserveCursor ? state.cursorMap[nextView] || 0 : 0;
  state.searchQ = "";
  renderCurrentView();
}

function handleEscBack() {
  const printArea = document.getElementById("print-area");
  if (printArea && printArea.classList.contains("show")) {
    printArea.classList.remove("show");
    printArea.setAttribute("aria-hidden", "true");
    return;
  }

  const backMap = {
    "worker-setup": "gateway",
    "jw-groups": "gateway",
    "jw-workers": "jw-groups",
    "jw-worker-menu": "jw-workers",
    "jw-voucher": "jw-worker-menu",
    "jw-worker-hist": "jw-worker-menu",
    "owner-menu": "gateway",
    "owner-workers": "owner-menu",
    "owner-worker-detail": "owner-workers",
    "owner-godam": "owner-menu",
    "final-out-menu": "gateway",
    "final-out": "final-out-menu",
    "final-out-reg": "final-out-menu",
    "bills-menu": "gateway",
    "bills-new": "bills-menu",
    "bills-list": "bills-menu",
    "bill-detail": "bills-list"
  };

  if (backMap[state.view]) {
    goView(backMap[state.view], true);
  }
}

function shellHtml(title, backLabel, hint, bodyHtml, showBack = true) {
  return `
    <div id="jwHubRoot" class="jw-hub">
      <div class="jw-topbar">
        <div class="jw-topbar-left">
          ${
            showBack
              ? `<button type="button" id="jwBackBtn" class="jw-btn-back">${esc(backLabel)}</button>`
              : ""
          }
          <h2 class="jw-topbar-title">${esc(title)}</h2>
          <span class="jw-topbar-pill">JobWork Trail</span>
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
   SCREEN 1: GATEWAY & CREATE JOB WORKER / GROUP
   ================================ */
function renderGateway(snap) {
  const t = snap.totals;
  const b = snap.billsSummary;
  const items = [
    {
      sec: "JobWork Accounts (Separate)",
      key: "c",
      view: "worker-setup",
      label: `<span class="jw-menu-key">C</span>reate / Alter Job Worker &amp; Group`,
      val: `${snap.workers.length} Workers`
    },
    {
      sec: "Operations & Trail",
      key: "j",
      view: "jw-groups",
      label: `<span class="jw-menu-key">J</span>ob Work Register (OUT / IN)`,
      val: `${t.pending} Pending`
    },
    {
      sec: "Reports & Finished",
      key: "o",
      view: "owner-menu",
      label: `<span class="jw-menu-key">O</span>wner Report (Godam &amp; Workers)`,
      val: `${t.total} Total Pcs`
    },
    {
      key: "f",
      view: "final-out-menu",
      label: `<span class="jw-menu-key">F</span>inal Out (WIP &rarr; Finished)`,
      val: `${t.finished} Finished`
    },
    {
      sec: "Accounts",
      key: "b",
      view: "bills-menu",
      label: `<span class="jw-menu-key">B</span>ills &amp; Hisab`,
      val: `&#8377; ${b.pendingAmt.toFixed(0)} Baki`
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
          <span class="jw-menu-val">${it.val}</span>
        </button>
      `;
    })
    .join("");

  return shellHtml(
    "JobWork Hub",
    "",
    "[↑ ↓] Chunein · [Enter] Kholein · [C/J/O/F/B]",
    `
      <div class="jw-menu-shell">
        <div class="jw-menu-head">
          <span>Gateway of Job Work</span>
          <span style="font-size:0.75rem;opacity:0.88;">WEAVORA ERP</span>
        </div>
        ${menuRows}
        <div class="jw-menu-footer">
          <span>[&uarr; &darr;] Upar-Niche &bull; [Enter] Open</span>
          <span>Godam WIP: ${t.raw} Pcs</span>
        </div>
      </div>
    `,
    false
  );
}

function renderWorkerSetup(snap, prefillWorker = null) {
  const groups = snap.groups;
  const allWorkers = getJwWorkersList();
  const isWorkerTab = state.setupTab === "worker";
  const isEditing = Boolean(state.editWorkerId && prefillWorker);

  const codePreview = isEditing
    ? prefillWorker.code || "W-001"
    : generateNextJwWorkerCode();

  const q = state.setupSearchQ.trim().toLowerCase();
  const filteredWorkers = q
    ? allWorkers.filter(
        (w) =>
          String(w.name || "").toLowerCase().includes(q) ||
          String(w.mobile || "").toLowerCase().includes(q) ||
          getGroupLabel(w.group, groups).toLowerCase().includes(q)
      )
    : allWorkers;

  const leftHtml = isWorkerTab
    ? `
      <div class="panel-card-header" style="margin-top:14px;">
        <h3 class="panel-card-title">${isEditing ? "Edit Job Worker" : "Create New Job Worker"}</h3>
        <span class="code-tag">${esc(codePreview)}</span>
      </div>

      <form id="jwWorkerForm" class="master-form">
        <div class="input-group">
          <label for="jwWName">Job Worker Name *</label>
          <input type="text" id="jwWName" placeholder="e.g., Salim Embroidery" value="${esc(prefillWorker?.name || "")}" required />
        </div>

        <div class="form-two-col">
          <div class="input-group">
            <label for="jwWGroup">Work Group *</label>
            <select id="jwWGroup" required>
              ${groups
                .map(
                  (g) =>
                    `<option value="${esc(g.key)}" ${(prefillWorker?.group || groups[0]?.key) === g.key ? "selected" : ""}>${esc(g.label)}</option>`
                )
                .join("")}
            </select>
          </div>

          <div class="input-group">
            <label for="jwWMobile">Mobile No *</label>
            <input type="tel" id="jwWMobile" placeholder="e.g., 9876543210" value="${esc(prefillWorker?.mobile || "")}" required />
          </div>
        </div>

        <div class="input-group">
          <label for="jwWAddress">Address</label>
          <input type="text" id="jwWAddress" placeholder="Workshop / Area / City" value="${esc(prefillWorker?.address || "")}" />
        </div>

        <div class="form-actions">
          <button type="submit" class="btn-primary">
            ${isEditing ? "Update Worker" : "Save Job Worker"}
          </button>
          ${
            isEditing
              ? `<button type="button" id="jwCancelWEditBtn" class="btn-secondary">Cancel</button>`
              : ""
          }
        </div>
      </form>
    `
    : `
      <div class="panel-card-header" style="margin-top:14px;">
        <h3 class="panel-card-title">Create Work Group</h3>
        <span class="code-tag">STAGE</span>
      </div>

      <form id="jwAddGroupForm" class="master-form">
        <div class="input-group">
          <label for="jwNewGroupName">Work Group / Stage Name *</label>
          <input type="text" id="jwNewGroupName" placeholder="e.g., Handwork / Dyeing" required />
        </div>

        <label class="checkbox-label">
          <input type="checkbox" id="jwNewGroupOutst" />
          <span class="custom-checkbox"></span>
          <span>Outstation (Challan + Packing Slip Print)</span>
        </label>

        <div class="form-actions">
          <button type="submit" class="btn-primary">Save Work Group</button>
        </div>
      </form>
    `;

  const rightHtml = isWorkerTab
    ? `
      <div class="table-toolbar">
        <span class="record-count">Showing ${filteredWorkers.length} of ${allWorkers.length} Job Workers</span>
        <input
          type="search"
          id="jwSetupSearch"
          class="search-input"
          placeholder="Search Name, Mobile, Group..."
          value="${esc(state.setupSearchQ)}"
        />
      </div>

      <div class="masters-table-scroll">
        <table class="data-table jw-table">
          <thead>
            <tr>
              <th>Worker Name</th>
              <th>Work Group</th>
              <th>Mobile</th>
              <th>Address</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${
              filteredWorkers.length
                ? filteredWorkers
                    .map(
                      (w) => `
                  <tr>
                    <td>
                      <div><strong>${esc(w.name)}</strong></div>
                      <small class="code-tag">${esc(w.code || "W-001")}</small>
                    </td>
                    <td><span class="type-badge">${esc(getGroupLabel(w.group, groups))}</span></td>
                    <td>${esc(w.mobile || "-")}</td>
                    <td>${esc(w.address || "-")}</td>
                    <td>
                      <div class="action-btns">
                        <button type="button" class="btn-sm jw-w-edit" data-id="${esc(w.id)}">Edit</button>
                        <button type="button" class="btn-sm delete jw-w-del" data-id="${esc(w.id)}">Del</button>
                      </div>
                    </td>
                  </tr>
                `
                    )
                    .join("")
                : `<tr><td colspan="5" class="empty-state">Koi Job Worker nahi mila. Left side form se naya Job Worker banayein.</td></tr>`
            }
          </tbody>
        </table>
      </div>
    `
    : `
      <div class="table-toolbar">
        <span class="record-count">${groups.length} Work Groups</span>
      </div>

      <div class="masters-table-scroll">
        <table class="data-table jw-table">
          <thead>
            <tr>
              <th>Group / Stage Name</th>
              <th>Print Mode</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            ${groups
              .map(
                (g) => `
              <tr>
                <td><strong>${esc(g.label)}</strong></td>
                <td><span class="type-badge">${g.outstation ? "Outstation (Bill + Slip)" : "Local (Challan)"}</span></td>
                <td>
                  <button type="button" class="btn-sm delete jw-g-del" data-gkey="${esc(g.key)}">Delete</button>
                </td>
              </tr>
            `
              )
              .join("")}
          </tbody>
        </table>
      </div>
    `;

  return shellHtml(
    "Create / Alter Job Worker & Group",
    "← [Esc] Gateway",
    "JobWork ka hisab Masters se bilkul alag",
    `
      <div class="masters-split">
        <div class="panel-card">
          <div class="tab-bar full-width-tabs" role="tablist">
            <button type="button" class="tab-btn jw-setup-tab ${isWorkerTab ? "active" : ""}" data-stab="worker">
              1. Job Worker
            </button>
            <button type="button" class="tab-btn jw-setup-tab ${!isWorkerTab ? "active" : ""}" data-stab="group">
              2. Work Group
            </button>
          </div>
          ${leftHtml}
        </div>

        <div class="panel-card">
          ${rightHtml}
        </div>
      </div>
    `
  );
}

/* ================================
   SCREEN 2: JOB WORK REGISTER
   ================================ */
function renderJwGroups(snap) {
  const groups = snap.groups;
  if (state.menuIdx >= groups.length || state.menuIdx < 0) state.menuIdx = 0;

  const rows = groups
    .map((g, i) => {
      const ws = snap.workers.filter((w) => w.group === g.key);
      const pend = ws.reduce((s, w) => s + w.pending, 0);
      return `
        <button type="button" class="jw-menu-item ${i === state.menuIdx ? "active" : ""}" data-idx="${i}" data-group="${esc(g.key)}">
          <span>${esc(g.label)} <small style="color:var(--muted)">(${ws.length} Workers${g.outstation ? " • Challan+Slip" : ""})</small></span>
          <span class="jw-menu-val">${pend} Pcs</span>
        </button>
      `;
    })
    .join("");

  return shellHtml(
    "Job Work Register — Select Group",
    "← [Esc] Gateway",
    "[↑ ↓] Group Chunein · [Enter] Workers List",
    `
      <div class="jw-menu-shell">
        <div class="jw-menu-head">
          <span>Select Work Group</span>
          <span>Pending</span>
        </div>
        ${rows}
        <div class="jw-menu-footer">
          <span>[&uarr; &darr;] + [Enter]</span>
          <span>[Esc] Gateway</span>
        </div>
      </div>
    `
  );
}

function renderJwWorkers(snap) {
  const gLbl = getGroupLabel(state.groupKey, snap.groups);
  const q = state.searchQ.trim().toLowerCase();
  const list = snap.workers
    .filter((w) => w.group === state.groupKey)
    .filter(
      (w) =>
        !q ||
        `${w.name} ${w.mobile} ${w.address}`.toLowerCase().includes(q)
    );

  if (state.menuIdx >= list.length || state.menuIdx < 0) {
    state.menuIdx = Math.max(0, list.length - 1);
  }

  return shellHtml(
    `List of ${gLbl} Workers`,
    "← [Esc] Work Groups",
    "[↑ ↓] Worker Chunein · [Enter] Open",
    `
      <div style="margin-bottom:12px;">
        <input type="search" id="jwWorkerSearch" class="jw-inp" value="${esc(state.searchQ)}" placeholder="Search ${esc(gLbl)} Worker..." />
      </div>
      <div class="table-wrap">
        <table class="data-table jw-table">
          <thead>
            <tr>
              <th>Worker Name</th>
              <th>Mobile &amp; Address</th>
              <th class="jw-num">Diya</th>
              <th class="jw-num">Aai</th>
              <th class="jw-num">Pending Pcs</th>
              <th style="text-align:right;">Open</th>
            </tr>
          </thead>
          <tbody>
            ${
              list.length
                ? list
                    .map(
                      (w, i) => `
                  <tr class="jw-row ${i === state.menuIdx ? "active" : ""}" data-idx="${i}" data-wid="${esc(w.id)}">
                    <td><strong>${esc(w.name)}</strong> <small class="code-tag">${esc(w.code || "")}</small></td>
                    <td>${esc(w.mobile || "-")} &bull; ${esc(w.address || "-")}</td>
                    <td class="jw-num">${w.diya}</td>
                    <td class="jw-num">${w.aai}</td>
                    <td class="jw-maroon-num">${w.pending} Pcs</td>
                    <td style="text-align:right;">Open &rarr;</td>
                  </tr>
                `
                    )
                    .join("")
                : `<tr><td colspan="6" class="empty-state">Is group me koi Job Worker nahi hai. Gateway &rarr; Create Job Worker se naya worker add karein.</td></tr>`
            }
          </tbody>
        </table>
      </div>
    `
  );
}

function renderJwWorkerMenu(snap) {
  const w = snap.workers.find((x) => x.id === state.workerId);
  if (!w) return renderJwWorkers(snap);
  const gLbl = getGroupLabel(w.group, snap.groups);

  const opts = [
    {
      id: "out",
      label: `1. ${gLbl} OUT (Godam &rarr; Worker)`,
      val: "Maal Bhejein"
    },
    {
      id: "in",
      label: `2. ${gLbl} IN (Worker &rarr; Wapas Lein)`,
      val: `${w.pending} Pending`
    },
    {
      id: "hist",
      label: "3. Worker Register (Passbook / Print / Del)",
      val: `Diya ${w.diya} / Aai ${w.aai}`
    }
  ];

  if (state.menuIdx >= opts.length || state.menuIdx < 0) state.menuIdx = 0;

  return shellHtml(
    `${w.name} (${gLbl})`,
    "← [Esc] Workers List",
    "[↑ ↓] + [Enter]",
    `
      <div class="jw-menu-shell">
        <div class="jw-menu-head">
          <span>${esc(w.name)} (${esc(gLbl)})</span>
          <span>Pending: ${w.pending} Pcs</span>
        </div>
        ${opts
          .map(
            (o, i) => `
          <button type="button" class="jw-menu-item ${i === state.menuIdx ? "active" : ""}" data-idx="${i}" data-wopt="${o.id}">
            <span>${o.label}</span>
            <span class="jw-menu-val">${esc(o.val)}</span>
          </button>
        `
          )
          .join("")}
        <div class="jw-menu-footer">
          <span>[&uarr; &darr;] + [Enter]</span>
          <span>[Esc] Workers List</span>
        </div>
      </div>
    `
  );
}

function renderJwVoucher(snap) {
  const w = snap.workers.find((x) => x.id === state.workerId);
  if (!w) return renderJwWorkers(snap);

  const grpObj = getGroupObj(w.group, snap.groups);
  const isOut = state.vchDir === "out";
  const isOutst = isOut && grpObj.outstation;

  if (!state.vchMeta.date) state.vchMeta.date = getTodayIso();
  if (isOutst && !state.vchMeta.jwNo) {
    state.vchMeta.jwNo = generateNextJwChallanNo();
  }
  const firm = getFirmProfile(state.vchMeta.firmId, state.vchMeta.firmName);
  if (isOutst && !state.vchMeta.firmName) {
    state.vchMeta.firmId = firm.id;
    state.vchMeta.firmName = firm.name;
  }

  const totPcs = state.vchBatch.reduce((s, x) => s + Number(x.qty || 0), 0);

  return shellHtml(
    `${w.name} — ${grpObj.label} ${isOut ? "OUT" : "IN"}`,
    "← [Esc] Worker Menu",
    "Maker ➔ Stage Batch ➔ Pcs · [↑ ↓ Enter]",
    `
      <div class="jw-split">
        <div class="jw-pane-l">
          <div class="jw-frow"><label>Date :</label><input type="date" id="jwVchDate" class="jw-inp" value="${esc(state.vchMeta.date)}" /></div>
          ${
            isOutst
              ? `
            <div class="jw-frow"><label>From (Firm) :</label><input type="text" id="jwVchFirm" class="jw-inp" autocomplete="off" value="${esc(firm.name)}" /></div>
            <div class="jw-frow"><label>JW Challan No :</label><input type="text" id="jwVchNo" class="jw-inp" value="${esc(state.vchMeta.jwNo)}" /></div>
            <div class="jw-frow"><label>Transport :</label><input type="text" id="jwVchTrans" class="jw-inp" value="${esc(state.vchMeta.transport)}" placeholder="e.g., VRL / Patel" /></div>
            <div class="jw-frow"><label>L.R. / Bale :</label><input type="text" id="jwVchLr" class="jw-inp" value="${esc(state.vchMeta.lrNo)}" placeholder="e.g., 4589 / 1 Bale" /></div>
            <div class="jw-frow"><label>Work Note :</label><input type="text" id="jwVchNote" class="jw-inp" value="${esc(state.vchMeta.designNote)}" placeholder="e.g., Stone D.No 402" /></div>
          `
              : ""
          }
          <div class="jw-frow"><label>Karigar / Maker :</label><input type="text" id="jwVchMaker" class="jw-inp" autocomplete="off" placeholder="Type name ya right list se chunein..." /></div>
          <div class="jw-frow"><label>Lot &amp; Stage :</label><input type="text" id="jwVchStage" class="jw-inp readonly-input" readonly placeholder="Right side se Stage Batch chunein..." /></div>
          ${
            !isOut
              ? `
            <div class="jw-frow">
              <label>Wapas Kahan :</label>
              <select id="jwVchDest" class="jw-inp">
                <option value="unfinished">Godam WIP (${esc(grpObj.label)} Complete)</option>
                <option value="finished">Finished Stock (Ready to Dispatch)</option>
                <option value="lott">Lott / Wastage</option>
              </select>
            </div>
          `
              : ""
          }
          <div class="jw-frow">
            <label>Qty (Pcs) :</label>
            <div style="display:flex;gap:8px;">
              <input type="number" id="jwVchQty" class="jw-inp" min="1" placeholder="0" style="flex:1;" />
              <button type="button" id="jwAddBatchBtn" class="btn-primary" style="flex:none;height:36px;">+ Add</button>
            </div>
          </div>

          <div class="jw-sidebox" style="margin-top:12px;">
            <div class="jw-sidebox-head">
              <span>${isOut ? "OUT" : "IN"} Batch Items</span>
              <strong>${totPcs} Pcs (${state.vchBatch.length})</strong>
            </div>
            <div style="max-height:175px;overflow-y:auto;">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Lot / Maker</th>
                    <th>Design &amp; Trail</th>
                    ${!isOut ? "<th>Dest</th>" : ""}
                    <th class="jw-num">Pcs</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  ${
                    state.vchBatch.length
                      ? state.vchBatch
                          .map(
                            (it, idx) => `
                        <tr>
                          <td><strong>${esc(it.lotNo)}</strong><br><small>${esc(it.maker)}</small></td>
                          <td>${esc(it.design)}<div class="jw-trail">${esc(formatTrail(it.prevStages))}</div></td>
                          ${!isOut ? `<td><span class="type-badge">${esc(it.dest)}</span></td>` : ""}
                          <td class="jw-maroon-num">${it.qty}</td>
                          <td><button type="button" class="btn-sm delete jw-rem-batch" data-idx="${idx}">&times;</button></td>
                        </tr>
                      `
                          )
                          .join("")
                      : `<tr><td colspan="${isOut ? 4 : 5}" class="empty-state" style="padding:14px;">Batch khali hai.</td></tr>`
                  }
                </tbody>
              </table>
            </div>
          </div>

          <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:12px;">
            ${
              state.vchBatch.length
                ? `<button type="button" id="jwAskAcceptBtn" class="btn-primary" style="flex:none;">Save Voucher</button>`
                : ""
            }
          </div>

          <div id="jwVchAcceptBar" class="jw-accept-bar" style="display:${state.vchAcceptOpen ? "flex" : "none"};">
            <strong style="font-size:0.8rem;color:var(--maroon);">Save ${isOut ? "OUT" : "IN"} Voucher?</strong>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" id="jwCommitYesBtn" class="btn-sm primary">Save Only</button>
              <button type="button" id="jwCommitPrintBtn" class="btn-sm primary">Save &amp; Challan</button>
              ${
                isOutst
                  ? `<button type="button" id="jwCommitBothBtn" class="btn-sm primary">Save &amp; Both</button>`
                  : ""
              }
              <button type="button" id="jwCommitNoBtn" class="btn-sm">Cancel</button>
            </div>
          </div>
        </div>

        <div class="jw-pane-r">
          <div class="jw-sidebox">
            <div class="jw-sidebox-head">
              <span id="jwSideTitle">1. Select Maker / Karigar</span>
              <small id="jwSideCount">0</small>
            </div>
            <div id="jwSideList" class="jw-side-list"></div>
          </div>
        </div>
      </div>
    `
  );
}

function renderJwWorkerHist(snap) {
  const w = snap.workers.find((x) => x.id === state.workerId);
  if (!w) return renderJwWorkers(snap);
  const isOutst = getGroupObj(w.group, snap.groups).outstation;

  const allVouchers = getJobWorkList().filter(
    (v) => v.workerId === w.id || v.workerName === w.name
  );

  const filtered = allVouchers.filter((v) => {
    if (state.regDateFrom && (!v.date || v.date < state.regDateFrom)) return false;
    if (state.regDateTo && (!v.date || v.date > state.regDateTo)) return false;
    return true;
  });

  let periodOut = 0;
  let periodIn = 0;
  filtered.forEach((v) => {
    const q = (v.items || []).reduce((s, i) => s + Number(i.qty || 0), 0);
    if (v.dir === "out") periodOut += q;
    else periodIn += q;
  });

  const waText = encodeURIComponent(
    `*WEAVORA JobWork Update*\nWorker: ${w.name}\nDiya: ${w.diya} Pcs\nAai: ${w.aai} Pcs\nPending Balance: ${w.pending} Pcs`
  );

  return shellHtml(
    `${w.name} — Worker Register`,
    "← [Esc] Worker Menu",
    "Date Filter · Print Challan / Statement",
    `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px;">
        <div><strong>${esc(w.name)}</strong> (${esc(getGroupLabel(w.group, snap.groups))})</div>
        <div style="display:flex;gap:8px;">
          <a href="https://wa.me/?text=${waText}" target="_blank" class="btn-secondary" style="height:36px;text-decoration:none;">WhatsApp</a>
          <button type="button" id="jwPrintStmtBtn" class="btn-primary" style="flex:none;height:36px;">Print Statement</button>
        </div>
      </div>

      <div class="jw-filter-bar">
        <strong style="font-size:0.78rem;color:var(--maroon);">Date Filter:</strong>
        <input type="date" id="jwHistFrom" class="jw-inp" style="width:145px;" value="${esc(state.regDateFrom)}" />
        <input type="date" id="jwHistTo" class="jw-inp" style="width:145px;" value="${esc(state.regDateTo)}" />
        ${
          state.regDateFrom || state.regDateTo
            ? `<button type="button" id="jwHistClearDates" class="btn-sm">All Dates</button>`
            : ""
        }
      </div>

      <div class="jw-kpi-grid jw-kpi-4">
        <div class="jw-kpi-cell"><small>Period OUT</small><strong>${periodOut} Pcs</strong></div>
        <div class="jw-kpi-cell"><small>Period IN</small><strong>${periodIn} Pcs</strong></div>
        <div class="jw-kpi-cell"><small>Net (OUT - IN)</small><strong>${periodOut - periodIn} Pcs</strong></div>
        <div class="jw-kpi-cell"><small>Total Pending</small><strong>${w.pending} Pcs</strong></div>
      </div>

      <div class="table-wrap">
        <table class="data-table jw-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Type</th>
              <th>Lot / Design / Trail</th>
              <th class="jw-num">OUT</th>
              <th class="jw-num">IN</th>
              <th style="text-align:right;">Actions</th>
            </tr>
          </thead>
          <tbody>
            ${
              filtered.length
                ? filtered
                    .map((v) => {
                      const items = v.items || [];
                      const tot = items.reduce((s, i) => s + Number(i.qty || 0), 0);
                      const isOut = v.dir === "out";
                      const detail = items
                        .map(
                          (it) =>
                            `<strong>${esc(it.lotNo)}</strong> (${esc(it.design)}) &bull; ${it.qty} Pcs <span class="jw-trail">[${esc(formatTrail(it.prevStages))}]</span>`
                        )
                        .join("<br>");

                      return `
                        <tr>
                          <td>${esc(fmtDate(v.date))}</td>
                          <td><span class="status-badge ${isOut ? "status-pending" : "status-completed"}">${isOut ? "OUT" : "IN"}</span></td>
                          <td>${detail}</td>
                          <td class="jw-num">${isOut ? `-${tot}` : "-"}</td>
                          <td class="jw-maroon-num">${!isOut ? `+${tot}` : "-"}</td>
                          <td style="text-align:right;white-space:nowrap;">
                            <button type="button" class="btn-sm jw-hist-print" data-vid="${esc(v.id)}" data-mode="challan">Print</button>
                            ${
                              isOut && isOutst
                                ? `<button type="button" class="btn-sm jw-hist-print" data-vid="${esc(v.id)}" data-mode="both">Slip</button>`
                                : ""
                            }
                            <button type="button" class="btn-sm delete jw-hist-del" data-vid="${esc(v.id)}">Del</button>
                          </td>
                        </tr>
                      `;
                    })
                    .join("")
                : `<tr><td colspan="6" class="empty-state">Koi Job Work entry nahi mili.</td></tr>`
            }
          </tbody>
        </table>
      </div>
    `
  );
}

/* ================================
   SCREEN 3: OWNER REPORT
   ================================ */
function renderOwnerMenu(snap) {
  const t = snap.totals;
  const opts = [
    {
      view: "owner-workers",
      label: "1. Har Job Worker Ke Pass (Summary)",
      val: `${t.pending} Pcs`
    },
    {
      view: "owner-godam",
      label: "2. Godam Me Maujud (WIP / Finished / Lott)",
      val: `${t.raw + t.finished + t.lott} Pcs`
    }
  ];
  if (state.menuIdx >= opts.length || state.menuIdx < 0) state.menuIdx = 0;

  return shellHtml(
    "Owner Report",
    "← [Esc] Gateway",
    "[↑ ↓] + [Enter]",
    `
      <div class="jw-kpi-grid jw-kpi-5" style="margin-bottom:14px;border:1px solid var(--border-strong);border-radius:8px;overflow:hidden;">
        <div class="jw-kpi-cell"><small>Godam WIP</small><strong>${t.raw} Pcs</strong></div>
        <div class="jw-kpi-cell"><small>Worker Pending</small><strong>${t.pending} Pcs</strong></div>
        <div class="jw-kpi-cell"><small>Finished</small><strong>${t.finished} Pcs</strong></div>
        <div class="jw-kpi-cell"><small>Lott / Damage</small><strong>${t.lott} Pcs</strong></div>
        <div class="jw-kpi-cell"><small>Kul Sarees (100%)</small><strong>${t.total} Pcs</strong></div>
      </div>

      <div class="jw-menu-shell">
        <div class="jw-menu-head"><span>Select Report View</span></div>
        ${opts
          .map(
            (o, i) => `
          <button type="button" class="jw-menu-item ${i === state.menuIdx ? "active" : ""}" data-idx="${i}" data-go="${o.view}">
            <span>${o.label}</span>
            <span class="jw-menu-val">${esc(o.val)}</span>
          </button>
        `
          )
          .join("")}
      </div>
    `
  );
}

function renderOwnerWorkers(snap) {
  const q = state.searchQ.trim().toLowerCase();
  const list = snap.workers.filter(
    (w) =>
      !q ||
      `${w.name} ${getGroupLabel(w.group, snap.groups)} ${w.mobile}`
        .toLowerCase()
        .includes(q)
  );

  return shellHtml(
    "Owner Report — Workers Summary",
    "← [Esc] Owner Report",
    "Click row to view Pending Batches",
    `
      <div style="margin-bottom:12px;">
        <input type="search" id="jwOwnerWSearch" class="jw-inp" value="${esc(state.searchQ)}" placeholder="Search Worker..." />
      </div>
      <div class="table-wrap">
        <table class="data-table jw-table">
          <thead>
            <tr>
              <th>Worker Name</th>
              <th>Work Group</th>
              <th class="jw-num">Diya</th>
              <th class="jw-num">Aai</th>
              <th class="jw-num">Pending Pcs</th>
              <th style="text-align:right;">Detail</th>
            </tr>
          </thead>
          <tbody>
            ${
              list.length
                ? list
                    .map(
                      (w) => `
                  <tr class="jw-row" data-owid="${esc(w.id)}">
                    <td><strong>${esc(w.name)}</strong></td>
                    <td>${esc(getGroupLabel(w.group, snap.groups))}</td>
                    <td class="jw-num">${w.diya}</td>
                    <td class="jw-num">${w.aai}</td>
                    <td class="jw-maroon-num">${w.pending} Pcs</td>
                    <td style="text-align:right;">Batches &rarr;</td>
                  </tr>
                `
                    )
                    .join("")
                : `<tr><td colspan="6" class="empty-state">Koi worker nahi mila.</td></tr>`
            }
          </tbody>
        </table>
      </div>
    `
  );
}

function renderOwnerWorkerDetail(snap) {
  const w = snap.workers.find((x) => x.id === state.ownerWorkerId);
  if (!w) return renderOwnerWorkers(snap);

  return shellHtml(
    `${w.name} — Pending Batches`,
    "← [Esc] Workers Summary",
    `Pending: ${w.pending} Pcs`,
    `
      <div class="table-wrap">
        <table class="data-table jw-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Lot No</th>
              <th>Design</th>
              <th>Maker</th>
              <th>Completed Trail</th>
              <th class="jw-num">Pending Pcs</th>
            </tr>
          </thead>
          <tbody>
            ${
              w.pendingItems.length
                ? w.pendingItems
                    .map(
                      (p, i) => `
                  <tr>
                    <td>${i + 1}</td>
                    <td><span class="code-tag">${esc(p.lotNo)}</span></td>
                    <td><strong>${esc(p.design)}</strong></td>
                    <td>${esc(p.maker)}</td>
                    <td class="jw-trail">${esc(formatTrail(p.doneStages))}</td>
                    <td class="jw-maroon-num">${p.pcs} Pcs</td>
                  </tr>
                `
                    )
                    .join("")
                : `<tr><td colspan="6" class="empty-state">Koi pending batch nahi hai.</td></tr>`
            }
          </tbody>
        </table>
      </div>
    `
  );
}

function renderOwnerGodam(snap) {
  const q = state.searchQ.trim().toLowerCase();
  const list = snap.godamBatches.filter(
    (b) =>
      !q ||
      `${b.lotNo} ${b.design} ${b.maker} ${b.bucket} ${formatTrail(b.doneStages, b.bucket)}`
        .toLowerCase()
        .includes(q)
  );

  return shellHtml(
    "Owner Report — Godam Stock & Stage Trail",
    "← [Esc] Owner Report",
    "Stage-wise stock tracking",
    `
      <div style="margin-bottom:12px;">
        <input type="search" id="jwOwnerGSearch" class="jw-inp" value="${esc(state.searchQ)}" placeholder="Search Lot, Design, Maker, Stage..." />
      </div>
      <div class="table-wrap">
        <table class="data-table jw-table">
          <thead>
            <tr>
              <th>Lot No</th>
              <th>Design</th>
              <th>Maker</th>
              <th>Bucket</th>
              <th>Completed Stage Trail</th>
              <th class="jw-num">Available Pcs</th>
            </tr>
          </thead>
          <tbody>
            ${
              list.length
                ? list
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
                : `<tr><td colspan="6" class="empty-state">Godam me koi batch available nahi hai.</td></tr>`
            }
          </tbody>
        </table>
      </div>
    `
  );
}

/* ================================
   SCREEN 4: FINAL OUT
   ================================ */
function renderFinalOutMenu() {
  const hist = getFinalOutList();
  const totPcs = hist.reduce((s, d) => s + Number(d.totalQty || 0), 0);
  const opts = [
    { view: "final-out", label: "1. Final Out Entry (WIP &rarr; Finished)", val: "Move to Ready Stock" },
    { view: "final-out-reg", label: "2. Final Out Register", val: `${hist.length} Entries • ${totPcs} Pcs` }
  ];

  return shellHtml(
    "Final Out (Finished Stock)",
    "← [Esc] Gateway",
    "Godam WIP se Finished Stock me transfer",
    `
      <div class="jw-menu-shell">
        <div class="jw-menu-head">
          <span>Final Out Menu</span>
          <span>Total: ${totPcs} Pcs</span>
        </div>
        ${opts
          .map(
            (o, i) => `
          <button type="button" class="jw-menu-item ${i === state.menuIdx ? "active" : ""}" data-idx="${i}" data-go="${o.view}">
            <span>${o.label}</span>
            <span class="jw-menu-val">${esc(o.val)}</span>
          </button>
        `
          )
          .join("")}
      </div>
    `
  );
}

function renderFinalOutEntry() {
  const totPcs = state.foBatch.reduce((s, x) => s + Number(x.qty || 0), 0);
  return shellHtml(
    "Final Out — Move to Finished Stock",
    "← [Esc] Final Out Menu",
    "Maker ➔ Stage Batch ➔ Pcs",
    `
      <div class="jw-split">
        <div class="jw-pane-l">
          <div class="jw-frow"><label>Date :</label><input type="date" id="jwFoDate" class="jw-inp" value="${getTodayIso()}" /></div>
          <div class="jw-frow"><label>Remark :</label><input type="text" id="jwFoNote" class="jw-inp" value="Godam Finished" /></div>
          <div class="jw-frow"><label>Karigar / Maker :</label><input type="text" id="jwFoMaker" class="jw-inp" autocomplete="off" placeholder="Type ya right list se chunein..." /></div>
          <div class="jw-frow"><label>Lot &amp; Stage :</label><input type="text" id="jwFoStage" class="jw-inp readonly-input" readonly placeholder="Stage Batch chunein..." /></div>
          <div class="jw-frow">
            <label>Qty (Pcs) :</label>
            <div style="display:flex;gap:8px;">
              <input type="number" id="jwFoQty" class="jw-inp" min="1" placeholder="0" style="flex:1;" />
              <button type="button" id="jwFoAddBtn" class="btn-primary" style="flex:none;height:36px;">+ Add</button>
            </div>
          </div>

          <div class="jw-sidebox" style="margin-top:12px;">
            <div class="jw-sidebox-head"><span>Final Out Batch</span><strong>${totPcs} Pcs (${state.foBatch.length})</strong></div>
            <div style="max-height:175px;overflow-y:auto;">
              <table class="data-table">
                <thead><tr><th>Lot</th><th>Design &amp; Trail</th><th class="jw-num">Pcs</th><th></th></tr></thead>
                <tbody>
                  ${
                    state.foBatch.length
                      ? state.foBatch
                          .map(
                            (it, i) => `
                        <tr>
                          <td><strong>${esc(it.lotNo)}</strong></td>
                          <td>${esc(it.design)} <div class="jw-trail">${esc(formatTrail(it.prevStages))}</div></td>
                          <td class="jw-maroon-num">${it.qty}</td>
                          <td><button type="button" class="btn-sm delete jw-fo-rem" data-idx="${i}">&times;</button></td>
                        </tr>
                      `
                          )
                          .join("")
                      : `<tr><td colspan="4" class="empty-state" style="padding:14px;">Batch khali hai.</td></tr>`
                  }
                </tbody>
              </table>
            </div>
          </div>

          ${
            state.foBatch.length
              ? `<div style="text-align:right;margin-top:12px;"><button type="button" id="jwFoSaveBtn" class="btn-primary" style="flex:none;">Save Final Out</button></div>`
              : ""
          }
        </div>

        <div class="jw-pane-r">
          <div class="jw-sidebox">
            <div class="jw-sidebox-head"><span id="jwFoSideTitle">1. Select Maker (WIP)</span><small id="jwFoSideCount">0</small></div>
            <div id="jwFoSideList" class="jw-side-list"></div>
          </div>
        </div>
      </div>
    `
  );
}

function renderFinalOutReg() {
  const list = getFinalOutList();
  const filtered = list.filter((fo) => {
    if (state.foDateFrom && (!fo.date || fo.date < state.foDateFrom)) return false;
    if (state.foDateTo && (!fo.date || fo.date > state.foDateTo)) return false;
    return true;
  });

  return shellHtml(
    "Final Out Register",
    "← [Esc] Final Out Menu",
    "Finished Stock me move hui entries",
    `
      <div class="jw-filter-bar">
        <strong style="font-size:0.78rem;color:var(--maroon);">Date Filter:</strong>
        <input type="date" id="jwFoFrom" class="jw-inp" style="width:145px;" value="${esc(state.foDateFrom)}" />
        <input type="date" id="jwFoTo" class="jw-inp" style="width:145px;" value="${esc(state.foDateTo)}" />
        ${
          state.foDateFrom || state.foDateTo
            ? `<button type="button" id="jwFoClearDates" class="btn-sm">All Dates</button>`
            : ""
        }
      </div>
      <div class="table-wrap">
        <table class="data-table jw-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Lot / Design Details</th>
              <th>Remark</th>
              <th class="jw-num">Pcs</th>
              <th style="text-align:right;">Action</th>
            </tr>
          </thead>
          <tbody>
            ${
              filtered.length
                ? filtered
                    .map((fo) => {
                      const desc = (fo.items || [])
                        .map((i) => `${i.lotNo} (${i.design}): ${i.qty}`)
                        .join(", ");
                      return `
                        <tr>
                          <td>${esc(fmtDate(fo.date))}</td>
                          <td>${esc(desc)}</td>
                          <td>${esc(fo.note || "-")}</td>
                          <td class="jw-maroon-num">${fo.totalQty} Pcs</td>
                          <td style="text-align:right;">
                            <button type="button" class="btn-sm delete jw-fo-del" data-id="${esc(fo.id)}">Del</button>
                          </td>
                        </tr>
                      `;
                    })
                    .join("")
                : `<tr><td colspan="5" class="empty-state">Koi Final Out entry nahi hai.</td></tr>`
            }
          </tbody>
        </table>
      </div>
    `
  );
}

/* ================================
   SCREEN 5: BILLS & HISAB
   ================================ */
function renderBillsMenu(snap) {
  const b = snap.billsSummary;
  const opts = [
    { view: "bills-new", label: "1. New Bill Entry", val: "Create Bill" },
    { view: "bills-list", mode: "pending", label: "2. Pending Bills", val: `${b.pendingCount} Bills` },
    { view: "bills-list", mode: "paid", label: "3. Paid Bills", val: `${b.paidCount} Bills` }
  ];

  return shellHtml(
    "Job Work Bills & Hisab",
    "← [Esc] Gateway",
    "[↑ ↓] + [Enter]",
    `
      <div class="jw-kpi-grid jw-kpi-3" style="margin-bottom:14px;border:1px solid var(--border-strong);border-radius:8px;overflow:hidden;">
        <div class="jw-kpi-cell"><small>Kul Bill Amount</small><strong>&#8377; ${b.totalAmt.toFixed(2)}</strong></div>
        <div class="jw-kpi-cell"><small>Kul Paid</small><strong>&#8377; ${b.totalPaid.toFixed(2)}</strong></div>
        <div class="jw-kpi-cell"><small>Dena Baki</small><strong>&#8377; ${b.pendingAmt.toFixed(2)}</strong></div>
      </div>

      <div class="jw-menu-shell">
        <div class="jw-menu-head"><span>Bills &amp; Hisab Menu</span></div>
        ${opts
          .map(
            (o, i) => `
          <button type="button" class="jw-menu-item ${i === state.menuIdx ? "active" : ""}" data-idx="${i}" data-go="${o.view}" data-bmode="${o.mode || ""}">
            <span>${o.label}</span>
            <span class="jw-menu-val">${esc(o.val)}</span>
          </button>
        `
          )
          .join("")}
      </div>
    `
  );
}

function renderBillsNew(snap) {
  return shellHtml(
    "New Job Work Bill",
    "← [Esc] Bills Menu",
    "Job Worker chunein aur Bill save karein",
    `
      <div class="jw-split">
        <div class="jw-pane-l">
          <form id="jwBillForm" class="master-form">
            <div class="jw-frow"><label>Date :</label><input type="date" id="jwBillDate" class="jw-inp" value="${getTodayIso()}" required /></div>
            <div class="jw-frow">
              <label>Job Worker * :</label>
              <select id="jwBillWorker" class="jw-inp" required>
                ${
                  snap.workers.length
                    ? snap.workers
                        .map(
                          (w) =>
                            `<option value="${esc(w.id)}" data-name="${esc(w.name)}" data-grp="${esc(w.group)}">${esc(w.name)} (${esc(getGroupLabel(w.group, snap.groups))})</option>`
                        )
                        .join("")
                    : `<option value="">-- Pehle Create Job Worker se worker add karein --</option>`
                }
              </select>
            </div>
            <div class="jw-frow"><label>Bill No :</label><input type="text" id="jwBillNo" class="jw-inp" placeholder="e.g., 101" /></div>
            <div class="jw-frow"><label>Saree Pcs :</label><input type="number" id="jwBillPcs" class="jw-inp" min="0" placeholder="0" /></div>
            <div class="jw-frow"><label>Total Bill (&#8377;) * :</label><input type="number" id="jwBillAmt" class="jw-inp" min="1" step="0.01" placeholder="0.00" required /></div>
            <div class="jw-frow"><label>Paid Now (&#8377;) :</label><input type="number" id="jwBillPaid" class="jw-inp" min="0" step="0.01" value="0" /></div>
            <div class="jw-frow"><label>Note :</label><input type="text" id="jwBillNote" class="jw-inp" placeholder="Detail..." /></div>
            <div style="text-align:right;margin-top:8px;">
              <button type="submit" class="btn-primary" style="flex:none;">Save Bill</button>
            </div>
          </form>
        </div>
        <div class="jw-pane-r">
          <div class="panel-card">
            <h3 class="panel-card-title">Tip</h3>
            <p class="workspace-desc" style="margin-bottom:0;">
              Agar aap <strong>Paid Now</strong> me poora Total Bill amount daal denge, toh yeh seedha <strong>Paid Bills</strong> me save hoga; warna <strong>Pending Bills</strong> me rahega jahan se aap baad me hisab/payment kar sakte hain.
            </p>
          </div>
        </div>
      </div>
    `
  );
}

function renderBillsList() {
  const isPend = state.billsMode === "pending";
  const bills = getJwBillsList().filter((b) => {
    const baki = Number(b.billAmt || 0) - Number(b.paidAmt || 0);
    return isPend ? baki > 0.01 : baki <= 0.01;
  });

  return shellHtml(
    isPend ? "Pending Bills" : "Paid Bills",
    "← [Esc] Bills Menu",
    "Row pe click karke Payment / Receipt kholein",
    `
      <div class="table-wrap">
        <table class="data-table jw-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Bill No</th>
              <th>Job Worker</th>
              <th class="jw-num">Pcs</th>
              <th class="jw-num">Total (&#8377;)</th>
              <th class="jw-num">Paid (&#8377;)</th>
              <th class="jw-num">Baki (&#8377;)</th>
              <th style="text-align:right;">Open</th>
            </tr>
          </thead>
          <tbody>
            ${
              bills.length
                ? bills
                    .map((b) => {
                      const baki = Math.max(0, Number(b.billAmt) - Number(b.paidAmt));
                      return `
                        <tr class="jw-row" data-billid="${esc(b.id)}">
                          <td>${esc(fmtDate(b.date))}</td>
                          <td><strong>${esc(b.billNo || "-")}</strong></td>
                          <td><strong>${esc(b.workerName)}</strong></td>
                          <td class="jw-num">${Number(b.pcs || 0)}</td>
                          <td class="jw-num">&#8377; ${Number(b.billAmt).toFixed(2)}</td>
                          <td class="jw-num">&#8377; ${Number(b.paidAmt).toFixed(2)}</td>
                          <td class="jw-maroon-num">&#8377; ${baki.toFixed(2)}</td>
                          <td style="text-align:right;">Open &rarr;</td>
                        </tr>
                      `;
                    })
                    .join("")
                : `<tr><td colspan="8" class="empty-state">Koi ${isPend ? "Pending" : "Paid"} bill nahi hai.</td></tr>`
            }
          </tbody>
        </table>
      </div>
    `
  );
}

function renderBillDetail() {
  const bill = getJwBillsList().find((b) => b.id === state.activeBillId);
  if (!bill) return renderBillsList();
  const baki = Math.max(0, Number(bill.billAmt || 0) - Number(bill.paidAmt || 0));
  const pays = getJwPaymentsList().filter((p) => p.billId === bill.id);

  return shellHtml(
    `Bill #${bill.billNo || "-"} — ${bill.workerName}`,
    "← [Esc] Bills List",
    `Baki: ₹ ${baki.toFixed(2)}`,
    `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:14px;">
        <div>
          <strong>Total:</strong> &#8377; ${Number(bill.billAmt).toFixed(2)} &bull;
          <strong>Paid:</strong> &#8377; ${Number(bill.paidAmt).toFixed(2)} &bull;
          <strong style="color:var(--maroon)">Baki: &#8377; ${baki.toFixed(2)}</strong>
        </div>
        <div style="display:flex;gap:8px;">
          <button type="button" id="jwBillPrintBtn" class="btn-secondary" style="height:36px;">Print Receipt</button>
          <button type="button" id="jwBillDelBtn" class="btn-sm delete" style="height:36px;">Delete Bill</button>
        </div>
      </div>

      ${
        baki > 0.01
          ? `
        <div class="jw-card-box" style="max-width:460px;">
          <h3 class="panel-card-title">Add Payment (Baki: &#8377; ${baki.toFixed(2)})</h3>
          <form id="jwBillPayForm" class="master-form">
            <div class="jw-frow"><label>Date :</label><input type="date" id="jwPayDate" class="jw-inp" value="${getTodayIso()}" required /></div>
            <div class="jw-frow"><label>Amount (&#8377;) :</label><input type="number" id="jwPayAmt" class="jw-inp" min="1" max="${baki}" step="0.01" value="${baki}" required /></div>
            <div class="jw-frow">
              <label>Mode :</label>
              <select id="jwPayMode" class="jw-inp">
                <option value="Cash">Cash</option>
                <option value="UPI / Online">UPI / Online</option>
                <option value="Bank Transfer">Bank Transfer</option>
              </select>
            </div>
            <div class="jw-frow"><label>Note :</label><input type="text" id="jwPayNote" class="jw-inp" value="Payment for Bill ${esc(bill.billNo || "")}" /></div>
            <button type="submit" class="btn-primary">Save Payment</button>
          </form>
        </div>
      `
          : ""
      }

      <div class="table-wrap">
        <table class="data-table jw-table">
          <thead>
            <tr>
              <th>Payment Date</th>
              <th>Mode &amp; Note</th>
              <th class="jw-num">Paid (&#8377;)</th>
              <th style="text-align:right;">Action</th>
            </tr>
          </thead>
          <tbody>
            ${
              pays.length
                ? pays
                    .map(
                      (p) => `
                  <tr>
                    <td>${esc(fmtDate(p.date))}</td>
                    <td>${esc(p.mode || "Cash")} &bull; ${esc(p.note || "-")}</td>
                    <td class="jw-maroon-num">&#8377; ${Number(p.amount).toFixed(2)}</td>
                    <td style="text-align:right;">
                      <button type="button" class="btn-sm delete jw-pay-del" data-pid="${esc(p.id)}">Del</button>
                    </td>
                  </tr>
                `
                    )
                    .join("")
                : `<tr><td colspan="4" class="empty-state">Abhi koi payment entry nahi hai.</td></tr>`
            }
          </tbody>
        </table>
      </div>
    `
  );
}

/* ================================
   RIGHT-SIDE SMART PICKER
   ================================ */
function setupSplitPicker(config) {
  const {
    batches,
    makerInputId,
    stageInputId,
    qtyInputId,
    firmInputId,
    sideTitleId,
    sideCountId,
    sideListId,
    getRightMode,
    setRightMode,
    getSideIdx,
    setSideIdx,
    setSelectedBatch,
    onFirmPicked
  } = config;

  const makerInput = document.getElementById(makerInputId);
  const stageInput = document.getElementById(stageInputId);
  const qtyInput = document.getElementById(qtyInputId);
  const firmInput = firmInputId ? document.getElementById(firmInputId) : null;
  const sideTitle = document.getElementById(sideTitleId);
  const sideCount = document.getElementById(sideCountId);
  const sideList = document.getElementById(sideListId);

  if (!makerInput || !sideList) return;

  let activeOptions = [];
  const uniqueMakers = Array.from(new Set(batches.map((b) => b.maker)));

  function renderSide() {
    const mode = getRightMode();
    if (mode === "firm" && firmInput) {
      const q = firmInput.value.trim().toLowerCase();
      const firms = getFirmsList();
      activeOptions = firms.filter(
        (f) => !q || String(f.firmName || "").toLowerCase().includes(q)
      );
      sideTitle.textContent = "Select Your Firm";
      sideCount.textContent = activeOptions.length;

      if (!activeOptions.length) {
        sideList.innerHTML = `<div class="empty-state" style="padding:18px;">Masters &rarr; My Firm me firm add karein.</div>`;
        return;
      }

      if (getSideIdx() >= activeOptions.length) setSideIdx(0);
      sideList.innerHTML = activeOptions
        .map(
          (f, i) => `
          <button type="button" class="jw-side-opt ${i === getSideIdx() ? "active" : ""}" data-sidx="${i}">
            <span><strong>${esc(f.firmName)}</strong></span>
            <small>${esc(f.code || "")}</small>
          </button>
        `
        )
        .join("");
    } else if (mode === "stage") {
      const chosenMaker = makerInput.value.trim().toLowerCase();
      activeOptions = batches.filter(
        (b) => b.maker.toLowerCase() === chosenMaker
      );
      sideTitle.textContent = `2. Select Stage Batch (${makerInput.value.trim()})`;
      sideCount.textContent = activeOptions.length;

      if (!activeOptions.length) {
        sideList.innerHTML = `<div class="empty-state" style="padding:18px;">Is Karigar ka koi available batch nahi hai.</div>`;
        return;
      }

      if (getSideIdx() >= activeOptions.length) setSideIdx(0);
      sideList.innerHTML = activeOptions
        .map(
          (b, i) => `
          <button type="button" class="jw-side-opt ${i === getSideIdx() ? "active" : ""}" data-sidx="${i}">
            <div>
              <strong>${esc(b.lotNo)} &bull; ${esc(b.design)}</strong>
              <div class="jw-trail">${esc(formatTrail(b.doneStages))}</div>
            </div>
            <span><strong>${b.pcs} Pcs</strong></span>
          </button>
        `
        )
        .join("");
    } else {
      const q = makerInput.value.trim().toLowerCase();
      activeOptions = uniqueMakers
        .filter((m) => !q || m.toLowerCase().includes(q))
        .map((m) => {
          const pcs = batches
            .filter((b) => b.maker === m)
            .reduce((s, b) => s + b.pcs, 0);
          return { maker: m, pcs };
        });

      sideTitle.textContent = "1. Select Maker / Karigar";
      sideCount.textContent = activeOptions.length;

      if (!activeOptions.length) {
        sideList.innerHTML = `<div class="empty-state" style="padding:18px;">Koi available stock batch nahi hai. Pehle Stock IN me entry karein.</div>`;
        return;
      }

      if (getSideIdx() >= activeOptions.length) setSideIdx(0);
      sideList.innerHTML = activeOptions
        .map(
          (mObj, i) => `
          <button type="button" class="jw-side-opt ${i === getSideIdx() ? "active" : ""}" data-sidx="${i}">
            <span><strong>${esc(mObj.maker)}</strong></span>
            <span><strong>${mObj.pcs} Pcs</strong></span>
          </button>
        `
        )
        .join("");
    }

    sideList.querySelectorAll(".jw-side-opt").forEach((btn) => {
      btn.addEventListener("mousedown", (e) => {
        e.preventDefault();
        pickOption(Number(btn.dataset.sidx));
      });
    });
  }

  function pickOption(idx) {
    const opt = activeOptions[idx];
    if (!opt) return;
    const mode = getRightMode();

    if (mode === "firm" && firmInput) {
      firmInput.value = opt.firmName;
      if (onFirmPicked) onFirmPicked(opt);
      setRightMode("maker");
      setSideIdx(0);
      makerInput.focus();
      renderSide();
    } else if (mode === "maker") {
      makerInput.value = opt.maker;
      setRightMode("stage");
      setSideIdx(0);
      renderSide();
    } else if (mode === "stage") {
      setSelectedBatch(opt);
      stageInput.value = `${opt.lotNo} • ${opt.design} (${opt.pcs} Pcs)`;
      qtyInput.value = opt.pcs;
      qtyInput.max = opt.pcs;
      qtyInput.focus();
      qtyInput.select();
    }
  }

  function handleNavKeys(e) {
    if (!activeOptions.length) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSideIdx((getSideIdx() + 1) % activeOptions.length);
      renderSide();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSideIdx((getSideIdx() - 1 + activeOptions.length) % activeOptions.length);
      renderSide();
    } else if (e.key === "Enter") {
      e.preventDefault();
      pickOption(getSideIdx());
    }
  }

  if (firmInput) {
    firmInput.addEventListener("focus", () => {
      setRightMode("firm");
      setSideIdx(0);
      renderSide();
    });
    firmInput.addEventListener("input", renderSide);
    firmInput.addEventListener("keydown", handleNavKeys);
  }

  makerInput.addEventListener("focus", () => {
    setRightMode("maker");
    setSideIdx(0);
    renderSide();
  });
  makerInput.addEventListener("input", () => {
    setRightMode("maker");
    setSideIdx(0);
    renderSide();
  });
  makerInput.addEventListener("keydown", handleNavKeys);

  stageInput.addEventListener("focus", () => {
    if (makerInput.value.trim()) {
      setRightMode("stage");
      setSideIdx(0);
      renderSide();
    }
  });
  stageInput.addEventListener("keydown", handleNavKeys);

  renderSide();
}

/* ================================
   BIND VIEW EVENTS & KEYBOARD
   ================================ */
function bindViewEvents(snap) {
  const root = document.getElementById("jwHubRoot");
  if (!root) return;

  document.getElementById("jwBackBtn")?.addEventListener("click", handleEscBack);

  root.querySelectorAll(".jw-menu-item").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.menuIdx = Number(btn.dataset.idx || 0);

      if (btn.dataset.go) {
        if (btn.dataset.bmode) state.billsMode = btn.dataset.bmode;
        if (btn.dataset.go === "worker-setup") {
          state.editWorkerId = null;
          state.setupSearchQ = "";
        }
        goView(btn.dataset.go);
      } else if (btn.dataset.group) {
        state.groupKey = btn.dataset.group;
        goView("jw-workers");
      } else if (btn.dataset.wopt) {
        if (btn.dataset.wopt === "out" || btn.dataset.wopt === "in") {
          state.vchDir = btn.dataset.wopt;
          state.vchBatch = [];
          state.vchSelectedBatch = null;
          state.vchAcceptOpen = false;
          state.vchMeta = {
            date: getTodayIso(),
            firmId: "",
            firmName: "",
            jwNo: "",
            transport: "",
            lrNo: "",
            designNote: ""
          };
          goView("jw-voucher");
        } else {
          goView("jw-worker-hist");
        }
      }
    });
  });

  // Create / Alter Job Worker & Group Setup Events
  if (state.view === "worker-setup") {
    root.querySelectorAll(".jw-setup-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.setupTab = btn.dataset.stab;
        state.editWorkerId = null;
        state.setupSearchQ = "";
        renderCurrentView();
      });
    });

    document.getElementById("jwWorkerForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const payload = {
        name: document.getElementById("jwWName").value.trim(),
        group: document.getElementById("jwWGroup").value,
        mobile: document.getElementById("jwWMobile").value.trim(),
        address: document.getElementById("jwWAddress").value.trim()
      };
      if (!payload.name || !payload.mobile) return;

      const res = saveJwWorker(payload, state.editWorkerId);
      if (!res.success) {
        alert(res.message);
        document.getElementById("jwWMobile").focus();
        return;
      }

      state.editWorkerId = null;
      showToast(
        res.mode === "updated"
          ? "Job Worker updated!"
          : `Job Worker saved (${res.code})`
      );
      renderCurrentView();
    });

    document
      .getElementById("jwCancelWEditBtn")
      ?.addEventListener("click", () => {
        state.editWorkerId = null;
        renderCurrentView();
      });

    document
      .getElementById("jwSetupSearch")
      ?.addEventListener("input", (e) => {
        state.setupSearchQ = e.target.value;
        renderCurrentView();
        const el = document.getElementById("jwSetupSearch");
        if (el) {
          el.focus();
          el.setSelectionRange(el.value.length, el.value.length);
        }
      });

    root.querySelectorAll(".jw-w-edit").forEach((btn) => {
      btn.addEventListener("click", () => {
        const w = getJwWorkersList().find((x) => x.id === btn.dataset.id);
        if (!w) return;
        state.editWorkerId = w.id;
        renderCurrentView(w);
      });
    });

    root.querySelectorAll(".jw-w-del").forEach((btn) => {
      btn.addEventListener("click", () => {
        deleteJwWorker(btn.dataset.id);
        if (state.editWorkerId === btn.dataset.id) state.editWorkerId = null;
        showToast("Job Worker deleted.");
        renderCurrentView();
      });
    });

    document
      .getElementById("jwAddGroupForm")
      ?.addEventListener("submit", (e) => {
        e.preventDefault();
        const label = document.getElementById("jwNewGroupName").value.trim();
        const outstation = document.getElementById("jwNewGroupOutst").checked;
        if (!label) return;
        saveJobWorkGroup({ label, outstation });
        showToast(`Work Group "${label}" saved!`);
        renderCurrentView();
      });

    root.querySelectorAll(".jw-g-del").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (getJobWorkGroups().length <= 1) {
          showToast("Kam se kam 1 Work Group hona zaroori hai!", true);
          return;
        }
        deleteJobWorkGroup(btn.dataset.gkey);
        showToast("Work Group deleted.");
        renderCurrentView();
      });
    });
  }

  // Workers List Search & Click
  if (state.view === "jw-workers") {
    const search = document.getElementById("jwWorkerSearch");
    search?.addEventListener("input", (e) => {
      state.searchQ = e.target.value;
      renderCurrentView();
      const sEl = document.getElementById("jwWorkerSearch");
      if (sEl) {
        sEl.focus();
        sEl.setSelectionRange(sEl.value.length, sEl.value.length);
      }
    });

    root.querySelectorAll("tr.jw-row[data-wid]").forEach((tr) => {
      tr.addEventListener("click", () => {
        state.workerId = tr.dataset.wid;
        goView("jw-worker-menu");
      });
    });
  }

  // JobWork Voucher (OUT / IN)
  if (state.view === "jw-voucher") {
    const w = snap.workers.find((x) => x.id === state.workerId);
    const batches =
      state.vchDir === "out"
        ? snap.godamBatches.filter((b) => b.bucket === "unfinished" && b.pcs > 0)
        : w?.pendingItems || [];

    setupSplitPicker({
      batches,
      makerInputId: "jwVchMaker",
      stageInputId: "jwVchStage",
      qtyInputId: "jwVchQty",
      firmInputId: "jwVchFirm",
      sideTitleId: "jwSideTitle",
      sideCountId: "jwSideCount",
      sideListId: "jwSideList",
      getRightMode: () => state.vchRightMode,
      setRightMode: (m) => (state.vchRightMode = m),
      getSideIdx: () => state.vchSideIdx,
      setSideIdx: (i) => (state.vchSideIdx = i),
      setSelectedBatch: (b) => (state.vchSelectedBatch = b),
      onFirmPicked: (f) => {
        state.vchMeta.firmId = f.id;
        state.vchMeta.firmName = f.firmName;
      }
    });

    const syncMeta = () => {
      state.vchMeta.date = document.getElementById("jwVchDate")?.value || getTodayIso();
      state.vchMeta.jwNo = document.getElementById("jwVchNo")?.value || "";
      state.vchMeta.transport = document.getElementById("jwVchTrans")?.value || "";
      state.vchMeta.lrNo = document.getElementById("jwVchLr")?.value || "";
      state.vchMeta.designNote = document.getElementById("jwVchNote")?.value || "";
    };

    const addVchItem = () => {
      syncMeta();
      const b = state.vchSelectedBatch;
      const qty = Number(document.getElementById("jwVchQty")?.value || 0);
      if (!b) {
        showToast("Pehle right side se Stage Batch chunein!", true);
        return;
      }
      if (!qty || qty <= 0 || qty > b.pcs) {
        showToast(`Qty 1 se ${b.pcs} ke beech honi chahiye!`, true);
        return;
      }

      const dest =
        state.vchDir === "in"
          ? document.getElementById("jwVchDest")?.value || "unfinished"
          : "unfinished";

      state.vchBatch.push({
        lotNo: b.lotNo,
        design: b.design,
        maker: b.maker,
        prevStages: [...(b.doneStages || [])],
        qty,
        dest
      });
      state.vchSelectedBatch = null;
      renderCurrentView();
      setTimeout(() => document.getElementById("jwVchMaker")?.focus(), 20);
    };

    document.getElementById("jwAddBatchBtn")?.addEventListener("click", addVchItem);
    document.getElementById("jwVchQty")?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        addVchItem();
      }
    });

    root.querySelectorAll(".jw-rem-batch").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.vchBatch.splice(Number(btn.dataset.idx), 1);
        renderCurrentView();
      });
    });

    document.getElementById("jwAskAcceptBtn")?.addEventListener("click", () => {
      syncMeta();
      state.vchAcceptOpen = true;
      const bar = document.getElementById("jwVchAcceptBar");
      if (bar) bar.style.display = "flex";
    });

    document.getElementById("jwCommitNoBtn")?.addEventListener("click", () => {
      state.vchAcceptOpen = false;
      const bar = document.getElementById("jwVchAcceptBar");
      if (bar) bar.style.display = "none";
    });

    const commitVoucher = (printMode = "") => {
      syncMeta();
      if (!state.vchBatch.length) return;

      const voucherPayload = {
        dir: state.vchDir,
        date: state.vchMeta.date,
        workerId: w.id,
        workerName: w.name,
        workGroup: w.group,
        stageLabel: getGroupLabel(w.group, snap.groups),
        firmId: state.vchMeta.firmId,
        firmName: state.vchMeta.firmName,
        jwNo: state.vchMeta.jwNo,
        transport: state.vchMeta.transport,
        lrNo: state.vchMeta.lrNo,
        designNote: state.vchMeta.designNote,
        items: [...state.vchBatch]
      };

      saveJobWorkVoucher(voucherPayload);

      if (state.vchDir === "in") {
        const finQty = voucherPayload.items
          .filter((i) => i.dest === "finished")
          .reduce((s, i) => s + Number(i.qty || 0), 0);
        if (finQty > 0) addFinishedStock(finQty);
      }

      state.vchBatch = [];
      state.vchAcceptOpen = false;
      showToast(`Job Work ${state.vchDir.toUpperCase()} Voucher saved!`);

      if (printMode) {
        printJobWorkVoucher(voucherPayload, printMode);
      }
      renderCurrentView();
    };

    document
      .getElementById("jwCommitYesBtn")
      ?.addEventListener("click", () => commitVoucher(""));
    document
      .getElementById("jwCommitPrintBtn")
      ?.addEventListener("click", () => commitVoucher("challan"));
    document
      .getElementById("jwCommitBothBtn")
      ?.addEventListener("click", () => commitVoucher("both"));
  }

  // Worker Register Passbook Events
  if (state.view === "jw-worker-hist") {
    const w = snap.workers.find((x) => x.id === state.workerId);
    document
      .getElementById("jwPrintStmtBtn")
      ?.addEventListener("click", () => printWorkerStatement(w));

    document.getElementById("jwHistFrom")?.addEventListener("change", (e) => {
      state.regDateFrom = e.target.value;
      renderCurrentView();
    });
    document.getElementById("jwHistTo")?.addEventListener("change", (e) => {
      state.regDateTo = e.target.value;
      renderCurrentView();
    });
    document
      .getElementById("jwHistClearDates")
      ?.addEventListener("click", () => {
        state.regDateFrom = "";
        state.regDateTo = "";
        renderCurrentView();
      });

    root.querySelectorAll(".jw-hist-print").forEach((btn) => {
      btn.addEventListener("click", () => {
        const v = getJobWorkList().find((x) => x.id === btn.dataset.vid);
        if (v) printJobWorkVoucher(v, btn.dataset.mode || "challan");
      });
    });

    root.querySelectorAll(".jw-hist-del").forEach((btn) => {
      btn.addEventListener("click", () => {
        const v = getJobWorkList().find((x) => x.id === btn.dataset.vid);
        if (v && v.dir === "in") {
          const finQty = (v.items || [])
            .filter((i) => i.dest === "finished")
            .reduce((s, i) => s + Number(i.qty || 0), 0);
          if (finQty > 0) adjustFinishedStock(-finQty);
        }
        deleteRecord(STORAGE_KEYS.JOB_WORK, btn.dataset.vid);
        showToast("Entry deleted.");
        renderCurrentView();
      });
    });
  }

  // Owner Report Events
  if (state.view === "owner-workers") {
    document
      .getElementById("jwOwnerWSearch")
      ?.addEventListener("input", (e) => {
        state.searchQ = e.target.value;
        renderCurrentView();
        const el = document.getElementById("jwOwnerWSearch");
        if (el) {
          el.focus();
          el.setSelectionRange(el.value.length, el.value.length);
        }
      });

    root.querySelectorAll("tr.jw-row[data-owid]").forEach((tr) => {
      tr.addEventListener("click", () => {
        state.ownerWorkerId = tr.dataset.owid;
        goView("owner-worker-detail");
      });
    });
  }

  if (state.view === "owner-godam") {
    document
      .getElementById("jwOwnerGSearch")
      ?.addEventListener("input", (e) => {
        state.searchQ = e.target.value;
        renderCurrentView();
        const el = document.getElementById("jwOwnerGSearch");
        if (el) {
          el.focus();
          el.setSelectionRange(el.value.length, el.value.length);
        }
      });
  }

  // Final Out Entry Events
  if (state.view === "final-out") {
    const wipBatches = snap.godamBatches.filter(
      (b) => b.bucket === "unfinished" && b.pcs > 0
    );

    setupSplitPicker({
      batches: wipBatches,
      makerInputId: "jwFoMaker",
      stageInputId: "jwFoStage",
      qtyInputId: "jwFoQty",
      sideTitleId: "jwFoSideTitle",
      sideCountId: "jwFoSideCount",
      sideListId: "jwFoSideList",
      getRightMode: () => state.foRightMode,
      setRightMode: (m) => (state.foRightMode = m),
      getSideIdx: () => state.foSideIdx,
      setSideIdx: (i) => (state.foSideIdx = i),
      setSelectedBatch: (b) => (state.foSelectedBatch = b)
    });

    const addFo = () => {
      const b = state.foSelectedBatch;
      const qty = Number(document.getElementById("jwFoQty")?.value || 0);
      if (!b || !qty || qty <= 0 || qty > b.pcs) {
        showToast("Valid Stage Batch aur Qty chunein!", true);
        return;
      }
      state.foBatch.push({
        lotNo: b.lotNo,
        design: b.design,
        maker: b.maker,
        prevStages: [...(b.doneStages || [])],
        qty
      });
      state.foSelectedBatch = null;
      renderCurrentView();
      setTimeout(() => document.getElementById("jwFoMaker")?.focus(), 20);
    };

    document.getElementById("jwFoAddBtn")?.addEventListener("click", addFo);
    document.getElementById("jwFoQty")?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        addFo();
      }
    });

    root.querySelectorAll(".jw-fo-rem").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.foBatch.splice(Number(btn.dataset.idx), 1);
        renderCurrentView();
      });
    });

    document.getElementById("jwFoSaveBtn")?.addEventListener("click", () => {
      const totalQty = state.foBatch.reduce((s, x) => s + Number(x.qty || 0), 0);
      saveFinalOutVoucher({
        date: document.getElementById("jwFoDate")?.value || getTodayIso(),
        note: document.getElementById("jwFoNote")?.value.trim() || "Godam Finished",
        totalQty,
        items: [...state.foBatch]
      });
      state.foBatch = [];
      showToast(`${totalQty} Pcs Finished Stock me transfer ho gaya!`);
      renderCurrentView();
    });
  }

  // Final Out Register
  if (state.view === "final-out-reg") {
    document.getElementById("jwFoFrom")?.addEventListener("change", (e) => {
      state.foDateFrom = e.target.value;
      renderCurrentView();
    });
    document.getElementById("jwFoTo")?.addEventListener("change", (e) => {
      state.foDateTo = e.target.value;
      renderCurrentView();
    });
    document
      .getElementById("jwFoClearDates")
      ?.addEventListener("click", () => {
        state.foDateFrom = "";
        state.foDateTo = "";
        renderCurrentView();
      });
    root.querySelectorAll(".jw-fo-del").forEach((btn) => {
      btn.addEventListener("click", () => {
        deleteFinalOutVoucher(btn.dataset.id);
        showToast("Final Out entry deleted.");
        renderCurrentView();
      });
    });
  }

  // Bills & Hisab Events
  if (state.view === "bills-new") {
    document.getElementById("jwBillForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const sel = document.getElementById("jwBillWorker");
      const opt = sel.options[sel.selectedIndex];
      const workerId = sel.value;
      if (!workerId) {
        showToast("Pehle Create Job Worker se worker add karein!", true);
        return;
      }

      saveJwBill({
        date: document.getElementById("jwBillDate").value,
        workerId,
        workerName: opt.dataset.name,
        workType: opt.dataset.grp,
        billNo: document.getElementById("jwBillNo").value.trim(),
        pcs: Number(document.getElementById("jwBillPcs").value || 0),
        billAmt: Number(document.getElementById("jwBillAmt").value || 0),
        paidAmt: Number(document.getElementById("jwBillPaid").value || 0),
        note: document.getElementById("jwBillNote").value.trim()
      });

      showToast("Bill saved successfully!");
      goView("bills-menu");
    });
  }

  if (state.view === "bills-list") {
    root.querySelectorAll("tr.jw-row[data-billid]").forEach((tr) => {
      tr.addEventListener("click", () => {
        state.activeBillId = tr.dataset.billid;
        goView("bill-detail");
      });
    });
  }

  if (state.view === "bill-detail") {
    const bill = getJwBillsList().find((b) => b.id === state.activeBillId);
    document
      .getElementById("jwBillPrintBtn")
      ?.addEventListener("click", () => printBillReceipt(bill));

    document.getElementById("jwBillDelBtn")?.addEventListener("click", () => {
      deleteRecord(STORAGE_KEYS.JW_BILLS, state.activeBillId);
      showToast("Bill deleted.");
      goView("bills-list");
    });

    document.getElementById("jwBillPayForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      saveJwPayment({
        billId: state.activeBillId,
        date: document.getElementById("jwPayDate").value,
        amount: Number(document.getElementById("jwPayAmt").value || 0),
        mode: document.getElementById("jwPayMode").value,
        note: document.getElementById("jwPayNote").value.trim()
      });
      showToast("Payment saved!");
      renderCurrentView();
    });

    root.querySelectorAll(".jw-pay-del").forEach((btn) => {
      btn.addEventListener("click", () => {
        deleteJwPayment(btn.dataset.pid, state.activeBillId);
        showToast("Payment removed.");
        renderCurrentView();
      });
    });
  }
}

/* ================================
   KEYBOARD NAVIGATION
   ================================ */
function bindGlobalKeyboard() {
  if (window._jwKeyHandler) {
    document.removeEventListener("keydown", window._jwKeyHandler);
  }

  window._jwKeyHandler = (e) => {
    const hub = document.getElementById("jwHubRoot");
    if (!hub) return;

    const printArea = document.getElementById("print-area");
    if (e.key === "Escape") {
      if (printArea && printArea.classList.contains("show")) {
        e.preventDefault();
        handleEscBack();
        return;
      }
      if (state.view !== "gateway") {
        e.preventDefault();
        handleEscBack();
      }
      return;
    }

    if (printArea && printArea.classList.contains("show")) return;

    const tag = (e.target.tagName || "").toUpperCase();
    const isTyping = tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA";
    if (isTyping) return;

    const menuItems = hub.querySelectorAll(".jw-menu-item");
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
      } else if (state.view === "gateway") {
        const keyBtn = hub.querySelector(
          `.jw-menu-item[data-key="${e.key.toLowerCase()}"]`
        );
        if (keyBtn) {
          e.preventDefault();
          keyBtn.click();
        }
      }
      return;
    }

    const rows = hub.querySelectorAll("tbody tr.jw-row");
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

  document.addEventListener("keydown", window._jwKeyHandler);
}

/* ================================
   RENDER ROUTER & EXPORT
   ================================ */
function renderCurrentView(prefillWorker = null) {
  const appContent = document.getElementById("app-content");
  if (!appContent) return;

  const snap = buildJobWorkSnapshot();
  let html = "";

  switch (state.view) {
    case "gateway":
      html = renderGateway(snap);
      break;
    case "worker-setup":
      html = renderWorkerSetup(snap, prefillWorker);
      break;
    case "jw-groups":
      html = renderJwGroups(snap);
      break;
    case "jw-workers":
      html = renderJwWorkers(snap);
      break;
    case "jw-worker-menu":
      html = renderJwWorkerMenu(snap);
      break;
    case "jw-voucher":
      html = renderJwVoucher(snap);
      break;
    case "jw-worker-hist":
      html = renderJwWorkerHist(snap);
      break;
    case "owner-menu":
      html = renderOwnerMenu(snap);
      break;
    case "owner-workers":
      html = renderOwnerWorkers(snap);
      break;
    case "owner-worker-detail":
      html = renderOwnerWorkerDetail(snap);
      break;
    case "owner-godam":
      html = renderOwnerGodam(snap);
      break;
    case "final-out-menu":
      html = renderFinalOutMenu();
      break;
    case "final-out":
      html = renderFinalOutEntry();
      break;
    case "final-out-reg":
      html = renderFinalOutReg();
      break;
    case "bills-menu":
      html = renderBillsMenu(snap);
      break;
    case "bills-new":
      html = renderBillsNew(snap);
      break;
    case "bills-list":
      html = renderBillsList();
      break;
    case "bill-detail":
      html = renderBillDetail();
      break;
    default:
      state.view = "gateway";
      html = renderGateway(snap);
  }

  appContent.innerHTML = html;
  bindViewEvents(snap);
  bindGlobalKeyboard();
}

export function renderJobWork() {
  state.view = "gateway";
  state.menuIdx = 0;
  renderCurrentView();
}
