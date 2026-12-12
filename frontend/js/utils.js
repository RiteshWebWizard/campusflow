/* Shared UI helpers: escaping, formatting, toasts, modals and states. */

export const STATUSES = ["Applied", "Shortlisted", "Interview", "Selected", "Rejected"];
export const LEVELS = ["Beginner", "Intermediate", "Advanced", "Expert"];
export const CATEGORIES = [
  "Python",
  "Java",
  "SQL",
  "DSA",
  "HTML",
  "CSS",
  "JavaScript",
  "HR",
];

export function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => {
    switch (char) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      default:
        return "&#39;";
    }
  });
}

function parseDate(value) {
  if (!value) return null;
  if (value instanceof Date) return value;
  const text = String(value);
  // The API sends explicit UTC offsets. Date-only strings stay local.
  const date = /^\d{4}-\d{2}-\d{2}$/.test(text)
    ? new Date(`${text}T00:00:00`)
    : new Date(text);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDate(value) {
  const date = parseDate(value);
  if (!date) return "—";
  return new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function formatDateTime(value) {
  const date = parseDate(value);
  if (!date) return "—";
  return new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function formatMonth(value) {
  const date = parseDate(`${value}-01`);
  if (!date) return value || "—";
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    year: "numeric",
  }).format(date);
}

export function toInputDate(value) {
  if (!value) return "";
  const date = parseDate(value);
  if (!date) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function toInputDateTime(value) {
  if (!value) return "";
  const date = parseDate(value);
  if (!date) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

export function todayInput() {
  return toInputDate(new Date().toISOString());
}

export function initials(name) {
  const clean = String(name || "").trim();
  if (!clean) return "CF";
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function formatBytes(bytes) {
  if (!bytes && bytes !== 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function debounce(fn, wait = 300) {
  let timer = null;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
}

export function daysUntil(value) {
  const date = parseDate(value);
  if (!date) return null;
  const target = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target - start) / 86400000);
}

/* ----------------------------------------------------------------- toasts */
export function toast(message, type = "info", timeout = 4000) {
  const stack = document.getElementById("toast-stack");
  if (!stack) return;
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.innerHTML = `<span class="toast-icon" aria-hidden="true"></span><span>${esc(message)}</span>`;
  stack.appendChild(el);
  const remove = () => {
    el.classList.add("leaving");
    setTimeout(() => el.remove(), 200);
  };
  setTimeout(remove, timeout);
  el.addEventListener("click", remove);
}

/* ----------------------------------------------------------------- modals */
let openModals = 0;

export function openModal({ title, subtitle = "", body = "", footer = "", size = "", onMount = null, onClose = null }) {
  const root = document.getElementById("modal-root");
  const backdrop = document.createElement("div");
  backdrop.className = "modal-backdrop";
  const titleId = `modal-title-${++openModals}`;
  backdrop.innerHTML = `
    <div class="modal ${size}" role="dialog" aria-modal="true" aria-labelledby="${titleId}">
      <div class="modal-head">
        <div>
          <h2 id="${titleId}">${esc(title)}</h2>
          ${subtitle ? `<p>${esc(subtitle)}</p>` : ""}
        </div>
        <button type="button" class="modal-close" data-close aria-label="Close dialog">&times;</button>
      </div>
      <div class="modal-body">${body}</div>
      ${footer ? `<div class="modal-foot">${footer}</div>` : ""}
    </div>`;
  root.appendChild(backdrop);

  const previouslyFocused = document.activeElement;
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    document.removeEventListener("keydown", onKey);
    backdrop.remove();
    if (onClose) onClose();
    if (previouslyFocused && typeof previouslyFocused.focus === "function") {
      previouslyFocused.focus();
    }
  };
  const onKey = (event) => {
    if (event.key === "Escape") close();
  };
  document.addEventListener("keydown", onKey);
  backdrop.addEventListener("mousedown", (event) => {
    if (event.target === backdrop) close();
  });
  backdrop.querySelectorAll("[data-close]").forEach((btn) => {
    btn.addEventListener("click", close);
  });

  const focusTarget = backdrop.querySelector("[autofocus], input, select, textarea, button.btn-primary");
  if (focusTarget) setTimeout(() => focusTarget.focus(), 30);
  if (onMount) onMount(backdrop, close);
  return { root: backdrop, close };
}

export function confirmDialog({
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  danger = true,
}) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };
    openModal({
      title,
      size: "sm",
      body: `<p style="font-size:13.5px;color:var(--text-soft);line-height:1.6">${esc(message)}</p>`,
      footer: `
        <button type="button" class="btn btn-ghost" data-cancel>${esc(cancelLabel)}</button>
        <button type="button" class="btn ${danger ? "btn-danger" : "btn-primary"}" data-confirm>${esc(confirmLabel)}</button>`,
      onClose: () => finish(false),
      onMount(root, close) {
        root.querySelector("[data-cancel]").addEventListener("click", () => {
          close();
          finish(false);
        });
        root.querySelector("[data-confirm]").addEventListener("click", () => {
          close();
          finish(true);
        });
      },
    });
  });
}

export function setBusy(button, busy, busyLabel = "Saving…") {
  if (!button) return;
  if (busy) {
    button.dataset.label = button.textContent;
    button.disabled = true;
    button.innerHTML = `<span class="spinner inline" aria-hidden="true"></span> ${esc(busyLabel)}`;
  } else {
    button.disabled = false;
    if (button.dataset.label) button.textContent = button.dataset.label;
  }
}

export function showFieldErrors(form, errors = []) {
  form.querySelectorAll("[aria-invalid]").forEach((el) => el.removeAttribute("aria-invalid"));
  form.querySelectorAll(".field-error").forEach((el) => el.remove());
  errors.forEach((error) => {
    const name = String(error.field || "").split(".").pop();
    const input = form.querySelector(`[name="${CSS.escape(name)}"]`);
    if (!input) return;
    input.setAttribute("aria-invalid", "true");
    const note = document.createElement("p");
    note.className = "field-error";
    note.textContent = error.message;
    input.closest(".field")?.appendChild(note);
  });
  const first = form.querySelector('[aria-invalid="true"]');
  if (first) first.focus();
}

/* --------------------------------------------------------- page state bits */
export function skeletons(count = 4) {
  return `
    <section class="page-head">
      <div>
        <div class="skeleton skeleton-line" style="width:220px;height:22px"></div>
        <div class="skeleton skeleton-line" style="width:320px;margin-top:10px"></div>
      </div>
    </section>
    <div class="skeleton-grid">
      ${Array.from({ length: count }, () => '<div class="skeleton skeleton-card"></div>').join("")}
    </div>
    <div class="skeleton skeleton-block"></div>`;
}

export function errorState(message, retryId = "retry-btn") {
  return `
    <div class="error-state" role="alert">
      <h3>Could not load this page</h3>
      <p>${esc(message || "An unexpected error occurred.")}</p>
      <button type="button" class="btn btn-ghost btn-sm" id="${retryId}">Try again</button>
    </div>`;
}

export function emptyState({ icon, title, text, action = "" }) {
  return `
    <div class="empty">
      <span class="empty-icon" aria-hidden="true">${icon}</span>
      <h3>${esc(title)}</h3>
      <p>${esc(text)}</p>
      ${action}
    </div>`;
}

export function statusChip(status) {
  return `<span class="chip" data-status="${esc(status)}">${esc(status)}</span>`;
}

export const ICONS = {
  briefcase: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8.5h16A1.5 1.5 0 0 1 21.5 10v8A1.5 1.5 0 0 1 20 19.5H4A1.5 1.5 0 0 1 2.5 18v-8A1.5 1.5 0 0 1 4 8.5Z"/><path d="M9 8.5V6.7A1.7 1.7 0 0 1 10.7 5h2.6A1.7 1.7 0 0 1 15 6.7v1.8"/><path d="M2.5 13h19"/></svg>`,
  calendar: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="2.2"/><path d="M3.5 10h17"/><path d="M8 3v4"/><path d="M16 3v4"/></svg>`,
  spark: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.5 9.2l5.9-.9L12 3Z"/></svg>`,
  target: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/></svg>`,
  plus: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14"/><path d="M5 12h14"/></svg>`,
  edit: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3Z"/><path d="m13.5 6.5 3 3"/></svg>`,
  trash: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16"/><path d="M9 7V5h6v2"/><path d="M6 7l1 13h10l1-13"/><path d="M10 11v5"/><path d="M14 11v5"/></svg>`,
  search: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>`,
  download: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11"/><path d="m7.5 10.5 4.5 4.5 4.5-4.5"/><path d="M4 20h16"/></svg>`,
  upload: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20V9"/><path d="m7.5 13.5 4.5-4.5 4.5 4.5"/><path d="M4 4h16"/></svg>`,
  file: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h8l4 4v14H6V3Z"/><path d="M14 3v4h4"/></svg>`,
  check: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 12 5 5L20 6"/></svg>`,
  layers: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 13 9 5 9-5"/></svg>`,
  arrow: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg>`,
};

export function safeJson(res) {
  return res && typeof res === "object" ? res : null;
}
