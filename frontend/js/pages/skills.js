/* Skill tracker with proficiency levels, progress and learning goals. */

import { api } from "../api.js";
import {
  ICONS,
  LEVELS,
  confirmDialog,
  emptyState,
  errorState,
  esc,
  formatDate,
  openModal,
  setBusy,
  showFieldErrors,
  skeletons,
  toast,
} from "../utils.js";

const SKILL_CATEGORIES = [
  "Programming",
  "Database",
  "Data Science",
  "Web Development",
  "Core CS",
  "Tools",
  "Soft Skills",
];

const state = { skills: [] };
let container = null;

function stats(skills) {
  const total = skills.length;
  const average = total
    ? Math.round(skills.reduce((sum, skill) => sum + skill.progress, 0) / total)
    : 0;
  const advanced = skills.filter(
    (skill) => skill.proficiency === "Advanced" || skill.proficiency === "Expert"
  ).length;
  const goals = skills.flatMap((skill) => skill.goals || []);
  const doneGoals = goals.filter((goal) => goal.is_completed).length;
  return { total, average, advanced, goals: goals.length, doneGoals };
}

function statCard(label, value, meta, icon, tone) {
  return `
    <article class="stat-card">
      <div class="stat-top">
        <span class="stat-label">${esc(label)}</span>
        <span class="stat-icon ${tone}" aria-hidden="true">${icon}</span>
      </div>
      <p class="stat-value">${esc(value)}</p>
      <p class="stat-meta">${meta}</p>
    </article>`;
}

function goalsMarkup(skill) {
  const goals = skill.goals || [];
  return `
    <div class="goals">
      <span class="goals-title">Learning goals (${goals.filter((goal) => goal.is_completed).length}/${goals.length})</span>
      ${goals
        .map(
          (goal) => `
        <div class="goal ${goal.is_completed ? "done" : ""}" data-goal-id="${goal.id}">
          <label class="goal-main">
            <input type="checkbox" ${goal.is_completed ? "checked" : ""}
                   data-action="toggle-goal" data-skill-id="${skill.id}" data-goal-id="${goal.id}"
                   aria-label="Mark goal ${esc(goal.title)} as ${goal.is_completed ? "not done" : "done"}" />
            <span>
              ${esc(goal.title)}
              ${goal.target_date ? `<span class="goal-date">· ${esc(formatDate(goal.target_date))}</span>` : ""}
            </span>
          </label>
          <button type="button" class="goal-remove" data-action="delete-goal"
                  data-skill-id="${skill.id}" data-goal-id="${goal.id}"
                  aria-label="Delete goal ${esc(goal.title)}" title="Delete goal">&times;</button>
        </div>`
        )
        .join("")}
      <form class="goal-form" data-skill-id="${skill.id}">
        <input class="input" name="title" placeholder="Add a learning goal" maxlength="160"
               aria-label="New learning goal for ${esc(skill.name)}" required />
        <button type="submit" class="btn btn-ghost btn-sm" aria-label="Add goal">Add</button>
      </form>
    </div>`;
}

function skillCard(skill) {
  return `
    <article class="skill-card">
      <div class="skill-head">
        <div>
          <p class="skill-name">${esc(skill.name)}</p>
          <p class="skill-category">${esc(skill.category || "General")}</p>
        </div>
        <div class="skill-actions">
          <button type="button" class="btn btn-ghost btn-icon" data-action="edit-skill"
                  data-id="${skill.id}" aria-label="Edit ${esc(skill.name)}" title="Edit">${ICONS.edit}</button>
          <button type="button" class="btn btn-danger btn-icon" data-action="delete-skill"
                  data-id="${skill.id}" aria-label="Delete ${esc(skill.name)}" title="Delete">${ICONS.trash}</button>
        </div>
      </div>
      <div class="skill-progress-row">
        <span class="chip" data-level="${esc(skill.proficiency)}">${esc(skill.proficiency)}</span>
        <span><strong>${skill.progress}%</strong> learned</span>
      </div>
      <div class="progress"><span style="width:${skill.progress}%"></span></div>
      ${skill.notes ? `<p class="cell-sub">${esc(skill.notes)}</p>` : ""}
      ${goalsMarkup(skill)}
    </article>`;
}

function skillFormModal(skill = null) {
  const isEdit = Boolean(skill);
  const body = `
    <form id="skill-form" novalidate>
      <div class="form-grid">
        <div class="field">
          <label for="s-name">Skill name <span aria-hidden="true">*</span></label>
          <input class="input" id="s-name" name="name" maxlength="80" required
                 placeholder="e.g. Python" value="${esc(skill ? skill.name : "")}" autofocus />
        </div>
        <div class="field">
          <label for="s-category">Category</label>
          <input class="input" id="s-category" name="category" list="skill-categories" maxlength="60"
                 value="${esc(skill ? skill.category : "Programming")}" />
          <datalist id="skill-categories">
            ${SKILL_CATEGORIES.map((item) => `<option value="${item}"></option>`).join("")}
          </datalist>
        </div>
        <div class="field">
          <label for="s-level">Proficiency level</label>
          <select class="select" id="s-level" name="proficiency">
            ${LEVELS.map(
              (level) =>
                `<option value="${level}" ${skill && skill.proficiency === level ? "selected" : ""}>${level}</option>`
            ).join("")}
          </select>
        </div>
        <div class="field">
          <label for="s-progress">Learning progress (%)</label>
          <input class="input" id="s-progress" name="progress" type="number" min="0" max="100" step="1"
                 value="${skill ? skill.progress : 20}" required />
        </div>
        <div class="field span-2">
          <label for="s-notes">Notes</label>
          <textarea class="textarea" id="s-notes" name="notes" maxlength="1000"
                    placeholder="Topics covered, next steps…">${esc(skill ? skill.notes : "")}</textarea>
        </div>
      </div>
    </form>`;

  const modal = openModal({
    title: isEdit ? "Edit skill" : "Add a skill",
    subtitle: isEdit ? "Update level, progress or notes." : "Track a technical skill you want to build.",
    body,
    footer: `
      <button type="button" class="btn btn-ghost" data-close>Cancel</button>
      <button type="submit" form="skill-form" class="btn btn-primary" id="skill-submit">
        ${isEdit ? "Save changes" : "Add skill"}
      </button>`,
  });

  const form = modal.root.querySelector("#skill-form");
  const submit = modal.root.querySelector("#skill-submit");

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const data = new FormData(form);
    const payload = {
      name: String(data.get("name") || "").trim(),
      category: String(data.get("category") || "Programming").trim() || "Programming",
      proficiency: String(data.get("proficiency") || "Beginner"),
      progress: Number(data.get("progress") || 0),
      notes: String(data.get("notes") || "").trim(),
    };

    setBusy(submit, true);
    try {
      if (isEdit) await api.updateSkill(skill.id, payload);
      else await api.createSkill(payload);
      toast(isEdit ? "Skill updated." : "Skill added.", "success");
      modal.close();
      await refresh();
      window.dispatchEvent(new CustomEvent("campusflow:data-changed"));
    } catch (error) {
      if (error.errors && error.errors.length) showFieldErrors(form, error.errors);
      toast(error.message, "error");
    } finally {
      setBusy(submit, false);
    }
  });
}

function renderContent() {
  const summary = stats(state.skills);
  const content = container.querySelector("#skills-content");
  if (!content) return;

  const cards = state.skills.length
    ? `<div class="skill-grid">${state.skills.map(skillCard).join("")}</div>`
    : emptyState({
        icon: ICONS.spark,
        title: "No skills tracked yet",
        text: "Add the skills you are building. Set a proficiency level and track progress toward your goals.",
        action: '<button type="button" class="btn btn-primary btn-sm" data-action="new-skill">Add your first skill</button>',
      });

  content.innerHTML = `
    <section class="grid grid-stats" aria-label="Skill summary">
      ${statCard("Skills tracked", summary.total, "Across all categories", ICONS.spark, "")}
      ${statCard("Average progress", `${summary.average}%`, "Self-reported learning progress", ICONS.target, "blue")}
      ${statCard("Advanced or expert", summary.advanced, "Strongest proficiency levels", ICONS.layers, "green")}
      ${statCard(
        "Goals completed",
        `${summary.doneGoals}/${summary.goals}`,
        summary.goals ? "Keep the momentum going" : "Add a goal to a skill",
        ICONS.check,
        "amber"
      )}
    </section>
    ${cards}`;
}

async function refresh() {
  const content = container.querySelector("#skills-content");
  if (content) {
    content.innerHTML = `<div class="page-loading"><span class="spinner"></span><span>Loading skills…</span></div>`;
  }
  try {
    state.skills = await api.listSkills();
    renderContent();
  } catch (error) {
    content.innerHTML = errorState(error.message);
    content.querySelector("#retry-btn")?.addEventListener("click", refresh);
  }
}

export default {
  title: "Skills",
  eyebrow: "Growth",
  async render(view) {
    container = view;
    container.innerHTML = `
      <section class="page-head">
        <div>
          <h2>Skill tracker</h2>
          <p>Build your technical profile and keep learning goals visible.</p>
        </div>
        <div class="page-actions">
          <button type="button" class="btn btn-primary" data-action="new-skill">${ICONS.plus} Add skill</button>
        </div>
      </section>
      <div id="skills-content">
        <div class="page-loading"><span class="spinner"></span><span>Loading skills…</span></div>
      </div>`;

    container.addEventListener("click", async (event) => {
      const button = event.target.closest("[data-action]");
      if (!button || button.matches('input[type="checkbox"]')) return;
      if (button.dataset.action === "delete-goal") {
        event.preventDefault();
        event.stopPropagation();
      }
      const action = button.dataset.action;

      if (action === "new-skill") {
        skillFormModal();
      } else if (action === "edit-skill") {
        const skill = state.skills.find((item) => item.id === Number(button.dataset.id));
        if (skill) skillFormModal(skill);
      } else if (action === "delete-skill") {
        const skill = state.skills.find((item) => item.id === Number(button.dataset.id));
        if (!skill) return;
        const confirmed = await confirmDialog({
          title: "Delete skill?",
          message: `Delete ${skill.name} and its learning goals? This cannot be undone.`,
          confirmLabel: "Delete skill",
        });
        if (!confirmed) return;
        try {
          await api.deleteSkill(skill.id);
          toast("Skill deleted.", "success");
          await refresh();
          window.dispatchEvent(new CustomEvent("campusflow:data-changed"));
        } catch (error) {
          toast(error.message, "error");
        }
      } else if (action === "delete-goal") {
        try {
          await api.deleteGoal(Number(button.dataset.skillId), Number(button.dataset.goalId));
          toast("Goal removed.", "success");
          await refresh();
        } catch (error) {
          toast(error.message, "error");
        }
      }
    });

    container.addEventListener("change", async (event) => {
      const checkbox = event.target.closest('[data-action="toggle-goal"]');
      if (!checkbox) return;
      const goalId = Number(checkbox.dataset.goalId);
      const skillId = Number(checkbox.dataset.skillId);
      const checked = checkbox.checked;
      try {
        await api.updateGoal(skillId, goalId, { is_completed: checked });
        const skill = state.skills.find((item) => item.id === skillId);
        const goal = skill && skill.goals.find((item) => item.id === goalId);
        if (goal) goal.is_completed = checked;
        renderContent();
        toast(checked ? "Goal completed. Well done!" : "Goal reopened.", checked ? "success" : "info");
      } catch (error) {
        checkbox.checked = !checked;
        toast(error.message, "error");
      }
    });

    container.addEventListener("submit", async (event) => {
      const form = event.target.closest(".goal-form");
      if (!form) return;
      event.preventDefault();
      const input = form.querySelector("input[name='title']");
      const title = input.value.trim();
      if (!title) {
        input.focus();
        return;
      }
      const button = form.querySelector("button[type='submit']");
      setBusy(button, true, "Add");
      try {
        await api.addGoal(Number(form.dataset.skillId), { title, target_date: null });
        toast("Goal added.", "success");
        await refresh();
      } catch (error) {
        toast(error.message, "error");
      } finally {
        setBusy(button, false);
      }
    });

    await refresh();
  },
};
