/* Student profile, education details and resume management. */

import { api } from "../api.js";
import {
  ICONS,
  confirmDialog,
  errorState,
  esc,
  formatBytes,
  formatDate,
  initials,
  setBusy,
  showFieldErrors,
  skeletons,
  toast,
} from "../utils.js";

let container = null;
let currentProfile = null;

function preview(profile) {
  const name = profile.full_name || "Add your name";
  const headline = profile.headline || "Student · CampusFlow member";
  const meta = [profile.degree, profile.branch, profile.college].filter(Boolean).join(" · ");
  return `
    <div class="profile-avatar-lg" aria-hidden="true">${esc(initials(profile.full_name || "CF"))}</div>
    <div>
      <p class="profile-name">${esc(name)}</p>
      <p class="profile-meta">${esc(headline)}</p>
    </div>
    ${meta ? `<p class="profile-meta">${esc(meta)}</p>` : ""}
    ${profile.email ? `<p class="profile-meta">${esc(profile.email)}</p>` : ""}
    ${profile.location ? `<p class="profile-meta">${esc(profile.location)}</p>` : ""}
    <a class="btn btn-ghost btn-sm" href="#/interview">Preparation progress →</a>`;
}

function resumeSection(profile) {
  const slot = container.querySelector("#resume-slot");
  if (!slot) return;

  if (profile.resume_filename) {
    slot.innerHTML = `
      <div class="resume-current">
        <span class="file-icon" aria-hidden="true">${ICONS.file}</span>
        <div style="min-width:0">
          <p class="file-name">${esc(profile.resume_filename)}</p>
          <p class="file-meta">${esc(formatBytes(profile.resume_size))} · uploaded ${esc(
            formatDate(profile.resume_uploaded_at)
          )}</p>
        </div>
      </div>
      <div class="resume-actions">
        <button type="button" class="btn btn-ghost btn-sm" id="resume-download">${ICONS.download} Download</button>
        <button type="button" class="btn btn-danger btn-sm" id="resume-delete">${ICONS.trash} Delete</button>
        <button type="button" class="btn btn-primary btn-sm" id="resume-replace">${ICONS.upload} Replace</button>
      </div>`;
  } else {
    slot.innerHTML = `<p class="cell-sub">No resume uploaded yet. PDF, DOC or DOCX up to 2 MB.</p>`;
  }

  slot.querySelector("#resume-download")?.addEventListener("click", () => {
    const link = document.createElement("a");
    link.href = api.resumeUrl();
    link.download = profile.resume_filename || "resume";
    document.body.appendChild(link);
    link.click();
    link.remove();
  });

  slot.querySelector("#resume-delete")?.addEventListener("click", async () => {
    const confirmed = await confirmDialog({
      title: "Delete resume?",
      message: "The uploaded resume file will be removed from the server.",
      confirmLabel: "Delete resume",
    });
    if (!confirmed) return;
    try {
      await api.deleteResume();
      currentProfile = await api.getProfile();
      resumeSection(currentProfile);
      toast("Resume deleted.", "success");
    } catch (error) {
      toast(error.message, "error");
    }
  });

  const triggerUpload = () => container.querySelector("#resume-input")?.click();
  slot.querySelector("#resume-replace")?.addEventListener("click", triggerUpload);
}

async function uploadResume(file) {
  const allowed = [".pdf", ".doc", ".docx"];
  const suffix = `.${String(file.name).split(".").pop().toLowerCase()}`;
  if (!allowed.includes(suffix)) {
    toast("Use a PDF, DOC or DOCX file.", "error");
    return;
  }
  if (file.size > 2 * 1024 * 1024) {
    toast("The file is larger than 2 MB.", "error");
    return;
  }
  const drop = container.querySelector("#resume-slot");
  const button = container.querySelector("#resume-upload-btn");
  setBusy(button, true, "Uploading…");
  try {
    const profile = await api.uploadResume(file);
    currentProfile = profile;
    resumeSection(profile);
    toast("Resume uploaded.", "success");
    window.dispatchEvent(new CustomEvent("campusflow:data-changed"));
  } catch (error) {
    toast(error.message, "error");
  } finally {
    setBusy(button, false);
    if (drop) drop.classList.remove("dragover");
    const input = container.querySelector("#resume-input");
    if (input) input.value = "";
  }
}

function formTemplate(profile) {
  const field = (label, name, { type = "text", placeholder = "", span = false, max, min, step, value } = {}) => `
    <div class="field ${span ? "span-2" : ""}">
      <label for="p-${name}">${esc(label)}</label>
      <input class="input" id="p-${name}" name="${name}" type="${type}"
             ${placeholder ? `placeholder="${esc(placeholder)}"` : ""}
             ${max !== undefined ? `maxlength="${max}"` : ""}
             ${min !== undefined ? `min="${min}"` : ""}
             ${step !== undefined ? `step="${step}"` : ""}
             value="${esc(value ?? "")}" />
    </div>`;

  return `
    <form id="profile-form" novalidate>
      <div class="form-section">
        <div class="section-head">
          <div>
            <h3>Personal details</h3>
            <p>This information appears on your dashboard and profile card.</p>
          </div>
        </div>
        <div class="form-grid">
          ${field("Full name", "full_name", { placeholder: "Riya Sharma", max: 120, value: profile.full_name })}
          ${field("Email", "email", { type: "email", placeholder: "you@college.edu", max: 160, value: profile.email })}
          ${field("Phone", "phone", { placeholder: "+91 90000 00000", max: 40, value: profile.phone })}
          ${field("Location", "location", { placeholder: "Bengaluru, India", max: 120, value: profile.location })}
          ${field("Headline", "headline", { placeholder: "Final year CSE student · Backend focus", max: 160, span: true, value: profile.headline })}
          <div class="field span-2">
            <label for="p-bio">About you</label>
            <textarea class="textarea" id="p-bio" name="bio" maxlength="1500"
                      placeholder="A short summary of your interests and placement goals.">${esc(profile.bio)}</textarea>
          </div>
        </div>
      </div>

      <div class="form-section">
        <div class="section-head">
          <div>
            <h3>Education</h3>
            <p>College, degree and academic record.</p>
          </div>
        </div>
        <div class="form-grid">
          ${field("College", "college", { placeholder: "National Institute of Technology", max: 160, span: true, value: profile.college })}
          ${field("Degree", "degree", { placeholder: "B.Tech", max: 120, value: profile.degree })}
          ${field("Branch", "branch", { placeholder: "Computer Science", max: 120, value: profile.branch })}
          ${field("Graduation year", "graduation_year", { type: "number", min: 1950, step: 1, max: 2100, value: profile.graduation_year ?? "" })}
          ${field("CGPA", "cgpa", { type: "number", min: 0, step: 0.01, max: 10, value: profile.cgpa ?? "" })}
        </div>
      </div>

      <div class="form-section">
        <div class="section-head">
          <div>
            <h3>Links</h3>
            <p>Portfolio, GitHub and LinkedIn.</p>
          </div>
        </div>
        <div class="form-grid">
          ${field("GitHub URL", "github_url", { placeholder: "https://github.com/you", max: 300, span: true, value: profile.github_url })}
          ${field("LinkedIn URL", "linkedin_url", { placeholder: "https://linkedin.com/in/you", max: 300, span: true, value: profile.linkedin_url })}
          ${field("Portfolio URL", "portfolio_url", { placeholder: "https://your-site.dev", max: 300, span: true, value: profile.portfolio_url })}
        </div>
      </div>

      <div class="form-actions">
        <span class="cell-sub" id="profile-saved-at"></span>
        <button type="submit" class="btn btn-primary" id="profile-submit">Save profile</button>
      </div>
    </form>`;
}

export default {
  title: "Profile",
  eyebrow: "Student",
  async render(view) {
    container = view;
    container.innerHTML = skeletons(3);

    let profile;
    try {
      profile = await api.getProfile();
    } catch (error) {
      container.innerHTML = errorState(error.message);
      container.querySelector("#retry-btn")?.addEventListener("click", () => this.render(container));
      return;
    }
    currentProfile = profile;

    container.innerHTML = `
      <section class="page-head">
        <div>
          <h2>Student profile</h2>
          <p>Keep your details and resume ready for placement applications.</p>
        </div>
      </section>

      <div class="profile-grid">
        <article class="panel section">${formTemplate(profile)}</article>

        <div style="display:grid;gap:18px">
          <article class="panel profile-card" id="profile-preview">${preview(profile)}</article>

          <article class="panel section">
            <div class="section-head">
              <div>
                <h3>Resume</h3>
                <p>PDF, DOC or DOCX · max 2 MB</p>
              </div>
            </div>
            <div class="resume-drop" id="resume-slot"></div>
            <div class="resume-drop" id="resume-drop">
              ${ICONS.upload}
              <p>Drag a file here, or choose one from your computer.</p>
              <button type="button" class="btn btn-ghost btn-sm" id="resume-upload-btn">Choose file</button>
              <input type="file" id="resume-input" accept=".pdf,.doc,.docx" class="sr-only"
                     aria-label="Upload resume" />
            </div>
          </article>
        </div>
      </div>`;

    resumeSection(profile);

    const form = container.querySelector("#profile-form");
    const submit = container.querySelector("#profile-submit");

    form.addEventListener("input", () => {
      const data = new FormData(form);
      const previewProfile = {
        ...currentProfile,
        full_name: String(data.get("full_name") || ""),
        headline: String(data.get("headline") || ""),
        email: String(data.get("email") || ""),
        location: String(data.get("location") || ""),
        degree: String(data.get("degree") || ""),
        branch: String(data.get("branch") || ""),
        college: String(data.get("college") || ""),
      };
      container.querySelector("#profile-preview").innerHTML = preview(previewProfile);
    });

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const data = new FormData(form);
      const number = (value) => (String(value || "").trim() === "" ? null : Number(value));
      const payload = {
        full_name: String(data.get("full_name") || "").trim(),
        email: String(data.get("email") || "").trim(),
        phone: String(data.get("phone") || "").trim(),
        location: String(data.get("location") || "").trim(),
        headline: String(data.get("headline") || "").trim(),
        bio: String(data.get("bio") || "").trim(),
        college: String(data.get("college") || "").trim(),
        degree: String(data.get("degree") || "").trim(),
        branch: String(data.get("branch") || "").trim(),
        graduation_year: number(data.get("graduation_year")),
        cgpa: number(data.get("cgpa")),
        github_url: String(data.get("github_url") || "").trim(),
        linkedin_url: String(data.get("linkedin_url") || "").trim(),
        portfolio_url: String(data.get("portfolio_url") || "").trim(),
      };

      setBusy(submit, true);
      try {
        const saved = await api.updateProfile(payload);
        currentProfile = saved;
        container.querySelector("#profile-preview").innerHTML = preview(saved);
        resumeSection(saved);
        toast("Profile saved.", "success");
        window.dispatchEvent(new CustomEvent("campusflow:data-changed"));
      } catch (error) {
        if (error.errors && error.errors.length) showFieldErrors(form, error.errors);
        toast(error.message, "error");
      } finally {
        setBusy(submit, false);
      }
    });

    const input = container.querySelector("#resume-input");
    const choose = container.querySelector("#resume-upload-btn");
    const drop = container.querySelector("#resume-drop");

    choose.addEventListener("click", () => input.click());
    input.addEventListener("change", () => {
      if (input.files && input.files[0]) uploadResume(input.files[0]);
    });

    ["dragenter", "dragover"].forEach((name) => {
      drop.addEventListener(name, (event) => {
        event.preventDefault();
        drop.classList.add("dragover");
      });
    });
    ["dragleave", "drop"].forEach((name) => {
      drop.addEventListener(name, (event) => {
        event.preventDefault();
        drop.classList.remove("dragover");
      });
    });
    drop.addEventListener("drop", (event) => {
      const file = event.dataTransfer?.files?.[0];
      if (file) uploadResume(file);
    });
  },
};
