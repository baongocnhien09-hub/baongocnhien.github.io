(() => {
  const grid = document.querySelector("#project-grid");
  const search = document.querySelector("#project-search");
  const categoryFilter = document.querySelector("#category-filter");
  const locationFilter = document.querySelector("#location-filter");
  const categoryTabs = document.querySelector("#category-tabs");
  const countLabel = document.querySelector("#result-count");
  const loadError = document.querySelector("#load-error");
  const phaseTabs = [...document.querySelectorAll("[data-phase]")];
  const dialog = document.querySelector("#detail-dialog");
  const categoryLabels = {
    LED: "LED",
    HyeonBeat: "HyeonBeat",
    "Fan lẻ": "Fan lẻ",
    "CF Event": "Cafe & Event",
    "Charity Project": "Charity",
    "Animals Adoption": "Animals Adoption",
    "More Special": "More Special",
    "IG Ads": "IG Ads"
  };
  const categoryOrder = ["LED", "HyeonBeat", "Fan lẻ", "CF Event", "Charity Project", "Animals Adoption", "More Special", "IG Ads"];
  let dataset;
  let phase = "all";
  let selectedCategory = "";

  const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);

  function normalize(value) {
    return String(value || "")
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLocaleLowerCase("vi")
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .trim();
  }

  function safeLink(value) {
    try {
      const url = new URL(value);
      return url.protocol === "https:" || url.protocol === "http:" ? url.href : "";
    } catch {
      return "";
    }
  }

  function safePreview(value) {
    const text = String(value || "").trim();
    if (/^assets\/previews\/[\w.-]+\.jpg$/.test(text)) return text;
    return safeLink(text);
  }

  function hasInvalidDate(value) {
    const text = String(value || "");
    if (/\b\d{1,2}\/\d{1,2}\.\d{4}\b/.test(text) || /\b\d{1,2}\/\d{1,2}-\d{1,2}\/\d{1,2}-\d{4}\b/.test(text)) return true;
    const dateMatches = text.matchAll(/(^|[^\d])(\d{1,2})[./-](\d{1,2})[./-](\d{4})(?!\d)/g);
    for (const match of dateMatches) {
      const day = Number(match[2]);
      const month = Number(match[3]);
      if (day < 1 || day > 31 || month < 1 || month > 12) return true;
    }
    return false;
  }

  function displayValue(value) {
    return value && String(value).trim() ? String(value).trim() : "Đang cập nhật";
  }

  function renderCounts() {
    const projects = dataset.projects;
    document.querySelector('[data-count="all"]').textContent = projects.length;
    document.querySelector('[data-count="gda"]').textContent = projects.filter((item) => item.phase === "gda").length;
    document.querySelector('[data-count="birthday"]').textContent = projects.filter((item) => item.phase === "birthday").length;
    document.querySelector("#updated-at").textContent = `Snapshot dữ liệu · ${new Intl.DateTimeFormat("vi-VN", { day: "numeric", month: "long", year: "numeric" }).format(new Date(`${dataset.fetchedAt}T12:00:00`))}`;
    document.querySelector("#source-link").href = dataset.source;
  }

  function rawLocations(project) {
    return Object.entries(project.raw || {})
      .filter(([key, value]) => ["COUNTRY", "PROVINCE/CITY", "LOCATION"].includes(key) && String(value || "").trim())
      .map(([, value]) => String(value).trim());
  }

  function setupFilters() {
    const categories = [...new Set(dataset.projects.filter((item) => item.phase === "birthday").map((item) => item.category))]
      .sort((a, b) => categoryOrder.indexOf(a) - categoryOrder.indexOf(b));
    const locations = [...new Set(dataset.projects.flatMap(rawLocations))].sort((a, b) => a.localeCompare(b, "vi"));
    categories.forEach((category) => {
      const option = document.createElement("option");
      option.value = category;
      option.textContent = categoryLabels[category] || category;
      categoryFilter.append(option);
    });
    locations.forEach((location) => {
      const option = document.createElement("option");
      option.value = location;
      option.textContent = location;
      locationFilter.append(option);
    });
    categoryTabs.innerHTML = [
      `<button type="button" class="category-tab is-active" data-category-tab="" aria-pressed="true">Tất cả nhóm</button>`,
      ...categories.map((category) => `<button type="button" class="category-tab" data-category-tab="${escapeHtml(category)}" aria-pressed="false">${escapeHtml(categoryLabels[category] || category)}</button>`)
    ].join("");
  }

  function projectSearchText(project) {
    return normalize([
      project.title,
      project.by,
      project.location,
      project.time,
      project.category,
      ...Object.values(project.raw || {})
    ].join(" "));
  }

  function matchingProjects() {
    const query = normalize(search.value);
    return dataset.projects.filter((project) => {
      if (phase !== "all" && project.phase !== phase) return false;
      if (categoryFilter.value && project.category !== categoryFilter.value) return false;
      if (selectedCategory && project.category !== selectedCategory) return false;
      if (locationFilter.value && !rawLocations(project).includes(locationFilter.value)) return false;
      return !query || projectSearchText(project).includes(query);
    });
  }

  function cardMarkup(project) {
    const projectLink = safeLink(project.postLink);
    const phaseName = project.phase === "gda" ? "GDA PROJECT" : "18TH BIRTHDAY";
    const title = displayValue(project.title);
    const location = displayValue(project.location);
    const time = displayValue(project.time);
    const by = displayValue(project.by);
    const preview = safePreview(project.previews?.[0] || project.preview);
    const dateFlag = hasInvalidDate(project.time) ? `<span class="verify-flag">Cần xác minh ngày</span>` : "";
    const creditMarkup = by.length > 120
      ? `<span class="credit-preview">${escapeHtml(by)}</span><button type="button" class="credit-more" data-open-detail="${escapeHtml(project.id)}">Xem thêm</button>`
      : escapeHtml(by);
    const imageMarkup = preview
      ? `<img src="${escapeHtml(preview)}" alt="" loading="lazy" decoding="async" />`
      : `<div class="project-placeholder-art" aria-hidden="true"><span class="placeholder-ring"></span><span class="placeholder-berry"></span><span class="placeholder-leaf"></span><span class="placeholder-mark">E</span></div><span class="preview-note">CHƯA CÓ ẢNH PREVIEW</span>`;
    return `<article class="project-card">
      <div class="card-art">${imageMarkup}<span class="phase-badge">${phaseName}</span></div>
      <div class="card-content">
        <p class="card-category">${escapeHtml(categoryLabels[project.category] || project.category)}</p>
        <h3>${escapeHtml(title)}</h3>
        <dl class="card-meta">
          <div><dt>Project by</dt><dd>${creditMarkup}</dd></div>
          <div><dt>Địa điểm</dt><dd>${escapeHtml(location)}</dd></div>
          <div><dt>Thời gian</dt><dd>${escapeHtml(time)} ${dateFlag}</dd></div>
        </dl>
        <div class="card-actions">
          ${projectLink ? `<a class="project-link" href="${escapeHtml(projectLink)}" target="_blank" rel="noopener noreferrer">XEM PROJECT <span aria-hidden="true">↗</span></a>` : `<span class="project-link is-disabled" aria-disabled="true">CHƯA CÓ LIÊN KẾT</span>`}
          <button type="button" class="detail-button" data-open-detail="${escapeHtml(project.id)}">CHI TIẾT <span aria-hidden="true">＋</span></button>
        </div>
      </div>
    </article>`;
  }

  function renderProjects() {
    const items = matchingProjects();
    countLabel.textContent = `Hiển thị ${items.length} / ${dataset.projects.length} project`;
    grid.innerHTML = items.length
      ? items.map(cardMarkup).join("")
      : `<div class="empty-state"><span aria-hidden="true">✦</span><h3>Chưa tìm thấy project phù hợp</h3><p>Thử đổi từ khóa hoặc xóa bớt bộ lọc nhé.</p></div>`;
  }

  function detailMarkup(project) {
    const lines = Object.entries(project.raw || {}).filter(([, value]) => String(value || "").trim());
    const location = displayValue(project.location);
    const time = displayValue(project.time);
    const by = displayValue(project.by);
    const details = [
      ["Phân loại", project.phase === "gda" ? "GDA PROJECTS" : `18TH BIRTHDAY · ${categoryLabels[project.category] || project.category}`],
      ["Project by", by],
      ["Địa điểm", location],
      ["Thời gian", time],
      ...lines.filter(([key]) => !["PROJECT NAME", "PROJECT ", "PROJECT BY", "COUNTRY", "PROVINCE/CITY", "LOCATION", "DATE - TIME", "DATE", "TIME"].includes(key))
        .map(([key, value]) => [key, value])
    ];
    return details.map(([label, value]) => `<div class="detail-row"><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`).join("");
  }

  function openDetail(id) {
    const project = dataset.projects.find((item) => item.id === id);
    if (!project) return;
    document.querySelector("#dialog-eyebrow").textContent = `${project.phase === "gda" ? "GDA PROJECT" : "18TH BIRTHDAY"} · ${categoryLabels[project.category] || project.category}`;
    document.querySelector("#dialog-title").textContent = displayValue(project.title);
    const previewImages = (project.previews || []).map(safePreview).filter(Boolean);
    const gallery = previewImages.length
      ? `<div class="dialog-gallery" aria-label="Ảnh preview nguồn">${previewImages.map((src, index) => `<figure><img src="${escapeHtml(src)}" alt="Ảnh preview ${index + 1} của project" loading="eager" decoding="async" /></figure>`).join("")}</div>`
      : "";
    document.querySelector("#dialog-body").innerHTML = `${gallery}<dl>${detailMarkup(project)}</dl>`;
    const link = document.querySelector("#dialog-link");
    const safe = safeLink(project.postLink);
    link.hidden = !safe;
    if (safe) link.href = safe;
    dialog.showModal();
  }

  function setPhase(nextPhase) {
    phase = nextPhase;
    if (nextPhase !== "birthday") {
      selectedCategory = "";
      categoryFilter.value = "";
      categoryTabs.querySelectorAll("[data-category-tab]").forEach((button) => {
        const active = !button.dataset.categoryTab;
        button.classList.toggle("is-active", active);
        button.setAttribute("aria-pressed", String(active));
      });
    }
    phaseTabs.forEach((button) => {
      const active = button.dataset.phase === nextPhase;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-selected", String(active));
    });
    renderProjects();
  }

  function resetFilters() {
    phase = "all";
    selectedCategory = "";
    search.value = "";
    categoryFilter.value = "";
    locationFilter.value = "";
    phaseTabs.forEach((button) => {
      const active = button.dataset.phase === "all";
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-selected", String(active));
    });
    categoryTabs.querySelectorAll("[data-category-tab]").forEach((button) => {
      const active = !button.dataset.categoryTab;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    renderProjects();
  }

  function bindInteractions() {
    phaseTabs.forEach((button) => button.addEventListener("click", () => setPhase(button.dataset.phase)));
    document.querySelectorAll("[data-nav-phase]").forEach((link) => {
      link.addEventListener("click", () => setPhase(link.dataset.navPhase));
    });
    search.addEventListener("input", renderProjects);
    categoryFilter.addEventListener("change", () => {
      selectedCategory = "";
      if (categoryFilter.value) setPhase("birthday");
      categoryTabs.querySelectorAll("[data-category-tab]").forEach((button) => {
        const active = button.dataset.categoryTab === "";
        button.classList.toggle("is-active", active);
        button.setAttribute("aria-pressed", String(active));
      });
      renderProjects();
    });
    locationFilter.addEventListener("change", renderProjects);
    categoryTabs.addEventListener("click", (event) => {
      const button = event.target.closest("[data-category-tab]");
      if (!button) return;
      selectedCategory = button.dataset.categoryTab;
      categoryFilter.value = "";
      setPhase("birthday");
      categoryTabs.querySelectorAll("[data-category-tab]").forEach((tab) => {
        const active = tab === button;
        tab.classList.toggle("is-active", active);
        tab.setAttribute("aria-pressed", String(active));
      });
      renderProjects();
    });
    document.querySelector("#clear-filters").addEventListener("click", resetFilters);
    grid.addEventListener("click", (event) => {
      const button = event.target.closest("[data-open-detail]");
      if (button) openDetail(button.dataset.openDetail);
    });
    dialog.querySelector(".dialog-close").addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) dialog.close();
    });
    document.querySelector("#retry-load").addEventListener("click", loadDataset);
  }

  async function loadDataset() {
    loadError.hidden = true;
    countLabel.textContent = "Đang tải project…";
    grid.innerHTML = `<div class="loading-state"><span class="spinner" aria-hidden="true"></span><p>Đang mở bản tổng hợp…</p></div>`;
    try {
      const response = await fetch("projects-data.json", { cache: "no-cache" });
      if (!response.ok) throw new Error(`Dataset request failed (${response.status})`);
      const nextDataset = await response.json();
      if (!Array.isArray(nextDataset.projects) || nextDataset.projects.length !== nextDataset.count) {
        throw new Error("Dataset shape or record count is invalid");
      }
      dataset = nextDataset;
      renderCounts();
      setupFilters();
      renderProjects();
    } catch (error) {
      console.error("Unable to load project data:", error);
      grid.innerHTML = "";
      countLabel.textContent = "Dữ liệu chưa sẵn sàng";
      loadError.hidden = false;
    }
  }

  bindInteractions();
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0 });
    document.querySelectorAll(".reveal").forEach((section) => observer.observe(section));
  } else {
    document.querySelectorAll(".reveal").forEach((section) => section.classList.add("is-visible"));
  }
  loadDataset();
})();
