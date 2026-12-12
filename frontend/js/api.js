/* Thin wrapper around the CampusFlow REST API. */

const API_BASE = (window.CAMPUSFLOW_API_BASE || "/api").replace(/\/+$/, "");

export class ApiError extends Error {
  constructor(message, { status = 0, errors = [] } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.errors = errors;
  }
}

function buildQuery(params = {}) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === "") return;
    query.append(key, String(value));
  });
  const text = query.toString();
  return text ? `?${text}` : "";
}

async function request(path, { method = "GET", body, formData } = {}) {
  const config = { method, headers: { Accept: "application/json" } };

  if (formData) {
    config.body = formData;
  } else if (body !== undefined) {
    config.headers["Content-Type"] = "application/json";
    config.body = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, config);
  } catch {
    throw new ApiError(
      "Cannot reach the server. Check that the backend is running and try again.",
      { status: 0 }
    );
  }

  if (response.status === 204) return null;

  const contentType = response.headers.get("content-type") || "";
  let payload = null;
  try {
    payload = contentType.includes("application/json")
      ? await response.json()
      : await response.text();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const errors = (payload && payload.errors) || [];
    let message = (payload && payload.detail) || `Request failed (${response.status})`;
    if (Array.isArray(message)) {
      message = message.map((item) => item.msg || String(item)).join(". ");
    }
    throw new ApiError(message, { status: response.status, errors });
  }

  return payload;
}

export const api = {
  health: () => request("/health"),

  overview: () => request("/analytics/overview"),

  listApplications: (params) => request(`/applications${buildQuery(params)}`),
  getApplication: (id) => request(`/applications/${id}`),
  createApplication: (data) => request("/applications", { method: "POST", body: data }),
  updateApplication: (id, data) => request(`/applications/${id}`, { method: "PUT", body: data }),
  deleteApplication: (id) => request(`/applications/${id}`, { method: "DELETE" }),
  upcomingInterviews: (days = 30) => request(`/applications/upcoming?days=${days}`),

  exportApplicationsUrl(params = {}) {
    return `${API_BASE}/applications/export/csv${buildQuery(params)}`;
  },

  listSkills: () => request("/skills"),
  createSkill: (data) => request("/skills", { method: "POST", body: data }),
  updateSkill: (id, data) => request(`/skills/${id}`, { method: "PUT", body: data }),
  deleteSkill: (id) => request(`/skills/${id}`, { method: "DELETE" }),
  addGoal: (skillId, data) =>
    request(`/skills/${skillId}/goals`, { method: "POST", body: data }),
  updateGoal: (skillId, goalId, data) =>
    request(`/skills/${skillId}/goals/${goalId}`, { method: "PATCH", body: data }),
  deleteGoal: (skillId, goalId) =>
    request(`/skills/${skillId}/goals/${goalId}`, { method: "DELETE" }),

  listQuestions: (params = {}) => request(`/questions${buildQuery(params)}`),
  questionSummary: () => request("/questions/summary"),
  setQuestionCompleted: (id, isCompleted) =>
    request(`/questions/${id}`, {
      method: "PATCH",
      body: { is_completed: isCompleted },
    }),

  getProfile: () => request("/profile"),
  updateProfile: (data) => request("/profile", { method: "PUT", body: data }),
  uploadResume: (file) => {
    const formData = new FormData();
    formData.append("file", file);
    return request("/profile/resume", { method: "POST", formData });
  },
  resumeUrl: () => `${API_BASE}/profile/resume`,
  deleteResume: () => request("/profile/resume", { method: "DELETE" }),
};
