import {
  STORAGE_KEYS,
  getData,
  saveData,
  generateId
} from "../db.js";

// My Firm ke liye fixed storage key & fixed ID
const FIRM_STORAGE_KEY = "weavora_my_firm";
const FIXED_FIRM_ID = "FIRM-001";

// Module State
let activeTab = "party"; // "party" | "karigar" | "firm"
let editingId = null;
let searchQuery = "";

/* ================================
   UTILITY HELPERS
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
 * Auto ID generator (e.g. P-001, K-001)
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
 * Mobile number normalization & duplicate check
 */
function normalizeMobile(mobile = "") {
  return String(mobile).replace(/\s+/g, "").trim();
}

function isDuplicateMobile(list, mobile, ignoreId = null) {
  const clean = normalizeMobile(mobile);
  if (!clean) return false;
  return list.some(
    (item) =>
      normalizeMobile(item.mobile) === clean && item.id !== ignoreId
  );
}

/* ================================
   CRUD DATA FUNCTIONS (LocalStorage)
   ================================ */

// --- PARTY CRUD ---
function getParties() {
  return getData(STORAGE_KEYS.PARTIES, []);
}

function savePartyRecord(payload, editId = null) {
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

function deletePartyRecord(id) {
  const filtered = getParties().filter((item) => item.id !== id);
  saveData(STORAGE_KEYS.PARTIES, filtered);
}

// --- KARIGAR CRUD ---
function getKarigars() {
  return getData(STORAGE_KEYS.KARIGERS, []);
}

function saveKarigarRecord(payload, editId = null) {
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

function deleteKarigarRecord(id) {
  const filtered = getKarigars().filter((item) => item.id !== id);
  saveData(STORAGE_KEYS.KARIGERS, filtered);
}

// --- MY FIRM CRUD ---
function getMyFirm() {
  return getData(FIRM_STORAGE_KEY, {
    id: FIXED_FIRM_ID,
    firmName: "",
    mobile: "",
    gst: "",
    address: ""
  });
}

function saveMyFirm(payload) {
  const firmObj = {
    id: FIXED_FIRM_ID,
    ...payload,
    updatedAt: new Date().toISOString()
  };
  saveData(FIRM_STORAGE_KEY, firmObj);
  return firmObj;
}

/* ================================
   UI RENDERING FUNCTIONS
   ================================ */

/**
 * Tabs ke neeche wala Register count update karta hai
 */
function updateRegisterCounts() {
  const pCount = document.getElementById("regPartyCount");
  const kCount = document.getElementById("regKarigarCount");
  if (pCount) pCount.textContent = getParties().length;
  if (kCount) kCount.textContent = getKarigars().length;
}

/**
 * Right side ki List/Table render aur filter karta hai (Name ya Mobile se)
 */
function renderMasterTable() {
  const tbody = document.getElementById("mastersTableBody");
  const listCountEl = document.getElementById("mastersFilteredCount");
  if (!tbody || !listCountEl) return;

  const isParty = activeTab === "party";
  const list = isParty ? getParties() : getKarigars();
  const q = searchQuery.trim().toLowerCase();

  // Name ya Mobile No se filter
  const filtered = q
    ? list.filter((item) => {
        const nameMatch = String(item.name || "").toLowerCase().includes(q);
        const mobileMatch = String(item.mobile || "").toLowerCase().includes(q);
        return nameMatch || mobileMatch;
      })
    : list;

  listCountEl.textContent = `${filtered.length} of ${list.length} ${
    isParty ? "Parties" : "Karigars"
  }`;

  if (filtered.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="5" class="empty-state">
          Koi ${isParty ? "Party" : "Karigar"} record nahi mila. Left form se naya add karein.
        </td>
      </tr>
    `;
    return;
  }

  if (isParty) {
    tbody.innerHTML = filtered
      .map(
        (item) => `
        <tr>
          <td>
            <div><strong>${escapeHTML(item.name)}</strong></div>
            <small class="code-tag">${escapeHTML(item.code || "P-000")}</small>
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
  } else {
    tbody.innerHTML = filtered
      .map(
        (item) => `
        <tr>
          <td>
            <div><strong>${escapeHTML(item.name)}</strong></div>
            <small class="code-tag">${escapeHTML(item.code || "K-000")}</small>
          </td>
          <td><span class="type-badge">${escapeHTML(item.workStage || "-")}</span></td>
          <td><strong>${escapeHTML(item.qty || "0")}</strong></td>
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

  // Bind Edit & Delete buttons
  tbody.querySelectorAll(".edit-master-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = list.find((entry) => entry.id === btn.dataset.id);
      if (!target) return;
      editingId = target.id;
      renderMasters(target);
    });
  });

  tbody.querySelectorAll(".delete-master-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (isParty) {
        deletePartyRecord(btn.dataset.id);
      } else {
        deleteKarigarRecord(btn.dataset.id);
      }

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
 * Left Form HTML generator (Party / Karigar / My Firm)
 */
function buildLeftFormHtml(prefillItem) {
  if (activeTab === "party") {
    const isEditing = Boolean(editingId && prefillItem);
    const nextCode = isEditing
      ? prefillItem.code || "P-001"
      : generateAutoCode(getParties(), "P");

    return `
      <div class="panel-card-header">
        <h2 class="panel-card-title">${isEditing ? "Edit Party" : "Add New Party"}</h2>
        <span class="code-tag">${escapeHTML(nextCode)}</span>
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
            <input type="text" id="pAgentName" placeholder="Agent ka naam (agar ho)" value="${escapeHTML(prefillItem?.agentName || "")}" />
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
    const isEditing = Boolean(editingId && prefillItem);
    const nextCode = isEditing
      ? prefillItem.code || "K-001"
      : generateAutoCode(getKarigars(), "K");
    const stages = [
      "Cutting",
      "Embroidery",
      "Calender",
      "Stone",
      "Jhalar",
      "Dyeing",
      "Finishing"
    ];

    return `
      <div class="panel-card-header">
        <h2 class="panel-card-title">${isEditing ? "Edit Karigar" : "Add New Karigar"}</h2>
        <span class="code-tag">${escapeHTML(nextCode)}</span>
      </div>

      <form id="masterEntryForm" class="master-form">
        <div class="input-group">
          <label for="kName">Karigar Name *</label>
          <input type="text" id="kName" placeholder="e.g., Rameshbhai Karigar" value="${escapeHTML(prefillItem?.name || "")}" required />
        </div>

        <div class="form-two-col">
          <div class="input-group">
            <label for="kStage">Work Stage *</label>
            <select id="kStage" required>
              ${stages
                .map(
                  (st) =>
                    `<option value="${st}" ${prefillItem?.workStage === st ? "selected" : ""}>${st}</option>`
                )
                .join("")}
            </select>
          </div>

          <div class="input-group">
            <label for="kQty">Qty (Pcs)</label>
            <input type="number" id="kQty" min="0" placeholder="e.g., 100" value="${escapeHTML(prefillItem?.qty ?? "")}" />
          </div>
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

  // My Firm Form
  const firm = getMyFirm();
  return `
    <div class="panel-card-header">
      <h2 class="panel-card-title">My Firm Details</h2>
      <span class="code-tag">${FIXED_FIRM_ID}</span>
    </div>

    <form id="masterEntryForm" class="master-form">
      <div class="input-group">
        <label for="fName">Firm Name *</label>
        <input type="text" id="fName" placeholder="e.g., WEAVORA Saree House" value="${escapeHTML(firm.firmName || "")}" required />
      </div>

      <div class="form-two-col">
        <div class="input-group">
          <label for="fMobile">Mobile No *</label>
          <input type="tel" id="fMobile" placeholder="e.g., 9825012345" value="${escapeHTML(firm.mobile || "")}" required />
        </div>

        <div class="input-group">
          <label for="fGst">GST No</label>
          <input type="text" id="fGst" placeholder="e.g., 24AAACW1234F1Z5" value="${escapeHTML(firm.gst || "")}" />
        </div>
      </div>

      <div class="input-group">
        <label for="fAddress">Address</label>
        <input type="text" id="fAddress" placeholder="Full Firm Address" value="${escapeHTML(firm.address || "")}" />
      </div>

      <div class="form-actions">
        <button type="submit" class="btn-primary">Save My Firm</button>
      </div>
    </form>
  `;
}

/**
 * Right Panel HTML generator (Table for Party/Karigar OR Firm Preview Card)
 */
function buildRightPanelHtml() {
  if (activeTab === "firm") {
    const firm = getMyFirm();
    return `
      <div class="panel-card masters-right-card">
        <div class="table-toolbar">
          <h2 class="panel-card-title table-title-inline">Saved Firm Profile</h2>
          <span class="type-badge">Fixed ID: ${FIXED_FIRM_ID}</span>
        </div>

        <div class="masters-table-scroll">
          <div class="firm-preview-box">
            <div class="firm-preview-top">
              <div class="lh-brand">WEAVORA</div>
              <span class="code-tag">${FIXED_FIRM_ID}</span>
            </div>
            <div class="firm-detail-grid">
              <div class="firm-detail-item">
                <small>Firm Name</small>
                <strong>${escapeHTML(firm.firmName || "Abhi set nahi hai")}</strong>
              </div>
              <div class="firm-detail-item">
                <small>Mobile No</small>
                <strong>${escapeHTML(firm.mobile || "-")}</strong>
              </div>
              <div class="firm-detail-item">
                <small>GST No</small>
                <strong>${escapeHTML(firm.gst || "-")}</strong>
              </div>
              <div class="firm-detail-item">
                <small>Address</small>
                <strong>${escapeHTML(firm.address || "-")}</strong>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  const isParty = activeTab === "party";
  const tableHeaders = isParty
    ? `
      <th>Name</th>
      <th>Mobile</th>
      <th>Type</th>
      <th>Agent Name</th>
      <th>Actions</th>
    `
    : `
      <th>Name</th>
      <th>Work Stage</th>
      <th>Qty</th>
      <th>Mobile</th>
      <th>Actions</th>
    `;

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
            <tr>${tableHeaders}</tr>
          </thead>
          <tbody id="mastersTableBody"></tbody>
        </table>
      </div>
    </div>
  `;
}

/**
 * Main Export: Masters Module ko #app-content me render karta hai
 */
export function renderMasters(prefillItem = null) {
  const appContent = document.getElementById("app-content");
  const partiesTotal = getParties().length;
  const karigarsTotal = getKarigars().length;

  const html = `
    <div class="masters-shell">
      <!-- Top Bar + 3 Tabs -->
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
          <button type="button" class="tab-btn ${activeTab === "firm" ? "active" : ""}" data-tab="firm">
            3. My Firm
          </button>
        </div>
      </div>

      <!-- Always Visible Register Strip -->
      <div class="register-strip">
        <div class="register-pill">
          <span>Total Parties:</span>
          <strong id="regPartyCount">${partiesTotal}</strong>
        </div>
        <div class="register-pill">
          <span>Total Karigars:</span>
          <strong id="regKarigarCount">${karigarsTotal}</strong>
        </div>
      </div>

      <!-- Fixed 40% Form / 60% List Split -->
      <div class="masters-split">
        <div class="panel-card masters-left-card">
          ${buildLeftFormHtml(prefillItem)}
        </div>

        ${buildRightPanelHtml()}
      </div>
    </div>
  `;

  if (appContent) {
    appContent.innerHTML = html;

    // 1. Tab Switching Events
    appContent.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeTab = btn.dataset.tab;
        editingId = null;
        searchQuery = "";
        renderMasters();
      });
    });

    // 2. Form Submit Event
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

          const res = savePartyRecord(payload, editingId);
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
            workStage: document.getElementById("kStage").value,
            qty: Number(document.getElementById("kQty").value || 0),
            mobile: document.getElementById("kMobile").value.trim(),
            address: document.getElementById("kAddress").value.trim()
          };

          if (!payload.name || !payload.mobile) return;

          const res = saveKarigarRecord(payload, editingId);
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
        } else if (activeTab === "firm") {
          const payload = {
            firmName: document.getElementById("fName").value.trim(),
            mobile: document.getElementById("fMobile").value.trim(),
            gst: document.getElementById("fGst").value.trim(),
            address: document.getElementById("fAddress").value.trim()
          };

          if (!payload.firmName || !payload.mobile) return;

          saveMyFirm(payload);
          showToast("My Firm details saved!");
          renderMasters();
        }
      });
    }

    // 3. Cancel Edit Button
    const cancelBtn = document.getElementById("cancelEditBtn");
    if (cancelBtn) {
      cancelBtn.addEventListener("click", () => {
        editingId = null;
        renderMasters();
      });
    }

    // 4. Search Input (Party & Karigar tabs)
    const searchInput = document.getElementById("mastersSearchInput");
    if (searchInput) {
      searchInput.addEventListener("input", (e) => {
        searchQuery = e.target.value;
        renderMasterTable();
      });
    }

    if (activeTab !== "firm") {
      renderMasterTable();
    }
  }

  return html;
}
