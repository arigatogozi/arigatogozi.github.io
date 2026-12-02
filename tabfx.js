// 홈 화면 상단 메뉴 효과 (편집기의 바로가기 탭과 같은 방식)
// - 커서를 올린 탭: 살짝 커지고 그림자 (CSS)
// - 현재 보고 있는 영역의 탭: 강조 배경
// - 영역 확대(1.015배)
//   · 스크롤로 영역 윗부분이 화면 높이 45% 선에 닿으면 확대, 화면을 벗어나는 만큼 작아짐
//   · 영역을 누르거나 탭을 눌러 이동하면 그 영역도 확대를 유지 (다른 곳을 누르면 해제)
//   · 커서만 올린 영역은 확대 없이 연한 붉은 테두리
// 예전 방식(탭을 눌러 이동한 영역만 확대)은 ../포트폴리오_백업_탭확대방식/ 에 보관
(() => {
  "use strict";
  const topbar = document.querySelector(".topbar");
  const tabs = [...document.querySelectorAll('.topbar nav a[href^="#"]')]
    .map((link) => ({ link, section: document.querySelector(link.getAttribute("href")) }))
    .filter(({ section }) => section);
  if (!topbar || !tabs.length) return;

  const LEAD = 0.45; // 영역 윗부분이 화면 높이의 이 비율 선에 닿으면 확대 시작
  const FADE = 200; // 영역이 이 높이(px)만큼도 안 남으면 줄어들기 시작
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const hoverCapable = matchMedia("(hover: hover)");
  const shown = (section) => section.getClientRects().length > 0;

  // ---- 현재 위치의 탭 강조 ----
  function markActive() {
    const line = topbar.offsetHeight + 40;
    const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
    const visible = tabs.filter(({ section }) => shown(section));
    let current = visible.findLast(({ section }) => section.getBoundingClientRect().top <= line) || null;
    if (atBottom && visible.length) current = visible.at(-1);
    for (const { link } of tabs) {
      if (current && link === current.link) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    }
  }

  // ---- 영역 확대 ----
  let frame = 0;
  let pointer = null; // 마지막 커서 위치
  let pinned = null;  // 누른(또는 탭으로 이동한) 영역
  const pinState = { entered: false, seen: false }; // 커서가 들어왔는지, 화면에 온전히 보였는지
  const pin = (section) => { pinned = section; pinState.entered = false; pinState.seen = false; };
  const progressOf = new Map(); // 영역별 현재 확대 정도

  const schedule = () => { if (!frame) frame = requestAnimationFrame(tick); };

  function apply(section, progress) {
    section.classList.toggle("zoomed", progress > 0);
    section.style.setProperty("--zoom", progress.toFixed(3));
  }

  function tick() {
    frame = 0;
    // 영역 이름이 상단에 가려지기 전, 화면 위쪽 45% 선에 닿으면 미리 확대
    const line = topbar.offsetHeight + window.innerHeight * LEAD;
    const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
    const seen = tabs.filter(({ section }) => shown(section));
    const current = atBottom && seen.length ? seen.at(-1) : seen.findLast(({ section }) => section.getBoundingClientRect().top <= line);
    // 커서가 올라간 영역(스크롤 중에도 커서 아래 영역을 다시 계산)
    const under = pointer && hoverCapable.matches ? document.elementFromPoint(pointer.x, pointer.y) : null;
    const hovered = tabs.find(({ section }) => under && section.contains(under))?.section;
    if (pinned && !pinned.isConnected) pinned = null;
    // 누른 영역의 확대는 커서가 영역에 들어갔다 벗어나면, 또는 화면에 보였다 완전히 벗어나면 풀림
    if (pinned) {
      if (under && pinned.contains(under)) pinState.entered = true;
      else if (pinState.entered && under) pinned = null;
    }
    let moving = false;
    for (const { section } of tabs) {
      let goal = 0;
      if (shown(section)) {
        const r = section.getBoundingClientRect();
        const visible = Math.max(0, Math.min(r.bottom, window.innerHeight) - Math.max(r.top, topbar.offsetHeight));
        const vis = Math.min(1, visible / Math.min(FADE, r.height * 0.6));
        if (pinned === section) {
          if (vis >= 1) pinState.seen = true;
          else if (vis === 0 && pinState.seen) pinned = null;
        }
        goal = (current && current.section === section) || pinned === section ? vis : 0;
      }
      section.classList.toggle("hover-ring", hovered === section);
      const now = progressOf.get(section) || 0;
      const gap = goal - now;
      const next = reducedMotion.matches || Math.abs(gap) < 0.01 ? goal : now + gap * 0.2;
      if (next !== now) { moving = true; progressOf.set(section, next); apply(section, next); }
    }
    if (moving) schedule();
  }

  document.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return;
    pointer = { x: e.clientX, y: e.clientY };
    schedule();
  }, { passive: true });
  document.documentElement.addEventListener("mouseleave", () => { pointer = null; schedule(); });
  document.addEventListener("pointerdown", (e) => {
    if (e.clientX >= document.documentElement.clientWidth) return; // 스크롤바
    pin(tabs.find(({ section }) => section.contains(e.target))?.section || null); // 빈 곳을 누르면 해제
    schedule();
  });
  // 탭을 눌러 이동한 영역도 누른 영역처럼 확대를 유지 (영역이 짧아 기준선에 못 닿아도 확대됨)
  for (const { link, section } of tabs) link.addEventListener("click", () => { pin(section); schedule(); });

  window.addEventListener("scroll", () => { markActive(); schedule(); }, { passive: true });
  window.addEventListener("resize", () => { markActive(); schedule(); });
  // 내용이 그려진 뒤(영역이 나타난 뒤)에도 한 번 더 계산
  requestAnimationFrame(() => { markActive(); schedule(); });
  markActive();
  schedule();
})();
