/* Dashboard page: live placement snapshot. */

import { api } from "../api.js";
import { monthlyBar, prepBar, skillBar, statusDoughnut } from "../charts.js";
import { openApplicationForm } from "../application-form.js";
import { ICONS, esc, formatDateTime, skeletons } from "../utils.js";

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function firstName(profile) {
  const name = (profile && profile.full_name) || "";
  return name.trim().split(/\s+/)[0] || "student";
}

function dateParts(value) {
  if (!value) return { day: "–", month: "" };
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return { day: "–", month: "" };
  return {
    day: new Intl.DateTimeFormat(undefined, { day: "2-digit" }).format(date),
    month: new Intl.DateTimeFormat(undefined, { month: "short" }).format(date),
  };
}

function upcomingItem(application) {
  const parts = dateParts(application.interview_date);
  return `
    <div class="interview-item">
      <div class="interview-date" aria-hidden="true">
        <div class="day">${esc(parts.day)}</div>
        <div class="month">${esc(parts.month)}</div>
      </div>
      <div class="interview-info">
        <strong>${esc(application.company)}</strong>
        <span>${esc(application.role)} · ${esc(formatDateTime(application.interview_date))}</span>
      </div>
      <span class="chip chip-no-dot" data-status="${esc(application.status)}">${esc(application.status)}</span>
    </div>`;
}

function statCard({ label, value, meta, icon, tone }) {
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

function template({ overview, profile }) {
  const apps = overview.applications;
  const skills = overview.skills;
  const prep = overview.preparation;
  const upcoming = overview.upcoming_interviews;
  const lastMonth = overview.monthly_applications[overview.monthly_applications.length - 1];

  return `
    <section class="page-head">
      <div>
        <h2>${greeting()}, ${esc(firstName(profile))}.</h2>
        <p>Here is your placement snapshot for ${esc(
          new Intl.DateTimeFormat(undefined, { weekday: "long", day: "numeric", month: "long" }).format(new Date())
        )}.</p>
      </div>
      <div class="page-actions">
        <a class="btn btn-ghost" href="#/interview">${ICONS.target} Practice questions</a>
        <button type="button" class="btn btn-primary" id="dash-add-application">
          ${ICONS.plus} New application
        </button>
      </div>
    </section>

    <section class="grid grid-stats" aria-label="Key numbers">
      ${statCard({
        label: "Total applications",
        value: apps.total,
        meta: `<strong>${apps.active}</strong> still active · ${lastMonth.count} this month`,
        icon: ICONS.briefcase,
        tone: "",
      })}
      ${statCard({
        label: "Interviews",
        value: apps.interview,
        meta: `<strong>${upcoming.length}</strong> upcoming · ${apps.selected} offers`,
        icon: ICONS.calendar,
        tone: "amber",
      })}
      ${statCard({
        label: "Skills tracked",
        value: skills.total,
        meta: `Average progress <strong>${skills.average_progress}%</strong>`,
        icon: ICONS.spark,
        tone: "blue",
      })}
      ${statCard({
        label: "Interview prep",
        value: `${prep.percent}%`,
        meta: `<strong>${prep.completed}</strong> of ${prep.total} questions done`,
        icon: ICONS.target,
        tone: "green",
      })}
    </section>

    <section class="grid grid-2">
      <article class="panel section">
        <div class="section-head">
          <div>
            <h3>Placement readiness</h3>
            <p>Built from your application activity, skills and preparation.</p>
          </div>
        </div>
        <div class="readiness">
          <div class="readiness-ring" style="--value:${overview.readiness_score}" role="img"
               aria-label="Readiness score ${overview.readiness_score} out of 100">
            <span>${overview.readiness_score}</span>
          </div>
          <div class="readiness-copy">
            <strong>${overview.readiness_score >= 70 ? "Strong momentum" : overview.readiness_score >= 40 ? "Steady progress" : "Getting started"}</strong>
            <p>40% application activity, 30% skill progress and 30% interview preparation.</p>
            <a class="btn-link" href="#/analytics">See full analytics →</a>
          </div>
        </div>
        <div class="metric-list">
          <div class="metric-row">
            <span class="label">Response rate</span>
            <strong>${apps.response_rate}%</strong>
          </div>
          <div class="metric-row">
            <span class="label">Selection rate</span>
            <strong>${apps.selection_rate}%</strong>
          </div>
          <div class="metric-row">
            <span class="label">Questions completed</span>
            <strong>${prep.completed} / ${prep.total}</strong>
          </div>
        </div>
      </article>

      <article class="panel section">
        <div class="section-head">
          <div>
            <h3>Upcoming interviews</h3>
            <p>Next 30 days, sorted by date.</p>
          </div>
          <a class="btn-link" href="#/applications">Tracker →</a>
        </div>
        ${
          upcoming.length
            ? `<div class="interview-list">${upcoming.map(upcomingItem).join("")}</div>`
            : `<div class="empty" style="padding:26px 12px">
                 <span class="empty-icon" aria-hidden="true">${ICONS.calendar}</span>
                 <h3>No interviews scheduled</h3>
                 <p>Add an interview date to an application and it will appear here.</p>
               </div>`
        }
      </article>
    </section>

    <section class="grid grid-charts">
      <article class="panel section">
        <div class="section-head">
          <div>
            <h3>Applications over time</h3>
            <p>Last six months</p>
          </div>
          <span class="chip chip-no-dot">${apps.total} total</span>
        </div>
        <div class="chart-box"><canvas id="dash-monthly" aria-label="Monthly applications chart" role="img"></canvas></div>
      </article>
      <article class="panel section">
        <div class="section-head">
          <div>
            <h3>Status distribution</h3>
            <p>Where your applications stand</p>
          </div>
        </div>
        <div class="chart-box"><canvas id="dash-status" aria-label="Application status chart" role="img"></canvas></div>
      </article>
    </section>

    <section class="grid grid-2">
      <article class="panel section">
        <div class="section-head">
          <div>
            <h3>Skill progress</h3>
            <p>Your strongest skills by progress</p>
          </div>
          <a class="btn-link" href="#/skills">Manage skills →</a>
        </div>
        ${
          overview.skill_progress.length
            ? `<div class="chart-box"><canvas id="dash-skills" aria-label="Skill progress chart" role="img"></canvas></div>`
            : `<div class="empty" style="padding:26px 12px">
                 <span class="empty-icon" aria-hidden="true">${ICONS.spark}</span>
                 <h3>No skills added yet</h3>
                 <p>Add your first skill to start tracking progress.</p>
               </div>`
        }
      </article>

      <article class="panel section">
        <div class="section-head">
          <div>
            <h3>Interview preparation</h3>
            <p>${prep.completed} of ${prep.total} questions completed</p>
          </div>
          <a class="btn-link" href="#/interview">Practice →</a>
        </div>
        <div class="chart-box"><canvas id="dash-prep" aria-label="Preparation progress chart" role="img"></canvas></div>
        <div class="progress"><span style="width:${prep.percent}%"></span></div>
      </article>
    </section>`;
}

export default {
  title: "Dashboard",
  eyebrow: "Overview",
  async render(container) {
    container.innerHTML = skeletons();
    const [overview, profile] = await Promise.all([
      api.overview(),
      api.getProfile().catch(() => null),
    ]);

    container.innerHTML = template({ overview, profile });

    container.querySelector("#dash-add-application").addEventListener("click", () => {
      openApplicationForm({
        onSaved: () => {
          this.render(container);
        },
      });
    });

    const distribution = Object.fromEntries(
      overview.status_distribution.map((row) => [row.status, row.count])
    );

    monthlyBar("dash-monthly", overview.monthly_applications);
    statusDoughnut("dash-status", distribution);
    if (overview.skill_progress.length) {
      skillBar("dash-skills", overview.skill_progress);
    }
    prepBar("dash-prep", overview.preparation.categories);
  },
};
