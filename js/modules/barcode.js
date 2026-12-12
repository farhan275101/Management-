import {
  STORAGE_KEYS,
  getStockInList,
  getBarcodesList,
  generateNextBarcode,
  saveBarcode,
  deleteRecord
} from "../db.js";

import { esc, openPrintModal } from "./jobworkData.js";

let sideIdx = 0;
let selectedLot = null;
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

/**
 * Small Barcode Sticker Label Print View kholta hai
 */
function openLabelPrintView(barcodeItem) {
  const sheetHtml = `
    <div class="label-sheet">
      <div class="label-brand">WEAVORA</div>
      <div class="barcode-bars" aria-hidden="true"></div>
      <div class="label-code">${esc(barcodeItem.code)}</div>
      <div class="label-meta">
        <div><strong>Lot:</strong> ${esc(barcodeItem.lotNo)}</div>
        <div><strong>Brand:</strong> ${esc(barcodeItem.brand)}</div>
        <div><strong>Design:</strong> ${esc(barcodeItem.design)}</div>
      </div>
    </div>
  `;

  openPrintModal("Print Label", sheetHtml);
}

function renderLotPicker(query = "") {
  const sideList = document.getElementById("bcSideLotList");
  const sideCount = document.getElementById("bcSideLotCount");
  if (!sideList || !sideCount) return [];

  const lots = getStockInList();
  const q = query.trim().toLowerCase();
  const matches = q
    ? lots.filter((l) =>
        [l.lotNo, l.sourceName, l.design]
          .some((v) => String(v || "").toLowerCase().includes(q))
      )
    : lots;

  sideCount.textContent = `${matches.length} Lots`;

  if (matches.length === 0) {
    sideList.innerHTML = `
      <div class="empty-state" style="padding:20px;">
        Koi Stock Lot nahi mila. Pehle <strong>Stock IN</strong> me Lot add karein.
      </div>
    `;
    return [];
  }

  if (sideIdx >= matches.length || sideIdx < 0) sideIdx = 0;

  sideList.innerHTML = matches
    .map(
      (lot, i) => `
      <button type="button" class="jw-side-opt ${i === sideIdx ? "active" : ""}" data-lidx="${i}">
        <div>
          <strong>${esc(lot.lotNo)} &bull; ${esc(lot.design || "-")}</strong>
          <div class="jw-trail" style="opacity:0.85;">${esc(lot.sourceName || "-")} (${esc(lot.sourceType || "")})</div>
        </div>
        <small>${esc(lot.qty)} Pcs</small>
      </button>
    `
    )
    .join("");

  const activeBtn = sideList.querySelector(".jw-side-opt.active");
  if (activeBtn) activeBtn.scrollIntoView({ block: "nearest" });

  sideList.querySelectorAll(".jw-side-opt").forEach((btn) => {
    btn.addEventListener("mousedown", (e) => {
      e.preventDefault();
      const idx = Number(btn.dataset.lidx);
      const chosen = matches[idx];
      if (!chosen) return;
      selectedLot = chosen;
      document.getElementById("bcLotInput").value = chosen.lotNo;
      document.getElementById("bcBrand")?.focus();
    });
  });

  return matches;
}

function renderBarcodeTable() {
  const tbody = document.getElementById("barcodeTableBody");
  const countEl = document.getElementById("barcodeSummaryCount");
  const topPill = document.getElementById("bcTopCountPill");
  if (!tbody || !countEl) return;

  const list = getBarcodesList();
  if (topPill) topPill.textContent = `Total: ${list.length} Tags`;

  const q = searchQuery.trim().toLowerCase();
  const filtered = q
    ? list.filter((b) =>
        [b.code, b.lotNo, b.brand, b.design]
          .some((v) => String(v || "").toLowerCase().includes(q))
      )
    : list;

  countEl.textContent = `Showing ${filtered.length} of ${list.length} Barcodes`;

  if (filtered.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="5" class="empty-state">
          Koi Barcode generate nahi hua hai. Upar form se 'Generate Barcode' dabayein.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = filtered
    .map(
      (item) => `
      <tr>
        <td><span class="barcode-code-pill">${esc(item.code)}</span></td>
        <td><strong>${esc(item.lotNo)}</strong></td>
        <td>${esc(item.brand)}</td>
        <td>${esc(item.design)}</td>
        <td style="text-align:right;white-space:nowrap;">
          <button type="button" class="btn-sm primary print-bc-btn" data-id="${esc(item.id)}">
            Print
          </button>
          <button type="button" class="btn-sm delete delete-bc-btn" data-id="${esc(item.id)}">
            Del
          </button>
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
      showToast("Barcode deleted.");
    });
  });
}

export function renderBarcoding() {
  const appContent = document.getElementById("app-content");
  if (!appContent) return "";

  selectedLot = null;
  sideIdx = 0;
  const nextCode = generateNextBarcode();

  const html = `
    <div id="bcHubRoot" class="jw-hub">
      <div class="jw-topbar">
        <div class="jw-topbar-left">
          <h2 class="jw-topbar-title">Barcoding &amp; Labels</h2>
          <span id="bcTopCountPill" class="jw-topbar-pill">Total: 0 Tags</span>
        </div>
        <div class="jw-topbar-actions">
          <span class="jw-hint">[↑ ↓] Lot Chunein · [Enter] Next · [Esc] Gateway</span>
        </div>
      </div>

      <div class="jw-body-pad">
        <div class="jw-split" style="border:1px solid var(--border-strong);border-radius:10px;overflow:hidden;margin-bottom:18px;">
          <div class="jw-pane-l">
            <div class="panel-card-header">
              <h3 class="panel-card-title">Generate Unique Barcode</h3>
              <span id="bcCodeTag" class="code-tag">${esc(nextCode)}</span>
            </div>

            <form id="barcodeForm">
              <div class="jw-frow">
                <label>Next Barcode :</label>
                <input type="text" id="bcNextCodePreview" class="jw-inp readonly-input" value="${esc(nextCode)}" readonly />
              </div>

              <div class="jw-frow">
                <label>Lot No * :</label>
                <input
                  type="text"
                  id="bcLotInput"
                  class="jw-inp"
                  autocomplete="off"
                  placeholder="Type ya ↑↓ se Lot chunein..."
                  required
                />
              </div>

              <div class="jw-frow">
                <label>Brand * :</label>
                <select id="bcBrand" class="jw-inp" required>
                  <option value="WEAVORA Signature">WEAVORA Signature</option>
                  <option value="Banarasi Royale">Banarasi Royale</option>
                  <option value="Kanjeevaram Heritage">Kanjeevaram Heritage</option>
                  <option value="Surat Silks">Surat Silks</option>
                  <option value="Patola Classics">Patola Classics</option>
                </select>
              </div>

              <div class="jw-frow">
                <label>Design * :</label>
                <select id="bcDesign" class="jw-inp" required>
                  <option value="D-101 Floral Zari">D-101 Floral Zari</option>
                  <option value="D-102 Bridal Border">D-102 Bridal Border</option>
                  <option value="D-103 Zari Pallu">D-103 Zari Pallu</option>
                  <option value="D-104 Organza Print">D-104 Organza Print</option>
                  <option value="D-105 Pure Silk Plain">D-105 Pure Silk Plain</option>
                  <option value="D-106 Patola Checks">D-106 Patola Checks</option>
                </select>
              </div>

              <div style="display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;margin-top:12px;">
                <button type="submit" class="btn-primary" style="flex:none;">
                  Generate Barcode
                </button>
                <button type="button" id="bcGenPrintBtn" class="btn-secondary">
                  Generate &amp; Print [Alt+P]
                </button>
              </div>
            </form>
          </div>

          <div class="jw-pane-r">
            <div class="jw-sidebox">
              <div class="jw-sidebox-head">
                <span>List of Stock Lots</span>
                <small id="bcSideLotCount">0</small>
              </div>
              <div id="bcSideLotList" class="jw-side-list" style="max-height:250px;"></div>
            </div>
          </div>
        </div>

        <div class="panel-card">
          <div class="table-toolbar">
            <span id="barcodeSummaryCount" class="record-count"></span>
            <input
              type="search"
              id="barcodeSearchInput"
              class="search-input"
              placeholder="Search Barcode, Lot, Brand..."
              value="${esc(searchQuery)}"
            />
          </div>

          <div class="table-wrap" style="max-height:280px;overflow-y:auto;">
            <table class="data-table jw-table">
              <thead>
                <tr>
                  <th>Barcode</th>
                  <th>Lot No</th>
                  <th>Brand</th>
                  <th>Design</th>
                  <th style="text-align:right;">Action</th>
                </tr>
              </thead>
              <tbody id="barcodeTableBody"></tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  `;

  appContent.innerHTML = html;

  const lotInput = document.getElementById("bcLotInput");
  const brandSelect = document.getElementById("bcBrand");
  const designSelect = document.getElementById("bcDesign");
  let currentMatches = renderLotPicker("");

  const createBarcode = (openPrint = false) => {
    const lotNo = lotInput.value.trim();
    if (!lotNo) {
      showToast("Pehle Lot No select karein!", true);
      lotInput.focus();
      return;
    }

    const list = saveBarcode({
      lotNo,
      brand: brandSelect.value,
      design: designSelect.value
    });

    const createdItem = list[0];
    const next = generateNextBarcode();
    document.getElementById("bcNextCodePreview").value = next;
    document.getElementById("bcCodeTag").textContent = next;

    showToast(`Barcode generated: ${createdItem?.code || ""}`);
    renderBarcodeTable();

    if (openPrint && createdItem) {
      openLabelPrintView(createdItem);
    }
  };

  lotInput.addEventListener("input", () => {
    selectedLot = null;
    sideIdx = 0;
    currentMatches = renderLotPicker(lotInput.value);
  });

  lotInput.addEventListener("keydown", (e) => {
    if (!currentMatches.length) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      sideIdx = (sideIdx + 1) % currentMatches.length;
      currentMatches = renderLotPicker(lotInput.value);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      sideIdx = (sideIdx - 1 + currentMatches.length) % currentMatches.length;
      currentMatches = renderLotPicker(lotInput.value);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const chosen = currentMatches[sideIdx];
      if (chosen) {
        selectedLot = chosen;
        lotInput.value = chosen.lotNo;
        brandSelect.focus();
      }
    }
  });

  brandSelect.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      designSelect.focus();
    }
  });

  designSelect.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      createBarcode(false);
    }
  });

  document.getElementById("barcodeForm").addEventListener("submit", (e) => {
    e.preventDefault();
    createBarcode(false);
  });

  document
    .getElementById("bcGenPrintBtn")
    .addEventListener("click", () => createBarcode(true));

  document
    .getElementById("bcHubRoot")
    .addEventListener("keydown", (e) => {
      if (e.altKey && e.key.toLowerCase() === "p") {
        e.preventDefault();
        createBarcode(true);
      }
    });

  document
    .getElementById("barcodeSearchInput")
    .addEventListener("input", (e) => {
      searchQuery = e.target.value;
      renderBarcodeTable();
    });

  renderBarcodeTable();
  setTimeout(() => lotInput.focus(), 30);

  return html;
}
