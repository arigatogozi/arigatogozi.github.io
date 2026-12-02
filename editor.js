(() => {
  const $ = (id) => document.getElementById(id);
  const DRAFT_KEY = "portfolio-draft";

  // data.js를 못 읽으면 빈 내용으로 덮어쓰지 않도록 중단
  if (!window.PORTFOLIO) {
    $("form").textContent = "data.js를 불러오지 못했습니다. 파일 위치와 문법을 확인해주세요.";
    $("save").disabled = $("preview").disabled = true;
    return;
  }

  let data = normalize(structuredClone(window.PORTFOLIO));
  const original = JSON.stringify(data);
  let savedSnapshot = original;
  let portfolioFolder = null; // 한 번 선택한 폴더는 저장과 영상 복사에 함께 사용

  function normalize(d) {
    d.profile ||= {};
    d.contact ||= {};
    for (const key of ["socials", "fields", "skills", "projects"]) d[key] ||= [];
    return d;
  }

  function el(tag, props = {}, ...children) {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children.filter(Boolean));
    return node;
  }

  // ---- 추천 목록 (원하는 항목을 자유롭게 추가/삭제하세요) ----
  const FIELD_IDEAS = ["웹 프론트엔드", "백엔드 API", "풀스택", "모바일 앱", "AI 서비스", "머신러닝", "데이터 분석", "데이터 엔지니어링", "DevOps", "클라우드", "보안", "게임 개발", "임베디드", "UI/UX"];
  const LANGUAGES = ["JavaScript", "TypeScript", "Python", "Java", "Kotlin", "Swift", "C", "C++", "C#", "Go", "Rust", "PHP", "Ruby", "Dart", "HTML", "CSS", "SQL"];
  const SKILL_IDEAS = {
    Language: LANGUAGES,
    Frontend: ["React", "Next.js", "Vue", "Nuxt", "Angular", "Svelte", "Tailwind CSS", "Redux", "Vite"],
    Backend: ["Node.js", "Express", "NestJS", "FastAPI", "Django", "Flask", "Spring Boot", "ASP.NET"],
    Database: ["PostgreSQL", "MySQL", "MongoDB", "Redis", "SQLite", "Firebase", "Supabase"],
    Mobile: ["React Native", "Flutter", "Android", "iOS", "SwiftUI", "Jetpack Compose"],
    AI: ["PyTorch", "TensorFlow", "scikit-learn", "Pandas", "NumPy", "LangChain", "OpenCV"],
    DevOps: ["Docker", "Kubernetes", "AWS", "GCP", "Azure", "GitHub Actions", "Nginx", "Linux"],
    Tools: ["Git", "GitHub", "Docker", "Figma", "Notion", "Jira", "Slack", "Postman"],
  };
  // 그룹 이름에 맞는 추천을 보여주고, 모르는 그룹이면 전체에서 추천
  function skillIdeas(skill) {
    const name = (skill.group || "").trim().toLowerCase();
    const key = Object.keys(SKILL_IDEAS).find((k) => k.toLowerCase() === name);
    return key ? SKILL_IDEAS[key] : [...new Set(Object.values(SKILL_IDEAS).flat())];
  }

  // ---- 입력 항목 정의: [키, 라벨, 종류, 도움말, 선택지/추천] ----
  const PROFILE = [
    ["name", "이름"], ["handle", "아이디"], ["role", "직무"], ["location", "지역"],
    ["status", "상태 문구", "text", "비우면 숨겨집니다"],
    ["avatar", "프로필 사진 경로", "text", "예: images/me.jpg"],
    ["bio", "소개", "area"],
  ];
  const CONTACT = [
    ["email", "이메일"], ["phone", "전화번호"],
    ["resume", "이력서 경로", "text", "예: files/resume.pdf"],
  ];
  const SOCIAL = [
    ["type", "종류", "select", "", ["github", "linkedin", "instagram", "x", "youtube", "blog", "link"]],
    ["label", "표시 이름"], ["url", "주소", "wide"],
  ];
  const SKILL = [
    ["group", "그룹 이름", "text", "", Object.keys(SKILL_IDEAS)],
    ["items", "스킬", "list", "추천을 누르거나 직접 입력 (쉼표로 구분)", skillIdeas],
  ];
  const PROJECT = [
    ["name", "프로젝트 이름"], ["category", "분류", "text", "같은 분류끼리 묶이고 필터 버튼이 됩니다"],
    ["language", "주 언어", "text", "목록에서 고르거나 직접 입력", LANGUAGES], ["period", "기간"],
    ["description", "설명", "area"],
    ["tags", "태그", "list", "쉼표로 구분"],
    ["image", "이미지 경로", "text", "예: images/project1.png"],
    ["repo", "코드 주소"], ["demo", "데모 주소"],
    ["video", "영상", "video", "videos 폴더의 파일 경로나 YouTube·Vimeo 주소. 비우면 재생 버튼이 숨겨집니다"],
    ["page", "웹사이트 HTML 파일", "page", "CSS·JS·이미지가 있으면 함께 선택하거나 폴더째 선택하세요. 비우면 열기 버튼이 숨겨집니다"],
    ["docs", "자료", "docs"],
    ["featured", "대표 프로젝트", "check"],
  ];

  const splitList = (text) => text.split(",").map((s) => s.trim()).filter(Boolean);

  // 쉼표 입력칸 아래의 추천 버튼. 입력 중인 글자로 걸러지고 이미 넣은 항목은 제외
  function suggestionChips(input, ideas) {
    const box = el("div", { className: "suggestions" });
    const lower = (s) => s.toLowerCase();
    // 마지막 쉼표 뒤의 글자가 추천 항목과 정확히 같지 않으면 '입력 중'으로 봄
    function parse() {
      const parts = input.value.split(",").map((s) => s.trim());
      const last = parts[parts.length - 1];
      const typing = last && !ideas().some((i) => lower(i) === lower(last)) ? parts.pop() : "";
      return { chosen: parts.filter(Boolean), typing };
    }
    function add(name) {
      const { chosen, typing } = parse();
      // 입력 중이던 글자가 고른 항목의 일부면 대체, 아니면 남겨둠
      const keep = lower(name).includes(lower(typing)) ? "" : typing;
      input.value = [...chosen, keep, name].filter(Boolean).join(", ");
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.focus();
    }
    function draw() {
      const { chosen, typing } = parse();
      const used = new Set(chosen.map(lower));
      const matches = ideas().filter((i) => !used.has(lower(i)) && lower(i).includes(lower(typing))).slice(0, 14);
      box.replaceChildren(...matches.map((name) =>
        el("button", { type: "button", className: "suggestion", textContent: "+ " + name, onclick: () => add(name) })));
    }
    return { box, draw };
  }

  // 파일을 고른 뒤 포트폴리오 폴더에 복사하고 입력칸에 경로를 채우는 버튼 묶음
  // choosers: [{ label, props }], store: 복사 후 경로 반환, manual: 자동 복사를 못 할 때의 경로,
  // inspect: 선택한 파일에 문제가 있으면 경고 문구를 반환 (선택 사항)
  function filePicker(input, { className, choosers, store, manual, inspect }) {
    const message = el("small", { role: "status" });
    const copy = el("button", { type: "button", className: "btn btn-small btn-primary", textContent: "포트폴리오 폴더에 복사", hidden: true });
    let files = [];
    const warning = el("small", { className: "picker-warning", role: "alert" });
    const setPath = (path) => {
      input.value = path;
      input.dispatchEvent(new Event("input", { bubbles: true }));
    };
    const large = () => (files.some((f) => f.size > 25 * 1024 * 1024) ? " 25MB가 넘는 파일은 GitHub 웹 업로드가 안 될 수 있습니다." : "");

    async function copyFiles() {
      try {
        const folder = await getFolder();
        if (!folder) return;
        const path = await store(folder, files);
        setPath(path);
        copy.hidden = true;
        message.textContent = `${path}에 복사했습니다. 저장을 눌러야 반영됩니다.${large()}`;
      } catch (e) {
        if (e.name === "AbortError") return;
        portfolioFolder = null;
        copy.hidden = false;
        message.textContent = "복사하지 못했습니다: " + e.message;
      }
    }

    const controls = choosers.flatMap(({ label, props }) => {
      const chooser = el("input", { type: "file", hidden: true, ...props });
      chooser.onchange = () => {
        const chosen = [...chooser.files];
        chooser.value = "";
        if (!chosen.length) return;
        files = chosen;
        copy.hidden = true;
        warning.textContent = "";
        inspect?.(chosen).then((text) => { if (files === chosen) warning.textContent = text; }).catch(() => {});
        try {
          const path = manual(files); // 선택한 파일이 알맞은지도 확인
          if (!window.showDirectoryPicker) {
            setPath(path);
            message.textContent = `이 브라우저는 자동 복사를 지원하지 않습니다. 파일을 ${path} 위치에 직접 넣어주세요.${large()}`;
            return;
          }
        } catch (e) {
          message.textContent = e.message;
          return;
        }
        // 폴더 선택창은 버튼을 눌러야 열 수 있으므로, 처음에는 복사 버튼을 보여줌
        if (portfolioFolder) return copyFiles();
        copy.hidden = false;
        message.textContent = `파일 ${files.length}개를 선택했습니다. 복사 버튼을 누르고 포트폴리오 폴더를 선택하세요.`;
        copy.focus();
      };
      return [el("button", { type: "button", className: "btn btn-small", textContent: label, onclick: () => chooser.click() }), chooser];
    });
    copy.onclick = copyFiles;
    return el("div", { className: "file-picker " + className }, ...controls, copy, message, warning);
  }

  const videoPicker = (input) => filePicker(input, {
    className: "video-picker",
    choosers: [{ label: "영상 파일 선택", props: { accept: "video/mp4,video/webm,video/ogg,video/quicktime,.m4v" } }],
    store: async (folder, files) => "videos/" + await storeVideo(folder, files[0]),
    manual: (files) => "videos/" + safeName(files[0].name),
  });

  // ---- 웹사이트(HTML) ----
  // 숨김 파일(.env 등)과 node_modules는 배포되면 안 되므로 복사하지 않음
  function sitePlan(files) {
    const entries = files.map((file) => {
      const parts = file.webkitRelativePath ? file.webkitRelativePath.split("/") : ["", file.name];
      return { file, root: parts[0], parts: parts.slice(1) };
    }).filter(({ parts }) => !parts.some((p) => p.startsWith(".") || p === "node_modules"));
    if (entries.length > 500) throw new Error("파일이 500개를 넘습니다. 빌드 결과 폴더처럼 필요한 파일만 선택해주세요.");
    for (const entry of entries) entry.parts = entry.parts.map(safeName);
    // 가장 바깥의 index.html, 없으면 가장 바깥의 HTML 파일을 시작 화면으로 사용
    const pages = entries.filter((e) => /\.html?$/i.test(e.parts.at(-1)))
      .sort((a, b) => a.parts.length - b.parts.length || Number(b.parts.at(-1).toLowerCase() === "index.html") - Number(a.parts.at(-1).toLowerCase() === "index.html"));
    if (!pages.length) throw new Error("HTML 파일이 없습니다. .html 파일이 포함되게 선택해주세요.");
    const start = pages[0].parts.join("/");
    const name = safeName(entries[0].root || pages[0].parts.at(-1).replace(/\.html?$/i, ""));
    return { entries, start, name };
  }

  // demos/이름/ 아래에 폴더 구조를 유지해 복사. 기존 폴더는 덮어쓰지 않음
  async function storeSite(folder, files) {
    const { entries, start, name } = sitePlan(files);
    const demos = await folder.getDirectoryHandle("demos", { create: true });
    let target = name;
    for (let n = 2; ; n++) {
      try {
        await demos.getDirectoryHandle(target);
        target = `${name}-${n}`;
      } catch (e) {
        if (e.name !== "NotFoundError") throw e;
        break;
      }
    }
    const root = await demos.getDirectoryHandle(target, { create: true });
    for (const { file, parts } of entries) {
      let dir = root;
      for (const part of parts.slice(0, -1)) dir = await dir.getDirectoryHandle(part, { create: true });
      const writable = await (await dir.getFileHandle(parts.at(-1), { create: true })).createWritable();
      await writable.write(file);
      await writable.close();
    }
    return `demos/${target}/${start}`;
  }

  // 시작 HTML이 불러오는 파일 중 선택에서 빠진 것을 알려줌
  async function missingAssets(files) {
    const { entries, start } = sitePlan(files);
    const chosen = new Set(entries.map((e) => e.parts.join("/").toLowerCase()));
    const html = await entries.find((e) => e.parts.join("/") === start).file.text();
    const page = new DOMParser().parseFromString(html, "text/html"); // 실행하지 않고 읽기만 함
    const base = new URL(start.split("/").map(encodeURIComponent).join("/"), "https://site.invalid/");
    const missing = new Set();
    for (const node of page.querySelectorAll('link[rel~="stylesheet"][href], script[src], img[src], video[src], source[src]')) {
      const value = (node.getAttribute("href") || node.getAttribute("src") || "").trim();
      if (!value || /^([a-z][a-z0-9+.-]*:|\/\/|#)/i.test(value)) continue; // 외부 주소는 제외
      const path = decodeURIComponent(new URL(value, base).pathname.slice(1));
      if (!chosen.has(path.split("/").map(safeName).join("/").toLowerCase())) missing.add(value);
    }
    if (!missing.size) return "";
    const names = [...missing];
    return `주의: HTML이 사용하는 파일 ${names.length}개가 빠졌습니다 (${names.slice(0, 5).join(", ")}${names.length > 5 ? " 등" : ""}). 그대로 복사하면 화면이 다르게 보입니다. "폴더째 선택"을 이용하거나 함께 선택하세요.`;
  }

  const pagePicker = (input) => filePicker(input, {
    className: "page-picker",
    choosers: [
      { label: "HTML 파일 선택", props: { multiple: true } },
      { label: "폴더째 선택", props: { webkitdirectory: true } },
    ],
    store: storeSite,
    inspect: missingAssets,
    manual: (files) => { const plan = sitePlan(files); return `demos/${plan.name}/${plan.start}`; },
  });

  // 주소에서 문제가 되는 기호를 바꿈
  const safeName = (name) => name.replace(/[\\/:*?"<>|#%]+/g, "-").replace(/^\.+/, "") || "video.mp4";

  // 같은 이름의 다른 파일은 덮어쓰지 않고 번호를 붙임
  async function storeVideo(folder, file, directory = "videos") {
    const videos = await folder.getDirectoryHandle(directory, { create: true });
    const name = safeName(file.name);
    const dot = name.lastIndexOf(".");
    const [base, ext] = dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, ""];
    for (let n = 1; ; n++) {
      const candidate = n === 1 ? name : `${base}-${n}${ext}`;
      try {
        await videos.getFileHandle(candidate);
        continue; // 이미 있음
      } catch (e) {
        if (e.name !== "NotFoundError") throw e;
      }
      const handle = await videos.getFileHandle(candidate, { create: true });
      const writable = await handle.createWritable();
      await writable.write(file);
      await writable.close();
      return candidate;
    }
  }

  // ---- 프로젝트 자료 (URL, 텍스트, PDF/PPT) ----
  const DOC_TYPES = { url: "URL", text: "텍스트", file: "PDF/PPT 파일" };
  const isDocument = (name) => /\.(pdf|pptx?)$/i.test(name);

  const docPicker = (input) => filePicker(input, {
    className: "doc-picker",
    choosers: [{ label: "PDF/PPT 선택", props: { accept: ".pdf,.ppt,.pptx" } }],
    store: async (folder, files) => "docs/" + await storeVideo(folder, files[0], "docs"),
    manual: (files) => {
      if (!isDocument(files[0].name)) throw new Error("PDF, PPT, PPTX 파일만 추가할 수 있습니다.");
      return "docs/" + safeName(files[0].name);
    },
  });

  function docsField(target, label) {
    const list = el("div", { className: "docs-list" });
    const add = el("button", { type: "button", className: "btn btn-small docs-add", textContent: "+ 자료 추가", onclick: () => {
      (target.docs ||= []).push({ type: "url", title: "", url: "" });
      changed(); draw();
      list.lastElementChild.querySelector("input").focus();
    } });

    function row(doc, i) {
      const bind = (input, key) => {
        input.value = doc[key] || "";
        input.oninput = () => { doc[key] = input.value; changed(); };
        return input;
      };
      const wrap = (text, input) => el("label", { className: "field wide" }, text, input);
      const kind = el("select", {}, ...Object.entries(DOC_TYPES).map(([value, textContent]) => el("option", { value, textContent })));
      kind.value = DOC_TYPES[doc.type] ? doc.type : "url";
      // 종류를 바꿔도 입력한 값은 남겨 둠
      kind.onchange = () => { doc.type = kind.value; changed(); draw(); list.children[i].querySelector("select").focus(); };
      const title = bind(el("input", { type: "text" }), "title");

      let content;
      if (kind.value === "text") {
        content = [wrap("내용", bind(el("textarea", { rows: 6 }), "text"))];
      } else {
        const address = bind(el("input", { type: "text" }), "url");
        content = [wrap(kind.value === "url" ? "주소 (https://…)" : "파일 경로", address)];
        if (kind.value === "file") content.push(el("div", { className: "field wide" }, docPicker(address),
          el("small", { textContent: "PDF는 팝업에서 바로 보이고, PPT는 다운로드됩니다." })));
      }
      const remove = el("button", { type: "button", className: "btn btn-small", textContent: "자료 삭제", onclick: () => {
        if (!confirm(`"${doc.title || DOC_TYPES[kind.value]}" 자료를 삭제할까요?`)) return;
        target.docs.splice(i, 1); changed(); add.focus(); draw();
      } });
      return el("div", { className: "doc-row fieldset" },
        el("label", { className: "field" }, "종류", kind), el("label", { className: "field" }, "제목", title), ...content, el("div", { className: "field wide doc-remove" }, remove));
    }

    function draw() { list.replaceChildren(...(target.docs || []).map(row)); }
    draw();
    return el("div", { className: "field wide docs-field" }, el("span", { textContent: label }), list, add,
      el("small", { textContent: "자료가 있으면 홈 카드에 자료 버튼이 생깁니다. 공개하면 누구나 볼 수 있으니 내부 자료는 넣지 마세요." }));
  }

  let datalistCount = 0;

  function field(target, [key, label, type = "text", hint = "", options = []], refreshers = []) {
    let input;
    if (type === "area") input = el("textarea", { rows: 3 });
    else if (type === "select") {
      const all = options.includes(target[key]) || !target[key] ? options : [...options, target[key]];
      input = el("select", {}, ...all.map((o) => el("option", { value: o, textContent: o })));
    } else input = el("input", { type: type === "check" ? "checkbox" : "text" });

    if (type === "check") {
      input.checked = !!target[key];
      input.onchange = () => { target[key] = input.checked; changed(); };
      return el("label", { className: "field wide check" }, input, label);
    }

    input.value = type === "list" ? (target[key] || []).join(", ") : target[key] ?? (type === "select" ? "link" : "");
    input.oninput = () => {
      target[key] = type === "list" ? splitList(input.value) : input.value;
      changed();
    };
    const wide = ["area", "wide", "list", "video", "page"].includes(type);
    const note = hint && el("small", { textContent: hint });
    const className = wide ? "field wide" : "field";

    if (type === "docs") return docsField(target, label);

    if (type === "page") {
      return el("div", { className }, el("label", { className: "field" }, label, input), note, pagePicker(input));
    }

    if (type === "video") {
      // 파일 선택 버튼은 label 밖에 둠
      return el("div", { className }, el("label", { className: "field" }, label, input), note, videoPicker(input));
    }

    if (type === "list" && (typeof options === "function" || options.length)) {
      const chips = suggestionChips(input, () => (typeof options === "function" ? options(target) : options));
      refreshers.push(chips.draw);
      // 버튼은 label 밖에 두어야 라벨 클릭이 추천 선택으로 이어지지 않음
      return el("div", { className }, el("label", { className: "field" }, label, input), note, chips.box);
    }

    let datalist;
    if (type === "text" && options.length) {
      datalist = el("datalist", { id: `ideas-${++datalistCount}` }, ...options.map((o) => el("option", { value: o })));
      input.setAttribute("list", datalist.id);
      input.autocomplete = "off";
    }
    return el("label", { className }, label, input, note, datalist);
  }

  function fieldset(target, defs) {
    const refreshers = [];
    const node = el("div", { className: "fieldset" }, ...defs.map((d) => field(target, d, refreshers)));
    const refresh = () => refreshers.forEach((draw) => draw());
    node.addEventListener("input", refresh); // 그룹 이름이 바뀌어도 추천이 갱신됨
    refresh();
    return node;
  }

  function panel(title, ...body) {
    return el("section", { className: "panel" },
      el("div", { className: "panel-head" }, el("h2", { textContent: title })),
      el("div", { className: "panel-body" }, ...body));
  }

  // ---- 접히는 항목: 올리면 펼치고, 커서가 멀어지는 만큼 점점 접힘 ----
  const CLOSE_DISTANCE = 160; // 이 거리(px)만큼 멀어지면 완전히 접힘
  const INTENT_DELAY = 300;   // 커서를 이 시간(ms) 동안 멈춰 두어야 펼침 (지나가는 커서에는 반응하지 않음)
  const INTENT_SLOP = 6;      // 이 거리(px) 안의 떨림은 멈춘 것으로 봄
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const opened = new Set();
  let pointer = null; // 마우스 위치. 터치이거나 창 밖이면 null
  let frame = 0;

  function schedule() {
    if (!frame && opened.size) frame = requestAnimationFrame(tick);
  }
  document.addEventListener("pointermove", (e) => {
    pointer = e.pointerType === "mouse" ? { x: e.clientX, y: e.clientY } : null;
    schedule();
  }, { passive: true });
  document.documentElement.addEventListener("pointerleave", () => { pointer = null; schedule(); });
  window.addEventListener("scroll", schedule, { passive: true });

  // 펼쳐져야 하는 정도 (0 = 접힘, 1 = 완전히 펼침)
  function targetOf(entry) {
    if (entry.body.contains(document.activeElement)) return 1; // 입력 중
    if (entry.dismissed || !pointer) return 0;
    const r = entry.item.getBoundingClientRect();
    if (pointer.x < r.left || pointer.x > r.right) return 0; // 양옆으로 벗어나면 바로 접힘
    // 다른 영역(다른 프로젝트, 스킬 그룹, 상단 바 등)에 닿아도 바로 접힘
    const area = entry.item.closest(".panel");
    const bounds = area.getBoundingClientRect();
    if (pointer.y < bounds.top || pointer.y > bounds.bottom) return 0; // 프로젝트 영역을 위아래로 벗어남
    const touched = document.elementFromPoint(pointer.x, pointer.y)?.closest(".item, .panel, .topbar");
    if (touched && touched !== entry.item && touched !== area) return 0;
    const dy = Math.max(r.top - pointer.y, 0, pointer.y - r.bottom); // 위아래는 거리만큼 점점 접힘
    return Math.max(0, 1 - dy / CLOSE_DISTANCE);
  }

  function setProgress(entry, progress) {
    const { item, body, toggle } = entry;
    const before = item.getBoundingClientRect();
    // 커서가 항목 아래에 있으면 아래쪽 끝을, 아니면 위쪽 끝을 제자리에 고정
    // (거리 계산이 흔들리지 않고, 커서 밑의 내용도 밀리지 않음)
    const edge = pointer && pointer.y > before.bottom ? "bottom" : "top";
    entry.progress = progress;
    item.classList.toggle("open", progress > 0);
    toggle.setAttribute("aria-expanded", String(progress > 0));
    const partial = progress > 0 && progress < 1;
    body.style.height = partial ? `${Math.round(body.scrollHeight * progress)}px` : "";
    body.style.opacity = partial ? String(0.2 + 0.8 * progress) : "";
    body.style.overflow = partial ? "hidden" : "";
    const shift = item.getBoundingClientRect()[edge] - before[edge];
    if (shift) window.scrollBy({ top: shift, behavior: "instant" });
  }

  function tick() {
    frame = 0;
    let moving = false;
    for (const entry of opened) {
      if (!entry.item.isConnected) { opened.delete(entry); continue; }
      const target = targetOf(entry);
      const gap = target - entry.progress;
      // 목표까지 부드럽게 따라감
      const next = reducedMotion.matches || Math.abs(gap) < 0.01 ? target : entry.progress + gap * 0.2;
      if (next !== entry.progress) { setProgress(entry, next); moving = true; }
      if (next === 0 && target === 0) opened.delete(entry);
    }
    if (moving) schedule();
  }

  function makeCollapsible(item, body, toggle) {
    const entry = { item, body, toggle, progress: 0, dismissed: false };
    let openTimer = 0;
    let anchor = null; // 멈춤을 재기 시작한 커서 위치
    item.style.setProperty("--intent-ms", `${INTENT_DELAY}ms`);

    // 펼치려는 의도 확인을 멈추고 힌트(차오르는 막대, 안내 문구)를 지움
    function cancelIntent() {
      clearTimeout(openTimer);
      openTimer = 0;
      anchor = null;
      item.classList.remove("intent");
    }

    // 커서가 멈춰 있는 동안 막대가 차오르고, 다 차면 펼침
    function startIntent(e) {
      cancelIntent();
      anchor = { x: e.clientX, y: e.clientY };
      void item.offsetWidth; // 막대 애니메이션을 처음부터 다시 시작
      item.classList.add("intent");
      openTimer = setTimeout(() => { cancelIntent(); open(); }, INTENT_DELAY);
    }

    // 한 번에 하나만 펼침 (입력 중인 항목은 유지)
    function open() {
      cancelIntent();
      for (const other of opened) other.dismissed = true;
      entry.dismissed = false;
      opened.add(entry);
      schedule();
    }

    // 마우스가 항목 위에서 잠깐 멈췄을 때만 펼침. 아래의 경우는 반응하지 않음
    // - 지나가는 중(움직이면 다시 잼), 스크롤 중, 버튼을 누른 채, ↑↓·삭제 버튼 위
    item.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      // 스크롤로 커서 밑에 놓인 동안(브라우저가 같은 좌표로 보내는 가짜 이동)에는 펼치지 않음
      if (zoomPointer && document.documentElement.classList.contains("by-scroll") && zoomPointer.x === e.clientX && zoomPointer.y === e.clientY) { cancelIntent(); return; }
      if (e.buttons || e.target.closest(".item-head .btn") || (opened.has(entry) && !entry.dismissed)) { cancelIntent(); return; }
      if (anchor && Math.hypot(e.clientX - anchor.x, e.clientY - anchor.y) <= INTENT_SLOP) return;
      startIntent(e);
    });
    item.addEventListener("pointerleave", cancelIntent);
    window.addEventListener("scroll", () => { if (openTimer) cancelIntent(); }, { passive: true });
    // Esc: 접고 이름 버튼으로 돌아옴
    body.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      entry.dismissed = true;
      toggle.focus({ preventScroll: true });
      schedule();
    });
    body.addEventListener("focusin", open);
    // 포커스가 다음 대상으로 옮겨간 뒤에 판단
    body.addEventListener("focusout", () => setTimeout(schedule, 150));

    // 터치와 키보드: 이름을 누르면 바로 펼치고 첫 입력칸으로 이동
    const edit = () => {
      open();
      setProgress(entry, 1);
      body.querySelector("input, select, textarea").focus({ preventScroll: true });
    };
    toggle.setAttribute("aria-expanded", "false");
    toggle.onclick = edit;
    item.edit = edit;
  }

  // 추가/삭제/순서 변경이 가능한 목록.
  // summaryOf를 주면 접히는 목록, groupOf를 주면 같은 분류끼리 묶은 목록이 됨
  function listPanel(title, key, defs, blank, nameOf, summaryOf, groupOf) {
    const box = el("div");
    let rows = []; // data[key]와 같은 순서

    // 같은 묶음 안에서 위(-1) 또는 아래(+1)에 있는 항목의 위치
    function neighbor(i, step) {
      const list = data[key];
      for (let j = i + step; j >= 0 && j < list.length; j += step) {
        if (!groupOf || groupOf(list[j]) === groupOf(list[i])) return j;
      }
      return -1;
    }

    // 항목을 화면에 배치. 이미 만든 요소를 옮기므로 펼침 상태가 유지됨
    function arrange() {
      rows.forEach((row, i) => {
        row.up.disabled = neighbor(i, -1) < 0;
        row.down.disabled = neighbor(i, 1) < 0;
      });
      if (!groupOf) {
        box.replaceChildren(...rows.map((row) => row.node));
        return;
      }
      const groups = new Map();
      rows.forEach((row, i) => {
        const name = groupOf(data[key][i]);
        row.node.dataset.group = name;
        if (!groups.has(name)) groups.set(name, []);
        groups.get(name).push(row.node);
      });
      // 처음 나온 순서대로, 분류 없는 항목은 맨 뒤
      const ordered = [...groups].sort(([x], [y]) => Number(!x) - Number(!y));
      box.replaceChildren(...ordered.map(([name, nodes]) =>
        el("div", { className: "group" },
          el("h3", { className: "group-title" }, name || "분류 없음", el("span", { className: "counter", textContent: nodes.length })),
          ...nodes)));
    }

    // 분류가 바뀐 뒤 다시 묶기. 지금 입력 중인 칸은 포커스와 화면 위치를 유지
    function regroup() {
      const active = box.contains(document.activeElement) ? document.activeElement : null;
      const top = active?.getBoundingClientRect().top;
      arrange();
      if (!active) return;
      active.focus({ preventScroll: true });
      window.scrollBy({ top: active.getBoundingClientRect().top - top, behavior: "instant" });
    }

    function draw() {
      const list = data[key];
      const move = (i, step) => {
        const j = neighbor(i, step);
        if (j < 0) return;
        [list[i], list[j]] = [list[j], list[i]];
        changed(); draw();
      };
      rows = list.map((item, i) => {
        const heading = el("strong", { textContent: nameOf(item) || `${title} ${i + 1}` });
        const summary = summaryOf && el("span", { className: "summary", textContent: summaryOf(item) });
        const toggle = summaryOf && el("button", { type: "button", className: "item-toggle", title: "누르면 바로 펼침, 올려 두면 잠시 뒤 펼침" },
          el("span", { className: "chev", ariaHidden: "true", textContent: "▸" }), heading, summary);
        const body = el("div", { className: "item-body" }, fieldset(item, defs));
        const up = el("button", { type: "button", className: "btn btn-small", textContent: "↑", ariaLabel: "위로", onclick: () => move(i, -1) });
        const down = el("button", { type: "button", className: "btn btn-small", textContent: "↓", ariaLabel: "아래로", onclick: () => move(i, 1) });
        const node = el("div", { className: summaryOf ? "item collapsible" : "item" },
          el("div", { className: "item-head" }, toggle || heading, up, down,
            el("button", { type: "button", className: "btn btn-small", textContent: "삭제", onclick: () => {
              if (!confirm(`"${heading.textContent}" 항목을 삭제할까요?`)) return;
              list.splice(i, 1); changed(); draw();
            } })),
          body);
        node.addEventListener("input", () => {
          heading.textContent = nameOf(item) || `${title} ${i + 1}`;
          if (summary) summary.textContent = summaryOf(item);
        });
        if (summaryOf) makeCollapsible(node, body, toggle);
        // 입력 도중에 항목이 옮겨가지 않도록, 항목을 벗어난 뒤에 다시 묶음
        if (groupOf) node.addEventListener("focusout", () => setTimeout(() => {
          if (node.isConnected && !node.contains(document.activeElement) && node.dataset.group !== groupOf(item)) regroup();
        }, 200));
        return { node, up, down };
      });
      arrange();
    }
    draw();
    const add = el("button", { type: "button", className: "btn btn-small", textContent: `+ ${title} 추가`, onclick: () => {
      data[key].push(blank());
      changed(); draw();
      const added = rows[rows.length - 1].node;
      if (added.edit) added.edit();
      else added.querySelector("input, select").focus();
      // 새 항목의 위쪽이 고정된 상단 바 바로 아래에 오도록 이동
      const bar = document.querySelector(".topbar").offsetHeight;
      window.scrollBy({ top: added.getBoundingClientRect().top - bar - 8, behavior: "instant" });
    } });
    const section = panel(title, box);
    section.querySelector(".panel-head").append(add); // 추가 버튼은 영역 상단에
    return section;
  }

  function renderForm() {
    // 분야는 문자열 목록 하나로 편집
    $("form").replaceChildren(
      panel("프로필", fieldset(data.profile, PROFILE)),
      panel("연락처", fieldset(data.contact, CONTACT)),
      listPanel("SNS", "socials", SOCIAL, () => ({ type: "link", label: "", url: "" }), (s) => s.label),
      panel("분야 뱃지", fieldset(data, [["fields", "분야", "list", "추천을 누르거나 직접 입력 (쉼표로 구분)", FIELD_IDEAS]])),
      listPanel("스킬 그룹", "skills", SKILL, () => ({ group: "", items: [] }), (s) => s.group),
      listPanel("프로젝트", "projects", PROJECT, () => ({ name: "", description: "", category: "", language: "", tags: [], period: "", image: "", repo: "", demo: "", video: "", page: "", docs: [], featured: false }), (p) => p.name,
        (p) => [p.featured && "대표", p.language, p.period].filter(Boolean).join(" · "),
        (p) => (p.category || "").trim()),
    );
    renderTabs();
  }
  $("form").onsubmit = (e) => e.preventDefault();

  // ---- 바로가기 탭 ----
  const panels = () => [...$("form").querySelectorAll(":scope > .panel")];

  function renderTabs() {
    $("tabs").replaceChildren(...panels().map((section, i) => {
      section.id = `section-${i + 1}`;
      return el("a", { href: "#" + section.id, textContent: section.querySelector("h2").textContent, onclick: (e) => {
        e.preventDefault(); // 주소를 바꾸지 않고, 같은 탭을 다시 눌러도 이동
        section.scrollIntoView();
        zoomPin(section); // 탭으로 이동한 영역도 확대를 유지
        zoomSchedule();
      } });
    }));
    markActiveTab();
  }

  // ---- 영역 확대 ----
  // - 스크롤로 영역 윗부분이 화면 높이 45% 선에 닿으면 1.015배 확대, 화면을 벗어나는 만큼 작아짐
  // - 영역을 누르거나 탭으로 이동하면 그 영역도 확대를 유지 (다른 곳을 누르면 해제)
  // - 커서만 올린 영역은 확대 없이 연한 붉은 테두리
  // - 접히는 항목: 스크롤 때문에 가만히 있는 커서 밑에 놓이면 살짝(1.008배) 확대
  // 예전 방식(탭을 눌러 이동한 영역만 확대)은 ../포트폴리오_백업_탭확대방식/ 에 보관
  const ZOOM_FADE = 200; // 영역이 이 높이(px)만큼도 안 남으면 줄어들기 시작
  let zoomFrame = 0;
  let zoomPointer = null; // 마지막 커서 위치
  let zoomPinned = null;  // 누른(또는 탭으로 이동한) 영역
  const zoomPinState = { entered: false, seen: false }; // 커서가 들어왔는지, 화면에 온전히 보였는지
  const zoomPin = (section) => { zoomPinned = section; zoomPinState.entered = false; zoomPinState.seen = false; };
  const zoomHoverCapable = matchMedia("(hover: hover)");
  const scrollZoom = new Map(); // 영역별 현재 확대 정도
  const itemTouch = new Map();  // 접히는 항목별 현재 확대 정도

  const zoomSchedule = () => { if (!zoomFrame) zoomFrame = requestAnimationFrame(zoomTick); };

  function zoomApply(section, progress) {
    section.classList.toggle("zoomed", progress > 0);
    section.style.setProperty("--zoom", progress.toFixed(3));
  }

  function touchApply(item, progress) {
    item.classList.toggle("scroll-touch", progress > 0);
    item.style.setProperty("--touch", progress.toFixed(3));
  }

  function zoomTick() {
    zoomFrame = 0;
    const list = panels();
    const top = document.querySelector(".topbar").offsetHeight;
    // 영역 이름이 상단에 가려지기 전, 화면 위쪽 45% 선에 닿으면 미리 확대
    const line = top + window.innerHeight * 0.45;
    const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
    const index = atBottom ? list.length - 1 : Math.max(0, list.findLastIndex((section) => section.getBoundingClientRect().top <= line));
    // 커서가 올라간 영역(스크롤 중에도 커서 아래 영역을 다시 계산)
    const under = zoomPointer && zoomHoverCapable.matches ? document.elementFromPoint(zoomPointer.x, zoomPointer.y) : null;
    const hovered = list.find((section) => under && section.contains(under));
    if (zoomPinned && !zoomPinned.isConnected) zoomPinned = null;
    // 누른 영역의 확대는 커서가 영역에 들어갔다 벗어나면, 또는 화면에 보였다 완전히 벗어나면 풀림
    if (zoomPinned) {
      if (under && zoomPinned.contains(under)) zoomPinState.entered = true;
      else if (zoomPinState.entered && under) zoomPinned = null;
    }
    let moving = false;
    for (const [section] of scrollZoom) if (!section.isConnected) scrollZoom.delete(section);
    list.forEach((section, i) => {
      const r = section.getBoundingClientRect();
      const visible = Math.max(0, Math.min(r.bottom, window.innerHeight) - Math.max(r.top, top));
      const vis = Math.min(1, visible / Math.min(ZOOM_FADE, r.height * 0.6));
      if (zoomPinned === section) {
        if (vis >= 1) zoomPinState.seen = true;
        else if (vis === 0 && zoomPinState.seen) zoomPinned = null;
      }
      const goal = i === index || zoomPinned === section ? vis : 0;
      section.classList.toggle("hover-ring", hovered === section);
      const now = scrollZoom.get(section) || 0;
      const gap = goal - now;
      const next = reducedMotion.matches || Math.abs(gap) < 0.01 ? goal : now + gap * 0.2;
      if (next !== now) { moving = true; scrollZoom.set(section, next); zoomApply(section, next); }
    });
    // 접히는 항목: 스크롤 때문에 가만히 있는 커서 밑에 놓인 항목을 살짝 확대
    const byScroll = document.documentElement.classList.contains("by-scroll");
    const touched = byScroll && under ? under.closest(".collapsible") : null;
    for (const [item] of itemTouch) if (!item.isConnected) itemTouch.delete(item);
    for (const item of document.querySelectorAll(".collapsible")) {
      const goal = item === touched ? 1 : 0;
      const now = itemTouch.get(item) || 0;
      const gap = goal - now;
      const next = reducedMotion.matches || Math.abs(gap) < 0.01 ? goal : now + gap * 0.25;
      if (next !== now) { moving = true; itemTouch.set(item, next); touchApply(item, next); }
    }
    if (moving) zoomSchedule();
  }

  function markByScroll(on) {
    document.documentElement.classList.toggle("by-scroll", on);
  }

  document.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return;
    // 스크롤 뒤 브라우저가 보내는 가짜 이동(같은 좌표)은 무시하고, 실제로 움직였을 때만 커서 강조로 돌아옴
    if (!zoomPointer || zoomPointer.x !== e.clientX || zoomPointer.y !== e.clientY) markByScroll(false);
    zoomPointer = { x: e.clientX, y: e.clientY };
    zoomSchedule();
  }, { passive: true });
  document.documentElement.addEventListener("mouseleave", () => { zoomPointer = null; zoomSchedule(); });
  document.addEventListener("pointerdown", (e) => {
    if (e.clientX >= document.documentElement.clientWidth) { zoomScrolling(); return; } // 스크롤바
    zoomPin(panels().find((section) => section.contains(e.target)) || null); // 빈 곳을 누르면 해제
    zoomSchedule();
  });

  // 사용자가 직접 스크롤하는 중: 커서 밑에 놓인 항목에 호버 대신 살짝 확대만 보여줌
  function zoomScrolling() {
    if (zoomPointer) { markByScroll(true); zoomSchedule(); }
  }
  const SCROLL_KEYS = ["PageUp", "PageDown", "Home", "End", "ArrowUp", "ArrowDown", " "];
  window.addEventListener("wheel", zoomScrolling, { passive: true });
  window.addEventListener("touchmove", zoomScrolling, { passive: true });
  document.addEventListener("keydown", (e) => {
    if (SCROLL_KEYS.includes(e.key) && !e.target.closest("input, textarea, select, button, a, dialog")) zoomScrolling();
  });
  window.addEventListener("scroll", zoomSchedule, { passive: true });
  window.addEventListener("resize", zoomSchedule);

  // 지금 보고 있는 영역의 탭을 강조
  function markActiveTab() {
    const list = panels();
    const line = document.querySelector(".topbar").offsetHeight + 40;
    const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
    let current = list.findLastIndex((section) => section.getBoundingClientRect().top <= line);
    if (atBottom) current = list.length - 1;
    [...$("tabs").children].forEach((tab, i) => {
      if (i === Math.max(current, 0)) tab.setAttribute("aria-current", "true");
      else tab.removeAttribute("aria-current");
    });
  }
  window.addEventListener("scroll", markActiveTab, { passive: true });
  window.addEventListener("resize", markActiveTab);
  markActiveTab();
  zoomSchedule();

  // ---- 상태 & 임시 저장 ----
  const isDirty = () => JSON.stringify(data) !== savedSnapshot;

  function changed() {
    $("state").textContent = isDirty() ? "저장 안 됨" : "";
    $("restore").hidden = true;
    try {
      if (isDirty()) localStorage.setItem(DRAFT_KEY, JSON.stringify({ base: original, data }));
      else localStorage.removeItem(DRAFT_KEY);
    } catch (e) {}
  }

  window.addEventListener("beforeunload", (e) => { if (isDirty()) e.preventDefault(); });

  // data.js가 그대로일 때만 임시 작업 복원을 제안
  let draft = null;
  try {
    const stored = JSON.parse(localStorage.getItem(DRAFT_KEY));
    if (stored?.base === original) draft = stored.data;
  } catch (e) {}
  $("restore").hidden = !draft;
  $("restore-yes").onclick = () => { data = normalize(draft); renderForm(); changed(); };
  $("restore-no").onclick = () => {
    try { localStorage.removeItem(DRAFT_KEY); } catch (e) {}
    $("restore").hidden = true;
  };

  // ---- 저장 ----
  let toastTimer;
  function toast(message) {
    $("toast").textContent = message;
    $("toast").classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $("toast").classList.remove("show"), 2500);
  }

  const serialize = () =>
    "// 포트폴리오 내용입니다. edit.html에서 편집하거나 직접 수정하세요.\n" +
    `window.PORTFOLIO = ${JSON.stringify(data, null, 2)};\n`;

  function download(text) {
    const url = URL.createObjectURL(new Blob([text], { type: "text/javascript" }));
    el("a", { href: url, download: "data.js" }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // 포트폴리오 폴더를 선택받음. 다른 폴더면 null
  async function getFolder() {
    if (portfolioFolder) return portfolioFolder;
    const folder = await window.showDirectoryPicker({ id: "portfolio", mode: "readwrite" });
    try {
      await folder.getFileHandle("index.html");
      await folder.getFileHandle("editor.js");
      await folder.getFileHandle("data.js");
      return (portfolioFolder = folder);
    } catch (e) {
      if (e.name !== "NotFoundError") throw e;
      alert(`"${folder.name}" 폴더는 포트폴리오 폴더가 아니라서 저장하지 않았습니다.\nindex.html과 data.js가 있는 폴더를 선택해주세요.`);
      return null;
    }
  }

  async function save() {
    const snapshot = JSON.stringify(data);
    const text = serialize();
    try {
      if (window.showDirectoryPicker) {
        const folder = await getFolder();
        if (!folder) return;
        const writable = await (await folder.getFileHandle("data.js")).createWritable();
        await writable.write(text);
        await writable.close();
        toast("data.js에 저장했습니다.");
      } else {
        download(text);
        toast("data.js를 다운로드했습니다. 기존 파일과 바꿔주세요.");
      }
      savedSnapshot = snapshot;
      changed();
    } catch (e) {
      if (e.name === "AbortError") return; // 사용자가 취소
      portfolioFolder = null;
      toast("저장하지 못했습니다: " + e.message);
    }
  }
  $("save").onclick = save;
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.code === "KeyS") { e.preventDefault(); save(); }
  });

  // ---- 미리보기 ----
  $("preview").onclick = () => {
    const frame = el("iframe", { title: "미리보기 화면", src: "index.html?preview" });
    frame.onload = () => frame.contentWindow.postMessage(
      { type: "portfolio-preview", data },
      location.protocol === "file:" ? "*" : location.origin);
    $("frame-box").replaceChildren(frame);
    $("dialog").showModal();
  };
  $("close").onclick = () => $("dialog").close();
  $("dialog").onclose = () => $("frame-box").replaceChildren();

  renderForm();

  // AI 도우미(ai.js)가 내용을 읽고 바꿀 때 쓰는 창구
  window.portfolioEditor = {
    getData: () => structuredClone(data),
    replaceData: (next) => { data = normalize(structuredClone(next)); renderForm(); changed(); },
  };
})();
