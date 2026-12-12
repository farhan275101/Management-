const SESSION_KEY = "isLoggedIn";

export function initAuth({ onLoginSuccess, onLogout } = {}) {
  const loginScreen = document.getElementById("loginScreen");
  const dashboardScreen = document.getElementById("dashboardScreen");

  const loginForm = document.getElementById("loginForm");
  const usernameInput = document.getElementById("username");
  const passwordInput = document.getElementById("password");
  const toggleBtn = document.getElementById("togglePassword");
  const errorAlert = document.getElementById("errorAlert");
  const logoutBtn = document.getElementById("logoutBtn");

  function showDashboard() {
    loginScreen.style.display = "none";
    dashboardScreen.style.display = "flex";
    if (typeof onLoginSuccess === "function") {
      onLoginSuccess();
    }
  }

  function showLogin() {
    dashboardScreen.style.display = "none";
    loginScreen.style.display = "flex";
    passwordInput.value = "";
    passwordInput.type = "password";
    toggleBtn.textContent = "Show";
    toggleBtn.setAttribute("aria-label", "Show password");
    errorAlert.classList.remove("show");
    if (typeof onLogout === "function") {
      onLogout();
    }
  }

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
      sessionStorage.setItem(SESSION_KEY, "true");
      showDashboard();
    } else {
      errorAlert.classList.add("show");
      passwordInput.focus();
    }
  });

  // 3. Logout Logic
  logoutBtn.addEventListener("click", function () {
    sessionStorage.removeItem(SESSION_KEY);
    showLogin();
  });

  // 4. Page Refresh par Session Restore
  if (sessionStorage.getItem(SESSION_KEY) === "true") {
    showDashboard();
  }
}
