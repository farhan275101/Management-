import {
  getKarigarsList,
  getSuppliersList,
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
let liveSourceFilter = "";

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
 * Active tab ke hisab se Master list (Karigar ya Supplier) db.js se laata hai
 */
function getActiveMasterList() {
  return activeTab === "karigar" ? getKarigarsList() : getSuppliersList();
}

/**
 * Check karta hai ki entered naam Master me maujood hai ya nahi
 */
function findExactMasterMatch(enteredName) {
  const clean = String(enteredName || "").trim().toLowerCase();
  if (!clean) return null;
  const masterList = getActiveMasterList();
  return masterList.find(
    (item) => String(item.name || "").trim().toLowerCase() === clean
  ) || null;
}

/* ================================
   RIGHT SIDE LIST RENDERING
   ================================ */
function renderStockTable() {
  const tbody = document.getElementById("stockTableBody");
  const countEl = document.getElementById("stockFilteredCount");
  const totalLotsEl = document.getElementById("regTotalLots");
  const totalPcsEl = document.getElementById("regTotalStockPcs");
  const filterChipEl = document.getElementById("stockFilterChip");

  if (!tbody || !countEl) return;

  const list = getStockInList();
  const totalPcs = list.reduce((sum, item) => sum + Number(item.qty || 0), 0);

  if (totalLotsEl) totalLotsEl.textContent = list.length;
  if (totalPcsEl) totalPcsEl.textContent = `${totalPcs} Pcs`;

  if (filterChipEl) {
    if (liveSourceFilter) {
      filterChipEl.innerHTML = `
        <span class="filter-chip">
          Filter: <strong>${escapeHTML(liveSourceFilter)}</strong>
          <button type="button" id="clearSourceFilterBtn" title="Clear filter">&times;</button>
        </span>
      `;
      document
        .getElementById("clearSourceFilterBtn")
        .addEventListener("click", () => {
          liveSourceFilter = "";
          renderStockTable();
        });
    } else {
      filterChipEl.innerHTML = "";
    }
  }

  const sFilter = liveSourceFilter.trim().toLowerCase();
  const q = searchQuery.trim().toLowerCase();

  const filtered = list.filter((item) => {
    const matchesLive = sFilter
      ? String(item.sourceName || "").toLowerCase().includes(sFilter)
      : true;

    const matchesSearch = q
      ? [item.lotNo, item.sourceName, item.design, item.date, item.sourceType]
          .some((val) => String(val || "").toLowerCase().includes(q))
      : true;

    return matchesLive && matchesSearch;
  });

  countEl.textContent = `Showing ${filtered.length} of ${list.length} Entries`;

  if (filtered.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="5" class="empty-state">
          Koi recent Stock IN entry nahi mili. Left side form se naya stock add karein.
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

  tbody.querySelectorAll(".edit-stock-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = list.find((entry) => entry.id === btn.dataset.id);
      if (!target) return;
      editingId = target.id;
      activeTab =
        target.sourceType === "Direct IN" || target.sourceType === "Direct Bulk"
          ? "direct"
          : "karigar";
      liveSourceFilter = "";
      renderStockIn(target);
    });
  });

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

/* ================================
   TALLY-STYLE SMART SEARCH (Up/Down + Enter)
   ================================ */
function setupTallySmartSearch() {
  const input = document.getElementById("stSourceName");
  const dropdown = document.getElementById("sourceSmartDropdown");
  if (!input || !dropdown) return;

  let currentMatches = [];
  let highlightedIndex = -1;

  const hideDropdown = () => {
    dropdown.classList.remove("show");
    dropdown.innerHTML = "";
    currentMatches = [];
    highlightedIndex = -1;
  };

  const selectMatch = (matchItem) => {
    if (!matchItem) return;
    input.value = matchItem.name;
    liveSourceFilter = matchItem.name;
    hideDropdown();
    renderStockTable();

    // Agle input (Qty) par focus le jao
    const qtyEl = document.getElementById("stQty");
    if (qtyEl) qtyEl.focus();
  };

  const updateHighlight = () => {
    const options = dropdown.querySelectorAll(".smart-option");
    options.forEach((opt, idx) => {
      const isActive = idx === highlightedIndex;
      opt.classList.toggle("highlighted", isActive);
      if (isActive) {
        opt.scrollIntoView({ block: "nearest" });
      }
    });
  };

  const showMatches = (val) => {
    const masterList = getActiveMasterList();
    const q = val.trim().toLowerCase();

    if (!q) {
      hideDropdown();
      return;
    }

    currentMatches = masterList.filter(
      (item) =>
        String(item.name || "").toLowerCase().includes(q) ||
        String(item.mobile || "").toLowerCase().includes(q) ||
        String(item.code || "").toLowerCase().includes(q)
    );

    if (currentMatches.length === 0) {
      highlightedIndex = -1;
      dropdown.innerHTML = `
        <div class="smart-empty">
          Master me nahi mila — pehle Masters me add karein
        </div>
      `;
      dropdown.classList.add("show");
      return;
    }

    highlightedIndex = 0; // Pehla match default highlight rahega
    dropdown.innerHTML = currentMatches
      .map(
        (item, index) => `
        <button
          type="button"
          class="smart-option ${index === 0 ? "highlighted" : ""}"
          data-index="${index}"
        >
          <span><strong>${escapeHTML(item.name)}</strong></span>
          <small>${escapeHTML(item.code || "")}${item.mobile ? ` • ${escapeHTML(item.mobile)}` : ""}</small>
        </button>
      `
      )
      .join("");

    dropdown.classList.add("show");

    // Mouse mousedown se select (blur hone se pehle fire hoga)
    dropdown.querySelectorAll(".smart-option").forEach((btn) => {
      btn.addEventListener("mousedown", (e) => {
        e.preventDefault();
        const idx = Number(btn.dataset.index);
        selectMatch(currentMatches[idx]);
      });
    });
  };

  // Input type karte hi dropdown + right table filter
  input.addEventListener("input", () => {
    const val = input.value;
    liveSourceFilter = val.trim();
    renderStockTable();
    showMatches(val);
  });

  // Keyboard Navigation: ArrowUp, ArrowDown, Enter, Escape
  input.addEventListener("keydown", (e) => {
    const isOpen = dropdown.classList.contains("show");
    if (!isOpen || currentMatches.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      highlightedIndex = (highlightedIndex + 1) % currentMatches.length;
      updateHighlight();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      highlightedIndex =
        (highlightedIndex - 1 + currentMatches.length) % currentMatches.length;
      updateHighlight();
    } else if (e.key === "Enter") {
      if (highlightedIndex >= 0 && currentMatches[highlightedIndex]) {
        e.preventDefault(); // Form turant submit na ho, sirf select ho
        selectMatch(currentMatches[highlightedIndex]);
      }
    } else if (e.key === "Escape") {
      hideDropdown();
    }
  });

  // Input se bahar click ya blur par dropdown band ho
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".smart-search-wrap")) {
      hideDropdown();
    }
  });
}

/* ================================
   MAIN EXPORT: renderStockIn()
   ================================ */
export function renderStockIn(prefillItem = null) {
  const appContent = document.getElementById("app-content");
  const isKarigarTab = activeTab === "karigar";
  const isEditing = Boolean(editingId && prefillItem);

  const lotValue = isEditing ? prefillItem.lotNo : generateNextLotNo();
  const dateValue = isEditing ? prefillItem.date : getTodayDate();
  const sourceLabel = isKarigarTab ? "Karigar Name *" : "Supplier Name *";
  const sourcePlaceholder = isKarigarTab
    ? "Type Karigar name (e.g., Far)..."
    : "Type Supplier name...";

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

      <!-- Tally Split: Left 30% Patla Form / Right 70% Recent Entries -->
      <div class="stock-split-30-70">
        <!-- Left Side (30%): Compact Entry Form -->
        <div class="panel-card">
          <div class="tab-bar full-width-tabs" role="tablist">
            <button type="button" class="tab-btn ${isKarigarTab ? "active" : ""}" data-tab="karigar">
              Karigar IN
            </button>
            <button type="button" class="tab-btn ${!isKarigarTab ? "active" : ""}" data-tab="direct">
              Direct IN
            </button>
          </div>

          <div class="panel-card-header" style="margin-top:14px;">
            <h2 class="panel-card-title">${isEditing ? "Edit Entry" : isKarigarTab ? "Karigar IN" : "Direct IN"}</h2>
            <span class="code-tag">${escapeHTML(lotValue)}</span>
          </div>

          <form id="stockEntryForm" class="master-form">
            <div class="input-group smart-search-wrap">
              <label for="stSourceName">${sourceLabel}</label>
              <input
                type="text"
                id="stSourceName"
                placeholder="${sourcePlaceholder}"
                autocomplete="off"
                value="${escapeHTML(prefillItem?.sourceName || "")}"
                required
              />
              <div id="sourceSmartDropdown" class="smart-dropdown"></div>
            </div>

            <div class="form-two-col">
              <div class="input-group">
                <label for="stLotNo">Lot No</label>
                <input
                  type="text"
                  id="stLotNo"
                  class="readonly-input"
                  value="${escapeHTML(lotValue)}"
                  readonly
                />
              </div>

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

        <!-- Right Side (70%): Recent Entries List -->
        <div class="panel-card">
          <div class="table-toolbar">
            <div>
              <span id="stockFilteredCount" class="record-count"></span>
              <div id="stockFilterChip" style="margin-top:4px;"></div>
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

    // 1. Tab Switching
    appContent.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeTab = btn.dataset.tab;
        editingId = null;
        liveSourceFilter = "";
        renderStockIn();
      });
    });

    // 2. Smart Search (Karigar & Supplier dono tabs ke liye)
    setupTallySmartSearch();

    // 3. Save / Update Submit + Master Check
    const form = document.getElementById("stockEntryForm");
    form.addEventListener("submit", (e) => {
      e.preventDefault();

      const sourceInput = document.getElementById("stSourceName");
      const rawSourceName = sourceInput.value.trim();
      const matchedMaster = findExactMasterMatch(rawSourceName);

      if (!matchedMaster) {
        alert("Karigar/Supplier Master me nahi hai, pehle Master me add karein");
        sourceInput.focus();
        return;
      }

      const sourceName = matchedMaster.name;
      const design = document.getElementById("stDesign").value.trim();
      const qty = Number(document.getElementById("stQty").value);
      const rateVal = document.getElementById("stRate").value.trim();
      const rate = rateVal ? Number(rateVal) : "";
      const date = document.getElementById("stDate").value;
      const sourceType = isKarigarTab ? "Karigar IN" : "Direct IN";

      if (!design || !qty || qty <= 0) return;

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
        liveSourceFilter = "";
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

      // Form clear, next Lot No, aur right list refresh
      liveSourceFilter = "";
      form.reset();
      document.getElementById("stDate").value = getTodayDate();
      document.getElementById("stLotNo").value = res.nextLotNo;

      const codeTag = form.closest(".panel-card").querySelector(".code-tag");
      if (codeTag) codeTag.textContent = res.nextLotNo;

      renderStockTable();
      showToast(`Stock saved (${res.lotNo})`);
      sourceInput.focus();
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
