/* Chart.js setup with the CampusFlow theme. Charts degrade gracefully. */

const registry = new Map();

const PALETTE = {
  violet: "#8b5cf6",
  blue: "#4f86ff",
  green: "#34d399",
  amber: "#fbbf24",
  red: "#f87171",
  muted: "#8494b0",
  grid: "rgba(148, 163, 184, 0.10)",
};

export const STATUS_COLORS = {
  Applied: PALETTE.blue,
  Shortlisted: PALETTE.violet,
  Interview: PALETTE.amber,
  Selected: PALETTE.green,
  Rejected: PALETTE.red,
};

export function chartsAvailable() {
  return typeof window.Chart !== "undefined";
}

function applyDefaults() {
  const Chart = window.Chart;
  if (!Chart || Chart.defaults.__campusflow) return;
  Chart.defaults.font.family = "'Inter', 'Segoe UI', system-ui, sans-serif";
  Chart.defaults.font.size = 11.5;
  Chart.defaults.color = PALETTE.muted;
  Chart.defaults.borderColor = PALETTE.grid;
  Chart.defaults.maintainAspectRatio = false;
  Chart.defaults.animation.duration = 550;
  Chart.defaults.__campusflow = true;
}

function gradient(context, hex) {
  const chart = context.chart;
  const { ctx, chartArea } = chart;
  if (!chartArea) return hex;
  const fill = ctx.createLinearGradient(0, chartArea.bottom, 0, chartArea.top);
  fill.addColorStop(0, `${hex}14`);
  fill.addColorStop(1, `${hex}66`);
  return fill;
}

export function renderChart(canvasId, config) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return null;

  if (!chartsAvailable()) {
    const box = canvas.parentElement;
    box.innerHTML = `
      <div class="empty" style="padding:28px 16px">
        <span class="empty-icon" aria-hidden="true">${'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 20V10"/><path d="M10 20V4"/><path d="M16 20v-6"/><path d="M22 20V8"/></svg>'}</span>
        <p>Charts need the Chart.js library. Check your internet connection and reload the page.</p>
      </div>`;
    return null;
  }

  applyDefaults();
  const Chart = window.Chart;
  if (registry.has(canvasId)) {
    registry.get(canvasId).destroy();
    registry.delete(canvasId);
  }

  const merged = {
    ...config,
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: "index", intersect: false },
      plugins: {
        legend: { labels: { usePointStyle: true, pointStyle: "circle", boxWidth: 7, padding: 14 } },
        tooltip: {
          backgroundColor: "rgba(8, 14, 32, 0.96)",
          borderColor: "rgba(148, 163, 184, 0.2)",
          borderWidth: 1,
          titleColor: "#e9eefb",
          bodyColor: "#b7c3da",
          padding: 10,
          cornerRadius: 8,
          displayColors: true,
          boxPadding: 4,
        },
      },
      ...(config.options || {}),
    },
  };

  const chart = new Chart(canvas, merged);
  registry.set(canvasId, chart);
  return chart;
}

export function destroyCharts() {
  registry.forEach((chart) => chart.destroy());
  registry.clear();
}

export function statusDoughnut(canvasId, distribution) {
  const labels = Object.keys(distribution);
  const values = Object.values(distribution);
  const total = values.reduce((sum, value) => sum + value, 0);

  return renderChart(canvasId, {
    type: "doughnut",
    data: {
      labels,
      datasets: [
        {
          data: values,
          backgroundColor: labels.map((label) => STATUS_COLORS[label] || PALETTE.muted),
          borderWidth: 0,
          hoverOffset: 6,
        },
      ],
    },
    options: {
      cutout: "68%",
      plugins: {
        legend: { position: "bottom" },
        tooltip: {
          callbacks: {
            label(context) {
              const value = context.parsed;
              const percent = total ? Math.round((value / total) * 100) : 0;
              return ` ${context.label}: ${value} (${percent}%)`;
            },
          },
        },
      },
    },
  });
}

export function monthlyBar(canvasId, months) {
  return renderChart(canvasId, {
    type: "bar",
    data: {
      labels: months.map((month) => month.label),
      datasets: [
        {
          label: "Applications",
          data: months.map((month) => month.count),
          backgroundColor(context) {
            return gradient(context, "#8b5cf6");
          },
          borderRadius: 8,
          borderSkipped: false,
          maxBarThickness: 42,
        },
      ],
    },
    options: {
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { display: false }, border: { display: false } },
        y: {
          beginAtZero: true,
          ticks: { precision: 0, maxTicksLimit: 5 },
          grid: { color: PALETTE.grid },
          border: { display: false },
        },
      },
    },
  });
}

export function skillBar(canvasId, skills) {
  return renderChart(canvasId, {
    type: "bar",
    data: {
      labels: skills.map((skill) => skill.name),
      datasets: [
        {
          label: "Progress %",
          data: skills.map((skill) => skill.progress),
          backgroundColor: skills.map((skill, index) =>
            index % 2 ? PALETTE.blue : PALETTE.violet
          ),
          borderRadius: 6,
          borderSkipped: false,
          maxBarThickness: 22,
        },
      ],
    },
    options: {
      indexAxis: "y",
      plugins: { legend: { display: false } },
      scales: {
        x: { beginAtZero: true, max: 100, grid: { color: PALETTE.grid }, border: { display: false } },
        y: { grid: { display: false }, border: { display: false } },
      },
    },
  });
}

export function prepBar(canvasId, categories) {
  return renderChart(canvasId, {
    type: "bar",
    data: {
      labels: categories.map((item) => item.category),
      datasets: [
        {
          label: "Completed",
          data: categories.map((item) => item.completed),
          backgroundColor: PALETTE.violet,
          borderRadius: 5,
          maxBarThickness: 24,
          stack: "prep",
        },
        {
          label: "Remaining",
          data: categories.map((item) => Math.max(item.total - item.completed, 0)),
          backgroundColor: "rgba(148, 163, 184, 0.16)",
          borderRadius: 5,
          maxBarThickness: 24,
          stack: "prep",
        },
      ],
    },
    options: {
      plugins: { legend: { position: "bottom" } },
      scales: {
        x: { stacked: true, grid: { display: false }, border: { display: false } },
        y: {
          stacked: true,
          beginAtZero: true,
          ticks: { precision: 0, maxTicksLimit: 5 },
          grid: { color: PALETTE.grid },
          border: { display: false },
        },
      },
    },
  });
}

export function prepRadar(canvasId, categories) {
  return renderChart(canvasId, {
    type: "radar",
    data: {
      labels: categories.map((item) => item.category),
      datasets: [
        {
          label: "Completion %",
          data: categories.map((item) => item.percent),
          borderColor: PALETTE.violet,
          backgroundColor: "rgba(139, 92, 246, 0.22)",
          pointBackgroundColor: PALETTE.violet,
          pointBorderColor: "#0c1530",
          pointRadius: 3,
          borderWidth: 2,
        },
      ],
    },
    options: {
      plugins: { legend: { display: false } },
      scales: {
        r: {
          beginAtZero: true,
          max: 100,
          ticks: { display: false, stepSize: 25 },
          angleLines: { color: PALETTE.grid },
          grid: { color: PALETTE.grid },
          pointLabels: { color: PALETTE.muted, font: { size: 11 } },
        },
      },
    },
  });
}

export function statusBar(canvasId, distribution) {
  const labels = Object.keys(distribution);
  return renderChart(canvasId, {
    type: "bar",
    data: {
      labels,
      datasets: [
        {
          label: "Applications",
          data: Object.values(distribution),
          backgroundColor: labels.map((label) => STATUS_COLORS[label] || PALETTE.muted),
          borderRadius: 6,
          maxBarThickness: 44,
        },
      ],
    },
    options: {
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { display: false }, border: { display: false } },
        y: {
          beginAtZero: true,
          ticks: { precision: 0, maxTicksLimit: 4 },
          grid: { color: PALETTE.grid },
          border: { display: false },
        },
      },
    },
  });
}
