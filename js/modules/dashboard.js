import {
  STORAGE_KEYS,
  getData,
  getFinishedStock,
  getStockInList,
  getOrdersList,
  getChallansList,
  getJwWorkersList,
  getFirmsList
} from "../db.js";

import {
  esc,
  getTodayIso,
  fmtDate,
  buildJobWorkSnapshot
} from "./jobworkData.js";

let gatewayMenuIdx = 0;

function getRecentActivityList() {
  const events = [];

  getStockInList()
    .slice(0, 3)
    .forEach((s) => {
      events.push({
        ts: s.createdAt || s.date || "",
        label: `Stock IN (${s.lotNo})`,
        meta: `${s.sourceName} • ${s.qty} Pcs`
      });
    });

  getOrdersList()
    .slice(0, 3)
    .forEach((o) => {
      events.push({
        ts: o.createdAt || "",
        label: `Order (${o.orderId})`,
        meta: `${o.partyName} • ${o.qty} Pcs`
      });
    });

  getChallansList()
    .slice(0, 3)
    .forEach((c) => {
      events.push({
        ts: c.createdAt || c.date || "",
        label: `Challan (${c.challanNo})`,
        meta: `${c.partyName} • ${c.qty} Pcs`
      });
    });

  return events
    .sort((a, b) => String(b.ts).localeCompare(String(a.ts)))
    .slice(0, 3);
}

/**
 * Pure Tally-style Gateway of WEAVORA render karta hai
 */
export function renderDashboard(onNavigate) {
  const appContent = document.getElementById("app-content");
  if (!appContent) return "";

  gatewayMenuIdx = 0;

  const parties = getData(STORAGE_KEYS.PARTIES, []);
  const karigars = getData(STORAGE_KEYS.KARIGERS, []);
  const jwWorkers = getJwWorkersList();
  const firms = getFirmsList();
  const orders = getOrdersList();
  const challans = getChallansList();
  const finishedStock = getFinishedStock();
  const jwSnap = buildJobWorkSnapshot();

  const todayIso = getTodayIso();
  const firmName = firms[0]?.firmName || "WEAVORA Saree House";
  const pendingOrdersList = orders.filter((o) => Number(o.balanceQty || 0) > 0);
  const pendingOrdersPcs = pendingOrdersList.reduce(
    (s, o) => s + Number(o.balanceQty || 0),
    0
  );
  const todayDispatchedPcs = challans
    .filter((c) => c.date === todayIso)
    .reduce((s, c) => s + Number(c.qty || 0), 0);

  const recentList = getRecentActivityList();

  const menuItems = [
    {
      sec: "Masters & Inward",
      key: "m",
      module: "Masters",
      label: `<span class="jw-menu-key">M</span>asters (Party / Karigar / Supplier / Firm)`,
      val: `${parties.length} Parties • ${karigars.length} Karigars`
    },
    {
      key: "s",
      module: "Stock IN",
      label: `<span class="jw-menu-key">S</span>tock IN (Karigar / Direct)`,
      val: `Inward Entry`
    },
    {
      key: "k",
      module: "Stock Register",
      label: `Stoc<span class="jw-menu-key">k</span> Register`,
      val: `${jwSnap.totals.raw + jwSnap.totals.finished} Pcs`
    },
    {
      sec: "Processing & Tagging",
      key: "j",
      module: "Job Work",
      label: `<span class="jw-menu-key">J</span>ob Work Hub`,
      val: `${jwSnap.totals.pending} Pending`
    },
    {
      key: "b",
      module: "Barcoding",
      label: `<span class="jw-menu-key">B</span>arcoding &amp; Labels`,
      val: `WEA Tags`
    },
    {
      sec: "Sales & Dispatch",
      key: "o",
      module: "Orders",
      label: `<span class="jw-menu-key">O</span>rders (Booking)`,
      val: `${pendingOrdersPcs} Pcs Baki`
    },
    {
      key: "c",
      module: "Challan",
      label: `<span class="jw-menu-key">C</span>hallan (Dispatch &amp; Print)`,
      val: `${finishedStock} Ready`
    },
    {
      sec: "Reports & Backup",
      key: "r",
      module: "Reports",
      label: `<span class="jw-menu-key">R</span>eports, Day Book &amp; Backup`,
      val: `Ledger / JSON`
    }
  ];

  const menuRowsHtml = menuItems
    .map((it, i) => {
      const secHtml = it.sec
        ? `<div class="jw-sec-lbl ${i === 0 ? "first" : ""}">${esc(it.sec)}</div>`
        : "";
      return `
        ${secHtml}
        <button
          type="button"
          class="jw-menu-item ${i === gatewayMenuIdx ? "active" : ""}"
          data-idx="${i}"
          data-module="${esc(it.module)}"
          data-key="${esc(it.key)}"
        >
          <span>${it.label}</span>
          <span class="jw-menu-val">${esc(it.val)}</span>
        </button>
      `;
    })
    .join("");

  const recentHtml = recentList.length
    ? recentList
        .map(
          (r) => `
        <div class="tally-recent-item">
          <strong>${esc(r.label)}</strong>
          <span>${esc(r.meta)}</span>
        </div>
      `
        )
        .join("")
    : `<div class="tally-recent-item" style="color:var(--muted);">Abhi koi recent transaction nahi hai — Stock IN ya Masters se shuru karein.</div>`;

  const html = `
    <div id="dashGatewayRoot">
      <div class="tally-gateway-grid">
        <!-- Left Side: Company Info, Live Metrics & Recent Activity -->
        <div class="tally-company-card">
          <div>
            <div class="tally-company-head" style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;">
              <div>
                <small>Active Business Workspace</small>
                <h2>${esc(firmName)}</h2>
              </div>
              <span class="jw-topbar-pill">Date: ${esc(fmtDate(todayIso))}</span>
            </div>

            <div class="tally-stat-list">
              <div class="tally-stat-row">
                <span>Total Parties &amp; Karigars</span>
                <strong>${parties.length} Parties &bull; ${karigars.length} Karigars</strong>
              </div>
              <div class="tally-stat-row">
                <span>Separate Job Workers</span>
                <strong>${jwWorkers.length} Workers</strong>
              </div>
              <div class="tally-stat-row">
                <span>Godam WIP (Kaam Baki)</span>
                <strong>${jwSnap.totals.raw} Pcs</strong>
              </div>
              <div class="tally-stat-row">
                <span>Job Workers Ke Pass (Pending)</span>
                <strong>${jwSnap.totals.pending} Pcs</strong>
              </div>
              <div class="tally-stat-row">
                <span>Finished Stock (Dispatch Ready)</span>
                <strong>${finishedStock} Pcs</strong>
              </div>
              <div class="tally-stat-row">
                <span>Pending Orders Balance</span>
                <strong>${pendingOrdersPcs} Pcs (${pendingOrdersList.length} Orders)</strong>
              </div>
              <div class="tally-stat-row">
                <span>Aaj Ka Dispatch (Today)</span>
                <strong>${todayDispatchedPcs} Pcs</strong>
              </div>
            </div>
          </div>

          <div class="tally-recent-box">
            <div class="tally-recent-title">Recent Activity</div>
            ${recentHtml}
          </div>
        </div>

        <!-- Right Side: Gateway of WEAVORA Menu -->
        <div class="jw-menu-shell" style="margin:0;max-width:100%;">
          <div class="jw-menu-head">
            <span>Gateway of WEAVORA</span>
            <span class="tally-kbd">Tally Mode</span>
          </div>
          ${menuRowsHtml}
          <div class="jw-menu-footer">
            <span><span class="tally-kbd">&uarr; &darr;</span> + <span class="tally-kbd">Enter</span> Open</span>
            <span>Press Key: M, S, K, J, B, O, C, R</span>
          </div>
        </div>
      </div>

      <div class="tally-footer-bar" style="max-width:1220px;margin:16px auto 0;">
        <span><strong>Shortcuts:</strong> Kisi bhi screen par <span class="tally-kbd">Esc</span> ya <span class="tally-kbd">F1</span> dabakar wapas Gateway par aayein.</span>
        <span>Clarity in every detail. Control in every step.</span>
      </div>
    </div>
  `;

  appContent.innerHTML = html;

  // Mouse Click Events
  const buttons = appContent.querySelectorAll(".jw-menu-item");
  buttons.forEach((btn) => {
    btn.addEventListener("click", () => {
      gatewayMenuIdx = Number(btn.dataset.idx || 0);
      if (typeof onNavigate === "function") {
        onNavigate(btn.dataset.module);
      }
    });
  });

  // Gateway Keyboard Navigation
  if (window._dashKeyHandler) {
    document.removeEventListener("keydown", window._dashKeyHandler);
  }

  window._dashKeyHandler = (e) => {
    const root = document.getElementById("dashGatewayRoot");
    if (!root) return;

    const printArea = document.getElementById("print-area");
    if (printArea && printArea.classList.contains("show")) return;

    const tag = (e.target.tagName || "").toUpperCase();
    if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;

    const items = root.querySelectorAll(".jw-menu-item");
    if (!items.length) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      gatewayMenuIdx = (gatewayMenuIdx + 1) % items.length;
      items.forEach((el, idx) =>
        el.classList.toggle("active", idx === gatewayMenuIdx)
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      gatewayMenuIdx = (gatewayMenuIdx - 1 + items.length) % items.length;
      items.forEach((el, idx) =>
        el.classList.toggle("active", idx === gatewayMenuIdx)
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      items[gatewayMenuIdx]?.click();
    } else {
      const key = e.key.toLowerCase();
      const matchBtn = root.querySelector(`.jw-menu-item[data-key="${key}"]`);
      if (matchBtn) {
        e.preventDefault();
        matchBtn.click();
      }
    }
  };

  document.addEventListener("keydown", window._dashKeyHandler);

  return html;
}
