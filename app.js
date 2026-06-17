const CASE_INDEX_PATH = "cases/index.json";

const state = {
  archive: null,
  selectedCaseEntry: null,
  caseData: null,
  currentItemId: null,
  currentView: "archive",
  itemIndex: new Map(),
  bookmarks: [],
  openFolders: new Set(),
  imageZoom: 1
};

const elements = {
  caseTitle: document.getElementById("case-title"),
  caseMeta: document.getElementById("case-meta"),
  treeRoot: document.getElementById("tree-root"),
  viewerBreadcrumbs: document.getElementById("viewer-breadcrumbs"),
  viewerContent: document.getElementById("viewer-content"),
  bookmarkButton: document.getElementById("bookmark-button"),
  bookmarkList: document.getElementById("bookmark-list"),
  submissionButton: document.getElementById("submission-button"),
  homeButton: document.getElementById("home-button"),
  sidebarTitle: document.getElementById("sidebar-title"),
  sidebarTag: document.getElementById("sidebar-tag")
};

document.addEventListener("DOMContentLoaded", init);

async function init() {
  bindEvents();

  try {
    const response = await fetch(CASE_INDEX_PATH, { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`Failed to load ${CASE_INDEX_PATH} (${response.status})`);
    }

    const rawArchive = await response.json();
    state.archive = normalizeArchive(rawArchive);
    renderArchiveHome();
  } catch (error) {
    renderStatus(`Unable to initialize archive. ${error.message}`, true);
  }
}

function bindEvents() {
  elements.bookmarkButton.addEventListener("click", toggleCurrentBookmark);
  elements.homeButton.addEventListener("click", renderArchiveHome);
}

function renderArchiveHome() {
  state.currentView = "archive";
  state.selectedCaseEntry = null;
  state.caseData = null;
  state.currentItemId = null;
  state.itemIndex = new Map();
  state.bookmarks = [];
  state.openFolders = new Set();

  elements.caseTitle.textContent = state.archive.title;
  elements.viewerBreadcrumbs.textContent = "Home / Case Archive";
  elements.sidebarTitle.textContent = "Case Archive";
  elements.sidebarTag.textContent = "Records";
  elements.submissionButton.hidden = true;
  elements.submissionButton.onclick = null;
  elements.bookmarkButton.disabled = true;
  elements.bookmarkButton.textContent = "Bookmark File";

  const progressSummary = state.archive.cases
    .map((entry) => getCaseProgress(entry.id))
    .filter((progress) => progress.attempted);
  elements.caseMeta.innerHTML = `
    <div><strong>Catalog:</strong> ${escapeHtml(state.archive.title)}</div>
    <div><strong>Available Cases:</strong> ${state.archive.cases.length}</div>
    <div><strong>Attempted Cases:</strong> ${progressSummary.length}</div>
  `;

  elements.treeRoot.innerHTML = `
    <div class="archive-side-list">
      ${state.archive.cases.map((entry) => {
        return `
          <button class="archive-side-button" type="button" data-case-detail="${escapeHtml(entry.id)}">
            <span class="archive-side-id">${escapeHtml(entry.id)}</span>
            <span>${escapeHtml(entry.title)}</span>
          </button>
        `;
      }).join("")}
    </div>
  `;

  elements.treeRoot.querySelectorAll("[data-case-detail]").forEach((button) => {
    button.addEventListener("click", () => renderCaseDetails(button.dataset.caseDetail));
  });

  elements.bookmarkList.innerHTML = `
    <div class="status-box archive-status-box">
      <h2>Archive Notes</h2>
      <p>Select a case to review its summary before beginning the investigation.</p>
    </div>
  `;

  elements.viewerContent.innerHTML = `
    <section class="archive-sheet">
      <h2>Case Archive</h2>
      <div class="archive-table-wrap">
        <table class="archive-table">
          <thead>
            <tr>
              <th>Case ID</th>
              <th>Title</th>
              <th>Year</th>
              <th>Classification</th>
              <th>Difficulty</th>
              <th>Progress</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            ${state.archive.cases.map((entry) => renderArchiveRow(entry)).join("")}
          </tbody>
        </table>
      </div>
    </section>
  `;

  elements.viewerContent.querySelectorAll("[data-open-detail]").forEach((button) => {
    button.addEventListener("click", () => renderCaseDetails(button.dataset.openDetail));
  });
}

function renderArchiveRow(entry) {
  const progress = getCaseProgress(entry.id);
  const progressText = progress.attempted
    ? `Best Score: ${progress.bestScore}% | Last Result: ${progress.lastResult}`
    : "No attempt on file";

  return `
    <tr>
      <td>${escapeHtml(entry.id)}</td>
      <td>${escapeHtml(entry.title)}</td>
      <td>${escapeHtml(String(entry.year))}</td>
      <td>${escapeHtml(entry.classification)}</td>
      <td>${escapeHtml(entry.difficulty)}</td>
      <td>${escapeHtml(progressText)}</td>
      <td><button class="chrome-button archive-open-button" type="button" data-open-detail="${escapeHtml(entry.id)}">Open Case</button></td>
    </tr>
  `;
}

function renderCaseDetails(caseId) {
  const entry = state.archive.cases.find((candidate) => candidate.id === caseId);
  if (!entry) {
    renderStatus("Case details could not be found.", true);
    return;
  }

  state.currentView = "details";
  state.selectedCaseEntry = entry;
  elements.caseTitle.textContent = state.archive.title;
  elements.viewerBreadcrumbs.textContent = `Case Archive / ${entry.title}`;
  elements.sidebarTitle.textContent = "Case Archive";
  elements.sidebarTag.textContent = "Details";
  elements.submissionButton.hidden = true;
  elements.bookmarkButton.disabled = true;
  elements.bookmarkButton.textContent = "Bookmark File";

  const progress = getCaseProgress(entry.id);
  elements.caseMeta.innerHTML = `
    <div><strong>Case ID:</strong> ${escapeHtml(entry.id)}</div>
    <div><strong>Year:</strong> ${escapeHtml(String(entry.year))}</div>
    <div><strong>Classification:</strong> ${escapeHtml(entry.classification)}</div>
    <div><strong>Difficulty:</strong> ${escapeHtml(entry.difficulty)}</div>
  `;

  elements.treeRoot.innerHTML = `
    <div class="archive-side-list">
      <button class="archive-side-button" type="button" data-back-home="true">Return To Archive</button>
      <button class="archive-side-button" type="button" data-begin-case="${escapeHtml(entry.id)}">Begin Investigation</button>
    </div>
  `;
  elements.treeRoot.querySelector("[data-back-home]").addEventListener("click", renderArchiveHome);
  elements.treeRoot.querySelector("[data-begin-case]").addEventListener("click", () => beginInvestigation(entry.id));

  elements.bookmarkList.innerHTML = `
    <div class="status-box archive-status-box">
      <h2>Case Progress</h2>
      <p><strong>Attempted:</strong> ${progress.attempted ? "Yes" : "No"}</p>
      <p><strong>Best Score:</strong> ${progress.attempted ? `${progress.bestScore}%` : "N/A"}</p>
      <p><strong>Last Result:</strong> ${escapeHtml(progress.lastResult || "No review on file")}</p>
    </div>
  `;

  elements.viewerContent.innerHTML = `
    <section class="case-detail-sheet">
      <h2>${escapeHtml(entry.title)}</h2>
      <div class="detail-grid">
        <div class="detail-row">
          <span class="detail-label">Classification</span>
          <span class="detail-value">${escapeHtml(entry.classification)}</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">Year</span>
          <span class="detail-value">${escapeHtml(String(entry.year))}</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">Difficulty</span>
          <span class="detail-value">${escapeHtml(entry.difficulty)}</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">Description</span>
          <span class="detail-value detail-copy">${escapeHtml(entry.description)}</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">Estimated Solve Time</span>
          <span class="detail-value">${escapeHtml(entry.estimatedSolveTime)}</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">Best Score</span>
          <span class="detail-value">${progress.attempted ? `${progress.bestScore}%` : "No score recorded"}</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">Last Result</span>
          <span class="detail-value">${escapeHtml(progress.lastResult || "No review on file")}</span>
        </div>
      </div>
      <div class="detail-actions">
        <button class="chrome-button" type="button" data-begin-case="${escapeHtml(entry.id)}">BEGIN INVESTIGATION</button>
      </div>
    </section>
  `;

  elements.viewerContent.querySelector("[data-begin-case]").addEventListener("click", () => beginInvestigation(entry.id));
}

async function beginInvestigation(caseId) {
  const caseEntry = state.archive.cases.find((entry) => entry.id === caseId);
  if (!caseEntry) {
    renderStatus("Selected case could not be found.", true);
    return;
  }

  try {
    const response = await fetch(caseEntry.path, { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`Failed to load ${caseEntry.path}`);
    }

    const rawCaseData = await response.json();
    state.selectedCaseEntry = caseEntry;
    state.caseData = normalizeCaseData(rawCaseData, caseEntry.path);
    state.currentItemId = null;
    state.currentView = "investigation";
    state.itemIndex = new Map();
    state.openFolders = new Set();
    state.bookmarks = loadBookmarks();

    indexItems(state.caseData.files || [], []);
    renderInvestigationChrome();
    renderTree();
    renderBookmarks();
    renderWelcomeState();
  } catch (error) {
    renderStatus(`Unable to load case. ${error.message}`, true);
  }
}

function renderInvestigationChrome() {
  const { title, details = [], submission } = state.caseData;
  elements.caseTitle.textContent = title || state.archive.title;
  elements.sidebarTitle.textContent = "Evidence Index";
  elements.sidebarTag.textContent = "Tree View";
  elements.caseMeta.innerHTML = details.map((entry) => {
    return `<div><strong>${escapeHtml(entry.label)}:</strong> ${escapeHtml(String(entry.value))}</div>`;
  }).join("") || "<div>No case details available.</div>";

  elements.submissionButton.hidden = !submission;
  elements.submissionButton.onclick = submission ? renderSubmissionView : null;
}

function indexItems(items, parentTrail, parentFolderIds = []) {
  items.forEach((item) => {
    const trail = [...parentTrail, item.title];
    state.itemIndex.set(item.id, { ...item, trail, parentFolderIds });

    if (item.type === "folder" && Array.isArray(item.children)) {
      if (!item.collapsedByDefault) {
        state.openFolders.add(item.id);
      }

      indexItems(item.children, trail, [...parentFolderIds, item.id]);
    }
  });
}

function renderTree() {
  elements.treeRoot.innerHTML = "";
  const tree = buildTreeList(state.caseData.files || [], true);
  elements.treeRoot.appendChild(tree);
}

function buildTreeList(items, isRoot = false) {
  const list = document.createElement("ul");
  list.className = `tree-list${isRoot ? " root-level" : ""}`;

  items.forEach((item) => {
    const entry = document.createElement("li");
    entry.className = "tree-node";

    const button = document.createElement("button");
    button.type = "button";
    button.className = `tree-item ${item.type}`;
    button.dataset.itemId = item.id;
    button.innerHTML = `
      <span class="tree-icon">${getItemIcon(item)}</span>
      <span>${escapeHtml(item.title)}</span>
    `;

    if (item.id === state.currentItemId) {
      button.classList.add("active");
    }

    if (item.type === "folder") {
      const childrenWrap = document.createElement("div");
      childrenWrap.className = "tree-children";
      childrenWrap.dataset.folderChildren = item.id;
      childrenWrap.hidden = !state.openFolders.has(item.id);
      childrenWrap.appendChild(buildTreeList(item.children || []));
      syncFolderButtonLabel(button, item.id);

      button.addEventListener("click", () => {
        const nextOpen = !state.openFolders.has(item.id);
        if (nextOpen) {
          state.openFolders.add(item.id);
        } else {
          state.openFolders.delete(item.id);
        }

        childrenWrap.hidden = !nextOpen;
        syncFolderButtonLabel(button, item.id);
      });

      entry.appendChild(button);
      entry.appendChild(childrenWrap);
    } else {
      button.addEventListener("click", () => openItem(item.id));
      entry.appendChild(button);
    }

    list.appendChild(entry);
  });

  return list;
}

async function openItem(itemId) {
  const item = state.itemIndex.get(itemId);
  if (!item) {
    return;
  }

  expandAncestorFolders(item);
  state.currentItemId = itemId;
  state.currentView = "file";
  state.imageZoom = 1;
  updateActiveTreeItem();
  updateBookmarkButton();
  elements.viewerBreadcrumbs.textContent = item.trail.join(" / ");

  await renderFile(item);
}

async function renderFile(item) {
  const metadata = renderFileMetadata(item);

  if (item.viewerType === "pdf") {
    elements.viewerContent.innerHTML = `
      <section class="file-viewer-sheet">
        ${metadata}
        <div class="pdf-viewer-frame">
          <iframe src="${encodeURI(item.path)}#view=FitH" title="${escapeHtml(item.title)}"></iframe>
        </div>
      </section>
    `;
    return;
  }

  if (item.viewerType === "image") {
    elements.viewerContent.innerHTML = `
      <section class="file-viewer-sheet">
        ${metadata}
        <div class="image-viewer-toolbar">
          <button class="chrome-button" type="button" data-zoom-out>Zoom Out</button>
          <button class="chrome-button" type="button" data-zoom-in>Zoom In</button>
          <button class="chrome-button" type="button" data-zoom-reset>Reset Zoom</button>
          <button class="chrome-button" type="button" data-image-fullscreen>Fullscreen</button>
        </div>
        <div class="image-frame image-viewer-surface" data-image-surface>
          <div class="image-canvas-wrap">
            <img id="active-evidence-image" src="${encodeURI(item.path)}" alt="${escapeHtml(item.title)}">
          </div>
          <figcaption class="image-caption">${escapeHtml(item.description || item.title)}</figcaption>
        </div>
      </section>
    `;

    bindImageViewerControls();
    applyImageZoom();
    return;
  }

  if (item.viewerType === "text") {
    try {
      const text = await fetchTextFile(item.path);
      elements.viewerContent.innerHTML = `
        <section class="file-viewer-sheet">
          ${metadata}
          <article class="record-sheet text-viewer-sheet">
            <pre>${escapeHtml(text)}</pre>
          </article>
        </section>
      `;
      return;
    } catch (error) {
      renderStatus(`Unable to open text file. ${error.message}`, true);
      return;
    }
  }

  if (item.viewerType === "markdown") {
    try {
      const markdown = await fetchTextFile(item.path);
      const rendered = renderMarkdownDocument(markdown);
      elements.viewerContent.innerHTML = `
        <section class="file-viewer-sheet">
          ${metadata}
          <article class="record-sheet markdown-report-sheet">
            <div class="markdown-report">
              ${rendered}
            </div>
          </article>
        </section>
      `;
      return;
    } catch (error) {
      renderStatus(`Unable to open markdown file. ${error.message}`, true);
      return;
    }
  }

  renderStatus(`Unsupported file type for ${escapeHtml(item.title)}.`, true);
}

function renderFileMetadata(item) {
  return `
    <section class="file-meta-card">
      <div class="detail-grid">
        <div class="detail-row">
          <span class="detail-label">File</span>
          <span class="detail-value">${escapeHtml(item.title)}</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">Type</span>
          <span class="detail-value">${escapeHtml(item.fileTypeLabel)}</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">Path</span>
          <span class="detail-value detail-copy">${escapeHtml(item.relativePath)}</span>
        </div>
      </div>
    </section>
  `;
}

function bindImageViewerControls() {
  const zoomInButton = elements.viewerContent.querySelector("[data-zoom-in]");
  const zoomOutButton = elements.viewerContent.querySelector("[data-zoom-out]");
  const zoomResetButton = elements.viewerContent.querySelector("[data-zoom-reset]");
  const fullscreenButton = elements.viewerContent.querySelector("[data-image-fullscreen]");
  const imageSurface = elements.viewerContent.querySelector("[data-image-surface]");

  if (zoomInButton) {
    zoomInButton.addEventListener("click", () => {
      state.imageZoom = Math.min(state.imageZoom + 0.25, 4);
      applyImageZoom();
    });
  }

  if (zoomOutButton) {
    zoomOutButton.addEventListener("click", () => {
      state.imageZoom = Math.max(state.imageZoom - 0.25, 0.5);
      applyImageZoom();
    });
  }

  if (zoomResetButton) {
    zoomResetButton.addEventListener("click", () => {
      state.imageZoom = 1;
      applyImageZoom();
    });
  }

  if (fullscreenButton && imageSurface) {
    fullscreenButton.addEventListener("click", async () => {
      if (!document.fullscreenElement) {
        await imageSurface.requestFullscreen();
        return;
      }

      await document.exitFullscreen();
    });
  }
}

function applyImageZoom() {
  const image = document.getElementById("active-evidence-image");
  if (!image) {
    return;
  }

  image.style.transform = `scale(${state.imageZoom})`;
}

async function renderDocument(item) {
  try {
    const response = await fetch(item.path, { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`Failed to load ${item.path}`);
    }

    const text = await response.text();
    const format = item.format || detectDocumentFormat(item.path);

    if (format === "html") {
      elements.viewerContent.innerHTML = `
        <article class="record-sheet">
          ${text}
        </article>
      `;
      return;
    }

    elements.viewerContent.innerHTML = `
      <article class="record-sheet">
        <h2>${escapeHtml(item.title)}</h2>
        <pre>${escapeHtml(text)}</pre>
      </article>
    `;
  } catch (error) {
    renderStatus(`Unable to open document. ${error.message}`, true);
  }
}

function renderSubmissionView() {
  const submission = state.caseData?.submission;
  if (!submission) {
    return;
  }

  state.currentItemId = null;
  state.currentView = "submission";
  updateActiveTreeItem();
  updateBookmarkButton();
  elements.viewerBreadcrumbs.textContent = "Submit Findings";

  const questionsMarkup = submission.questions.map((question, index) => {
    return renderQuestionMarkup(question, index + 1);
  }).join("");

  elements.viewerContent.innerHTML = `
    <section class="submission-sheet">
      <h2>${escapeHtml(submission.title)}</h2>
      <p>${escapeHtml(submission.instructions)}</p>
      <form id="submission-form">
        ${questionsMarkup}
        <button class="chrome-button" type="submit">Submit Findings</button>
      </form>
    </section>
  `;

  document.getElementById("submission-form").addEventListener("submit", handleSubmission);
}

function renderQuestionMarkup(question, number) {
  const prompt = escapeHtml(question.prompt);
  const help = question.helpText ? `<p class="question-help">${escapeHtml(question.helpText)}</p>` : "";

  if (question.type === "text") {
    return `
      <section class="question-block">
        <div class="question-title">${number}. ${prompt}</div>
        ${help}
        <textarea class="submission-text" name="${escapeHtml(question.id)}" placeholder="${escapeHtml(question.placeholder || "")}"></textarea>
      </section>
    `;
  }

  const inputType = question.type === "single-choice" ? "radio" : "checkbox";
  const options = (question.options || []).map((option) => {
    return `
      <label>
        <input type="${inputType}" name="${escapeHtml(question.id)}" value="${escapeHtml(option)}">
        <span>${escapeHtml(option)}</span>
      </label>
    `;
  }).join("");

  return `
    <fieldset class="question-block">
      <legend>${number}. ${prompt}</legend>
      ${help}
      <div class="question-options">${options}</div>
    </fieldset>
  `;
}

function handleSubmission(event) {
  event.preventDefault();

  const submission = state.caseData?.submission;
  if (!submission) {
    return;
  }

  const form = new FormData(event.currentTarget);
  const scoredQuestions = scoreSubmission(submission.questions, form);
  const totalPoints = scoredQuestions.reduce((sum, item) => sum + item.points, 0);
  const earnedPoints = scoredQuestions.reduce((sum, item) => sum + item.earned, 0);
  const percentage = totalPoints === 0 ? 0 : Math.round((earnedPoints / totalPoints) * 100);
  const review = getReviewBand(percentage, submission.reviewBands);

  updateCaseProgress(state.caseData.id, {
    attempted: true,
    bestScore: Math.max(getCaseProgress(state.caseData.id).bestScore, percentage),
    lastResult: review.label
  });

  renderReviewScreen({
    percentage,
    result: review.label,
    feedback: review.feedback,
    earnedPoints,
    totalPoints
  });
}

function scoreSubmission(questions, formData) {
  return questions.map((question) => {
    const points = Number(question.points || 1);
    let correct = false;

    if (question.type === "text") {
      const answer = normalizeText(formData.get(question.id) || "");
      const validAnswers = Array.isArray(question.solution) ? question.solution : [question.solution];
      correct = validAnswers.some((entry) => normalizeText(entry) === answer);
    }

    if (question.type === "single-choice") {
      const answer = formData.get(question.id) || "";
      correct = answer === question.solution;
    }

    if (question.type === "multiple-choice") {
      const selected = formData.getAll(question.id).sort();
      const expected = [...(question.solution || [])].sort();
      correct = selected.length === expected.length && selected.every((value, index) => value === expected[index]);
    }

    return {
      prompt: question.prompt,
      points,
      earned: correct ? points : 0,
      correct
    };
  });
}

function renderReviewScreen(review) {
  state.currentView = "review";
  elements.viewerBreadcrumbs.textContent = "CASE REVIEW BOARD";
  elements.viewerContent.innerHTML = `
    <section class="submission-sheet review-sheet">
      <h2>CASE REVIEW BOARD</h2>
      <div class="review-grid">
        <div class="review-row">
          <span class="review-label">Overall Score</span>
          <span class="review-value">${review.percentage}%</span>
        </div>
        <div class="review-row">
          <span class="review-label">Result</span>
          <span class="review-value">${escapeHtml(review.result)}</span>
        </div>
        <div class="review-row">
          <span class="review-label">Feedback</span>
          <span class="review-value review-feedback">${escapeHtml(review.feedback)}</span>
        </div>
        <div class="review-row">
          <span class="review-label">Score Detail</span>
          <span class="review-value">${review.earnedPoints} / ${review.totalPoints} points</span>
        </div>
      </div>
      <div class="detail-actions">
        <button class="chrome-button" type="button" data-return-details="${escapeHtml(state.caseData.id)}">Return To Case Record</button>
      </div>
    </section>
  `;

  elements.viewerContent.querySelector("[data-return-details]").addEventListener("click", () => renderCaseDetails(state.caseData.id));
}

function getReviewBand(percentage, bands) {
  const sortedBands = [...bands].sort((left, right) => right.min - left.min);
  return sortedBands.find((band) => percentage >= band.min) || sortedBands[sortedBands.length - 1];
}

function toggleCurrentBookmark() {
  const item = state.itemIndex.get(state.currentItemId);
  if (!item || item.type === "folder") {
    return;
  }

  const bookmarkKey = getBookmarkStorageKey();
  const existingIndex = state.bookmarks.indexOf(item.id);

  if (existingIndex >= 0) {
    state.bookmarks.splice(existingIndex, 1);
  } else {
    state.bookmarks.push(item.id);
  }

  localStorage.setItem(bookmarkKey, JSON.stringify(state.bookmarks));
  renderBookmarks();
  updateBookmarkButton();
}

function renderBookmarks() {
  const validIds = state.bookmarks.filter((id) => state.itemIndex.has(id));
  if (validIds.length !== state.bookmarks.length) {
    state.bookmarks = validIds;
    localStorage.setItem(getBookmarkStorageKey(), JSON.stringify(validIds));
  }

  elements.sidebarTag.textContent = state.currentView === "archive" || state.currentView === "details" ? "Records" : "Tree View";

  if (validIds.length === 0) {
    elements.bookmarkList.innerHTML = '<div class="status-box archive-status-box">No bookmarks stored for this case.</div>';
    return;
  }

  elements.bookmarkList.innerHTML = validIds.map((id) => {
    const item = state.itemIndex.get(id);
    return `
      <article class="bookmark-card">
        <h3>${escapeHtml(item.title)}</h3>
        <p>${escapeHtml(item.trail.join(" / "))}</p>
        <div class="bookmark-actions">
          <button class="chrome-button" type="button" data-open-bookmark="${escapeHtml(id)}">Open</button>
          <button class="chrome-button" type="button" data-remove-bookmark="${escapeHtml(id)}">Remove</button>
        </div>
      </article>
    `;
  }).join("");

  elements.bookmarkList.querySelectorAll("[data-open-bookmark]").forEach((button) => {
    button.addEventListener("click", () => openItem(button.dataset.openBookmark));
  });

  elements.bookmarkList.querySelectorAll("[data-remove-bookmark]").forEach((button) => {
    button.addEventListener("click", () => removeBookmark(button.dataset.removeBookmark));
  });
}

function removeBookmark(itemId) {
  state.bookmarks = state.bookmarks.filter((id) => id !== itemId);
  localStorage.setItem(getBookmarkStorageKey(), JSON.stringify(state.bookmarks));
  renderBookmarks();
  updateBookmarkButton();
}

function loadBookmarks() {
  const raw = localStorage.getItem(getBookmarkStorageKey());
  if (!raw) {
    return [];
  }

  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function getBookmarkStorageKey() {
  const key = state.caseData?.id || "default-case";
  return `case-engine:bookmarks:${key}`;
}

function getProgressStorageKey() {
  return "case-engine:progress";
}

function getCaseProgress(caseId) {
  const raw = localStorage.getItem(getProgressStorageKey());
  if (!raw) {
    return { attempted: false, bestScore: 0, lastResult: "" };
  }

  try {
    const parsed = JSON.parse(raw);
    return parsed[caseId] || { attempted: false, bestScore: 0, lastResult: "" };
  } catch {
    return { attempted: false, bestScore: 0, lastResult: "" };
  }
}

function updateCaseProgress(caseId, progress) {
  let parsed = {};

  try {
    parsed = JSON.parse(localStorage.getItem(getProgressStorageKey()) || "{}");
  } catch {
    parsed = {};
  }

  parsed[caseId] = progress;
  localStorage.setItem(getProgressStorageKey(), JSON.stringify(parsed));
}

function updateBookmarkButton() {
  const item = state.itemIndex.get(state.currentItemId);
  const isFile = item && item.type !== "folder";

  elements.bookmarkButton.disabled = !isFile;
  if (!isFile) {
    elements.bookmarkButton.textContent = "Bookmark File";
    return;
  }

  const saved = state.bookmarks.includes(item.id);
  elements.bookmarkButton.textContent = saved ? "Remove Bookmark" : "Bookmark File";
}

function updateActiveTreeItem() {
  elements.treeRoot.querySelectorAll(".tree-item").forEach((button) => {
    button.classList.toggle("active", button.dataset.itemId === state.currentItemId);
  });
}

function expandAncestorFolders(item) {
  item.parentFolderIds.forEach((folderId) => {
    state.openFolders.add(folderId);

    const children = elements.treeRoot.querySelector(`[data-folder-children="${folderId}"]`);
    if (children) {
      children.hidden = false;
    }

    const button = elements.treeRoot.querySelector(`[data-item-id="${folderId}"]`);
    if (button) {
      syncFolderButtonLabel(button, folderId);
    }
  });
}

function renderWelcomeState() {
  elements.viewerBreadcrumbs.textContent = `${state.caseData.title} / Viewer`;
  elements.viewerContent.innerHTML = `
    <div class="empty-state">
      <h2>Investigation Ready</h2>
      <p>Select a document or image from the evidence index.</p>
      <p>The submission and scoring engine remain available once you finish reviewing the file set.</p>
    </div>
  `;
  updateBookmarkButton();
}

function renderStatus(message, isError = false) {
  elements.viewerBreadcrumbs.textContent = "Status";
  elements.viewerContent.innerHTML = `
    <div class="status-box">
      <h2>${isError ? "Access Error" : "Status"}</h2>
      <p>${escapeHtml(message)}</p>
    </div>
  `;
}

function normalizeArchive(rawArchive) {
  return {
    title: rawArchive.archive?.title || "Case Archive",
    cases: (rawArchive.cases || []).map((entry, index) => ({
      id: entry.id || `case${index + 1}`,
      title: entry.title || `Case ${index + 1}`,
      year: entry.year || "Unknown",
      difficulty: entry.difficulty || "Unspecified",
      classification: entry.classification || "Unspecified",
      description: entry.description || "No case description on file.",
      estimatedSolveTime: entry.estimatedSolveTime || "Not listed",
      path: entry.path || `cases/${entry.id}/case.json`
    }))
  };
}

function normalizeCaseData(rawCaseData, caseFilePath) {
  const caseInfo = rawCaseData.case || {};
  const details = Array.isArray(caseInfo.details)
    ? caseInfo.details
    : buildFallbackCaseDetails(rawCaseData);

  return {
    id: caseInfo.id || rawCaseData.id || "untitled-case",
    title: caseInfo.title || rawCaseData.title || "Untitled Case",
    details,
    files: normalizeFiles(rawCaseData.files || rawCaseData.tree || [], caseFilePath),
    submission: normalizeSubmission(rawCaseData.submission),
    scoring: normalizeScoring(rawCaseData.scoring)
  };
}

function normalizeFiles(items, caseFilePath) {
  return items.map((item, index) => {
    const normalizedType = item.type;
    const title = item.name || item.title || `${normalizedType} ${index + 1}`;
    const generatedId = item.id || slugify(`${normalizedType}-${title}-${item.path || index}`);

    if (normalizedType === "folder") {
      return {
        id: generatedId,
        type: "folder",
        title,
        collapsedByDefault: item.open === false,
        children: normalizeFiles(item.items || item.children || [], caseFilePath)
      };
    }

    const relativePath = item.path || item.file || "";
    const resolvedPath = resolveCasePath(caseFilePath, relativePath);
    const viewerType = getViewerType(relativePath, normalizedType);

    return {
      id: generatedId,
      type: "file",
      title,
      path: resolvedPath,
      relativePath,
      format: item.format,
      description: item.note || item.description || "",
      viewerType,
      fileTypeLabel: getFileTypeLabel(relativePath)
    };
  });
}

function normalizeSubmission(submission) {
  if (!submission) {
    return null;
  }

  return {
    title: submission.title || "Submit Findings",
    instructions: submission.instructions || "Review the file contents and submit your findings.",
    questions: (submission.questions || []).map((question, index) => normalizeQuestion(question, index)),
    reviewBands: normalizeReviewBands(submission.reviewBands)
  };
}

function normalizeScoring(scoring) {
  return {
    mode: scoring?.mode || "all-or-nothing"
  };
}

function normalizeQuestion(question, index) {
  const typeMap = {
    text: "text",
    single: "single-choice",
    "single-choice": "single-choice",
    multiple: "multiple-choice",
    "multiple-choice": "multiple-choice"
  };

  return {
    id: question.id || slugify(`question-${index + 1}-${question.question || ""}`),
    type: typeMap[question.type] || "text",
    prompt: question.question || `Question ${index + 1}`,
    helpText: question.help || "",
    placeholder: question.placeholder || "",
    points: Number(question.points || 1),
    options: (question.choices || []).map((option) => String(option)),
    solution: normalizeSolution(question)
  };
}

function normalizeSolution(question) {
  if (question.type === "multiple" || question.type === "multiple-choice") {
    return Array.isArray(question.answers) ? question.answers : [];
  }

  if (question.type === "single" || question.type === "single-choice") {
    return question.answer || "";
  }

  return Array.isArray(question.accept) ? question.accept : [question.accept || ""];
}

function normalizeReviewBands(reviewBands) {
  const defaults = [
    {
      min: 90,
      label: "CASE SOLVED",
      feedback: "Correctly identified the individual referenced in the available evidence."
    },
    {
      min: 75,
      label: "LIKELY CORRECT",
      feedback: "Most findings align with the available evidence, but there are minor gaps."
    },
    {
      min: 60,
      label: "INCONCLUSIVE",
      feedback: "The submission reflects some evidence, but the conclusion is not fully supported."
    },
    {
      min: 0,
      label: "UNSUBSTANTIATED THEORY",
      feedback: "The submission does not align with the evidence currently on file."
    }
  ];

  return (reviewBands && reviewBands.length ? reviewBands : defaults).map((band) => ({
    min: Number(band.min),
    label: band.label,
    feedback: band.feedback
  }));
}

function resolveCasePath(caseFilePath, relativePath) {
  const segments = caseFilePath.split("/");
  segments.pop();
  const base = segments.join("/");
  return `${base}/${relativePath}`.replace(/\/+/g, "/");
}

function detectDocumentFormat(filePath) {
  if (filePath.endsWith(".html") || filePath.endsWith(".htm")) {
    return "html";
  }

  return "text";
}

function getItemIcon(item) {
  if (item.type === "folder") {
    return "[-]";
  }

  if (item.viewerType === "markdown") {
    return "[MD]";
  }

  if (item.viewerType === "pdf") {
    return "[PDF]";
  }

  if (item.viewerType === "image") {
    return "[IMG]";
  }

  if (item.viewerType === "text") {
    return "[TXT]";
  }

  return "[FILE]";
}

function syncFolderButtonLabel(button, folderId) {
  const icon = button.querySelector(".tree-icon");
  if (!icon) {
    return;
  }

  icon.textContent = state.openFolders.has(folderId) ? "[-]" : "[+]";
}

function normalizeText(value) {
  return String(value).trim().toLowerCase().replace(/\s+/g, " ");
}

function slugify(value) {
  const cleaned = String(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);

  return cleaned || "item";
}

function getViewerType(filePath, declaredType = "") {
  const normalizedDeclaredType = String(declaredType).toLowerCase();
  if (normalizedDeclaredType === "markdown") {
    return "markdown";
  }

  if (normalizedDeclaredType === "pdf") {
    return "pdf";
  }

  if (normalizedDeclaredType === "image") {
    return "image";
  }

  if (normalizedDeclaredType === "text" || normalizedDeclaredType === "txt") {
    return "text";
  }

  const extension = getFileExtension(filePath);

  if (extension === "md") {
    return "markdown";
  }

  if (extension === "pdf") {
    return "pdf";
  }

  if (["jpg", "jpeg", "png", "webp"].includes(extension)) {
    return "image";
  }

  if (extension === "txt") {
    return "text";
  }

  return "unknown";
}

function getFileTypeLabel(filePath) {
  const extension = getFileExtension(filePath);
  return extension ? extension.toUpperCase() : "FILE";
}

function getFileExtension(filePath) {
  const parts = String(filePath).toLowerCase().split(".");
  return parts.length > 1 ? parts.pop() : "";
}

function buildFallbackCaseDetails(rawCaseData) {
  const fallbackEntries = [
    ["Case Number", rawCaseData.id],
    ["Year", rawCaseData.year],
    ["Classification", rawCaseData.classification],
    ["Difficulty", rawCaseData.difficulty]
  ];

  return fallbackEntries
    .filter(([, value]) => value !== undefined && value !== null && value !== "")
    .map(([label, value]) => ({ label, value }));
}

async function fetchTextFile(path) {
  const response = await fetch(path, { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`Failed to load ${path}`);
  }

  return response.text();
}

function renderMarkdownDocument(markdown) {
  const lines = String(markdown).replace(/\r/g, "").split("\n");
  const chunks = [];
  let paragraph = [];
  let listItems = [];
  let listType = "";
  let blockquote = [];
  let tableLines = [];

  function flushParagraph() {
    if (!paragraph.length) {
      return;
    }

    chunks.push(`<p>${renderInlineMarkdown(paragraph.join(" "))}</p>`);
    paragraph = [];
  }

  function flushList() {
    if (!listItems.length) {
      return;
    }

    const items = listItems.map((item) => `<li>${renderInlineMarkdown(item)}</li>`).join("");
    chunks.push(`<${listType}>${items}</${listType}>`);
    listItems = [];
    listType = "";
  }

  function flushBlockquote() {
    if (!blockquote.length) {
      return;
    }

    chunks.push(`<blockquote>${blockquote.map((line) => `<p>${renderInlineMarkdown(line)}</p>`).join("")}</blockquote>`);
    blockquote = [];
  }

  function flushTable() {
    if (!tableLines.length) {
      return;
    }

    const parsedRows = tableLines
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => line.replace(/^\|/, "").replace(/\|$/, "").split("|").map((cell) => cell.trim()));

    if (parsedRows.length < 2) {
      paragraph.push(...tableLines);
      tableLines = [];
      return;
    }

    const [headerRow, separatorRow, ...bodyRows] = parsedRows;
    const separatorLooksValid = separatorRow.every((cell) => /^:?-{3,}:?$/.test(cell));

    if (!separatorLooksValid) {
      paragraph.push(...tableLines);
      tableLines = [];
      return;
    }

    const headMarkup = headerRow.map((cell) => `<th>${renderInlineMarkdown(cell)}</th>`).join("");
    const bodyMarkup = bodyRows.map((row) => {
      const cells = row.map((cell) => `<td>${renderInlineMarkdown(cell)}</td>`).join("");
      return `<tr>${cells}</tr>`;
    }).join("");

    chunks.push(`
      <table>
        <thead><tr>${headMarkup}</tr></thead>
        <tbody>${bodyMarkup}</tbody>
      </table>
    `);
    tableLines = [];
  }

  function flushAll() {
    flushParagraph();
    flushList();
    flushBlockquote();
    flushTable();
  }

  for (const rawLine of lines) {
    const line = rawLine.trimEnd();
    const trimmed = line.trim();

    if (!trimmed) {
      flushAll();
      continue;
    }

    if (trimmed.includes("|") && trimmed.startsWith("|")) {
      flushParagraph();
      flushList();
      flushBlockquote();
      tableLines.push(trimmed);
      continue;
    }

    flushTable();

    if (/^---+$/.test(trimmed) || /^\*\*\*+$/.test(trimmed)) {
      flushParagraph();
      flushList();
      flushBlockquote();
      chunks.push("<hr>");
      continue;
    }

    const headingMatch = trimmed.match(/^(#{1,6})\s+(.*)$/);
    if (headingMatch) {
      flushParagraph();
      flushList();
      flushBlockquote();
      const level = headingMatch[1].length;
      chunks.push(`<h${level}>${renderInlineMarkdown(headingMatch[2])}</h${level}>`);
      continue;
    }

    const blockquoteMatch = trimmed.match(/^>\s?(.*)$/);
    if (blockquoteMatch) {
      flushParagraph();
      flushList();
      blockquote.push(blockquoteMatch[1]);
      continue;
    }

    const unorderedMatch = trimmed.match(/^[-*]\s+(.*)$/);
    if (unorderedMatch) {
      flushParagraph();
      flushBlockquote();
      if (listType && listType !== "ul") {
        flushList();
      }
      listType = "ul";
      listItems.push(unorderedMatch[1]);
      continue;
    }

    const orderedMatch = trimmed.match(/^\d+\.\s+(.*)$/);
    if (orderedMatch) {
      flushParagraph();
      flushBlockquote();
      if (listType && listType !== "ol") {
        flushList();
      }
      listType = "ol";
      listItems.push(orderedMatch[1]);
      continue;
    }

    flushList();
    flushBlockquote();
    paragraph.push(trimmed);
  }

  flushAll();

  return chunks.join("");
}

function renderInlineMarkdown(text) {
  let output = escapeHtml(text);
  output = output.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  output = output.replace(/\*(.+?)\*/g, "<em>$1</em>");
  output = output.replace(/`(.+?)`/g, "<code>$1</code>");
  return output;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
