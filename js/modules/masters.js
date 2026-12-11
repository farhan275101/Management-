import {
  STORAGE_KEYS,
  getData,
  saveData,
  generateId
} from "../db.js";

// Suppliers & Multi-Firm list ke liye localStorage keys
const SUPPLIERS_STORAGE_KEY = "weavora_suppliers";
const FIRMS_STORAGE_KEY = "weavora_firms";

// Module State
let activeTab = "party"; // "party" | "karigar" | "supplier" | "firm"
let editingId = null;
let searchQuery = "";

/* ================================
   1. UTILITY HELPERS
   ================================ */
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
 * Auto ID Generator (jaise P-001, K-001, S-001, F-001)
 */
function generateAutoCode(list, prefix) {
  let maxNum = 0;
  const regex = new RegExp(`^${prefix}-(\\d+)$`, "i");

  list.forEach((item) => {
    const match = String(item.code || "").match(regex);
    if (match) {
      const num = parseInt(match[1], 10);
      if (num > maxNum) maxNum = num;
    }
  });

  return `${prefix}-${String(maxNum + 1).padStart(3, "0")}`;
}

/**
 * Mobile number duplicate check (Edit ke waqt current ID ignore karega)
 */
function normalizeMobile(mobile = "") {
  return String(mobile).replace(/\s+/g, "").trim();
}

function isDuplicateMobile(list, mobile, ignoreId = null) {
  const clean = normalizeMobile(mobile);
  if (!clean) return false;
  return list.some(
    (item) => normalizeMobile(item.mobile) === clean && item.id !== ignoreId
  );
}

/* ================================
   2. DATA CRUD FUNCTIONS (LocalStorage)
   ================================ */

// --- PARTY FUNCTIONS ---
export function getParties() {
  return getData(STORAGE_KEYS.PARTIES, []);
}

export function saveParty(payload, editId = null) {
  const list = getParties();

  if (isDuplicateMobile(list, payload.mobile, editId)) {
    alert("Yeh Mobile No pehle se maujood hai!");
    return { success: false };
  }

  if (editId) {
    const updated = list.map((item) =>
      item.id === editId ? { ...item, ...payload } : item
    );
    saveData(STORAGE_KEYS.PARTIES, updated);
    return { success: true, mode: "updated" };
  }

  const newParty = {
    id: generateId(),
    code: generateAutoCode(list, "P"),
    createdAt: new Date().toISOString(),
    ...payload
  };
  list.unshift(newParty);
  saveData(STORAGE_KEYS.PARTIES, list);
  return { success: true, mode: "created", code: newParty.code };
}

export function deleteParty(id) {
  const filtered = getParties().filter((item) => item.id !== id);
  saveData(STORAGE_KEYS.PARTIES, filtered);
  return filtered;
}

// --- KARIGAR FUNCTIONS ---
export function getKarigars() {
  return getData(STORAGE_KEYS.KARIGERS, []);
}

export function saveKarigar(payload, editId = null) {
  const list = getKarigars();

  if (isDuplicateMobile(list, payload.mobile, editId)) {
    alert("Yeh Mobile No pehle se maujood hai!");
    return { success: false };
  }

  if (editId) {
    const updated = list.map((item) =>
      item.id === editId ? { ...item, ...payload } : item
    );
    saveData(STORAGE_KEYS.KARIGERS, updated);
    return { success: true, mode: "updated" };
  }

  const newKarigar = {
    id: generateId(),
    code: generateAutoCode(list, "K"),
    createdAt: new Date().toISOString(),
    ...payload
  };
  list.unshift(newKarigar);
  saveData(STORAGE_KEYS.KARIGERS, list);
  return { success: true, mode: "created", code: newKarigar.code };
}

export function deleteKarigar(id) {
  const filtered = getKarigars().filter((item) => item.id !== id);
  saveData(STORAGE_KEYS.KARIGERS, filtered);
  return filtered;
}

// --- SUPPLIER FUNCTIONS ---
export function getSuppliers() {
  return getData(SUPPLIERS_STORAGE_KEY, []);
}

export function saveSupplier(payload, editId = null) {
  const list = getSuppliers();

  if (isDuplicateMobile(list, payload.mobile, editId)) {
    alert("Yeh Mobile No pehle se maujood hai!");
    return { success: false };
  }

  if (editId) {
    const updated = list.map((item) =>
      item.id === editId ? { ...item, ...payload } : item
    );
    saveData(SUPPLIERS_STORAGE_KEY, updated);
    return { success: true, mode: "updated" };
  }

  const newSupplier = {
    id: generateId(),
    code: generateAutoCode(list, "S"),
    createdAt: new Date().toISOString(),
    ...payload
  };
  list.unshift(newSupplier);
  saveData(SUPPLIERS_STORAGE_KEY, list);
  return { success: true, mode: "created", code: newSupplier.code };
}

export function deleteSupplier(id) {
  const filtered = getSuppliers().filter((item) => item.id !== id);
  saveData(SUPPLIERS_STORAGE_KEY, filtered);
  return filtered;
}

// --- MY FIRM FUNCTIONS (Multi-Firm Support) ---
export function getFirms() {
  return getData(FIRMS_STORAGE_KEY, []);
}

export function saveFirm(payload, editId = null) {
  const list = getFirms();

  if (editId) {
    const updated = list.map((item) =>
      item.id === editId ? { ...item, ...payload } : item
    );
    saveData(FIRMS_STORAGE_KEY, updated);
    return { success: true, mode: "updated" };
  }

  const newFirm = {
    id: generateId(),
    code: generateAutoCode(list, "F"),
    createdAt: new Date().toISOString(),
    ...payload
  };
  list.unshift(newFirm);
  saveData(FIRMS_STORAGE_KEY, list);
  return { success: true, mode: "created", code: newFirm.code };
}

export function deleteFirm(id) {
  const filtered = getFirms().filter((item) => item.id !== id);
  saveData(FIRMS_STORAGE_KEY, filtered);
  return filtered;
}

/* ================================
   3. UI RENDER HELPERS
   ================================ */

/**
 * Hamesha dikhne wale Register counts update karta hai
 */
function updateRegisterCounts() {
  const pEl = document.getElementById("regPartyCount");
  const kEl = document.getElementById("regKarigarCount");
  const sEl = document.getElementById("regSupplierCount");
  const fEl = document.getElementById("regFirmCount");

  if (pEl) pEl.textContent = getParties().length;
  if (kEl) kEl.textContent = getKarigars().length;
  if (sEl) sEl.textContent = getSuppliers().length;
  if (fEl) fEl.textContent = getFirms().length;
}

/**
 * Active tab ke hisab se list data return karta hai
 */
function getActiveList() {
  if (activeTab === "party") return getParties();
  if (activeTab === "karigar") return getKarigars();
  if (activeTab === "supplier") return getSuppliers();
  return getFirms();
}

/**
 * Right side ki List/Table render aur Search (Name ya Mobile) filter karta hai
 */
function renderMasterTable() {
  const tbody = document.getElementById("mastersTableBody");
  const countEl = document.getElementById("mastersFilteredCount");
  if (!tbody || !countEl) return;

  const list = getActiveList();
  const q = searchQuery.trim().toLowerCase();

  // Naam ya Mobile No se filter
  const filtered = q
    ? list.filter((item) => {
        const displayName = String(item.name || item.firmName || "").toLowerCase();
        const mobileStr = String(item.mobile || "").toLowerCase();
        return displayName.includes(q) || mobileStr.includes(q);
      })
    : list;

  const labelMap = {
    party: "Parties",
    karigar: "Karigars",
    supplier: "Suppliers",
    firm: "Firms"
  };
  countEl.textContent = `Showing ${filtered.length} of ${list.length} ${labelMap[activeTab]}`;

  if (filtered.length === 0) {
    const emptyColspan =
      activeTab === "party" || activeTab === "supplier" ? 5 : 4;
    tbody.innerHTML = `
      <tr>
        <td colspan="${emptyColspan}" class="empty-state">
          Koi record nahi mila. Left side wale form se naya add karein.
        </td>
      </tr>
    `;
    return;
  }

  if (activeTab === "party") {
    tbody.innerHTML = filtered
      .map(
        (item) => `
        <tr>
          <td>
            <div><strong>${escapeHTML(item.name)}</strong></div>
            <small class="code-tag">${escapeHTML(item.code || "P-001")}</small>
          </td>
          <td>${escapeHTML(item.mobile || "-")}</td>
          <td><span class="type-badge">${escapeHTML(item.type || "Direct")}</span></td>
          <td>${escapeHTML(item.agentName || "-")}</td>
          <td>
            <div class="action-btns">
              <button type="button" class="btn-sm edit-master-btn" data-id="${item.id}">Edit</button>
              <button type="button" class="btn-sm delete delete-master-btn" data-id="${item.id}">Delete</button>
            </div>
          </td>
        </tr>
      `
      )
      .join("");
  } else if (activeTab === "karigar") {
    tbody.innerHTML = filtered
      .map(
        (item) => `
        <tr>
          <td>
            <div><strong>${escapeHTML(item.name)}</strong></div>
            <small class="code-tag">${escapeHTML(item.code || "K-001")}</small>
          </td>
          <td>${escapeHTML(item.mobile || "-")}</td>
          <td>${escapeHTML(item.address || "-")}</td>
          <td>
            <div class="action-btns">
              <button type="button" class="btn-sm edit-master-btn" data-id="${item.id}">Edit</button>
              <button type="button" class="btn-sm delete delete-master-btn" data-id="${item.id}">Delete</button>
            </div>
          </td>
        </tr>
      `
      )
      .join("");
  } else if (activeTab === "supplier") {
    tbody.innerHTML = filtered
      .map(
        (item) => `
        <tr>
          <td>
            <div><strong>${escapeHTML(item.name)}</strong></div>
            <small class="code-tag">${escapeHTML(item.code || "S-001")}</small>
          </td>
          <td>${escapeHTML(item.mobile || "-")}</td>
          <td>${escapeHTML(item.gst || "-")}</td>
          <td>${escapeHTML(item.address || "-")}</td>
          <td>
            <div class="action-btns">
              <button type="button" class="btn-sm edit-master-btn" data-id="${item.id}">Edit</button>
              <button type="button" class="btn-sm delete delete-master-btn" data-id="${item.id}">Delete</button>
            </div>
          </td>
        </tr>
      `
      )
      .join("");
  } else {
    tbody.innerHTML = filtered
      .map(
        (item) => `
        <tr>
          <td>
            <div><strong>${escapeHTML(item.firmName)}</strong></div>
            <small class="code-tag">${escapeHTML(item.code || "F-001")}</small>
          </td>
          <td>${escapeHTML(item.gst || "-")}</td>
          <td>${escapeHTML(item.mobile || "-")}</td>
          <td>
            <div class="action-btns">
              <button type="button" class="btn-sm edit-master-btn" data-id="${item.id}">Edit</button>
              <button type="button" class="btn-sm delete delete-master-btn" data-id="${item.id}">Delete</button>
            </div>
          </td>
        </tr>
      `
      )
      .join("");
  }

  // Edit Button Events
  tbody.querySelectorAll(".edit-master-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = list.find((entry) => entry.id === btn.dataset.id);
      if (!target) return;
      editingId = target.id;
      renderMasters(target);
    });
  });

  // Delete Button Events
  tbody.querySelectorAll(".delete-master-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (activeTab === "party") deleteParty(btn.dataset.id);
      else if (activeTab === "karigar") deleteKarigar(btn.dataset.id);
      else if (activeTab === "supplier") deleteSupplier(btn.dataset.id);
      else deleteFirm(btn.dataset.id);

      if (editingId === btn.dataset.id) {
        editingId = null;
      }

      updateRegisterCounts();
      renderMasterTable();
      showToast("Record deleted.");
    });
  });
}

/**
 * Left Side (40%) Form HTML
 */
function buildLeftFormHtml(prefillItem) {
  const isEditing = Boolean(editingId && prefillItem);

  if (activeTab === "party") {
    const codePreview = isEditing
      ? prefillItem.code || "P-001"
      : generateAutoCode(getParties(), "P");

    return `
      <div class="panel-card-header">
        <h2 class="panel-card-title">${isEditing ? "Edit Party" : "Add New Party"}</h2>
        <span class="code-tag">${escapeHTML(codePreview)}</span>
      </div>

      <form id="masterEntryForm" class="master-form">
        <div class="input-group">
          <label for="pName">Party Name *</label>
          <input type="text" id="pName" placeholder="e.g., Shree Laxmi Sarees" value="${escapeHTML(prefillItem?.name || "")}" required />
        </div>

        <div class="form-two-col">
          <div class="input-group">
            <label for="pMobile">Mobile No *</label>
            <input type="tel" id="pMobile" placeholder="e.g., 9876543210" value="${escapeHTML(prefillItem?.mobile || "")}" required />
          </div>

          <div class="input-group">
            <label for="pGst">GST No</label>
            <input type="text" id="pGst" placeholder="e.g., 24AABCU9603R1ZM" value="${escapeHTML(prefillItem?.gst || "")}" />
          </div>
        </div>

        <div class="input-group">
          <label for="pAddress">Address</label>
          <input type="text" id="pAddress" placeholder="Shop / Market / City" value="${escapeHTML(prefillItem?.address || "")}" />
        </div>

        <div class="form-two-col">
          <div class="input-group">
            <label for="pType">Type *</label>
            <select id="pType" required>
              <option value="Direct" ${prefillItem?.type === "Direct" ? "selected" : ""}>Direct</option>
              <option value="Agent" ${prefillItem?.type === "Agent" ? "selected" : ""}>Agent</option>
            </select>
          </div>

          <div class="input-group">
            <label for="pAgentName">Agent Name</label>
            <input type="text" id="pAgentName" placeholder="Agent ka naam" value="${escapeHTML(prefillItem?.agentName || "")}" />
          </div>
        </div>

        <div class="form-actions">
          <button type="submit" class="btn-primary">
            ${isEditing ? "Update Party" : "Save Party"}
          </button>
          ${
            isEditing
              ? `<button type="button" id="cancelEditBtn" class="btn-secondary">Cancel</button>`
              : ""
          }
        </div>
      </form>
    `;
  }

  if (activeTab === "karigar") {
    const codePreview = isEditing
      ? prefillItem.code || "K-001"
      : generateAutoCode(getKarigars(), "K");

    return `
      <div class="panel-card-header">
        <h2 class="panel-card-title">${isEditing ? "Edit Karigar" : "Add New Karigar"}</h2>
        <span class="code-tag">${escapeHTML(codePreview)}</span>
      </div>

      <form id="masterEntryForm" class="master-form">
        <div class="input-group">
          <label for="kName">Karigar Name *</label>
          <input type="text" id="kName" placeholder="e.g., Rameshbhai Karigar" value="${escapeHTML(prefillItem?.name || "")}" required />
        </div>

        <div class="input-group">
          <label for="kMobile">Mobile No *</label>
          <input type="tel" id="kMobile" placeholder="e.g., 9876543210" value="${escapeHTML(prefillItem?.mobile || "")}" required />
        </div>

        <div class="input-group">
          <label for="kAddress">Address</label>
          <input type="text" id="kAddress" placeholder="Workshop / Area / City" value="${escapeHTML(prefillItem?.address || "")}" />
        </div>

        <div class="form-actions">
          <button type="submit" class="btn-primary">
            ${isEditing ? "Update Karigar" : "Save Karigar"}
          </button>
          ${
            isEditing
              ? `<button type="button" id="cancelEditBtn" class="btn-secondary">Cancel</button>`
              : ""
          }
        </div>
      </form>
    `;
  }

  if (activeTab === "supplier") {
    const codePreview = isEditing
      ? prefillItem.code || "S-001"
      : generateAutoCode(getSuppliers(), "S");

    return `
      <div class="panel-card-header">
        <h2 class="panel-card-title">${isEditing ? "Edit Supplier" : "Add New Supplier"}</h2>
        <span class="code-tag">${escapeHTML(codePreview)}</span>
      </div>

      <form id="masterEntryForm" class="master-form">
        <div class="input-group">
          <label for="sName">Supplier Name *</label>
          <input type="text" id="sName" placeholder="e.g., Kaveri Saree Mill" value="${escapeHTML(prefillItem?.name || "")}" required />
        </div>

        <div class="form-two-col">
          <div class="input-group">
            <label for="sMobile">Mobile No *</label>
            <input type="tel" id="sMobile" placeholder="e.g., 9876543210" value="${escapeHTML(prefillItem?.mobile || "")}" required />
          </div>

          <div class="input-group">
            <label for="sGst">GST No</label>
            <input type="text" id="sGst" placeholder="e.g., 24AAACK1234F1Z2" value="${escapeHTML(prefillItem?.gst || "")}" />
          </div>
        </div>

        <div class="input-group">
          <label for="sAddress">Address</label>
          <input type="text" id="sAddress" placeholder="Mill / Market / City" value="${escapeHTML(prefillItem?.address || "")}" />
        </div>

        <div class="form-actions">
          <button type="submit" class="btn-primary">
            ${isEditing ? "Update Supplier" : "Save Supplier"}
          </button>
          ${
            isEditing
              ? `<button type="button" id="cancelEditBtn" class="btn-secondary">Cancel</button>`
              : ""
          }
        </div>
      </form>
    `;
  }

  // 4. My Firm Form (Multi-Firm)
  const codePreview = isEditing
    ? prefillItem.code || "F-001"
    : generateAutoCode(getFirms(), "F");

  return `
    <div class="panel-card-header">
      <h2 class="panel-card-title">${isEditing ? "Edit Firm" : "Add New Firm"}</h2>
      <span class="code-tag">${escapeHTML(codePreview)}</span>
    </div>

    <form id="masterEntryForm" class="master-form">
      <div class="input-group">
        <label for="fName">Firm Name *</label>
        <input type="text" id="fName" placeholder="e.g., WEAVORA Saree House" value="${escapeHTML(prefillItem?.firmName || "")}" required />
      </div>

      <div class="form-two-col">
        <div class="input-group">
          <label for="fMobile">Mobile No *</label>
          <input type="tel" id="fMobile" placeholder="e.g., 9825012345" value="${escapeHTML(prefillItem?.mobile || "")}" required />
        </div>

        <div class="input-group">
          <label for="fGst">GST No</label>
          <input type="text" id="fGst" placeholder="e.g., 24AAACW1234F1Z5" value="${escapeHTML(prefillItem?.gst || "")}" />
        </div>
      </div>

      <div class="input-group">
        <label for="fAddress">Address</label>
        <input type="text" id="fAddress" placeholder="Full Firm Address" value="${escapeHTML(prefillItem?.address || "")}" />
      </div>

      <div class="form-actions">
        <button type="submit" class="btn-primary">
          ${isEditing ? "Update Firm" : "Save Firm"}
        </button>
        ${
          isEditing
            ? `<button type="button" id="cancelEditBtn" class="btn-secondary">Cancel</button>`
            : ""
        }
      </div>
    </form>
  `;
}

/**
 * Right Side (60%) List Table HTML
 */
function buildRightTableHtml() {
  let headersHtml = "";

  if (activeTab === "party") {
    headersHtml = `
      <th>Name</th>
      <th>Mobile</th>
      <th>Type</th>
      <th>Agent Name</th>
      <th>Actions</th>
    `;
  } else if (activeTab === "karigar") {
    headersHtml = `
      <th>Name</th>
      <th>Mobile</th>
      <th>Address</th>
      <th>Actions</th>
    `;
  } else if (activeTab === "supplier") {
    headersHtml = `
      <th>Name</th>
      <th>Mobile</th>
      <th>GST No</th>
      <th>Address</th>
      <th>Actions</th>
    `;
  } else {
    headersHtml = `
      <th>Firm Name</th>
      <th>GST</th>
      <th>Mobile</th>
      <th>Actions</th>
    `;
  }

  return `
    <div class="panel-card masters-right-card">
      <div class="table-toolbar">
        <span id="mastersFilteredCount" class="record-count"></span>
        <input
          type="search"
          id="mastersSearchInput"
          class="search-input"
          placeholder="Search by Name or Mobile..."
          value="${escapeHTML(searchQuery)}"
        />
      </div>

      <div class="masters-table-scroll">
        <table class="data-table">
          <thead>
            <tr>${headersHtml}</tr>
          </thead>
          <tbody id="mastersTableBody"></tbody>
        </table>
      </div>
    </div>
  `;
}

/* ================================
   4. MAIN EXPORT FUNCTION
   ================================ */
export function renderMasters(prefillItem = null) {
  const appContent = document.getElementById("app-content");

  const html = `
    <div class="masters-shell">
      <!-- Top Bar + 4 Tabs -->
      <div class="masters-topbar">
        <div>
          <p class="workspace-kicker">MASTERS DIRECTORY</p>
          <h1 class="workspace-title" style="margin-bottom:0;">Masters</h1>
        </div>

        <div class="tab-bar" role="tablist">
          <button type="button" class="tab-btn ${activeTab === "party" ? "active" : ""}" data-tab="party">
            1. Party
          </button>
          <button type="button" class="tab-btn ${activeTab === "karigar" ? "active" : ""}" data-tab="karigar">
            2. Karigar
          </button>
          <button type="button" class="tab-btn ${activeTab === "supplier" ? "active" : ""}" data-tab="supplier">
            3. Supplier
          </button>
          <button type="button" class="tab-btn ${activeTab === "firm" ? "active" : ""}" data-tab="firm">
            4. My Firm
          </button>
        </div>
      </div>

      <!-- Always Visible Register Summary -->
      <div class="register-strip">
        <div class="register-pill">
          <span>Total Parties:</span>
          <strong id="regPartyCount">${getParties().length}</strong>
        </div>
        <div class="register-pill">
          <span>Total Karigars:</span>
          <strong id="regKarigarCount">${getKarigars().length}</strong>
        </div>
        <div class="register-pill">
          <span>Total Suppliers:</span>
          <strong id="regSupplierCount">${getSuppliers().length}</strong>
        </div>
        <div class="register-pill">
          <span>Total Firms:</span>
          <strong id="regFirmCount">${getFirms().length}</strong>
        </div>
      </div>

      <!-- Fixed 40% Left Form / 60% Right Scrollable List -->
      <div class="masters-split">
        <div class="panel-card masters-left-card">
          ${buildLeftFormHtml(prefillItem)}
        </div>

        ${buildRightTableHtml()}
      </div>
    </div>
  `;

  if (appContent) {
    appContent.innerHTML = html;

    // Tab Switch Events
    appContent.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeTab = btn.dataset.tab;
        editingId = null;
        searchQuery = "";
        renderMasters();
      });
    });

    // Form Submit Handler
    const form = document.getElementById("masterEntryForm");
    if (form) {
      form.addEventListener("submit", (e) => {
        e.preventDefault();

        if (activeTab === "party") {
          const payload = {
            name: document.getElementById("pName").value.trim(),
            mobile: document.getElementById("pMobile").value.trim(),
            gst: document.getElementById("pGst").value.trim(),
            address: document.getElementById("pAddress").value.trim(),
            type: document.getElementById("pType").value,
            agentName: document.getElementById("pAgentName").value.trim()
          };

          if (!payload.name || !payload.mobile) return;

          const res = saveParty(payload, editingId);
          if (!res.success) {
            document.getElementById("pMobile").focus();
            return;
          }

          editingId = null;
          showToast(
            res.mode === "updated"
              ? "Party updated!"
              : `Party saved (${res.code})`
          );
          renderMasters();
        } else if (activeTab === "karigar") {
          const payload = {
            name: document.getElementById("kName").value.trim(),
            mobile: document.getElementById("kMobile").value.trim(),
            address: document.getElementById("kAddress").value.trim()
          };

          if (!payload.name || !payload.mobile) return;

          const res = saveKarigar(payload, editingId);
          if (!res.success) {
            document.getElementById("kMobile").focus();
            return;
          }

          editingId = null;
          showToast(
            res.mode === "updated"
              ? "Karigar updated!"
              : `Karigar saved (${res.code})`
          );
          renderMasters();
        } else if (activeTab === "supplier") {
          const payload = {
            name: document.getElementById("sName").value.trim(),
            mobile: document.getElementById("sMobile").value.trim(),
            gst: document.getElementById("sGst").value.trim(),
            address: document.getElementById("sAddress").value.trim()
          };

          if (!payload.name || !payload.mobile) return;

          const res = saveSupplier(payload, editingId);
          if (!res.success) {
            document.getElementById("sMobile").focus();
            return;
          }

          editingId = null;
          showToast(
            res.mode === "updated"
              ? "Supplier updated!"
              : `Supplier saved (${res.code})`
          );
          renderMasters();
        } else if (activeTab === "firm") {
          const payload = {
            firmName: document.getElementById("fName").value.trim(),
            mobile: document.getElementById("fMobile").value.trim(),
            gst: document.getElementById("fGst").value.trim(),
            address: document.getElementById("fAddress").value.trim()
          };

          if (!payload.firmName || !payload.mobile) return;

          const res = saveFirm(payload, editingId);
          editingId = null;
          showToast(
            res.mode === "updated"
              ? "Firm updated!"
              : `Firm saved (${res.code})`
          );
          renderMasters();
        }
      });
    }

    // Cancel Edit
    const cancelBtn = document.getElementById("cancelEditBtn");
    if (cancelBtn) {
      cancelBtn.addEventListener("click", () => {
        editingId = null;
        renderMasters();
      });
    }

    // Live Search by Name or Mobile
    const searchInput = document.getElementById("mastersSearchInput");
    if (searchInput) {
      searchInput.addEventListener("input", (e) => {
        searchQuery = e.target.value;
        renderMasterTable();
      });
    }

    renderMasterTable();
  }

  return html;
}
