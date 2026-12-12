import {
  STORAGE_KEYS,
  getData,
  getFinishedStock,
  reconcileStock,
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

function getModuleIcon(module) {
  switch (module) {
    case "Masters":
      return `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>`;
    case "Stock IN":
      return `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"></line><polyline points="19 12 12 19 5 12"></polyline></svg>`;
    case "Stock Register":
      return `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 2 7 12 12 22 7 12 2"></polygon><polyline points="2 17 12 22 22 17"></polyline><polyline points="2 12 12 17 22 12"></polyline></svg>`;
    case "Job Work":
      return `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"></path></svg>`;
    case "Barcoding":
      return `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 5v14M8 5v14M12 5v14M17 5v14M21 5v14"/></svg>`;
    case "Orders":
      return `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="21" r="1"></circle><circle cx="20" cy="21" r="1"></circle><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path></svg>`;
    case "Challan":
      return `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="1" y="3" width="15" height="13"></rect><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"></polygon><circle cx="5.5" cy="18.5" r="2.5"></circle><circle cx="18.5" cy="18.5" r="2.5"></circle></svg>`;
    case "Reports":
      return `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="20" x2="18" y2="10"></line><line x1="12" y1="20" x2="12" y2="4"></line><line x1="6" y1="20" x2="6" y2="14"></line></svg>`;
    default:
      return `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle></svg>`;
  }
}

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

  const menuGridHtml = menuItems
    .map((it, i) => {
      const icon = getModuleIcon(it.module);
      return `
        <button
          type="button"
          class="menu-card jw-menu-item ${i === gatewayMenuIdx ? "active" : ""}"
          data-idx="${i}"
          data-module="${esc(it.module)}"
          data-key="${esc(it.key)}"
        >
          <div class="menu-icon-wrap">
            ${icon}
          </div>
          <div class="menu-info">
            <span class="menu-title">${it.label}</span>
            <span class="menu-stat">${esc(it.val)}</span>
          </div>
          <span class="menu-shortcut">[${it.key.toUpperCase()}]</span>
        </button>
      `;
    })
    .join("");

  const recentHtml = recentList.length
    ? recentList
        .map(
          (r) => `
        <div class="tally-recent-item" style="padding: 8px 0;">
          <div>
            <strong style="display:block;color:var(--ink);">${esc(r.label)}</strong>
            <small style="color:var(--muted);">${esc(r.meta)}</small>
          </div>
        </div>
      `
        )
        .join("")
    : `<div class="tally-recent-item" style="color:var(--muted);">Abhi koi recent transaction nahi hai — Stock IN ya Masters se shuru karein.</div>`;

  const html = `
    <div id="dashGatewayRoot" class="dashboard-grid-container">
      <!-- Top Bar: Company & Date -->
      <div style="display:flex;justify-content:space-between;align-items:flex-end;border-bottom:1px solid var(--border);padding-bottom:16px;flex-wrap:wrap;gap:12px;">
        <div>
          <span style="font-size:0.75rem;font-weight:600;letter-spacing:0.1em;color:var(--muted);text-transform:uppercase;">Active Business Workspace</span>
          <h1 style="font-family:var(--font-serif);font-size:2.2rem;color:var(--maroon);margin:0;line-height:1.1;">${esc(firmName)}</h1>
        </div>
        <div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;">
          <span class="register-pill" style="margin:0;">
            <strong>${parties.length}</strong> Parties &bull; <strong>${karigars.length}</strong> Karigars &bull; <strong>${jwWorkers.length}</strong> Workers
          </span>
          <button type="button" id="fixStockBtn" class="btn-secondary" style="flex:none;padding:6px 12px;font-size:0.8rem;">Fix Stock</button>
          <span class="register-pill" style="margin:0;">
            Date: <strong>${esc(fmtDate(todayIso))}</strong>
          </span>
        </div>
      </div>

      <!-- KPI Widgets Row -->
      <div class="kpi-row">
        <div class="kpi-card">
          <div class="kpi-icon-wrap">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/></svg>
          </div>
          <span class="kpi-label">Godam WIP</span>
          <span class="kpi-value">${jwSnap.totals.raw}</span>
          <span class="kpi-sub">Pcs Kaam Baki</span>
        </div>

        <div class="kpi-card">
          <div class="kpi-icon-wrap">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"></path></svg>
          </div>
          <span class="kpi-label">Job Work Pending</span>
          <span class="kpi-value">${jwSnap.totals.pending}</span>
          <span class="kpi-sub">Pcs Workers Ke Pass</span>
        </div>

        <div class="kpi-card">
          <div class="kpi-icon-wrap">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline><line x1="12" y1="22.08" x2="12" y2="12"></line></svg>
          </div>
          <span class="kpi-label">Finished Stock</span>
          <span class="kpi-value">${finishedStock}</span>
          <span class="kpi-sub">Pcs Dispatch Ready</span>
        </div>

        <div class="kpi-card">
          <div class="kpi-icon-wrap">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="21" r="1"></circle><circle cx="20" cy="21" r="1"></circle><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path></svg>
          </div>
          <span class="kpi-label">Pending Orders</span>
          <span class="kpi-value">${pendingOrdersPcs}</span>
          <span class="kpi-sub">${pendingOrdersList.length} Orders Balance</span>
        </div>

        <div class="kpi-card">
          <div class="kpi-icon-wrap">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="1" y="3" width="15" height="13"></rect><polygon points="16 8 20 8 23 11 23 16 16 16 8"></polygon><circle cx="5.5" cy="18.5" r="2.5"></circle><circle cx="18.5" cy="18.5" r="2.5"></circle></svg>
          </div>
          <span class="kpi-label">Aaj Ka Dispatch</span>
          <span class="kpi-value">${todayDispatchedPcs}</span>
          <span class="kpi-sub">Pcs Dispatched Today</span>
        </div>
      </div>

      <!-- Main Section: Grid & Recent Activity -->
      <div class="dashboard-main-content">
        <!-- Left: Modern Menu Grid -->
        <div class="menu-section">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <h2 class="menu-section-title" style="border:none;padding:0;margin:0;">Operations &amp; Modules</h2>
            <div style="display:flex; gap:8px; align-items:center;">
              <span style="font-size:0.75rem;color:var(--muted);"><span class="tally-kbd">&uarr; &darr;</span> Navigate</span>
              <span style="font-size:0.75rem;color:var(--muted);"><span class="tally-kbd">Enter</span> Open</span>
            </div>
          </div>
          <div class="menu-grid">
            ${menuGridHtml}
          </div>
        </div>

        <!-- Right: Recent Activity -->
        <aside class="recent-activity-panel">
          <div class="panel-card">
            <h3 style="font-family:var(--font-serif);font-size:1.3rem;color:var(--maroon);margin-bottom:18px;padding-bottom:10px;border-bottom:1px solid var(--border);">Recent Activity</h3>
            <div class="recent-list">
              ${recentHtml}
            </div>
            <div style="margin-top:auto;padding-top:16px;border-top:1px solid var(--border);font-size:0.78rem;color:var(--muted);line-height:1.4;">
              <strong>Pro Tip:</strong> Use shortcuts <span class="tally-kbd">M</span>, <span class="tally-kbd">S</span>, <span class="tally-kbd">K</span>, <span class="tally-kbd">J</span> to switch modules instantly.
            </div>
          </div>
        </aside>
      </div>

      <!-- Footer Info -->
      <div class="tally-footer-bar" style="margin-top:0;">
        <span><strong>Shortcuts:</strong> Kisi bhi screen par <span class="tally-kbd">Esc</span> ya <span class="tally-kbd">F1</span> dabakar wapas Gateway par aayein.</span>
        <span>Clarity in every detail. Control in every step.</span>
      </div>
    </div>
  `;

  appContent.innerHTML = html;

  const fixBtn = document.getElementById("fixStockBtn");
  if (fixBtn) {
    fixBtn.addEventListener("click", () => {
      const newStock = reconcileStock();
      alert(`Stock corrected to ${newStock} Pcs`);
      loadModule("Dashboard");
    });
  }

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
