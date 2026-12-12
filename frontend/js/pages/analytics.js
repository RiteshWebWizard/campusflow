/* Analytics page built only from stored application, skill and prep data. */

import { api } from "../api.js";
import { monthlyBar, prepRadar, skillBar, statusDoughnut } from "../charts.js";
import { ICONS, esc, errorState, skeletons } from "../utils.js";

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

function distributionRows(distribution) {
  const total = distribution.reduce((sum, row) => sum + row.count, 0);
  return distribution
    .map((row) => {
      const percent = total ? Math.round((row.count / total) * 100) : 0;
      return `
        <div class="metric-row">
          <span class="label"><span class="swatch" style="background:${
            { Applied: "#4f86ff", Shortlisted: "#8b5cf6", Interview: "#fbbf24", Selected: "#34d399", Rejected: "#f87171" }[
              row.status
            ] || "#8494b0"
          }"></span>${esc(row.status)}</span>
          <strong>${row.count} <span class="cell-sub">(${percent}%)</span></strong>
        </div>`;
    })
    .join("");
}

function prepRows(categories) {
  return categories
    .map(
      (category) => `
      <div>
        <div class="progress-row">
          <span style="min-width:74px;color:var(--text-soft)">${esc(category.category)}</span>
          <div class="progress"><span style="width:${category.percent}%"></span></div>
          <span class="value">${category.completed}/${category.total}</span>
        </div>
      </div>`
    )
    .join("");
}

function template(overview) {
  const apps = overview.applications;
  const skills = overview.skills;
  const prep = overview.preparation;
  const distribution = Object.fromEntries(
    overview.status_distribution.map((row) => [row.status, row.count])
  );

  return `
    <section class="page-head">
      <div>
        <h2>Placement analytics</h2>
        <p>Every number comes from your own stored records.</p>
      </div>
      <div class="page-actions">
        <button type="button" class="btn btn-ghost" id="analytics-refresh">Refresh data</button>
        <a class="btn btn-primary" href="#/applications">Open tracker</a>
      </div>
    </section>

    <section class="grid grid-stats">
      ${statCard("Applications", apps.total, `<strong>${apps.active}</strong> active`, ICONS.briefcase, "")}
      ${statCard("Response rate", `${apps.response_rate}%`, "Shortlisted, interviewed or decided", ICONS.layers, "blue")}
      ${statCard("Offers", apps.selected, `${apps.selection_rate}% selection rate`, ICONS.check, "green")}
      ${statCard("Readiness", `${overview.readiness_score}/100`, "Activity, skills and preparation", ICONS.target, "amber")}
    </section>

    <section class="grid grid-charts">
      <article class="panel section">
        <div class="section-head">
          <div>
            <h3>Monthly applications</h3>
            <p>Last six months</p>
          </div>
        </div>
        <div class="chart-box tall"><canvas id="analytics-monthly" role="img" aria-label="Monthly applications"></canvas></div>
      </article>
      <article class="panel section">
        <div class="section-head">
          <div>
            <h3>Status distribution</h3>
            <p>Current outcomes</p>
          </div>
        </div>
        <div class="chart-box tall"><canvas id="analytics-status" role="img" aria-label="Status distribution"></canvas></div>
        <div class="metric-list">${distributionRows(overview.status_distribution)}</div>
      </article>
    </section>

    <section class="grid grid-2">
      <article class="panel section">
        <div class="section-head">
          <div>
            <h3>Skill development</h3>
            <p>${skills.total} skills · average ${skills.average_progress}%</p>
          </div>
          <a class="btn-link" href="#/skills">Manage →</a>
        </div>
        ${
          overview.skill_progress.length
            ? `<div class="chart-box"><canvas id="analytics-skills" role="img" aria-label="Skill progress"></canvas></div>`
            : `<div class="empty" style="padding:30px 12px">
                 <span class="empty-icon" aria-hidden="true">${ICONS.spark}</span>
                 <h3>No skills yet</h3>
                 <p>Add skills to see their progress here.</p>
               </div>`
        }
      </article>

      <article class="panel section">
        <div class="section-head">
          <div>
            <h3>Interview preparation</h3>
            <p>${prep.completed} of ${prep.total} questions · ${prep.percent}%</p>
          </div>
          <a class="btn-link" href="#/interview">Practice →</a>
        </div>
        <div class="chart-box"><canvas id="analytics-prep" role="img" aria-label="Preparation by category"></canvas></div>
        <div style="display:flex;flex-direction:column;gap:10px">${prepRows(prep.categories)}</div>
      </article>
    </section>

    <section class="panel section">
      <div class="section-head">
        <div>
          <h3>Pipeline health</h3>
          <p>Rates calculated from ${apps.total} application${apps.total === 1 ? "" : "s"}.</p>
        </div>
      </div>
      <div class="metric-list">
        <div class="metric-row"><span class="label">Response rate</span><strong>${apps.response_rate}%</strong></div>
        <div class="metric-row"><span class="label">Selection rate</span><strong>${apps.selection_rate}%</strong></div>
        <div class="metric-row"><span class="label">Shortlisted or further</span><strong>${apps.shortlisted + apps.interview + apps.selected}</strong></div>
        <div class="metric-row"><span class="label">Rejected</span><strong>${apps.rejected}</strong></div>
        <div class="metric-row"><span class="label">Skills at advanced or expert level</span><strong>${
          (skills.by_level.Advanced || 0) + (skills.by_level.Expert || 0)
        }</strong></div>
      </div>
    </section>`;
}

export default {
  title: "Analytics",
  eyebrow: "Insights",
  async render(container) {
    container.innerHTML = skeletons(4);

    let overview;
    try {
      overview = await api.overview();
    } catch (error) {
      container.innerHTML = errorState(error.message);
      container.querySelector("#retry-btn")?.addEventListener("click", () => this.render(container));
      return;
    }

    container.innerHTML = template(overview);

    const distribution = Object.fromEntries(
      overview.status_distribution.map((row) => [row.status, row.count])
    );

    monthlyBar("analytics-monthly", overview.monthly_applications);
    statusDoughnut("analytics-status", distribution);
    if (overview.skill_progress.length) {
      skillBar("analytics-skills", overview.skill_progress);
    }
    prepRadar("analytics-prep", overview.preparation.categories);

    container.querySelector("#analytics-refresh").addEventListener("click", () => {
      this.render(container);
    });
  },
};
