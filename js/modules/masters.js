import {
  STORAGE_KEYS,
  getData,
  addRecord,
  updateRecord,
  deleteRecord
} from "../db.js";

let activeTab = "party"; // "party" | "kariger"
let editingId = null;
let searchQuery = "";

function escapeHTML(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getActiveStorageKey() {
  return activeTab === "party" ? STORAGE_KEYS.PARTIES : STORAGE_KEYS.KARIGERS;
}

/**
 * Table rows ko filter karke render karta hai
 */
function renderRows() {
  const tbody = document.getElementById("mastersTableBody");
  const countEl = document.getElementById("mastersRecordCount");
  if (!tbody || !countEl) return;

  const list = getData(getActiveStorageKey());
  const q = searchQuery.trim().toLowerCase();

  const filtered = q
    ? list.filter((item) =>
        Object.values(item).some((val) =>
          String(val).toLowerCase().includes(q)
        )
      )
    : list;

  const label = activeTab === "party" ? "Parties" : "Karigers";
  countEl.textContent = `Showing ${filtered.length} of ${list.length} ${label}`;

  if (filtered.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="5" class="empty-state">
          Koi ${activeTab === "party" ? "Party" : "Kariger"} record nahi mila.
          Left side wale form se naya add karein.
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
          <td><strong>${escapeHTML(item.name)}</strong></td>
          <td><span class="type-badge">${escapeHTML(item.type)}</span></td>
          <td>${escapeHTML(item.city || "-")}</td>
          <td>${escapeHTML(item.mobile || "-")}</td>
          <td>
            <div class="action-btns">
              <button type="button" class="btn-sm edit-btn" data-id="${item.id}">Edit</button>
              <button type="button" class="btn-sm delete delete-btn" data-id="${item.id}">Delete</button>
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
          <td><strong>${escapeHTML(item.name)}</strong></td>
          <td><span class="type-badge">${escapeHTML(item.workType)}</span></td>
          <td>&#8377; ${escapeHTML(item.rate || "0")}</td>
          <td>${escapeHTML(item.mobile || "-")}</td>
          <td>
            <div class="action-btns">
              <button type="button" class="btn-sm edit-btn" data-id="${item.id}">Edit</button>
              <button type="button" class="btn-sm delete delete-btn" data-id="${item.id}">Delete</button>
            </div>
          </td>
        </tr>
      `
      )
      .join("");
  }

  bindTableActions();
}

function bindTableActions() {
  const tbody = document.getElementById("mastersTableBody");
  if (!tbody) return;

  tbody.querySelectorAll(".edit-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const list = getData(getActiveStorageKey());
      const item = list.find((entry) => entry.id === btn.dataset.id);
      if (!item) return;
      editingId = item.id;
      renderMasters(item);
    });
  });

  tbody.querySelectorAll(".delete-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      deleteRecord(getActiveStorageKey(), btn.dataset.id);
      if (editingId === btn.dataset.id) {
        editingId = null;
      }
      renderRows();
    });
  });
}

/**
 * Masters module ka HTML return karta hai aur #app-content ke andar daalta hai
 */
export function renderMasters(prefillItem = null) {
  const appContent = document.getElementById("app-content");
  const isParty = activeTab === "party";
  const isEditing = Boolean(editingId && prefillItem);

  const formFieldsHtml = isParty
    ? `
      <div class="input-group">
        <label for="mName">Party Name *</label>
        <input type="text" id="mName" placeholder="e.g., Shree Laxmi Sarees" value="${escapeHTML(prefillItem?.name || "")}" required />
      </div>
      <div class="input-group">
        <label for="mType">Party Type</label>
        <select id="mType">
          <option value="Buyer" ${prefillItem?.type === "Buyer" ? "selected" : ""}>Buyer (Wholesale)</option>
          <option value="Supplier" ${prefillItem?.type === "Supplier" ? "selected" : ""}>Supplier (Mill / Weaver)</option>
        </select>
      </div>
      <div class="input-group">
        <label for="mCity">City / Market</label>
        <input type="text" id="mCity" placeholder="e.g., Surat Ring Road" value="${escapeHTML(prefillItem?.city || "")}" />
      </div>
      <div class="input-group">
        <label for="mMobile">Mobile Number</label>
        <input type="tel" id="mMobile" placeholder="e.g., 9876543210" value="${escapeHTML(prefillItem?.mobile || "")}" />
      </div>
    `
    : `
      <div class="input-group">
        <label for="mName">Kariger Name *</label>
        <input type="text" id="mName" placeholder="e.g., Rameshbhai Artisan" value="${escapeHTML(prefillItem?.name || "")}" required />
      </div>
      <div class="input-group">
        <label for="mWorkType">Work Category</label>
        <select id="mWorkType">
          <option value="Embroidery" ${prefillItem?.workType === "Embroidery" ? "selected" : ""}>Embroidery</option>
          <option value="Dyeing" ${prefillItem?.workType === "Dyeing" ? "selected" : ""}>Dyeing</option>
          <option value="Handwork / Zari" ${prefillItem?.workType === "Handwork / Zari" ? "selected" : ""}>Handwork / Zari</option>
          <option value="Finishing &amp; Packing" ${prefillItem?.workType === "Finishing & Packing" ? "selected" : ""}>Finishing &amp; Packing</option>
        </select>
      </div>
      <div class="input-group">
        <label for="mRate">Rate per Saree (&#8377;)</label>
        <input type="number" id="mRate" min="0" placeholder="e.g., 120" value="${escapeHTML(prefillItem?.rate || "")}" />
      </div>
      <div class="input-group">
        <label for="mMobile">Mobile Number</label>
        <input type="tel" id="mMobile" placeholder="e.g., 9876543210" value="${escapeHTML(prefillItem?.mobile || "")}" />
      </div>
    `;

  const tableHeadHtml = isParty
    ? `
      <th>Party Name</th>
      <th>Type</th>
      <th>City / Market</th>
      <th>Mobile</th>
      <th>Actions</th>
    `
    : `
      <th>Kariger Name</th>
      <th>Work Type</th>
      <th>Rate / Saree</th>
      <th>Mobile</th>
      <th>Actions</th>
    `;

  const html = `
    <div class="module-topbar">
      <div>
        <p class="workspace-kicker">MASTERS DIRECTORY</p>
        <h1 class="workspace-title">Party &amp; Kariger Masters</h1>
      </div>

      <div class="tab-bar" role="tablist">
        <button type="button" class="tab-btn ${isParty ? "active" : ""}" data-tab="party">
          Party Master
        </button>
        <button type="button" class="tab-btn ${!isParty ? "active" : ""}" data-tab="kariger">
          Kariger Master
        </button>
      </div>
    </div>

    <div class="masters-grid">
      <!-- Add / Edit Form -->
      <div class="panel-card">
        <h2 class="panel-card-title">
          ${isEditing ? "Edit" : "Add New"} ${isParty ? "Party" : "Kariger"}
        </h2>

        <form id="masterForm" class="master-form">
          ${formFieldsHtml}
          <div class="form-actions">
            <button type="submit" class="btn-primary">
              ${isEditing ? "Update Record" : `Save ${isParty ? "Party" : "Kariger"}`}
            </button>
            ${
              isEditing
                ? `<button type="button" id="cancelEditBtn" class="btn-secondary">Cancel</button>`
                : ""
            }
          </div>
        </form>
      </div>

      <!-- Saved Records Table -->
      <div class="panel-card">
        <div class="table-toolbar">
          <span id="mastersRecordCount" class="record-count"></span>
          <input
            type="search"
            id="mastersSearch"
            class="search-input"
            placeholder="Search ${isParty ? "party" : "kariger"}..."
            value="${escapeHTML(searchQuery)}"
          />
        </div>

        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>${tableHeadHtml}</tr>
            </thead>
            <tbody id="mastersTableBody"></tbody>
          </table>
        </div>
      </div>
    </div>
  `;

  if (appContent) {
    appContent.innerHTML = html;

    // Tab switching
    appContent.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeTab = btn.dataset.tab;
        editingId = null;
        searchQuery = "";
        renderMasters();
      });
    });

    // Save / Update form submit
    const masterForm = document.getElementById("masterForm");
    masterForm.addEventListener("submit", (e) => {
      e.preventDefault();

      const payload = isParty
        ? {
            name: document.getElementById("mName").value.trim(),
            type: document.getElementById("mType").value,
            city: document.getElementById("mCity").value.trim(),
            mobile: document.getElementById("mMobile").value.trim()
          }
        : {
            name: document.getElementById("mName").value.trim(),
            workType: document.getElementById("mWorkType").value,
            rate: document.getElementById("mRate").value.trim(),
            mobile: document.getElementById("mMobile").value.trim()
          };

      if (!payload.name) return;

      if (editingId) {
        updateRecord(getActiveStorageKey(), editingId, payload);
        editingId = null;
      } else {
        addRecord(getActiveStorageKey(), payload);
      }

      renderMasters();
    });

    // Cancel edit
    const cancelBtn = document.getElementById("cancelEditBtn");
    if (cancelBtn) {
      cancelBtn.addEventListener("click", () => {
        editingId = null;
        renderMasters();
      });
    }

    // Live Search
    const searchInput = document.getElementById("mastersSearch");
    searchInput.addEventListener("input", (e) => {
      searchQuery = e.target.value;
      renderRows();
    });

    renderRows();
  }

  return html;
}
