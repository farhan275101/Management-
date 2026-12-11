import {
  STORAGE_KEYS,
  getData,
  getStockInList,
  getJobWorkList,
  saveJobWorkOut,
  completeJobWorkIn,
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

function getTodayDate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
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

let currentFilter = "All"; // "All" | "Pending" | "Completed"

function renderJobWorkTable() {
  const tbody = document.getElementById("jobWorkTableBody");
  const countEl = document.getElementById("jobWorkCount");
  if (!tbody || !countEl) return;

  const list = getJobWorkList();
  const pendingCount = list.filter((i) => i.status === "Pending").length;
  const completedCount = list.filter((i) => i.status === "Completed").length;

  const filtered =
    currentFilter === "All"
      ? list
      : list.filter((i) => i.status === currentFilter);

  countEl.textContent = `Pending: ${pendingCount} • Completed: ${completedCount}`;

  if (filtered.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" class="empty-state">
          Koi Job Work record nahi mila. Upar Job Work OUT form se entry karein.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = filtered
    .map((item) => {
      const isPending = item.status === "Pending";
      const badgeClass = isPending ? "status-pending" : "status-completed";

      return `
        <tr>
          <td><strong>${escapeHTML(item.lotNo)}</strong></td>
          <td>${escapeHTML(item.stage)}</td>
          <td>${escapeHTML(item.worker)}</td>
          <td><strong>${escapeHTML(item.qty)} Pcs</strong></td>
          <td>
            ${
              isPending
                ? "-"
                : `<span><strong>${escapeHTML(item.receivedQty)} Pcs</strong> <small style="color:var(--muted)">(Wastage: ${escapeHTML(item.wastage)})</small></span>`
            }
          </td>
          <td><span class="status-badge ${badgeClass}">${escapeHTML(item.status)}</span></td>
          <td>
            <div class="action-btns">
              ${
                isPending
                  ? `<button type="button" class="btn-sm primary receive-btn" data-id="${item.id}">Receive</button>`
                  : ""
              }
              <button type="button" class="btn-sm delete delete-jw-btn" data-id="${item.id}">Delete</button>
            </div>
          </td>
        </tr>
      `;
    })
    .join("");

  // Receive button -> Modal open
  tbody.querySelectorAll(".receive-btn").forEach((btn) => {
    btn.addEventListener("click", () => openReceiveModal(btn.dataset.id));
  });

  // Delete button
  tbody.querySelectorAll(".delete-jw-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      deleteRecord(STORAGE_KEYS.JOB_WORK, btn.dataset.id);
      renderJobWorkTable();
    });
  });
}

function openReceiveModal(jobId) {
  const list = getJobWorkList();
  const job = list.find((item) => item.id === jobId);
  if (!job) return;

  const modal = document.getElementById("receiveJobModal");
  const infoEl = document.getElementById("receiveModalInfo");
  const recInput = document.getElementById("jwReceivedQty");
  const wastInput = document.getElementById("jwWastageQty");
  const form = document.getElementById("receiveJobForm");

  form.dataset.jobId = job.id;
  infoEl.textContent = `${job.lotNo} • ${job.stage} • Worker: ${job.worker} (Sent: ${job.qty} Pcs)`;
  recInput.value = job.qty;
  recInput.max = job.qty;
  wastInput.value = 0;

  // Received qty badalne par wastage auto-calculate ho (manual edit bhi allowed)
  recInput.oninput = () => {
    const rec = Number(recInput.value) || 0;
    const diff = Math.max(0, Number(job.qty) - rec);
    wastInput.value = diff;
  };

  modal.classList.add("show");
  recInput.focus();
}

export function renderJobWork() {
  const appContent = document.getElementById("app-content");
  const stockLots = getStockInList();
  const karigers = getData(STORAGE_KEYS.KARIGERS, []);

  const lotOptions =
    stockLots.length > 0
      ? stockLots
          .map(
            (lot) =>
              `<option value="${escapeHTML(lot.lotNo)}">${escapeHTML(lot.lotNo)} (${escapeHTML(lot.qty)} Pcs — ${escapeHTML(lot.sourceName)})</option>`
          )
          .join("")
      : `<option value="">-- Pehle Stock IN me Lot add karein --</option>`;

  const karigerSuggestions = karigers
    .map((k) => `<option value="${escapeHTML(k.name)}"></option>`)
    .join("");

  const html = `
    <div class="module-topbar">
      <div>
        <p class="workspace-kicker">PRODUCTION &amp; PROCESSING</p>
        <h1 class="workspace-title">Job Work (OUT / IN)</h1>
      </div>

      <div class="tab-bar" role="tablist">
        <button type="button" class="tab-btn jw-filter-btn ${currentFilter === "All" ? "active" : ""}" data-filter="All">All</button>
        <button type="button" class="tab-btn jw-filter-btn ${currentFilter === "Pending" ? "active" : ""}" data-filter="Pending">Pending (IN)</button>
        <button type="button" class="tab-btn jw-filter-btn ${currentFilter === "Completed" ? "active" : ""}" data-filter="Completed">Completed</button>
      </div>
    </div>

    <div class="stock-stack">
      <!-- Job Work OUT Form -->
      <div class="panel-card">
        <h2 class="panel-card-title">Job Work OUT (Maal Bhejein)</h2>

        <form id="jobWorkOutForm" class="stock-form">
          <div class="stock-form-grid">
            <div class="input-group">
              <label for="jwLotNo">Lot No *</label>
              <select id="jwLotNo" required>
                ${lotOptions}
              </select>
            </div>

            <div class="input-group">
              <label for="jwStage">Stage *</label>
              <select id="jwStage" required>
                <option value="Dyeing">Dyeing</option>
                <option value="Embroidery">Embroidery</option>
                <option value="Handwork / Zari">Handwork / Zari</option>
                <option value="Cutting &amp; Folding">Cutting &amp; Folding</option>
                <option value="Finishing &amp; Packing">Finishing &amp; Packing</option>
              </select>
            </div>

            <div class="input-group">
              <label for="jwQty">Quantity (Pcs) *</label>
              <input type="number" id="jwQty" min="1" placeholder="e.g., 80" required />
            </div>

            <div class="input-group">
              <label for="jwWorker">Worker / Kariger *</label>
              <input
                type="text"
                id="jwWorker"
                list="jwKarigerList"
                placeholder="Kariger ka naam likhein ya chunein"
                required
              />
              <datalist id="jwKarigerList">
                ${karigerSuggestions}
              </datalist>
            </div>
          </div>

          <div class="stock-form-footer">
            <button type="submit" class="btn-primary stock-save-btn">
              Issue Job Work (OUT)
            </button>
          </div>
        </form>
      </div>

      <!-- Job Work IN / Pending & Completed Register -->
      <div class="panel-card">
        <div class="table-toolbar">
          <h2 class="panel-card-title table-title-inline">Job Work Register (IN / Status)</h2>
          <span id="jobWorkCount" class="record-count"></span>
        </div>

        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Lot No</th>
                <th>Stage</th>
                <th>Worker</th>
                <th>Sent Qty</th>
                <th>Received / Wastage</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody id="jobWorkTableBody"></tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- Receive (Job Work IN) Modal -->
    <div id="receiveJobModal" class="modal-backdrop" role="dialog" aria-modal="true">
      <div class="modal-card">
        <h2 class="panel-card-title">Receive Job Work (IN)</h2>
        <p id="receiveModalInfo" style="font-size:0.82rem;color:var(--muted);margin-bottom:16px;"></p>

        <form id="receiveJobForm" class="master-form">
          <div class="input-group">
            <label for="jwReceivedQty">Received Qty (Pcs) *</label>
            <input type="number" id="jwReceivedQty" min="0" required />
          </div>

          <div class="input-group">
            <label for="jwWastageQty">Wastage (Pcs)</label>
            <input type="number" id="jwWastageQty" min="0" value="0" required />
          </div>

          <div class="form-actions">
            <button type="submit" class="btn-primary">Save &amp; Mark Completed</button>
            <button type="button" id="closeReceiveModalBtn" class="btn-secondary">Cancel</button>
          </div>
        </form>
      </div>
    </div>
  `;

  if (appContent) {
    appContent.innerHTML = html;

    // Filter tabs
    appContent.querySelectorAll(".jw-filter-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        currentFilter = btn.dataset.filter;
        appContent.querySelectorAll(".jw-filter-btn").forEach((b) =>
          b.classList.toggle("active", b.dataset.filter === currentFilter)
        );
        renderJobWorkTable();
      });
    });

    // Job Work OUT submit
    const outForm = document.getElementById("jobWorkOutForm");
    outForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const lotNo = document.getElementById("jwLotNo").value.trim();
      const stage = document.getElementById("jwStage").value;
      const qty = Number(document.getElementById("jwQty").value);
      const worker = document.getElementById("jwWorker").value.trim();

      if (!lotNo) {
        showToast("Pehle Stock IN me ek Lot add karein!", true);
        return;
      }
      if (!worker || !qty || qty <= 0) return;

      saveJobWorkOut({
        lotNo,
        stage,
        qty,
        worker,
        date: getTodayDate()
      });

      showToast(`Job Work OUT saved (${lotNo} - Pending)`);
      outForm.reset();
      renderJobWorkTable();
    });

    // Receive Modal close & submit
    const modal = document.getElementById("receiveJobModal");
    const closeBtn = document.getElementById("closeReceiveModalBtn");
    const receiveForm = document.getElementById("receiveJobForm");

    closeBtn.addEventListener("click", () => {
      modal.classList.remove("show");
    });

    modal.addEventListener("click", (e) => {
      if (e.target === modal) modal.classList.remove("show");
    });

    receiveForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const jobId = receiveForm.dataset.jobId;
      const recQty = Number(document.getElementById("jwReceivedQty").value);
      const wastQty = Number(document.getElementById("jwWastageQty").value);

      completeJobWorkIn(jobId, recQty, wastQty);
      modal.classList.remove("show");
      showToast(`Job Work Completed! ${recQty} Pcs Finished Stock me add hua.`);
      renderJobWorkTable();
    });

    renderJobWorkTable();
  }

  return html;
}
