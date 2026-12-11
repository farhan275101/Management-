import {
  STORAGE_KEYS,
  getData,
  getStockInList,
  generateNextLotNo,
  saveStockIn,
  updateStockIn,
  deleteStockIn
} from "../db.js";

// Module State
let activeTab = "karigar"; // "karigar" | "direct"
let editingId = null;
let searchQuery = "";
let activeKarigarFilter = ""; // Left form me Karigar type hone par live filter

/* ================================
   HELPERS
   ================================ */
function escapeHTML(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getTodayDate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatDisplayDate(dateStr = "") {
  if (!dateStr || !dateStr.includes("-")) return dateStr || "-";
  const [y, m, d] = dateStr.split("-");
  return `${d}-${m}-${y}`;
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
 * Right Side Table & Summary Counts Render karta hai
 */
function renderStockTable() {
  const tbody = document.getElementById("stockTableBody");
  const countEl = document.getElementById("stockFilteredCount");
  const totalLotsEl = document.getElementById("regTotalLots");
  const totalPcsEl = document.getElementById("regTotalStockPcs");
  const filterChipEl = document.getElementById("karigarFilterChip");

  if (!tbody || !countEl) return;

  const list = getStockInList();
  const totalLots = list.length;
  const totalPcs = list.reduce((sum, item) => sum + Number(item.qty || 0), 0);

  if (totalLotsEl) totalLotsEl.textContent = totalLots;
  if (totalPcsEl) totalPcsEl.textContent = `${totalPcs} Pcs`;

  // Filter chip indicator
  if (filterChipEl) {
    if (activeKarigarFilter) {
      filterChipEl.innerHTML = `
        <span class="filter-chip">
          Karigar: <strong>${escapeHTML(activeKarigarFilter)}</strong>
          <button type="button" id="clearKarigarFilterBtn" title="Clear filter">&times;</button>
        </span>
      `;
      document
        .getElementById("clearKarigarFilterBtn")
        .addEventListener("click", () => {
          activeKarigarFilter = "";
          renderStockTable();
        });
    } else {
      filterChipEl.innerHTML = "";
    }
  }

  // Apply Karigar smart filter + Search bar filter
  const kFilter = activeKarigarFilter.trim().toLowerCase();
  const q = searchQuery.trim().toLowerCase();

  const filtered = list.filter((item) => {
    const matchesKarigar = kFilter
      ? String(item.sourceName || "").toLowerCase().includes(kFilter)
      : true;

    const matchesSearch = q
      ? [item.lotNo, item.sourceName, item.design, item.date, item.sourceType]
          .some((val) => String(val || "").toLowerCase().includes(q))
      : true;

    return matchesKarigar && matchesSearch;
  });

  countEl.textContent = `Showing ${filtered.length} of ${list.length} Lots`;

  if (filtered.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="5" class="empty-state">
          Koi Stock IN entry nahi mili. Left side form se naya stock add karein.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = filtered
    .map(
      (item) => `
      <tr>
        <td>${escapeHTML(formatDisplayDate(item.date))}</td>
        <td>
          <div><span class="code-tag">${escapeHTML(item.lotNo)}</span></div>
          <small style="color:var(--muted);display:block;margin-top:3px;">
            ${escapeHTML(item.sourceName)} &bull; <em>${escapeHTML(item.sourceType)}</em>
          </small>
        </td>
        <td><strong>${escapeHTML(item.design || "-")}</strong></td>
        <td>
          <strong>${escapeHTML(item.qty)} Pcs</strong>
          ${
            item.rate
              ? `<small style="color:var(--muted);display:block;">&#8377; ${escapeHTML(item.rate)}/pc</small>`
              : ""
          }
        </td>
        <td>
          <div class="action-btns">
            <button type="button" class="btn-sm edit-stock-btn" data-id="${item.id}">Edit</button>
            <button type="button" class="btn-sm delete delete-stock-btn" data-id="${item.id}">Delete</button>
          </div>
        </td>
      </tr>
    `
    )
    .join("");

  // Edit button handler
  tbody.querySelectorAll(".edit-stock-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = list.find((entry) => entry.id === btn.dataset.id);
      if (!target) return;
      editingId = target.id;
      activeTab =
        target.sourceType === "Direct IN" || target.sourceType === "Direct Bulk"
          ? "direct"
          : "karigar";
      activeKarigarFilter = "";
      renderStockIn(target);
    });
  });

  // Delete button handler
  tbody.querySelectorAll(".delete-stock-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      deleteStockIn(btn.dataset.id);
      if (editingId === btn.dataset.id) {
        editingId = null;
      }
      if (!editingId) {
        const lotInput = document.getElementById("stLotNo");
        if (lotInput) lotInput.value = generateNextLotNo();
      }
      renderStockTable();
      showToast("Stock entry deleted.");
    });
  });
}

/**
 * Karigar Smart Search Autocomplete Dropdown (Masters ke Karigars se)
 */
function setupKarigarSmartSearch() {
  const input = document.getElementById("stSourceName");
  const dropdown = document.getElementById("karigarSmartDropdown");
  if (!input || !dropdown || activeTab !== "karigar") return;

  const karigers = getData(STORAGE_KEYS.KARIGERS, []);

  const hideDropdown = () => {
    dropdown.classList.remove("show");
    dropdown.innerHTML = "";
  };

  input.addEventListener("input", () => {
    const val = input.value.trim();

    // Right side ki list live filter ho (Tally style)
    activeKarigarFilter = val;
    renderStockTable();

    // Kam se kam 2 letters type karne par matching karigar dropdown dikhao
    if (val.length < 2) {
      hideDropdown();
      return;
    }

    const q = val.toLowerCase();
    const matches = karigers.filter(
      (k) =>
        String(k.name || "").toLowerCase().includes(q) ||
        String(k.mobile || "").toLowerCase().includes(q)
    );

    if (matches.length === 0) {
      dropdown.innerHTML = `<div class="smart-empty">Masters me koi matching Karigar nahi mila</div>`;
      dropdown.classList.add("show");
      return;
    }

    dropdown.innerHTML = matches
      .map(
        (k) => `
        <button type="button" class="smart-option" data-name="${escapeHTML(k.name)}">
          <span><strong>${escapeHTML(k.name)}</strong></span>
          <small>${escapeHTML(k.code || "")} ${k.mobile ? `• ${escapeHTML(k.mobile)}` : ""}</small>
        </button>
      `
      )
      .join("");

    dropdown.classList.add("show");

    dropdown.querySelectorAll(".smart-option").forEach((optBtn) => {
      optBtn.addEventListener("click", () => {
        const chosenName = optBtn.dataset.name;
        input.value = chosenName;
        activeKarigarFilter = chosenName;
        hideDropdown();
        renderStockTable();
      });
    });
  });

  // Bahar click karne par dropdown band ho
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".smart-search-wrap")) {
      hideDropdown();
    }
  });
}

/**
 * Main Export: Stock IN Module ko #app-content me render karta hai
 */
export function renderStockIn(prefillItem = null) {
  const appContent = document.getElementById("app-content");
  const isKarigarTab = activeTab === "karigar";
  const isEditing = Boolean(editingId && prefillItem);

  const lotValue = isEditing ? prefillItem.lotNo : generateNextLotNo();
  const dateValue = isEditing ? prefillItem.date : getTodayDate();

  const html = `
    <div class="masters-shell">
      <!-- Top Bar -->
      <div class="masters-topbar">
        <div>
          <p class="workspace-kicker">INVENTORY INWARD</p>
          <h1 class="workspace-title" style="margin-bottom:0;">Stock IN</h1>
        </div>

        <div class="register-strip">
          <div class="register-pill">
            <span>Total Lots:</span>
            <strong id="regTotalLots">0</strong>
          </div>
          <div class="register-pill">
            <span>Total Inward:</span>
            <strong id="regTotalStockPcs">0 Pcs</strong>
          </div>
        </div>
      </div>

      <!-- Tally Split: Left 35% Form / Right 65% Scrollable List -->
      <div class="stock-split-35-65">
        <!-- Left Side: Compact Form (2 Tabs) -->
        <div class="panel-card">
          <div class="tab-bar full-width-tabs" role="tablist">
            <button type="button" class="tab-btn ${isKarigarTab ? "active" : ""}" data-tab="karigar">
              1. Karigar IN
            </button>
            <button type="button" class="tab-btn ${!isKarigarTab ? "active" : ""}" data-tab="direct">
              2. Direct IN
            </button>
          </div>

          <div class="panel-card-header" style="margin-top:14px;">
            <h2 class="panel-card-title">${isEditing ? "Edit Stock Entry" : isKarigarTab ? "Karigar IN" : "Direct IN"}</h2>
            <span class="code-tag">${escapeHTML(lotValue)}</span>
          </div>

          <form id="stockEntryForm" class="master-form">
            ${
              isKarigarTab
                ? `
                  <div class="input-group smart-search-wrap">
                    <label for="stSourceName">Karigar Name (Smart Search) *</label>
                    <input
                      type="text"
                      id="stSourceName"
                      placeholder="2-3 letters type karein..."
                      autocomplete="off"
                      value="${escapeHTML(prefillItem?.sourceName || "")}"
                      required
                    />
                    <div id="karigarSmartDropdown" class="smart-dropdown"></div>
                  </div>
                `
                : `
                  <div class="input-group">
                    <label for="stSourceName">Supplier Name *</label>
                    <input
                      type="text"
                      id="stSourceName"
                      placeholder="e.g., Kaveri Saree"
                      value="${escapeHTML(prefillItem?.sourceName || "")}"
                      required
                    />
                  </div>
                `
            }

            <div class="form-two-col">
              <div class="input-group">
                <label for="stLotNo">Lot No (Auto)</label>
                <input
                  type="text"
                  id="stLotNo"
                  class="readonly-input"
                  value="${escapeHTML(lotValue)}"
                  readonly
                />
              </div>

              <div class="input-group">
                <label for="stDesign">Design *</label>
                <input
                  type="text"
                  id="stDesign"
                  placeholder="e.g., D-104 Floral"
                  value="${escapeHTML(prefillItem?.design || "")}"
                  required
                />
              </div>
            </div>

            <div class="form-two-col">
              <div class="input-group">
                <label for="stQty">Qty (Pcs) *</label>
                <input
                  type="number"
                  id="stQty"
                  min="1"
                  placeholder="e.g., 120"
                  value="${escapeHTML(prefillItem?.qty || "")}"
                  required
                />
              </div>

              <div class="input-group">
                <label for="stRate">Rate (&#8377; Optional)</label>
                <input
                  type="number"
                  id="stRate"
                  min="0"
                  step="0.01"
                  placeholder="e.g., 450"
                  value="${escapeHTML(prefillItem?.rate || "")}"
                />
              </div>
            </div>

            <div class="input-group">
              <label for="stDate">Date *</label>
              <input
                type="date"
                id="stDate"
                value="${escapeHTML(dateValue)}"
                required
              />
            </div>

            <div class="form-actions">
              <button type="submit" class="btn-primary">
                ${isEditing ? "Update Stock" : "Save Stock"}
              </button>
              ${
                isEditing
                  ? `<button type="button" id="cancelStockEditBtn" class="btn-secondary">Cancel</button>`
                  : ""
              }
            </div>
          </form>
        </div>

        <!-- Right Side: Search Bar + Scrollable List (65%) -->
        <div class="panel-card">
          <div class="table-toolbar">
            <div>
              <span id="stockFilteredCount" class="record-count"></span>
              <div id="karigarFilterChip" style="margin-top:4px;"></div>
            </div>
            <input
              type="search"
              id="stockSearchInput"
              class="search-input"
              placeholder="Search Lot, Design, Name..."
              value="${escapeHTML(searchQuery)}"
            />
          </div>

          <div class="masters-table-scroll">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Lot No / Source</th>
                  <th>Design</th>
                  <th>Qty</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody id="stockTableBody"></tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  `;

  if (appContent) {
    appContent.innerHTML = html;

    // 1. Tab Switching (Karigar IN / Direct IN)
    appContent.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeTab = btn.dataset.tab;
        editingId = null;
        activeKarigarFilter = "";
        renderStockIn();
      });
    });

    // 2. Karigar Smart Search Setup
    setupKarigarSmartSearch();

    // 3. Form Submit (Save / Update)
    const form = document.getElementById("stockEntryForm");
    form.addEventListener("submit", (e) => {
      e.preventDefault();

      const sourceName = document.getElementById("stSourceName").value.trim();
      const design = document.getElementById("stDesign").value.trim();
      const qty = Number(document.getElementById("stQty").value);
      const rateVal = document.getElementById("stRate").value.trim();
      const rate = rateVal ? Number(rateVal) : "";
      const date = document.getElementById("stDate").value;
      const sourceType = isKarigarTab ? "Karigar IN" : "Direct IN";

      if (!sourceName || !design || !qty || qty <= 0) return;

      if (editingId) {
        updateStockIn(editingId, {
          sourceType,
          sourceName,
          design,
          qty,
          rate,
          date
        });
        editingId = null;
        activeKarigarFilter = "";
        showToast("Stock entry updated!");
        renderStockIn();
        return;
      }

      const res = saveStockIn({
        sourceType,
        sourceName,
        design,
        qty,
        rate,
        date
      });

      // Save ke baad form clear, next Lot No set, filter reset & list refresh
      activeKarigarFilter = "";
      form.reset();
      document.getElementById("stDate").value = getTodayDate();
      document.getElementById("stLotNo").value = res.nextLotNo;

      // Top lot tag update
      const codeTag = form.closest(".panel-card").querySelector(".code-tag");
      if (codeTag) codeTag.textContent = res.nextLotNo;

      renderStockTable();
      showToast(`Stock saved (${res.lotNo})`);
    });

    // 4. Cancel Edit
    const cancelBtn = document.getElementById("cancelStockEditBtn");
    if (cancelBtn) {
      cancelBtn.addEventListener("click", () => {
        editingId = null;
        renderStockIn();
      });
    }

    // 5. Right Side Search Bar
    const searchInput = document.getElementById("stockSearchInput");
    searchInput.addEventListener("input", (e) => {
      searchQuery = e.target.value;
      renderStockTable();
    });

    renderStockTable();
  }

  return html;
}
