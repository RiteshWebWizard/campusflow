/* Applications page: search, filter, sort, paginate, export and CRUD. */

import { api } from "../api.js";
import { openApplicationForm } from "../application-form.js";
import {
  ICONS,
  STATUSES,
  confirmDialog,
  debounce,
  emptyState,
  errorState,
  esc,
  formatDate,
  formatDateTime,
  skeletons,
  statusChip,
  toast,
} from "../utils.js";

const state = {
  q: "",
  status: "",
  sortBy: "applied_date",
  order: "desc",
  page: 1,
  pageSize: 10,
};

let container = null;
let listRequest = 0;

function toolbar() {
  return `
    <div class="toolbar" role="search">
      <div class="search-wrap">
        ${ICONS.search}
        <input class="input" id="app-search" type="search" placeholder="Search company, role or location"
               aria-label="Search applications" autocomplete="off" />
      </div>
      <select class="select" id="app-status" aria-label="Filter by status" style="max-width:172px">
        <option value="">All statuses</option>
        ${STATUSES.map((status) => `<option value="${status}">${status}</option>`).join("")}
      </select>
      <select class="select" id="app-sort" aria-label="Sort applications" style="max-width:178px">
        <option value="applied_date">Sort: applied date</option>
        <option value="company">Sort: company</option>
        <option value="role">Sort: role</option>
        <option value="status">Sort: status</option>
        <option value="interview_date">Sort: interview date</option>
      </select>
      <select class="select" id="app-order" aria-label="Sort direction" style="max-width:132px">
        <option value="desc">Descending</option>
        <option value="asc">Ascending</option>
      </select>
      <button type="button" class="btn btn-ghost" id="app-export">${ICONS.download} CSV</button>
    </div>`;
}

function upcomingStrip(items) {
  if (!items.length) return "";
  return `
    <article class="panel section" aria-label="Upcoming interviews">
      <div class="section-head">
        <div>
          <h3>Upcoming interviews</h3>
          <p>Within the next 30 days</p>
        </div>
      </div>
      <div class="interview-list">
        ${items
          .map(
            (item) => `
          <div class="interview-item">
            <div class="interview-date" aria-hidden="true">
              <div class="day">${esc(
                new Intl.DateTimeFormat(undefined, { day: "2-digit" }).format(
                  new Date(item.interview_date)
                )
              )}</div>
              <div class="month">${esc(
                new Intl.DateTimeFormat(undefined, { month: "short" }).format(
                  new Date(item.interview_date)
                )
              )}</div>
            </div>
            <div class="interview-info">
              <strong>${esc(item.company)} — ${esc(item.role)}</strong>
              <span>${esc(formatDateTime(item.interview_date))}${item.location ? ` · ${esc(item.location)}` : ""}</span>
            </div>
            ${statusChip(item.status)}
          </div>`
          )
          .join("")}
      </div>
    </article>`;
}

function tableRows(items) {
  return items
    .map(
      (item) => `
      <tr data-id="${item.id}">
        <td>
          <div class="cell-title">
            <strong>${esc(item.company)}</strong>
            <span class="cell-sub">${esc(item.role)}</span>
          </div>
        </td>
        <td class="row-muted">${item.location ? esc(item.location) : "—"}</td>
        <td>${esc(formatDate(item.applied_date))}</td>
        <td>${statusChip(item.status)}</td>
        <td class="row-muted">${item.interview_date ? esc(formatDateTime(item.interview_date)) : "—"}</td>
        <td>
          <div class="cell-actions">
            <button type="button" class="btn btn-ghost btn-icon" data-action="edit"
                    aria-label="Edit ${esc(item.company)} application" title="Edit">${ICONS.edit}</button>
            <button type="button" class="btn btn-danger btn-icon" data-action="delete"
                    aria-label="Delete ${esc(item.company)} application" title="Delete">${ICONS.trash}</button>
          </div>
        </td>
      </tr>`
    )
    .join("");
}

function listMarkup(result) {
  if (!result.total) {
    const filtered = Boolean(state.q || state.status);
    return emptyState({
      icon: ICONS.briefcase,
      title: filtered ? "No matching applications" : "No applications yet",
      text: filtered
        ? "Try a different search term or clear the status filter."
        : "Add your first application to start tracking your placement season.",
      action: filtered
        ? '<button type="button" class="btn btn-ghost btn-sm" data-action="clear">Clear filters</button>'
        : '<button type="button" class="btn btn-primary btn-sm" data-action="new">Add application</button>',
    });
  }

  return `
    <div class="table-wrap">
      <table class="data">
        <thead>
          <tr>
            <th scope="col">Company / role</th>
            <th scope="col">Location</th>
            <th scope="col">Applied</th>
            <th scope="col">Status</th>
            <th scope="col">Interview</th>
            <th scope="col"><span class="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody>${tableRows(result.items)}</tbody>
      </table>
    </div>
    <div class="pagination">
      <span>Showing ${(result.page - 1) * result.page_size + 1}–${Math.min(
        result.page * result.page_size,
        result.total
      )} of ${result.total} applications</span>
      <div class="pagination-buttons">
        <button type="button" class="btn btn-ghost btn-sm" data-action="prev"
                ${result.page <= 1 ? "disabled" : ""}>Previous</button>
        <span class="btn btn-ghost btn-sm" aria-hidden="true">Page ${result.page} / ${Math.max(result.pages, 1)}</span>
        <button type="button" class="btn btn-ghost btn-sm" data-action="next"
                ${result.page >= result.pages ? "disabled" : ""}>Next</button>
      </div>
    </div>`;
}

async function loadList() {
  const content = container.querySelector("#applications-content");
  if (!content) return;
  const requestId = ++listRequest;

  try {
    const result = await api.listApplications({
      q: state.q,
      status: state.status,
      sort_by: state.sortBy,
      order: state.order,
      page: state.page,
      page_size: state.pageSize,
    });
    if (requestId !== listRequest) return;
    content.innerHTML = listMarkup(result);
  } catch (error) {
    if (requestId !== listRequest) return;
    content.innerHTML = errorState(error.message);
    content.querySelector("#retry-btn")?.addEventListener("click", loadList);
  }
}

function syncUrlState() {
  /* keep filters in the hash-free URL only in memory */
}

async function loadUpcoming() {
  const slot = container.querySelector("#applications-upcoming");
  if (!slot) return;
  try {
    const items = await api.upcomingInterviews(30);
    slot.innerHTML = upcomingStrip(items);
  } catch {
    slot.innerHTML = "";
  }
}

async function openEdit(applicationId) {
  try {
    const application = await api.getApplication(applicationId);
    openApplicationForm({
      application,
      onSaved: () => {
        loadList();
        loadUpcoming();
      },
    });
  } catch (error) {
    toast(error.message, "error");
  }
}

async function removeApplication(applicationId, company) {
  const confirmed = await confirmDialog({
    title: "Delete application?",
    message: `This permanently deletes the application for ${company}.`,
    confirmLabel: "Delete",
  });
  if (!confirmed) return;
  try {
    await api.deleteApplication(applicationId);
    toast("Application deleted.", "success");
    if (state.page > 1) state.page = Math.max(1, state.page - 1);
    loadList();
    loadUpcoming();
    window.dispatchEvent(new CustomEvent("campusflow:data-changed"));
  } catch (error) {
    toast(error.message, "error");
  }
}

export default {
  title: "Applications",
  eyebrow: "Job tracker",
  async render(view) {
    container = view;
    container.innerHTML = skeletons(3);

    container.innerHTML = `
      <section class="page-head">
        <div>
          <h2>Job applications</h2>
          <p>Track every application, interview and outcome in one place.</p>
        </div>
        <div class="page-actions">
          <button type="button" class="btn btn-ghost" id="app-refresh" aria-label="Refresh list">Refresh</button>
          <button type="button" class="btn btn-primary" id="app-new">${ICONS.plus} Add application</button>
        </div>
      </section>
      <div id="applications-upcoming"></div>
      ${toolbar()}
      <section class="panel section" id="applications-panel">
        <div id="applications-content">
          <div class="page-loading"><span class="spinner"></span><span>Loading applications…</span></div>
        </div>
      </section>`;

    const searchInput = container.querySelector("#app-search");
    searchInput.value = state.q;
    container.querySelector("#app-status").value = state.status;
    container.querySelector("#app-sort").value = state.sortBy;
    container.querySelector("#app-order").value = state.order;

    searchInput.addEventListener(
      "input",
      debounce((event) => {
        state.q = event.target.value.trim();
        state.page = 1;
        syncUrlState();
        loadList();
      }, 280)
    );

    container.querySelector("#app-status").addEventListener("change", (event) => {
      state.status = event.target.value;
      state.page = 1;
      loadList();
    });

    container.querySelector("#app-sort").addEventListener("change", (event) => {
      state.sortBy = event.target.value;
      state.page = 1;
      loadList();
    });

    container.querySelector("#app-order").addEventListener("change", (event) => {
      state.order = event.target.value;
      state.page = 1;
      loadList();
    });

    container.querySelector("#app-export").addEventListener("click", () => {
      const url = api.exportApplicationsUrl({ q: state.q, status: state.status });
      const link = document.createElement("a");
      link.href = url;
      link.download = "campusflow-applications.csv";
      document.body.appendChild(link);
      link.click();
      link.remove();
      toast("CSV export started.", "success");
    });

    container.querySelector("#app-new").addEventListener("click", () => {
      openApplicationForm({
        onSaved: () => {
          state.page = 1;
          loadList();
          loadUpcoming();
        },
      });
    });

    container.querySelector("#app-refresh").addEventListener("click", () => {
      loadList();
      loadUpcoming();
      toast("Application list refreshed.", "info", 2000);
    });

    container.querySelector("#applications-content").addEventListener("click", (event) => {
      const button = event.target.closest("[data-action]");
      if (!button) return;
      const action = button.dataset.action;
      const row = button.closest("tr");
      const id = row ? Number(row.dataset.id) : null;

      if (action === "new") {
        openApplicationForm({ onSaved: () => loadList() });
      } else if (action === "clear") {
        state.q = "";
        state.status = "";
        state.page = 1;
        searchInput.value = "";
        container.querySelector("#app-status").value = "";
        loadList();
      } else if (action === "prev") {
        if (state.page > 1) {
          state.page -= 1;
          loadList();
        }
      } else if (action === "next") {
        state.page += 1;
        loadList();
      } else if (action === "edit" && id) {
        openEdit(id);
      } else if (action === "delete" && id) {
        const company = row.querySelector(".cell-title strong").textContent;
        removeApplication(id, company);
      }
    });

    await Promise.all([loadList(), loadUpcoming()]);
  },
};
