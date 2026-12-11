import {
  STORAGE_KEYS,
  getStockInList,
  getBarcodesList,
  saveBarcode,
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

/**
 * Chhota Label Print Preview Modal open karta hai
 */
function openLabelPrintView(barcodeItem) {
  const printArea = document.getElementById("print-area");
  if (!printArea) return;

  printArea.innerHTML = `
    <div class="print-modal-box">
      <div class="print-actions no-print">
        <button type="button" id="triggerLabelPrintBtn" class="btn-primary" style="flex:none;">
          Print Label
        </button>
        <button type="button" id="closeLabelPrintBtn" class="btn-secondary">
          Close
        </button>
      </div>

      <div class="label-sheet">
        <div class="label-brand">WEAVORA</div>
        <div class="barcode-bars" aria-hidden="true"></div>
        <div class="label-code">${escapeHTML(barcodeItem.code)}</div>
        <div class="label-meta">
          <div><strong>Lot:</strong> ${escapeHTML(barcodeItem.lotNo)}</div>
          <div><strong>Brand:</strong> ${escapeHTML(barcodeItem.brand)}</div>
          <div><strong>Design:</strong> ${escapeHTML(barcodeItem.design)}</div>
        </div>
      </div>
    </div>
  `;

  printArea.classList.add("show");
  printArea.setAttribute("aria-hidden", "false");

  document.getElementById("triggerLabelPrintBtn").addEventListener("click", () => {
    window.print();
  });

  const closeModal = () => {
    printArea.classList.remove("show");
    printArea.setAttribute("aria-hidden", "true");
  };

  document.getElementById("closeLabelPrintBtn").addEventListener("click", closeModal);
  printArea.onclick = (e) => {
    if (e.target === printArea) closeModal();
  };
}

function renderBarcodeTable() {
  const tbody = document.getElementById("barcodeTableBody");
  const countEl = document.getElementById("barcodeSummaryCount");
  if (!tbody || !countEl) return;

  const list = getBarcodesList();
  countEl.textContent = `${list.length} Barcodes Generated`;

  if (list.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="5" class="empty-state">
          Abhi tak koi Barcode generate nahi hua hai. Upar form se 'Generate Barcode' dabayein.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = list
    .map(
      (item) => `
      <tr>
        <td><span class="barcode-code-pill">${escapeHTML(item.code)}</span></td>
        <td><strong>${escapeHTML(item.lotNo)}</strong></td>
        <td>${escapeHTML(item.brand)}</td>
        <td>${escapeHTML(item.design)}</td>
        <td>
          <div class="action-btns">
            <button type="button" class="btn-sm primary print-bc-btn" data-id="${item.id}">
              Print
            </button>
            <button type="button" class="btn-sm delete delete-bc-btn" data-id="${item.id}">
              Delete
            </button>
          </div>
        </td>
      </tr>
    `
    )
    .join("");

  tbody.querySelectorAll(".print-bc-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const item = getBarcodesList().find((b) => b.id === btn.dataset.id);
      if (item) openLabelPrintView(item);
    });
  });

  tbody.querySelectorAll(".delete-bc-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      deleteRecord(STORAGE_KEYS.BARCODES, btn.dataset.id);
      renderBarcodeTable();
    });
  });
}

export function renderBarcoding() {
  const appContent = document.getElementById("app-content");
  const stockLots = getStockInList();

  const lotOptions =
    stockLots.length > 0
      ? stockLots
          .map(
            (lot) =>
              `<option value="${escapeHTML(lot.lotNo)}">${escapeHTML(lot.lotNo)} — ${escapeHTML(lot.sourceName)} (${escapeHTML(lot.qty)} Pcs)</option>`
          )
          .join("")
      : `<option value="">-- Pehle Stock IN me Lot add karein --</option>`;

  const html = `
    <div class="module-topbar">
      <div>
        <p class="workspace-kicker">TAGGING &amp; LABELING</p>
        <h1 class="workspace-title">Barcoding</h1>
      </div>
    </div>

    <div class="stock-stack">
      <!-- Generate Barcode Form -->
      <div class="panel-card">
        <h2 class="panel-card-title">Generate Unique Barcode</h2>

        <form id="barcodeForm" class="stock-form">
          <div class="stock-form-grid">
            <div class="input-group">
              <label for="bcLotNo">Lot No *</label>
              <select id="bcLotNo" required>
                ${lotOptions}
              </select>
            </div>

            <div class="input-group">
              <label for="bcBrand">Brand *</label>
              <select id="bcBrand" required>
                <option value="WEAVORA Signature">WEAVORA Signature</option>
                <option value="Banarasi Royale">Banarasi Royale</option>
                <option value="Kanjeevaram Heritage">Kanjeevaram Heritage</option>
                <option value="Surat Silks">Surat Silks</option>
                <option value="Patola Classics">Patola Classics</option>
              </select>
            </div>

            <div class="input-group">
              <label for="bcDesign">Design *</label>
              <select id="bcDesign" required>
                <option value="D-101 Floral Zari">D-101 Floral Zari</option>
                <option value="D-102 Bridal Border">D-102 Bridal Border</option>
                <option value="D-103 Zari Pallu">D-103 Zari Pallu</option>
                <option value="D-104 Organza Print">D-104 Organza Print</option>
                <option value="D-105 Pure Silk Plain">D-105 Pure Silk Plain</option>
                <option value="D-106 Patola Checks">D-106 Patola Checks</option>
              </select>
            </div>
          </div>

          <div class="stock-form-footer">
            <button type="submit" class="btn-primary stock-save-btn">
              Generate Barcode
            </button>
          </div>
        </form>
      </div>

      <!-- Generated Barcodes List -->
      <div class="panel-card">
        <div class="table-toolbar">
          <h2 class="panel-card-title table-title-inline">Generated Barcodes</h2>
          <span id="barcodeSummaryCount" class="record-count"></span>
        </div>

        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Barcode</th>
                <th>Lot No</th>
                <th>Brand</th>
                <th>Design</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody id="barcodeTableBody"></tbody>
          </table>
        </div>
      </div>
    </div>
  `;

  if (appContent) {
    appContent.innerHTML = html;

    const form = document.getElementById("barcodeForm");
    form.addEventListener("submit", (e) => {
      e.preventDefault();

      const lotNo = document.getElementById("bcLotNo").value.trim();
      const brand = document.getElementById("bcBrand").value;
      const design = document.getElementById("bcDesign").value;

      if (!lotNo) {
        showToast("Pehle Stock IN me ek Lot add karein!", true);
        return;
      }

      const list = saveBarcode({ lotNo, brand, design });
      const newCode = list[0]?.code || "WEA-0001";

      showToast(`Barcode generated: ${newCode}`);
      renderBarcodeTable();
    });

    renderBarcodeTable();
  }

  return html;
}
