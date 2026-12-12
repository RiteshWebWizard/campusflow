/* Application shell: routing, navigation state and global chrome. */

import { api } from "./api.js";
import { destroyCharts } from "./charts.js";
import { errorState, initials, toast } from "./utils.js";
import dashboard from "./pages/dashboard.js";
import applications from "./pages/applications.js";
import skills from "./pages/skills.js";
import interview from "./pages/interview.js";
import profile from "./pages/profile.js";
import analytics from "./pages/analytics.js";

const routes = {
  dashboard,
  applications,
  skills,
  interview,
  analytics,
  profile,
};

const view = document.getElementById("view");
const sidebar = document.getElementById("sidebar");
const scrim = document.getElementById("sidebar-scrim");
const menuToggle = document.getElementById("menu-toggle");
const statusChip = document.getElementById("api-status");
const statusText = document.getElementById("api-status-text");
const avatar = document.getElementById("profile-avatar");
const navCount = document.getElementById("nav-application-count");

let navigationToken = 0;

function routeKey() {
  const hash = window.location.hash.replace(/^#\/?/, "").split("?")[0];
  return Object.prototype.hasOwnProperty.call(routes, hash) ? hash : "dashboard";
}

function setActiveNav(key) {
  document.querySelectorAll(".nav-link").forEach((link) => {
    const active = link.dataset.route === key;
    link.classList.toggle("active", active);
    if (active) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
}

function setSidebar(open) {
  sidebar.classList.toggle("open", open);
  scrim.hidden = !open;
  menuToggle.setAttribute("aria-expanded", String(open));
  menuToggle.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
}

async function navigate() {
  const key = routeKey();
  const page = routes[key];
  const token = ++navigationToken;

  setActiveNav(key);
  setSidebar(false);
  destroyCharts();
  checkHealth();

  document.getElementById("page-title").textContent = page.title;
  document.getElementById("page-eyebrow").textContent = page.eyebrow;
  document.title = `${page.title} · CampusFlow`;

  view.innerHTML = "";
  window.scrollTo({ top: 0, behavior: "instant" in window ? "instant" : "auto" });

  // A fresh root per navigation discards every delegated listener with the old DOM.
  const pageRoot = document.createElement("div");
  pageRoot.className = "page";
  view.appendChild(pageRoot);

  try {
    await page.render(pageRoot);
  } catch (error) {
    if (token !== navigationToken) return;
    console.error(error);
    pageRoot.innerHTML = errorState(
      error && error.message ? error.message : "An unexpected error occurred."
    );
    const retry = pageRoot.querySelector("#retry-btn");
    if (retry) retry.addEventListener("click", navigate);
  }
}

async function checkHealth() {
  try {
    const health = await api.health();
    statusChip.dataset.state = health.status === "ok" ? "online" : "offline";
    statusText.textContent = health.status === "ok" ? "API online" : "API degraded";
    const versionEl = document.querySelector("[data-app-version]");
    if (versionEl && health.version) versionEl.textContent = health.version;
  } catch {
    statusChip.dataset.state = "offline";
    statusText.textContent = "API offline";
  }
}

async function refreshChrome() {
  try {
    const [overview, profile] = await Promise.all([
      api.overview(),
      api.getProfile().catch(() => null),
    ]);
    const total = overview.applications.total;
    navCount.hidden = total === 0;
    navCount.textContent = String(total);
    navCount.setAttribute("aria-label", `${total} applications`);
    const label = initials(profile && profile.full_name ? profile.full_name : "");
    avatar.textContent = label;
    avatar.title = profile && profile.full_name ? profile.full_name : "Open profile";
  } catch {
    /* the status chip already reports connectivity problems */
  }
}

menuToggle.addEventListener("click", () => {
  setSidebar(!sidebar.classList.contains("open"));
});
scrim.addEventListener("click", () => setSidebar(false));
avatar.addEventListener("click", () => {
  window.location.hash = "#/profile";
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && sidebar.classList.contains("open")) setSidebar(false);
});

window.addEventListener("hashchange", navigate);
window.addEventListener("campusflow:data-changed", refreshChrome);
window.addEventListener("unhandledrejection", (event) => {
  console.error(event.reason);
});

document.addEventListener("click", (event) => {
  const link = event.target.closest('a[href^="#/"]');
  if (link && sidebar.classList.contains("open")) setSidebar(false);
});

if (!window.location.hash) {
  window.history.replaceState(null, "", "#/dashboard");
}

checkHealth();
refreshChrome();
setInterval(checkHealth, 60000);
navigate();

toast("CampusFlow is ready. Your data is saved on the server.", "info", 3500);
