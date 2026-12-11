import { renderDashboard } from "./modules/dashboard.js";
import { renderMasters } from "./modules/masters.js";
import { renderStockIn } from "./modules/stock.js";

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
const appContent = document.getElementById("app-content");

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

// 4. Placeholder View (Baaki upcoming modules ke liye)
function renderComingSoon(moduleName) {
  appContent.innerHTML = `
    <div class="workspace-card">
      <p class="workspace-kicker">${moduleName.toUpperCase()} MODULE</p>
      <h1 class="workspace-title">${moduleName}</h1>
      <p class="workspace-desc">
        Yeh <strong>${moduleName}</strong> module ka workspace hai. Iska alag JS
        module file aage add karke yahin load kiya jayega.
      </p>
    </div>
  `;
}

// 5. Module Router / Sidebar Navigation Logic
function loadModule(moduleName) {
  navItems.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.module === moduleName);
  });

  if (moduleName === "Dashboard") {
    renderDashboard(loadModule);
  } else if (moduleName === "Masters") {
    renderMasters();
  } else if (moduleName === "Stock IN") {
    renderStockIn();
  } else {
    renderComingSoon(moduleName);
  }

  closeMobileSidebar();
}

navItems.forEach((btn) => {
  btn.addEventListener("click", () => {
    loadModule(btn.dataset.module);
  });
});

// 6. Mobile Sidebar Drawer Logic
function closeMobileSidebar() {
  dashSidebar.classList.remove("open");
  sidebarOverlay.classList.remove("show");
}

menuToggleBtn.addEventListener("click", () => {
  dashSidebar.classList.toggle("open");
  sidebarOverlay.classList.toggle("show");
});

sidebarOverlay.addEventListener("click", closeMobileSidebar);
