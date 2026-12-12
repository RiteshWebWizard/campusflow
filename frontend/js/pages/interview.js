/* Interview preparation page with a real question bank and progress. */

import { api } from "../api.js";
import {
  CATEGORIES,
  ICONS,
  debounce,
  emptyState,
  errorState,
  esc,
  skeletons,
  toast,
} from "../utils.js";

const state = {
  questions: [],
  category: "All",
  completion: "all",
  search: "",
  expanded: new Set(),
};

let container = null;

function counts() {
  const total = state.questions.length;
  const completed = state.questions.filter((question) => question.is_completed).length;
  const percent = total ? Math.round((completed / total) * 100) : 0;
  const byCategory = {};
  CATEGORIES.forEach((category) => {
    const items = state.questions.filter((question) => question.category === category);
    byCategory[category] = {
      total: items.length,
      completed: items.filter((item) => item.is_completed).length,
      percent: items.length
        ? Math.round((items.filter((item) => item.is_completed).length / items.length) * 100)
        : 0,
    };
  });
  return { total, completed, pending: total - completed, percent, byCategory };
}

function filteredQuestions() {
  const term = state.search.toLowerCase();
  return state.questions.filter((question) => {
    if (state.category !== "All" && question.category !== state.category) return false;
    if (state.completion === "completed" && !question.is_completed) return false;
    if (state.completion === "pending" && question.is_completed) return false;
    if (term && !question.prompt.toLowerCase().includes(term)) return false;
    return true;
  });
}

function questionRow(question) {
  const expanded = state.expanded.has(question.id);
  return `
    <article class="question ${question.is_completed ? "done" : ""}" data-id="${question.id}">
      <div class="question-check">
        <input type="checkbox" ${question.is_completed ? "checked" : ""}
               data-action="toggle" data-id="${question.id}"
               aria-label="Mark question as ${question.is_completed ? "not complete" : "complete"}" />
      </div>
      <div class="question-body">
        <p class="question-text">${esc(question.prompt)}</p>
        <div class="question-meta">
          <span class="chip chip-no-dot">${esc(question.category)}</span>
          <span class="chip" data-difficulty="${esc(question.difficulty)}">${esc(question.difficulty)}</span>
          <button type="button" class="hint-toggle" data-action="hint" data-id="${question.id}"
                  aria-expanded="${expanded}">
            ${expanded ? "Hide hint" : "Show hint"}
          </button>
        </div>
        ${expanded ? `<p class="question-hint">${esc(question.answer_hint || "No hint added for this question.")}</p>` : ""}
      </div>
    </article>`;
}

function renderProgress() {
  const current = counts();
  const summary = container.querySelector("#prep-summary");
  if (summary) {
    summary.innerHTML = `
      <div class="readiness">
        <div class="readiness-ring" style="--value:${current.percent}" role="img"
             aria-label="${current.percent} percent complete">
          <span>${current.percent}%</span>
        </div>
        <div class="readiness-copy">
          <strong>${current.completed} of ${current.total} questions completed</strong>
          <p>${current.pending} questions left. Mark a question after you can answer it out loud.</p>
          <a class="btn-link" href="#/skills">Review your skills →</a>
        </div>
      </div>
      <div class="progress" aria-hidden="true"><span style="width:${current.percent}%"></span></div>`;
  }

  const tabs = container.querySelector("#prep-tabs");
  if (tabs) {
    tabs.innerHTML = [
      { name: "All", data: { total: current.total, percent: current.percent } },
      ...CATEGORIES.map((category) => ({
        name: category,
        data: current.byCategory[category],
      })),
    ]
      .map(
        (tab) => `
        <button type="button" class="tab ${state.category === tab.name ? "active" : ""}"
                data-category="${esc(tab.name)}" aria-pressed="${state.category === tab.name}">
          ${esc(tab.name)} <span class="tab-count">${tab.data.percent}%</span>
        </button>`
      )
      .join("");
  }

  const list = container.querySelector("#prep-list");
  if (list) {
    const items = filteredQuestions();
    list.innerHTML = items.length
      ? items.map(questionRow).join("")
      : emptyState({
          icon: ICONS.target,
          title: "No questions here",
          text: "Change the category, status filter or search term to see more questions.",
        });
  }
}

async function refresh() {
  const list = container.querySelector("#prep-list");
  if (list) {
    list.innerHTML = `<div class="page-loading"><span class="spinner"></span><span>Loading questions…</span></div>`;
  }
  try {
    state.questions = await api.listQuestions();
    renderProgress();
  } catch (error) {
    list.innerHTML = errorState(error.message);
    list.querySelector("#retry-btn")?.addEventListener("click", refresh);
  }
}

export default {
  title: "Interview preparation",
  eyebrow: "Practice",
  async render(view) {
    container = view;
    state.category = "All";
    state.completion = "all";
    state.search = "";
    state.expanded = new Set();

    container.innerHTML = skeletons(2);
    await refresh();

    const current = counts();
    container.innerHTML = `
      <section class="page-head">
        <div>
          <h2>Interview preparation</h2>
          <p>Work through ${current.total} curated questions across ${CATEGORIES.length} categories.</p>
        </div>
        <div class="page-actions">
          <a class="btn btn-ghost" href="#/profile">${ICONS.file} Update resume</a>
        </div>
      </section>

      <section class="panel section" id="prep-summary"></section>

      <section class="toolbar">
        <div class="tabs" id="prep-tabs" role="group" aria-label="Question categories"></div>
        <div class="toolbar-actions" style="margin-left:auto">
          <select class="select" id="prep-completion" aria-label="Filter by completion" style="max-width:170px">
            <option value="all">All questions</option>
            <option value="pending">Not completed</option>
            <option value="completed">Completed</option>
          </select>
        </div>
        <div class="search-wrap">
          ${ICONS.search}
          <input class="input" id="prep-search" type="search" placeholder="Search questions"
                 aria-label="Search questions" autocomplete="off" />
        </div>
      </section>

      <section class="panel section">
        <div class="section-head">
          <div>
            <h3>Question bank</h3>
            <p>Python, Java, SQL, DSA, HTML, CSS, JavaScript and HR.</p>
          </div>
        </div>
        <div class="question-list" id="prep-list"></div>
      </section>`;

    renderProgress();

    container.querySelector("#prep-tabs").addEventListener("click", (event) => {
      const tab = event.target.closest("[data-category]");
      if (!tab) return;
      state.category = tab.dataset.category;
      renderProgress();
    });

    container.querySelector("#prep-completion").addEventListener("change", (event) => {
      state.completion = event.target.value;
      renderProgress();
    });

    container.querySelector("#prep-search").addEventListener(
      "input",
      debounce((event) => {
        state.search = event.target.value.trim();
        renderProgress();
      }, 220)
    );

    container.addEventListener("click", (event) => {
      const hint = event.target.closest('[data-action="hint"]');
      if (!hint) return;
      const id = Number(hint.dataset.id);
      if (state.expanded.has(id)) state.expanded.delete(id);
      else state.expanded.add(id);
      renderProgress();
    });

    container.addEventListener("change", async (event) => {
      const checkbox = event.target.closest('[data-action="toggle"]');
      if (!checkbox) return;
      const id = Number(checkbox.dataset.id);
      const desired = checkbox.checked;
      checkbox.disabled = true;
      try {
        await api.setQuestionCompleted(id, desired);
        const question = state.questions.find((item) => item.id === id);
        if (question) question.is_completed = desired;
        renderProgress();
        toast(desired ? "Question marked complete." : "Question moved back to pending.", "success", 2200);
        window.dispatchEvent(new CustomEvent("campusflow:data-changed"));
      } catch (error) {
        checkbox.checked = !desired;
        toast(error.message, "error");
      } finally {
        checkbox.disabled = false;
      }
    });
  },
};
