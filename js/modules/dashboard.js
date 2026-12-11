import { STORAGE_KEYS, getData } from "../db.js";

/**
 * Dashboard screen render karta hai aur #app-content ke andar daalta hai
 */
export function renderDashboard(onNavigate) {
  const appContent = document.getElementById("app-content");
  const partiesCount = getData(STORAGE_KEYS.PARTIES).length;
  const karigersCount = getData(STORAGE_KEYS.KARIGERS).length;

  const html = `
    <div class="workspace-card">
      <p class="workspace-kicker">GATEWAY HOME</p>
      <h1 class="workspace-title">Welcome to WEAVORA Dashboard</h1>
      <p class="workspace-desc">
        Aapka Saree Wholesale Management workspace taiyaar hai. Left sidebar se
        kisi bhi module ko select karein — aage aane wale pages aur entries yahin
        open honge.
      </p>

      <div class="quick-grid">
        <div class="quick-box" data-open="Masters">
          <p class="quick-box-label">Master Setup</p>
          <h3 class="quick-box-title">Party &amp; Kariger</h3>
          <p class="quick-box-sub">${partiesCount} Parties &bull; ${karigersCount} Karigers saved</p>
        </div>

        <div class="quick-box" data-open="Stock IN">
          <p class="quick-box-label">Inventory</p>
          <h3 class="quick-box-title">Stock IN</h3>
          <p class="quick-box-sub">Lot entries, saree designs &amp; inward</p>
        </div>

        <div class="quick-box" data-open="Job Work">
          <p class="quick-box-label">Production</p>
          <h3 class="quick-box-title">Job Work</h3>
          <p class="quick-box-sub">Track dyeing, embroidery &amp; finishing</p>
        </div>

        <div class="quick-box" data-open="Orders">
          <p class="quick-box-label">Sales &amp; Dispatch</p>
          <h3 class="quick-box-title">Orders &amp; Challan</h3>
          <p class="quick-box-sub">Wholesale orders &amp; delivery challans</p>
        </div>
      </div>
    </div>
  `;

  if (appContent) {
    appContent.innerHTML = html;

    // Quick cards pe click karne se module switch ho
    if (typeof onNavigate === "function") {
      appContent.querySelectorAll(".quick-box").forEach((box) => {
        box.addEventListener("click", () => {
          onNavigate(box.dataset.open);
        });
      });
    }
  }

  return html;
}
