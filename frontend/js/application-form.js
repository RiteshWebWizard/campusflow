/* Shared create/edit application modal. */

import { api } from "./api.js";
import {
  LEVELS,
  STATUSES,
  esc,
  openModal,
  setBusy,
  showFieldErrors,
  toast,
  toInputDate,
  toInputDateTime,
  todayInput,
} from "./utils.js";

export function openApplicationForm({ application = null, onSaved = () => {} } = {}) {
  const isEdit = Boolean(application);
  const value = (field, fallback = "") =>
    application && application[field] != null ? application[field] : fallback;

  const body = `
    <form id="application-form" novalidate>
      <div class="form-grid">
        <div class="field">
          <label for="f-company">Company <span aria-hidden="true">*</span></label>
          <input class="input" id="f-company" name="company" maxlength="120" required
                 placeholder="e.g. Infosys" value="${esc(value("company"))}" autofocus />
        </div>
        <div class="field">
          <label for="f-role">Job role <span aria-hidden="true">*</span></label>
          <input class="input" id="f-role" name="role" maxlength="120" required
                 placeholder="e.g. Software Engineer" value="${esc(value("role"))}" />
        </div>
        <div class="field">
          <label for="f-location">Location</label>
          <input class="input" id="f-location" name="location" maxlength="120"
                 placeholder="e.g. Pune" value="${esc(value("location"))}" />
        </div>
        <div class="field">
          <label for="f-status">Status</label>
          <select class="select" id="f-status" name="status">
            ${STATUSES.map(
              (status) =>
                `<option value="${status}" ${value("status", "Applied") === status ? "selected" : ""}>${status}</option>`
            ).join("")}
          </select>
        </div>
        <div class="field">
          <label for="f-applied">Application date <span aria-hidden="true">*</span></label>
          <input class="input" id="f-applied" name="applied_date" type="date" required
                 value="${esc(toInputDate(value("applied_date")) || todayInput())}" />
        </div>
        <div class="field">
          <label for="f-interview">Interview date and time</label>
          <input class="input" id="f-interview" name="interview_date" type="datetime-local"
                 value="${esc(toInputDateTime(value("interview_date")))}" />
          <span class="hint">Optional. Upcoming interviews show on the dashboard.</span>
        </div>
        <div class="field span-2">
          <label for="f-notes">Notes</label>
          <textarea class="textarea" id="f-notes" name="notes" maxlength="2000"
                    placeholder="Recruiter contact, rounds, preparation notes…">${esc(value("notes"))}</textarea>
        </div>
      </div>
    </form>`;

  const footer = `
    <button type="button" class="btn btn-ghost" data-close>Cancel</button>
    <button type="submit" form="application-form" class="btn btn-primary" id="application-submit">
      ${isEdit ? "Save changes" : "Add application"}
    </button>`;

  const modal = openModal({
    title: isEdit ? "Edit application" : "New application",
    subtitle: isEdit
      ? `Update the record for ${application.company}.`
      : "Add a company you applied to. You can update the status any time.",
    body,
    footer,
  });

  const form = modal.root.querySelector("#application-form");
  const submit = modal.root.querySelector("#application-submit");

  const payload = () => {
    const data = new FormData(form);
    const interview = String(data.get("interview_date") || "");
    return {
      company: String(data.get("company") || "").trim(),
      role: String(data.get("role") || "").trim(),
      location: String(data.get("location") || "").trim(),
      status: String(data.get("status") || "Applied"),
      applied_date: String(data.get("applied_date") || ""),
      interview_date: interview ? new Date(interview).toISOString() : null,
      notes: String(data.get("notes") || "").trim(),
    };
  };

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;

    setBusy(submit, true, isEdit ? "Saving…" : "Adding…");
    try {
      const result = isEdit
        ? await api.updateApplication(application.id, payload())
        : await api.createApplication(payload());
      toast(isEdit ? "Application updated." : "Application added.", "success");
      modal.close();
      onSaved(result);
      window.dispatchEvent(new CustomEvent("campusflow:data-changed"));
    } catch (error) {
      if (error.errors && error.errors.length) {
        showFieldErrors(form, error.errors);
      }
      toast(error.message || "Could not save the application.", "error");
    } finally {
      setBusy(submit, false);
    }
  });
}

export const SKILL_LEVELS = LEVELS;
