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
const loginScreen = document.getElementById("loginScreen");
const dashboardScreen = document.getElementById("dashboardScreen");

const loginForm = document.getElementById("loginForm");
const usernameInput = document.getElementById("username");
const passwordInput = document.getElementById("password");
const toggleBtn = document.getElementById("togglePassword");
const errorAlert = document.getElementById("errorAlert");
const logoutBtn = document.getElementById("logoutBtn");

const menuToggleBtn = document.getElementById("menuToggleBtn");
const dashSidebar = document.getElementById("dashSidebar");
const sidebarOverlay = document.getElementById("sidebarOverlay");
const navItems = document.querySelectorAll(".nav-item");

// 1. Password Show / Hide Toggle
toggleBtn.addEventListener("click", function () {
  const isPassword = passwordInput.type === "password";
  passwordInput.type = isPassword ? "text" : "password";
  this.textContent = isPassword ? "Hide" : "Show";
  this.setAttribute(
    "aria-label",
    isPassword ? "Hide password" : "Show password"
  );
});

[usernameInput, passwordInput].forEach((input) => {
  input.addEventListener("input", () => {
    errorAlert.classList.remove("show");
  });
});

// 2. Login Validation Logic
loginForm.addEventListener("submit", function (e) {
  e.preventDefault();

  const enteredUser = usernameInput.value.trim();
  const enteredPass = passwordInput.value;

  if (enteredUser === "admin" && enteredPass === "admin123") {
    errorAlert.classList.remove("show");
    loginScreen.style.display = "none";
    dashboardScreen.style.display = "flex";
    loadModule("Dashboard");
  } else {
    errorAlert.classList.add("show");
    passwordInput.focus();
  }
});

// 3. Logout Logic
logoutBtn.addEventListener("click", function () {
  dashboardScreen.style.display = "none";
  loginScreen.style.display = "flex";
  passwordInput.value = "";
  passwordInput.type = "password";
  toggleBtn.textContent = "Show";
  errorAlert.classList.remove("show");
  closeMobileSidebar();
});

// 4. Module Router / Sidebar Navigation Logic
function loadModule(moduleName) {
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
      renderDashboard(loadModule);
  }

  closeMobileSidebar();
}

navItems.forEach((btn) => {
  btn.addEventListener("click", () => {
    loadModule(btn.dataset.module);
  });
});

// 5. Mobile Sidebar Drawer Logic
function closeMobileSidebar() {
  dashSidebar.classList.remove("open");
  sidebarOverlay.classList.remove("show");
}

menuToggleBtn.addEventListener("click", () => {
  dashSidebar.classList.toggle("open");
  sidebarOverlay.classList.toggle("show");
});

sidebarOverlay.addEventListener("click", closeMobileSidebar);
