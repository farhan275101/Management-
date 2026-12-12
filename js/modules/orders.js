import {
  STORAGE_KEYS,
  getData,
  getOrdersList,
  generateNextOrderId,
  saveOrderBill,
  getFirmsList,
  getPartiesList
} from "../db.js";

import { esc, fmtDate, getTodayIso } from "./jobworkData.js";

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

function calculateTotals() {
  let totalQty = 0;
  let totalAmt = 0;
  document.querySelectorAll("#ordItemsBody tr").forEach((tr) => {
    const qty = Number(tr.querySelector(".item-qty").value) || 0;
    const rate = Number(tr.querySelector(".item-rate").value) || 0;
    totalQty += qty;
    totalAmt += qty * rate;
  });
  const tq = document.getElementById("totalQtyDisplay");
  const ta = document.getElementById("totalAmtDisplay");
  if (tq) tq.textContent = totalQty;
  if (ta) ta.textContent = totalAmt.toLocaleString('en-IN', { style: 'currency', currency: 'INR' });
}

export function renderOrders() {
  const appContent = document.getElementById("app-content");
  if (!appContent) return "";

  const nextOrderNo = generateNextOrderId();
  const firms = getFirmsList();
  const firm = firms.length > 0 ? firms[0] : { firmName: "Indian Fabrics", gstin: "N/A", address: "Surat, Gujarat" };

  const html = `
    <div id="ordHubRoot" class="jw-hub">
      <div class="jw-topbar">
        <div class="jw-topbar-left">
          <h2 class="jw-topbar-title">Orders — Entry Form</h2>
          <span class="jw-topbar-pill">${esc(firm.firmName)}</span>
        </div>
        <div class="jw-topbar-actions">
          <span class="jw-hint">[Enter] Agla Box · [Esc] Gateway</span>
        </div>
      </div>

      <div class="jw-body-pad">
        <div class="panel-card" style="margin-bottom:18px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;padding-bottom:10px;border-bottom:1px solid var(--border);">
            <h3 class="panel-card-title" style="margin:0;">Create New Order</h3>
            <span class="code-tag">${esc(nextOrderNo)}</span>
          </div>

          <form id="orderForm">
            <div class="jw-frow" style="margin-bottom:10px;">
              <label>Party Name * :</label>
              <input type="text" id="ordParty" class="jw-inp" required placeholder="Type party name..." />
            </div>

            <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px;margin-bottom:10px;">
              <div class="jw-frow" style="margin:0;">
                <label>Order No :</label>
                <input type="text" id="ordNo" class="jw-inp readonly-input" value="${esc(nextOrderNo)}" readonly />
              </div>
              <div class="jw-frow" style="margin:0;">
                <label>Date * :</label>
                <input type="date" id="ordDate" class="jw-inp" value="${getTodayIso()}" required />
              </div>
              <div class="jw-frow" style="margin:0;">
                <label>Transport :</label>
                <input type="text" id="ordTransport" class="jw-inp" placeholder="Transport Name" />
              </div>
            </div>

            <div class="jw-frow" style="margin-bottom:14px;">
              <label>Brand Name :</label>
              <input type="text" id="ordBrand" class="jw-inp" placeholder="Brand Name" />
            </div>

            <div class="table-wrap" style="margin-bottom:10px;">
              <table class="data-table jw-table">
                <thead>
                  <tr>
                    <th style="width:50px;">Sr.</th>
                    <th>Particulars (Design)</th>
                    <th class="jw-num" style="width:100px;">Qty (Pcs)</th>
                    <th class="jw-num" style="width:100px;">Rate (₹)</th>
                    <th>Cancelled Colour / Remarks</th>
                    <th style="width:46px;text-align:center;">Del</th>
                  </tr>
                </thead>
                <tbody id="ordItemsBody">
                  <tr>
                    <td class="jw-num">1</td>
                    <td><input type="text" class="billbook-cell-inp item-design" placeholder="Design Name" style="width:100%;border:1px solid var(--border);padding:6px 8px;border-radius:4px;" /></td>
                    <td><input type="number" class="billbook-cell-inp item-qty" value="0" style="width:100%;border:1px solid var(--border);padding:6px 8px;border-radius:4px;text-align:right;" /></td>
                    <td><input type="number" class="billbook-cell-inp item-rate" value="0" style="width:100%;border:1px solid var(--border);padding:6px 8px;border-radius:4px;text-align:right;" /></td>
                    <td><input type="text" class="billbook-cell-inp item-remark" placeholder="Color/Remarks" style="width:100%;border:1px solid var(--border);padding:6px 8px;border-radius:4px;" /></td>
                    <td style="text-align:center;"><button type="button" class="billbook-del-btn" disabled>&#10005;</button></td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:14px;">
              <button type="button" id="addRowBtn" class="btn-secondary" style="flex:none;">+ Add Row</button>
              <div style="display:flex;gap:18px;align-items:center;">
                <span style="font-size:0.85rem;font-weight:600;color:var(--muted);">Total Qty: <strong id="totalQtyDisplay" style="color:var(--maroon);font-size:1.1rem;">0</strong></span>
                <span style="font-size:0.85rem;font-weight:600;color:var(--muted);">Total Value: <strong id="totalAmtDisplay" style="color:var(--maroon);font-size:1.1rem;">₹ 0</strong></span>
              </div>
            </div>

            <div style="display:flex;justify-content:flex-end;gap:10px;">
              <button type="button" id="printOrderBtn" class="btn-secondary" style="flex:none;">Print Bill</button>
              <button type="button" id="saveOrderBtn" class="btn-primary" style="flex:none;">Save Order</button>
            </div>
          </form>
        </div>
      </div>
    </div>
  `;

  appContent.innerHTML = html;

  const updateRows = () => {
    document.querySelectorAll("#ordItemsBody tr").forEach((tr, idx) => {
      tr.cells[0].textContent = idx + 1;
      const delBtn = tr.querySelector(".billbook-del-btn");
      if (delBtn) delBtn.disabled = idx === 0;
    });
    calculateTotals();
  };

  document.getElementById("addRowBtn").addEventListener("click", () => {
    const tbody = document.getElementById("ordItemsBody");
    const newRow = document.createElement("tr");
    newRow.innerHTML = `
      <td class="jw-num"></td>
      <td><input type="text" class="billbook-cell-inp item-design" placeholder="Design Name" style="width:100%;border:1px solid var(--border);padding:6px 8px;border-radius:4px;" /></td>
      <td><input type="number" class="billbook-cell-inp item-qty" value="0" style="width:100%;border:1px solid var(--border);padding:6px 8px;border-radius:4px;text-align:right;" /></td>
      <td><input type="number" class="billbook-cell-inp item-rate" value="0" style="width:100%;border:1px solid var(--border);padding:6px 8px;border-radius:4px;text-align:right;" /></td>
      <td><input type="text" class="billbook-cell-inp item-remark" placeholder="Color/Remarks" style="width:100%;border:1px solid var(--border);padding:6px 8px;border-radius:4px;" /></td>
      <td style="text-align:center;"><button type="button" class="billbook-del-btn">&#10005;</button></td>
    `;
    tbody.appendChild(newRow);
    updateRows();
  });

  appContent.addEventListener("click", (e) => {
    if (e.target.classList.contains("billbook-del-btn")) {
      e.target.closest("tr").remove();
      updateRows();
    }
  });

  appContent.addEventListener("input", (e) => {
    if (
      e.target.classList.contains("item-qty") ||
      e.target.classList.contains("item-rate")
    ) {
      calculateTotals();
    }
  });

  document.getElementById("saveOrderBtn").addEventListener("click", () => {
    const items = Array.from(document.querySelectorAll("#ordItemsBody tr")).map(tr => ({
      design: tr.querySelector(".item-design").value,
      qty: tr.querySelector(".item-qty").value,
      rate: tr.querySelector(".item-rate").value,
      remarks: tr.querySelector(".item-remark").value
    }));

    const result = saveOrderBill({
      orderId: document.getElementById("ordNo").value,
      partyName: document.getElementById("ordParty").value,
      date: document.getElementById("ordDate").value,
      transport: document.getElementById("ordTransport").value,
      brand: document.getElementById("ordBrand").value,
      items
    });

    if (result.success) {
      showToast("Order Saved Successfully!");
      document.getElementById("ordNo").value = result.nextOrderId;
      document.getElementById("orderForm").reset();
      calculateTotals();
    } else {
      showToast(result.message, true);
    }
  });

  // Print Logic — Traditional Bill Book Style
  document.getElementById("printOrderBtn").addEventListener("click", () => {
    const win = window.open('', '_blank');
    const items = Array.from(document.querySelectorAll("#ordItemsBody tr")).map((tr, i) => ({
      sr: i + 1,
      design: tr.querySelector(".item-design").value,
      qty: tr.querySelector(".item-qty").value,
      rate: tr.querySelector(".item-rate").value,
      remarks: tr.querySelector(".item-remark").value
    }));

    const totalQty = items.reduce((s, it) => s + (Number(it.qty) || 0), 0);

    const content = `
      <html>
        <head>
          <style>
            @media print { @page { margin: 15mm; } }
            body { font-family: 'Times New Roman', serif; color: #000; line-height: 1.4; }
            .bill { border: 2px solid #000; padding: 25px; }
            .header { text-align: center; border-bottom: 2px solid #000; padding-bottom: 15px; margin-bottom: 15px; }
            h1 { text-transform: uppercase; margin: 0; }
            .meta { display: flex; justify-content: space-between; margin-bottom: 15px; font-weight: bold; }
            table { width: 100%; border-collapse: collapse; margin-top: 10px; }
            th { border: 1px solid #000; padding: 8px; background: #eee; }
            td { border: 1px solid #000; padding: 8px; }
            .total-row { font-weight: bold; border-top: 2px solid #000; }
            .footer { margin-top: 40px; display: flex; justify-content: space-between; }
          </style>
        </head>
        <body>
          <div class="bill">
            <div class="header">
              <h1>${esc(firm.firmName)}</h1>
              <p>${esc(firm.address)} | GSTIN: ${esc(firm.gstin)}</p>
            </div>
            <div class="meta">
              <span>Order No: ${esc(document.getElementById("ordNo").value)}</span>
              <span>Date: ${esc(document.getElementById("ordDate").value)}</span>
            </div>
            <div class="meta">
              <span>Party: ${esc(document.getElementById("ordParty").value)}</span>
              <span>Transport: ${esc(document.getElementById("ordTransport").value)}</span>
            </div>
            <table>
              <thead>
                <tr>
                  <th>Sr.</th>
                  <th>Design</th>
                  <th>Qty</th>
                  <th>Rate</th>
                  <th>Remarks</th>
                </tr>
              </thead>
              <tbody>
                ${items.map(it => `
                  <tr>
                    <td>${it.sr}</td>
                    <td>${esc(it.design)}</td>
                    <td>${it.qty}</td>
                    <td>${it.rate}</td>
                    <td>${esc(it.remarks)}</td>
                  </tr>
                `).join('')}
                <tr class="total-row">
                  <td colspan="2">TOTAL</td>
                  <td>${totalQty}</td>
                  <td colspan="2"></td>
                </tr>
              </tbody>
            </table>
            <div class="footer">
              <p>Terms: ....................</p>
              <p>Signature: ....................</p>
            </div>
          </div>
        </body>
      </html>
    `;
    win.document.write(content);
    win.document.close();
    win.print();
  });
}
