import { initAuth } from "./modules/auth.js";
import { renderDashboard } from "./modules/dashboard.js";
import { renderMasters } from "./modules/masters.js";
import { renderStockIn } from "./modules/stock.js";
import { renderStockRegister } from "./modules/stockRegister.js";
import { renderJobWork } from "./modules/jobwork.js";
import { renderOrders } from "./modules/orders.js";
import { renderBarcoding } from "./modules/barcode.js";
import { renderChallan } from "./modules/challan.js";
import { renderReports } from "./modules/reports.js";

// DOM Elements
const dashboardScreen = document.getElementById("dashboardScreen");
const menuToggleBtn = document.getElementById("menuToggleBtn");
const dashSidebar = document.getElementById("dashSidebar");
const sidebarOverlay = document.getElementById("sidebarOverlay");
const navItems = document.querySelectorAll(".nav-item");

let currentModule = "Dashboard";

// 1. Module Router / Sidebar Navigation Logic
function loadModule(moduleName) {
  currentModule = moduleName;

  navItems.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.module === moduleName);
  });

  switch (moduleName) {
    case "Dashboard":
      renderDashboard(loadModule);
      break;
    case "Masters":
      renderMasters();
      break;
    case "Stock IN":
      renderStockIn();
      break;
    case "Stock Register":
      renderStockRegister();
      break;
    case "Job Work":
      renderJobWork();
      break;
    case "Orders":
      renderOrders();
      break;
    case "Barcoding":
      renderBarcoding();
      break;
    case "Challan":
      renderChallan();
      break;
    case "Reports":
      renderReports();
      break;
    default:
      currentModule = "Dashboard";
      renderDashboard(loadModule);
  }

  closeMobileSidebar();
}

navItems.forEach((btn) => {
  btn.addEventListener("click", () => {
    loadModule(btn.dataset.module);
  });
});

// 2. Mobile Sidebar Drawer Logic
function closeMobileSidebar() {
  dashSidebar.classList.remove("open");
  sidebarOverlay.classList.remove("show");
}

menuToggleBtn.addEventListener("click", () => {
  dashSidebar.classList.toggle("open");
  sidebarOverlay.classList.toggle("show");
});

sidebarOverlay.addEventListener("click", closeMobileSidebar);

// 3. Global Tally Keyboard Shortcuts (F1, Esc, Alt+Key)
document.addEventListener("keydown", (e) => {
  if (dashboardScreen.style.display !== "flex") return;

  const printArea = document.getElementById("print-area");

  // F1 -> Kahin se bhi seedha Gateway / Dashboard par aayein
  if (e.key === "F1") {
    e.preventDefault();
    if (printArea && printArea.classList.contains("show")) {
      printArea.classList.remove("show");
      printArea.setAttribute("aria-hidden", "true");
    }
    loadModule("Dashboard");
    return;
  }

  // Esc -> Print modal band karein ya wapas Gateway par aayein
  if (e.key === "Escape") {
    if (printArea && printArea.classList.contains("show")) {
      e.preventDefault();
      printArea.classList.remove("show");
      printArea.setAttribute("aria-hidden", "true");
      return;
    }

    // Agar koi smart dropdown ya inner modal khula hai toh pehle use band hone dein
    if (
      document.querySelector(".smart-dropdown.show") ||
      document.querySelector(".modal-backdrop.show")
    ) {
      return;
    }

    // JobWork ke andar sub-screens par uska apna back button handle karega
    if (document.getElementById("jwBackBtn")) {
      return;
    }

    // Reports me sub-view back button ho toh pehle wahan wapas jaye
    const repBackBtn = document.getElementById("repBackBtn");
    if (repBackBtn) {
      e.preventDefault();
      repBackBtn.click();
      return;
    }

    if (currentModule !== "Dashboard") {
      e.preventDefault();
      loadModule("Dashboard");
    }
    return;
  }

  // Alt + Shortcut Key -> Kisi bhi screen se module switch karein
  if (e.altKey) {
    const altMap = {
      m: "Masters",
      s: "Stock IN",
      k: "Stock Register",
      j: "Job Work",
      o: "Orders",
      b: "Barcoding",
      c: "Challan",
      r: "Reports"
    };
    const target = altMap[e.key.toLowerCase()];
    if (target) {
      e.preventDefault();
      loadModule(target);
    }
  }
});

// 4. Initialize Auth System
initAuth({
  onLoginSuccess: () => loadModule("Dashboard"),
  onLogout: closeMobileSidebar
});
