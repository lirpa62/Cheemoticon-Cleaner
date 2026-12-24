// 이모티콘 창 정리 (격리 월드)
// 채팅 입력창의 이모티콘 창에서 '최근 사용한 이모티콘'을 정리한다.
// - 편집 모드: 하나씩·전체 지우기(15초 되돌리기, 하나씩 지운 것은 마지막 것부터 차례로), 크기·최대 개수 칸.
// - 최대 개수(3~100): 50 이하는 창을 열 때 저장값을 자르고, 50 초과는 recentMax.js(MAIN)가
//   치지직의 저장을 감싼다.
// - 이모티콘 크기(20~56px), 창 높이 자동 맞춤·직접 끌기(두 번 누르면 자동).
// - 못 쓰는 이모티콘 자동 정리: 치지직이 최근 칸에서 숨기지만 자리(50칸)는 차지하는 항목만 까닭을
//   가려 지운다. 쓸 수 없는 까닭을 모르는 것(피버타임 보상 등)은 지우지 않는다.
// - 팩 순서: 편집 중 위쪽 팩 줄을 여러 줄로 펼쳐 끌어 옮긴다. 지금 채널 팩은 맨 앞에 고정한다.
// - 단축키: E 창 열고 닫기 · Esc 닫기(빈 입력칸이면 입력칸에서 나가기) · J 입력칸(팝업 채팅에서만).
// 창은 `[role=alertdialog]._container_jao35_._emoticon_nu1j9_` 이고 열 때마다 새로 만든다. 구독권 관리
// 패널도 같은 공용 팝업(jao35)이라 `_emoticon_` 클래스와 #emoji_area 로 가린다.
// 저장값 `livechat-emoticon#<userStatus.idhash>` = [{emojiId,imageUrl}], 치지직은 그릴 때 팩 API 와
// emojiId·imageUrl 이 둘 다 맞는 것만 남긴다.
(() => {
  "use strict";
  if (window.__cheemoEmoticonWindow) return;
  window.__cheemoEmoticonWindow = true;

  const PAUSED_KEY = "isPaused";
  const AUTO_CLEAN_KEY = "cheemoAutoClean";
  const SHORTCUTS_KEY = "cheemoShortcuts";
  const MAX_KEY = "chzzkRecentMax";
  const SIZE_KEY = "chzzkEmojiSize";
  const HEIGHT_KEY = "chzzkEmoticonPopupHeight";
  const CHZZK_LIMIT = 50;
  const MAX_MIN = 3;
  const MAX_MAX = 100;
  const SIZE_DEFAULT = 32;
  const SIZE_MIN = 20;
  const SIZE_MAX = 56;
  const HEIGHT_MIN = 150;
  const HEIGHT_MAX = 1200;
  // 치지직이 이모티콘 창에 넣는 높이(실측). 자동 높이는 이보다 낮추지 않는다(팩 화면이 좁아진다).
  const CHZZK_WINDOW_HEIGHT = 298;
  // #emoji_area 안에서 최근 칸 아래에 남는 여백(실측 scrollHeight 234 − 무리 214).
  const AREA_BOTTOM_PAD = 20;
  const PACKS_TTL_MS = 5 * 60 * 1000;
  const CLEAN_TOAST_MS = 6000;
  const UNDO_MS = 15000;
  const DIALOG_SEL = '[role="alertdialog"][class*="_emoticon_"]';
  // 치즈 플래터가 이 요소가 있으면 자기 이모티콘 창 기능을 쉰다. 켜져 있는 동안 늘 있어야 한다(내용은 비어도 된다).
  const STYLE_ID = "cheemoticon-size-style";

  const REASON_LABEL = {
    ended: "구독 끝남",
    image: "그림 바뀜",
    name: "이름 바뀜",
    gone: "팩에서 빠짐",
  };

  // lucide-static 1.94.0 아이콘(stroke 2, 24×24).
  const ICONS = {
    broom: '<path d="M11 2v2"/><path d="M12 3h-2"/><path d="M13.5 10.5 22 2"/><path d="M14.734 13.841a2 2 0 0 0-.314-2.42L12.58 9.58a2 2 0 0 0-2.421-.314l-7.657 4.461A1 1 0 0 0 2.3 15.3l6.403 6.403a1 1 0 0 0 1.571-.204z"/><path d="M20 15v4"/><path d="M22 17h-4"/><path d="M4 4v4"/><path d="m5 18 2-2"/><path d="M6 6H2"/><path d="m7.699 10.7 5.602 5.601"/>',
    pencil: '<path d="M13 21h8"/><path d="m15 5 4 4"/><path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/>',
    trash: '<path d="M10 11v6"/><path d="M14 11v6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
    check: '<circle cx="12" cy="12" r="10"/><path d="m16 9-5.5 5.5L8 12"/>',
    rotate: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    sliders: '<path d="M10 5H3"/><path d="M12 19H3"/><path d="M14 3v4"/><path d="M16 17v4"/><path d="M21 12h-9"/><path d="M21 19h-5"/><path d="M21 5h-7"/><path d="M8 10v4"/><path d="M8 12H3"/>',
  };
  const PANEL_LABEL = "크기·최대 개수";
  const AUTO_CLEAN_TIP = "구독이 끝났거나 그림·이름이 바뀐 이모티콘을 창을 열 때 정리합니다";
  const GRIP_TIP = "끌어서 높이 조절 · 두 번 눌러 자동";
  // 팩 순서: 저장값은 팩 id(emojiPackId) 목록이고 모든 채널에 공통이다. 1.6 까지의 값은 앞에
  // 'emoji_pack_id_' 가 붙어 있어 읽을 때 뗀다.
  const ORDER_KEY = "emoticonOrder";
  const ORDER_MAX_IDS = 200;
  const PACK_BTN_PREFIX = "emoji_pack_id_";
  const PACK_HINT = "팩을 끌어 순서를 바꿉니다 · 지금 채널 팩은 맨 앞";
  // 채팅 입력줄의 이모티콘 창 단추(치지직 번들: aria-haspopup·aria-expanded 를 단 _input_button_).
  const EMO_BUTTON_SEL = '#aside-chatting [class*="_input_button_"][aria-haspopup="true"]';
  const KEY_HINT_E = "이모티콘 (E)";
  const KEY_HINT_J = " (J)";

  function normalizeRecentMax(value) {
    if (value == null || value === "") return CHZZK_LIMIT;
    const n = Math.round(Number(value));
    return Number.isFinite(n) ? Math.min(MAX_MAX, Math.max(MAX_MIN, n)) : CHZZK_LIMIT;
  }

  function normalizeEmoticonSize(value) {
    if (value == null || value === "") return SIZE_DEFAULT;
    const n = Math.round(Number(value) / 2) * 2;
    return Number.isFinite(n) ? Math.min(SIZE_MAX, Math.max(SIZE_MIN, n)) : SIZE_DEFAULT;
  }

  function normalizeWindowHeight(value) {
    if (value == null || value === "") return null;
    const n = Math.round(Number(value));
    return Number.isFinite(n) ? Math.min(HEIGHT_MAX, Math.max(HEIGHT_MIN, n)) : null;
  }

  // 치지직은 구독 이모티콘 주소를 정규화해 비교한다. 프로토콜·쿼리(?type=f60_60)를 뗀다.
  function normEmojiUrl(url) {
    return String(url || "").trim().replace(/^https?:/i, "").split("?")[0];
  }

  // 최근 칸에서 숨은 항목 하나가 왜 숨었는지 판정한다. 지울 까닭이면 ended·image·name·gone,
  // 남길 까닭이면 tier(윗 등급 전용)·cheat(치트키)·fever(피버타임 보상)·usable(쓸 수 있는데 숨음)·unknown(모름).
  // content = 이모티콘 팩 API 의 content.
  function classifyHiddenEmoticon(entry, content) {
    const id = String(entry?.emojiId || "");
    const url = normEmojiUrl(entry?.imageUrl);
    // 피버타임 보상은 구독과 따로 받는 것이라 늘 남긴다(1.6 은 이 팩을 보지 않아 모두 지웠다).
    if (/\/glive\/fevertime\//.test(url)) return "fever";
    const all = [];
    const add = (list, group, pack, tier) => {
      for (const e of Array.isArray(list) ? list : []) {
        const eid = String(e?.emojiId || "");
        if (!eid) continue;
        all.push({ id: eid, url: normEmojiUrl(e.imageUrl || e.emojiImageUrl), group, pack, tier });
      }
    };
    for (const pack of content?.emojiPacks || []) add(pack?.emojis, "basic", pack, 0);
    for (const pack of content?.cheatKeyEmojiPacks || []) add(pack?.emojis, "cheat", pack, 0);
    for (const pack of content?.fevertimeEmojiPacks || []) add(pack?.emojis, "fever", pack, 0);
    for (const pack of content?.subscriptionEmojiPacks || []) {
      const hasTiers = Array.isArray(pack?.tier1Emojis) || Array.isArray(pack?.tier2Emojis);
      if (hasTiers) {
        add(pack.tier1Emojis, "sub", pack, 1);
        add(pack.tier2Emojis, "sub", pack, 2);
      } else {
        add(pack?.emojis, "sub", pack, 1);
      }
    }
    const byId = all.filter((x) => x.id === id);
    if (byId.some((x) => x.group === "fever")) return "fever";
    const exact = byId.find((x) => x.url === url);
    if (exact) {
      if (exact.group === "cheat") return "cheat";
      if (exact.group === "sub") {
        if (exact.pack?.emojiPackLocked) return "ended";
        if (exact.tier === 2 && exact.pack?.emojiTier2Locked) return "tier";
      }
      return "usable";
    }
    // 그림은 그대로인데 이름(emojiId)이 바뀌었다.
    if (url && all.some((x) => x.url === url && x.id !== id)) return "name";
    if (byId.length) {
      const sub = byId.find((x) => x.group === "sub");
      if (sub?.pack?.emojiPackLocked) return "ended";
      if (byId.some((x) => x.group === "cheat")) return "cheat";
      return "image";
    }
    // 이름·그림 모두 팩에 없다. 구독 이모티콘이면 주소의 팩 id 로 팩을 찾는다.
    const packId = (url.match(/\/subscription\/emoji\/([0-9a-f]{32})\//i) || [])[1];
    if (packId) {
      const pack = (content?.subscriptionEmojiPacks || []).find(
        (p) => String(p?.emojiPackId || "").toLowerCase() === packId.toLowerCase(),
      );
      if (!pack || pack.emojiPackLocked) return "ended";
      return "gone";
    }
    // 기본 이모티콘 그림 주소인데 기본 팩에 없으면 빠진 것이다. 그 밖의 주소(치트키 등 우리가 받은
    // 팩 목록에 없을 수 있는 것)는 까닭을 모르므로 남긴다.
    if (/\/static\/nng\/glive\/icon\//.test(url)) return "gone";
    return "unknown";
  }

  function normalizePackOrder(value) {
    if (!Array.isArray(value)) return [];
    const out = [];
    for (const raw of value) {
      const id = typeof raw === "string" ? raw.trim().replace(/^emoji_pack_id_/, "") : "";
      if (!/^[\w-]{1,64}$/.test(id) || out.includes(id)) continue;
      out.push(id);
      if (out.length >= ORDER_MAX_IDS) break;
    }
    return out;
  }

  // 팩 줄의 보이는 차례를 정한다. ids = 치지직이 그린 차례의 팩 id(최근 칸처럼 id 가 없으면 "").
  // 돌려주는 값은 보이는 차례대로 놓은 원래 자리 번호 목록이다.
  // [id 없는 칸(최근)] + [지금 채널 팩] + [저장한 차례] + [나머지(치지직 차례)].
  function computePackOrder(ids, saved, pinnedId) {
    const out = [];
    ids.forEach((id, i) => {
      if (!id) out.push(i);
    });
    const pin = pinnedId ? ids.indexOf(pinnedId) : -1;
    if (pin >= 0) out.push(pin);
    const at = new Map(ids.map((id, i) => [id, i]));
    for (const id of saved || []) {
      const i = at.get(id);
      if (i != null && id && !out.includes(i)) out.push(i);
    }
    ids.forEach((_, i) => {
      if (!out.includes(i)) out.push(i);
    });
    return out;
  }

  // 끌어 옮긴 뒤 저장할 목록. moved = 지금 보이는 옮길 수 있는 팩의 새 차례(고정 팩 제외).
  // 고정 팩(지금 채널)은 예전 저장 자리를 지키고, 지금 창에 없는 팩의 저장값은 뒤에 남긴다.
  function mergePackOrder(moved, saved, pinnedId) {
    const out = moved.slice();
    const prev = saved || [];
    if (pinnedId && !out.includes(pinnedId)) {
      const k = prev.indexOf(pinnedId);
      if (k >= 0) out.splice(Math.min(k, out.length), 0, pinnedId);
    }
    for (const id of prev) if (!out.includes(id)) out.push(id);
    return normalizePackOrder(out);
  }

  // 되돌리기: 지우기 전 목록을 되살리되, 그사이 새로 쓴 이모티콘은 앞에 둔다.
  function mergeRestore(before, current, limit) {
    const beforeIds = new Set(before.map((e) => e?.emojiId));
    const added = current.filter((e) => !beforeIds.has(e?.emojiId));
    return added.concat(before).slice(0, limit);
  }

  // ── 상태 ────────────────────────────────────────────────────────────────
  let enabled = false;
  let autoClean = true;
  let shortcutsOn = true; // 단축키 E·Esc·J
  let packOrder = [];
  let recentMax = CHZZK_LIMIT;
  let emoSize = SIZE_DEFAULT;
  let manualHeight = null;
  let packsCache = null; // { hash, at, content }
  const cleanedDialogs = new WeakSet();
  const dialogObservers = new WeakMap();
  let parentObserver = null;
  let observedParent = null;

  function active() {
    return enabled;
  }

  function idHash() {
    try {
      const h = String(localStorage.getItem("userStatus.idhash") || "").trim();
      return /^[0-9a-f]{32}$/i.test(h) ? h : "";
    } catch {
      return "";
    }
  }

  function recentKey() {
    const h = idHash();
    return h ? `livechat-emoticon#${h}` : "";
  }

  function readRecent() {
    const key = recentKey();
    if (!key) return null;
    try {
      const v = JSON.parse(localStorage.getItem(key) || "[]");
      return Array.isArray(v) ? v : null;
    } catch {
      return null;
    }
  }

  function writeRecent(list) {
    const key = recentKey();
    if (!key) return false;
    try {
      localStorage.setItem(key, JSON.stringify(list));
      return true;
    } catch {
      return false;
    }
  }

  function postMaxToMain() {
    window.postMessage(
      { source: "cheemoticon-recent-max", max: active() ? recentMax : CHZZK_LIMIT },
      "*",
    );
  }

  window.addEventListener("message", (e) => {
    if (e.source === window && e.data?.source === "cheemoticon-recent-max-request") postMaxToMain();
  });

  // ── 설정 ────────────────────────────────────────────────────────────────
  const SETTING_KEYS = [PAUSED_KEY, AUTO_CLEAN_KEY, SHORTCUTS_KEY, MAX_KEY, SIZE_KEY, HEIGHT_KEY, ORDER_KEY];

  async function loadSettings() {
    let data = {};
    try {
      data = await chrome.storage.local.get(SETTING_KEYS);
    } catch {
      return;
    }
    enabled = data?.[PAUSED_KEY] !== true;
    autoClean = data?.[AUTO_CLEAN_KEY] !== false;
    shortcutsOn = data?.[SHORTCUTS_KEY] !== false;
    packOrder = normalizePackOrder(data?.[ORDER_KEY]);
    recentMax = normalizeRecentMax(data?.[MAX_KEY]);
    emoSize = normalizeEmoticonSize(data?.[SIZE_KEY]);
    manualHeight = normalizeWindowHeight(data?.[HEIGHT_KEY]);
    applyAll();
  }

  chrome.storage?.onChanged?.addListener((changes, area) => {
    if (area === "local" && SETTING_KEYS.some((key) => changes[key])) void loadSettings();
  });

  function saveManualHeight(value) {
    try {
      if (value == null) void chrome.storage.local.remove(HEIGHT_KEY);
      else void chrome.storage.local.set({ [HEIGHT_KEY]: value });
    } catch {}
  }

  // ── 크기 ────────────────────────────────────────────────────────────────
  function applySizeStyle() {
    let style = document.getElementById(STYLE_ID);
    if (!active()) {
      style?.remove();
      return;
    }
    if (!style) {
      style = document.createElement("style");
      style.id = STYLE_ID;
      (document.head || document.documentElement).appendChild(style);
    }
    if (emoSize === SIZE_DEFAULT) {
      if (style.textContent) style.textContent = "";
      return;
    }
    const cell = emoSize + 8;
    const root = "[data-cheemo-emo-tidy] #emoji_area";
    style.textContent = `
${root} ul[class*="_list_"] { grid-template-columns: repeat(auto-fill, ${cell}px) !important; }
${root} ul[class*="_list_"] > li, ${root} ul[class*="_list_"] > li > button { width: ${cell}px !important; height: ${cell}px !important; }
${root} ul[class*="_list_"] img { width: ${emoSize}px !important; height: ${emoSize}px !important; }`;
  }

  // ── 창 찾기 ─────────────────────────────────────────────────────────────
  function findDialogs() {
    return Array.from(document.querySelectorAll(DIALOG_SEL)).filter((d) =>
      d.querySelector("#emoji_area"),
    );
  }

  function applyAll() {
    postMaxToMain();
    applySizeStyle();
    for (const dialog of findDialogs()) {
      if (active()) enhance(dialog);
      else teardown(dialog);
    }
    updateKeyHints();
  }

  // 창은 열 때마다 새로 만든다. 처음 한 번은 클릭 뒤에 찾고, 찾은 뒤에는 부모의 자식 변화만 본다
  // (채팅 목록까지 보는 subtree 관찰은 하지 않는다).
  function scanSoon() {
    if (!enabled) return;
    for (const ms of [0, 60, 200, 600]) setTimeout(scan, ms);
  }

  function scan() {
    if (!active()) {
      for (const dialog of findDialogs()) teardown(dialog);
      postMaxToMain();
      return;
    }
    for (const dialog of findDialogs()) {
      watchParent(dialog.parentElement);
      enhance(dialog);
    }
  }

  function watchParent(parent) {
    if (!parent || parent === observedParent) return;
    parentObserver?.disconnect();
    observedParent = parent;
    parentObserver = new MutationObserver(() => scan());
    parentObserver.observe(parent, { childList: true });
  }

  document.addEventListener(
    "click",
    (e) => {
      const t = e.target instanceof Element ? e.target : null;
      if (!t) return;
      if (t.closest('[aria-haspopup="true"]') || t.closest(DIALOG_SEL)) scanSoon();
    },
    true,
  );

  // ── 창 꾸미기 ───────────────────────────────────────────────────────────
  function enhance(dialog) {
    if (!dialog.isConnected) return;
    if (dialog.dataset.cheemoEmoTidy !== "1") {
      dialog.dataset.cheemoEmoTidy = "1";
      addGrip(dialog);
      const mo = new MutationObserver(() => {
        if (dialog.isConnected && active()) refresh(dialog);
      });
      mo.observe(dialog, { childList: true, subtree: true });
      // 채팅창 너비를 바꾸면 한 줄 개수가 바뀌어 최근 칸 높이도 바뀐다. 너비가 바뀔 때만 다시 잰다
      // (높이 변화는 우리가 바꾼 것이라 다시 재면 같은 값이다).
      let lastWidth = 0;
      const ro = new ResizeObserver(() => {
        const w = Math.round(dialog.getBoundingClientRect().width);
        if (w === lastWidth) return;
        lastWidth = w;
        if (dialog.isConnected && active()) refresh(dialog);
      });
      ro.observe(dialog);
      dialogObservers.set(dialog, { disconnect: () => { mo.disconnect(); ro.disconnect(); } });
      // 최근 칸에 보일 게 하나도 없으면 치지직이 다른 탭을 먼저 보여 준다. 그때도 정리는 한다.
      setTimeout(() => {
        if (dialog.isConnected && active()) void runAutoClean(dialog, true);
      }, 1500);
    }
    trimToMax();
    refresh(dialog);
  }

  function teardown(dialog) {
    dialogObservers.get(dialog)?.disconnect();
    dialogObservers.delete(dialog);
    delete dialog.dataset.cheemoEmoTidy;
    delete dialog.dataset.cheemoEmoEditing;
    dialog.style.removeProperty("--cheemo-emo-h");
    dialog.removeAttribute("data-cheemo-emo-h");
    delete dialog.dataset.cheemoEmoPanel;
    dialog._cheemoEmoPendingMax = null;
    dialog.querySelectorAll(".cheemo-emo-grip, .cheemo-emo-tools, .cheemo-emo-count, .cheemo-emo-panel, .cheemo-emo-empty, .cheemo-emo-toast, .cheemo-emo-tooltip")
      .forEach((el) => el.remove());
    dialog.querySelectorAll("[data-cheemo-emo-hide], [data-cheemo-emo-drop]").forEach((el) => {
      el.removeAttribute("data-cheemo-emo-hide");
      el.removeAttribute("data-cheemo-emo-drop");
    });
    clearPackOrder(dialog);
  }

  let refreshing = false;
  function refresh(dialog) {
    if (refreshing) return;
    refreshing = true;
    try {
      // 편집 중 팩 줄이 여러 줄로 펼쳐지면 창 머리가 길어진다. 그래서 높이를 재기 전에 둔다.
      applyPackOrder(dialog);
      const group = dialog.querySelector("#recent_emoticon");
      if (group) {
        decorateRecent(dialog, group);
        void runAutoClean(dialog);
      }
      applyHeight(dialog, group);
      // 높이가 바뀌면 #emoji_area 스크롤바가 생기거나 없어져 제목 줄 너비가 달라진다. 그래서 높이 뒤에 맞춘다.
      const title = group?.querySelector(":scope > strong");
      const tools = title?.querySelector(":scope > .cheemo-emo-tools");
      if (tools) fitTools(title, tools);
    } finally {
      refreshing = false;
    }
  }

  // 제목 줄 너비가 바뀌면(채팅창 너비·스크롤바) 단추 줄 모양만 다시 맞춘다.
  const watchedTitles = new WeakSet();
  const titleObserver = new ResizeObserver((entries) => {
    for (const entry of entries) {
      const title = entry.target;
      const w = Math.round(entry.contentRect.width);
      if (title._cheemoEmoW === w) continue;
      title._cheemoEmoW = w;
      const tools = title.querySelector(":scope > .cheemo-emo-tools");
      if (tools && title.isConnected && active()) fitTools(title, tools);
      const panel = title.querySelector(":scope > .cheemo-emo-panel");
      if (panel && title.isConnected) fitPanel(panel);
    }
  });
  function watchTitle(title) {
    if (watchedTitles.has(title)) return;
    watchedTitles.add(title);
    titleObserver.observe(title);
  }

  function trimToMax() {
    const list = readRecent();
    if (list && list.length > recentMax) writeRecent(list.slice(0, recentMax));
  }

  function liEmojiId(li) {
    return String(li.id || "").replace(/^emoji_/, "");
  }

  function recentItems(group) {
    return Array.from(group.querySelectorAll('ul[class*="_list_"] > li'));
  }

  function decorateRecent(dialog, group) {
    const list = readRecent() || [];
    const stored = new Set(list.map((e) => e?.emojiId));
    const storeIndex = new Map(list.map((e, i) => [e?.emojiId, i]));
    const pending = dialog._cheemoEmoPendingMax;
    let shown = 0;
    for (const li of recentItems(group)) {
      // 저장값에서 지운 것은 이번에 열린 창에도 숨긴다(치지직 화면 상태는 다음에 열 때 맞는다).
      let hide = !stored.has(liEmojiId(li));
      if (!hide) {
        shown += 1;
        if (shown > recentMax) hide = true;
      }
      if (hide) li.setAttribute("data-cheemo-emo-hide", "");
      else li.removeAttribute("data-cheemo-emo-hide");
      // 최대 개수를 낮추는 중이면 적용했을 때 지워질 칸(저장 순서가 새 개수 밖)을 표시한다.
      const drop = !hide && pending != null && storeIndex.get(liEmojiId(li)) >= pending;
      if (drop) li.setAttribute("data-cheemo-emo-drop", "");
      else li.removeAttribute("data-cheemo-emo-drop");
    }
    const visible = Math.min(shown, recentMax);
    const title = group.querySelector("strong");
    if (title) {
      let count = title.querySelector(".cheemo-emo-count");
      if (!count) {
        count = document.createElement("span");
        count.className = "cheemo-emo-count";
        count.dataset.cheemoEmoTip = "최대 개수 바꾸기";
        count.dataset.cheemoEmoTipAlways = "1";
        count.setAttribute("role", "button");
        count.tabIndex = 0;
        // 숫자를 누르면 편집 모드로 들어가며 크기·최대 개수 칸을 연다.
        count.addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
          hideTip();
          dialog.dataset.cheemoEmoEditing = "1";
          setPanel(dialog, true);
        });
        title.appendChild(count);
      }
      const text = `${visible}/${recentMax}`;
      if (count.textContent !== text) count.textContent = text;
    }
    renderTools(dialog, group, title);
    if (title) {
      watchTitle(title);
      renderPanel(dialog, title, group);
    }
    let empty = group.querySelector(".cheemo-emo-empty");
    if (visible === 0) {
      if (!empty) {
        empty = document.createElement("div");
        empty.className = "cheemo-emo-empty";
        empty.textContent = "최근 사용한 이모티콘이 없어요";
        group.appendChild(empty);
      }
    } else {
      empty?.remove();
    }
  }

  // 단추 줄은 제목(strong) 안 끝에 둔다. 제목을 줄바꿈 가능한 flex 로 바꿔, 채팅창이 좁으면
  // 제목 글자와 겹치지 않고 아래 줄로 내려간다(무리 위에 절대 위치로 두면 제목에 가려지고 겹쳤다).
  function renderTools(dialog, group, title) {
    const host = title || group;
    const editing = dialog.dataset.cheemoEmoEditing === "1";
    const panelOpen = dialog.dataset.cheemoEmoPanel === "1";
    const sig = `${editing ? 1 : 0}${autoClean ? 1 : 0}${panelOpen ? 1 : 0}`;
    let tools = host.querySelector(":scope > .cheemo-emo-tools");
    if (tools?.dataset.sig === sig) return;
    if (!tools) {
      tools = document.createElement("span");
      tools.className = "cheemo-emo-tools";
      host.appendChild(tools);
    }
    tools.dataset.sig = sig;
    tools.textContent = "";
    // 단추마다 아이콘과 글자를 함께 넣고, 좁을 때 하나씩 아이콘으로 바꾼다(fitTools).
    const mk = (label, icon, cls, tip, onClick) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = `cheemo-emo-btn ${cls}`;
      b.setAttribute("aria-label", label);
      b.dataset.cheemoEmoTip = tip || label;
      if (tip) b.dataset.cheemoEmoTipAlways = "1";
      b.innerHTML =
        `<svg class="cheemo-emo-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[icon]}</svg>` +
        `<span class="cheemo-emo-label"></span>`;
      b.querySelector(".cheemo-emo-label").textContent = label;
      b.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        hideTip();
        onClick();
      });
      tools.appendChild(b);
    };
    // 자동 정리 칩: 편집 중에만 보이고, 눌러서 켜고 끈다.
    if (editing) mk(
      autoClean ? "자동 정리 중" : "자동 정리 꺼짐",
      "broom",
      `cheemo-emo-chip${autoClean ? " is-on" : ""}`,
      AUTO_CLEAN_TIP,
      () => toggleAutoClean(dialog),
    );
    if (editing) {
      // 크기·최대 개수 칸 열기: 늘 아이콘이다(fitTools 가 글자로 되돌리지 않는다).
      mk(PANEL_LABEL, "sliders", `is-icon is-fixed-icon${panelOpen ? " is-on" : ""}`, PANEL_LABEL,
        () => setPanel(dialog, !panelOpen));
      tools.lastChild.setAttribute("aria-expanded", String(panelOpen));
      mk("전체 삭제", "trash", "is-danger", "", () => clearAll(dialog));
      mk("완료", "check", "is-primary", "", () => setEditing(dialog, false));
    } else {
      mk("편집", "pencil", "", "", () => setEditing(dialog, true));
    }
  }

  // 한 줄에 글자로 다 들어가면 글자. 넘치면 자동 정리 칩 → 전체 삭제 → 완료(편집) 차례로 하나씩
  // 아이콘으로 바꾸고, 모두 아이콘이어도 넘치면 다시 글자로 아랫줄에 둔다.
  function fitTools(title, tools) {
    const count = title.querySelector(".cheemo-emo-count");
    const wrapped = () => {
      const a = (count || title).getBoundingClientRect();
      const b = tools.getBoundingClientRect();
      return b.top >= a.bottom - 2;
    };
    const btns = Array.from(tools.querySelectorAll(".cheemo-emo-btn:not(.is-fixed-icon)"));
    const order = [
      btns.find((b) => b.classList.contains("cheemo-emo-chip")),
      btns.find((b) => b.classList.contains("is-danger")),
      ...btns.filter((b) => !b.classList.contains("cheemo-emo-chip") && !b.classList.contains("is-danger")),
    ].filter(Boolean);
    const setText = () => {
      for (const b of btns) b.classList.remove("is-icon");
      tools.dataset.mode = "text";
    };
    setText();
    if (!wrapped()) return;
    for (let i = 0; i < order.length; i += 1) {
      order[i].classList.add("is-icon");
      tools.dataset.mode = i === order.length - 1 ? "icon" : "partial";
      if (!wrapped()) return;
    }
    setText();
    // 아랫줄에 글자로 내려도 제목 폭을 넘으면(아주 좁은 채팅창) 같은 차례로 아이콘으로 바꾼다.
    const overflow = () => tools.getBoundingClientRect().right > title.getBoundingClientRect().right + 1;
    for (const b of order) {
      if (!overflow()) return;
      b.classList.add("is-icon");
    }
  }

  // 칸의 이름 줄(이름 · 원래 값 · 치지직 기본값)이 한 줄에 안 들어가면 '원래 값'을 아이콘으로 바꾼다.
  function fitPanel(panel) {
    for (const row of panel.querySelectorAll(".cheemo-emo-plabel")) {
      const prev = row.querySelector(".cheemo-emo-prev");
      if (!prev) continue;
      prev.classList.remove("is-icon");
      if (prev.hidden) continue;
      const name = row.querySelector(".cheemo-emo-pname").getBoundingClientRect();
      const preset = row.querySelector(".cheemo-emo-preset").getBoundingClientRect();
      const wrapped = preset.top >= name.bottom - 2 || prev.getBoundingClientRect().top >= name.bottom - 2;
      if (wrapped || row.scrollWidth > row.clientWidth + 1) prev.classList.add("is-icon");
    }
  }

  function toggleAutoClean(dialog) {
    autoClean = !autoClean;
    saveSetting(AUTO_CLEAN_KEY, autoClean);
    refresh(dialog);
  }

  // ── 툴팁(title 대신 직접 그린다) ────────────────────────────────────────
  // 창 안에 붙여 치지직 테마(.theme_dark) 범위 안에 있게 한다. ⚠ fixed 로 두면 안 된다 — 치지직 본문
  // section 에 transform 이 걸려 있어 fixed 의 기준이 그 section 이 되고, 툴팁이 그만큼 아래로 밀려
  // 단추를 가렸다. 창(position: absolute) 기준 absolute 로 놓는다.
  let tipEl = null;
  let tipTarget = null;
  function showTip(target) {
    const text = target.dataset.cheemoEmoTip;
    const dialog = target.closest(DIALOG_SEL);
    if (!text || !dialog) return;
    // 단추의 글자 말풍선은 그 단추가 아이콘으로 보일 때만 띄운다.
    if (!target.dataset.cheemoEmoTipAlways && target.classList.contains("cheemo-emo-btn") &&
      !target.classList.contains("is-icon")) return;
    if (!tipEl) {
      tipEl = document.createElement("div");
      tipEl.className = "cheemo-emo-tooltip";
      tipEl.setAttribute("role", "tooltip");
    }
    if (tipEl.parentElement !== dialog) dialog.appendChild(tipEl);
    tipEl.textContent = text;
    tipEl.hidden = false;
    tipTarget = target;
    // ⚠ 직전 자리에 둔 채로 재면 안 된다. 너비가 내용에 맞춰 줄어드는(absolute) 상자라 놓인 자리의 오른쪽
    //   남은 폭에 따라 줄바꿈·높이가 달라져, 잰 값으로 옮긴 뒤 크기가 또 바뀌어 단추에서 어긋났다
    //   (다른 단추에 올렸다 오면 자리가 달라졌다). 창 왼쪽 위에서 제 너비로 재고, 그 너비를 고정한 뒤 옮긴다.
    tipEl.style.left = "0px";
    tipEl.style.top = "0px";
    tipEl.style.width = "";
    const t = tipEl.getBoundingClientRect();
    tipEl.style.width = `${Math.ceil(t.width)}px`;
    const r = target.getBoundingClientRect();
    const d = dialog.getBoundingClientRect();
    let left = r.left + r.width / 2 - t.width / 2;
    left = Math.max(d.left + 4, Math.min(d.right - t.width - 4, left));
    let top = r.top - t.height - 6;
    if (top < 8) top = r.bottom + 6;
    tipEl.style.left = `${Math.round(left - d.left - dialog.clientLeft)}px`;
    tipEl.style.top = `${Math.round(top - d.top - dialog.clientTop)}px`;
  }
  function hideTip() {
    if (tipEl) tipEl.hidden = true;
    tipTarget = null;
  }
  document.addEventListener("mouseover", (e) => {
    const t = e.target instanceof Element ? e.target.closest("[data-cheemo-emo-tip]") : null;
    if (t === tipTarget) return;
    if (!t) {
      if (tipTarget) hideTip();
      return;
    }
    if (t.closest("[data-cheemo-emo-dragging], [data-cheemo-emo-pack-dragging]")) return;
    showTip(t);
  }, true);

  function setEditing(dialog, on) {
    if (on) dialog.dataset.cheemoEmoEditing = "1";
    else {
      delete dialog.dataset.cheemoEmoEditing;
      delete dialog.dataset.cheemoEmoPanel;
      dialog._cheemoEmoPendingMax = null;
    }
    refresh(dialog);
  }

  // ── 크기·최대 개수 칸(편집 중 제목 아래에 펼친다) ────────────────────────
  // 크기는 움직이는 대로 바로 반영·저장한다. 최대 개수는 지금 보이는 것이 지워지지 않으면 바로
  // 저장하고, 지워지면 지워질 칸을 표시한 채 '적용'을 기다린다(닫으면 원래 값).
  function setPanel(dialog, open) {
    if (open) {
      dialog.dataset.cheemoEmoPanel = "1";
      dialog._cheemoEmoOrig = { size: emoSize, max: recentMax };
      const area = dialog.querySelector("#emoji_area");
      if (area) area.scrollTop = 0;
    } else {
      delete dialog.dataset.cheemoEmoPanel;
      dialog._cheemoEmoOrig = null;
    }
    dialog._cheemoEmoPendingMax = null;
    refresh(dialog);
  }

  function saveSetting(key, value) {
    try {
      void chrome.storage.local.set({ [key]: value });
    } catch {}
  }

  function renderPanel(dialog, title, group) {
    let panel = title.querySelector(":scope > .cheemo-emo-panel");
    if (dialog.dataset.cheemoEmoPanel !== "1" || dialog.dataset.cheemoEmoEditing !== "1") {
      panel?.remove();
      return;
    }
    if (!panel) {
      panel = document.createElement("span");
      panel.className = "cheemo-emo-panel";
      const prevBtn = (k) =>
        `<button type="button" class="cheemo-emo-prev" data-emo-prev="${k}" data-cheemo-emo-tip-always="1">` +
        `<svg class="cheemo-emo-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS.rotate}</svg>` +
        `<span class="cheemo-emo-label">원래 값</span></button>`;
      panel.innerHTML = `
        <span class="cheemo-emo-prow"><span class="cheemo-emo-plabel"><span class="cheemo-emo-pname">이모티콘 크기</span>${prevBtn("size")}
            <button type="button" class="cheemo-emo-preset" data-emo-reset="size">치지직 ${SIZE_DEFAULT}px</button></span>
          <span class="cheemo-emo-pctrl"><input type="range" min="${SIZE_MIN}" max="${SIZE_MAX}" step="2" data-emo-size aria-label="이모티콘 크기"><b data-emo-size-val></b></span></span>
        <span class="cheemo-emo-prow"><span class="cheemo-emo-plabel"><span class="cheemo-emo-pname">최근 이모티콘 최대 개수</span>${prevBtn("max")}
            <button type="button" class="cheemo-emo-preset" data-emo-reset="max">치지직 ${CHZZK_LIMIT}개</button></span>
          <span class="cheemo-emo-pctrl"><input type="range" min="${MAX_MIN}" max="${MAX_MAX}" step="1" data-emo-max aria-label="최근 이모티콘 최대 개수"><b data-emo-max-val></b></span>
          <span class="cheemo-emo-phelp" data-emo-help>치지직 한도(50개)보다 많이 남깁니다</span>
          <span class="cheemo-emo-pwarn" data-emo-warn><span data-emo-warn-text></span><button type="button" class="cheemo-emo-papply" data-emo-apply>적용</button></span></span>`;
      // 방향키 등이 치지직 단축키로 새지 않게 칸 안의 입력은 여기서 멈춘다.
      for (const type of ["keydown", "keyup", "click", "pointerdown"]) {
        panel.addEventListener(type, (e) => e.stopPropagation());
      }
      panel.querySelector("[data-emo-size]").addEventListener("input", (e) => setSizeLive(dialog, e.target.value));
      panel.querySelector("[data-emo-max]").addEventListener("input", (e) => setMaxDraft(dialog, e.target.value));
      panel.querySelector('[data-emo-reset="size"]').addEventListener("click", () => setSizeLive(dialog, SIZE_DEFAULT));
      panel.querySelector('[data-emo-reset="max"]').addEventListener("click", () => setMaxDraft(dialog, CHZZK_LIMIT));
      // '원래 값': 칸을 열 때 설정돼 있던 값(설정을 마친 값)으로 돌아간다.
      panel.querySelector('[data-emo-prev="size"]').addEventListener("click", () => {
        const orig = dialog._cheemoEmoOrig;
        if (orig) setSizeLive(dialog, orig.size);
      });
      panel.querySelector('[data-emo-prev="max"]').addEventListener("click", () => {
        const orig = dialog._cheemoEmoOrig;
        if (orig) setMaxDraft(dialog, orig.max);
      });
      panel.querySelector("[data-emo-apply]").addEventListener("click", () => applyPendingMax(dialog));
      title.appendChild(panel);
    }
    const sizeInput = panel.querySelector("[data-emo-size]");
    const maxInput = panel.querySelector("[data-emo-max]");
    const draft = dialog._cheemoEmoPendingMax ?? recentMax;
    if (document.activeElement !== sizeInput) sizeInput.value = String(emoSize);
    if (document.activeElement !== maxInput) maxInput.value = String(draft);
    // ⚠ 글자는 달라졌을 때만 넣는다. 같은 값이라도 넣으면 창 감시(MutationObserver)가 다시 깨어
    //   refresh → renderPanel 이 끝없이 돈다.
    const setText = (sel, text) => {
      const el = panel.querySelector(sel);
      if (el.textContent !== text) el.textContent = text;
    };
    setText("[data-emo-size-val]", `${emoSize}px`);
    setText("[data-emo-max-val]", `${draft}개`);
    // 칸을 연 뒤 값을 바꿨을 때만 '원래 값'을 보인다.
    const orig = dialog._cheemoEmoOrig;
    const showPrev = (k, prev, cur, unit) => {
      const b = panel.querySelector(`[data-emo-prev="${k}"]`);
      const on = prev != null && prev !== cur;
      b.hidden = !on;
      const tip = on ? `원래 값 ${prev}${unit}로` : "";
      if (b.dataset.cheemoEmoTip !== tip) b.dataset.cheemoEmoTip = tip;
      b.setAttribute("aria-label", tip || "원래 값");
    };
    showPrev("size", orig?.size, emoSize, "px");
    showPrev("max", orig?.max, draft, "개");
    fitPanel(panel);
    panel.querySelector("[data-emo-help]").hidden = draft <= CHZZK_LIMIT;
    const drops = group.querySelectorAll("li[data-cheemo-emo-drop]").length;
    const warn = panel.querySelector("[data-emo-warn]");
    warn.hidden = !drops;
    if (drops) {
      const visible = recentItems(group).filter((li) => !li.hasAttribute("data-cheemo-emo-hide")).length;
      const warnText = panel.querySelector("[data-emo-warn-text]");
      const html = `지금 ${visible}개 중 <b>${drops}개</b>가 지워집니다`;
      if (warnText.innerHTML !== html) warnText.innerHTML = html;
    }
  }

  let sizeSaveTimer = 0;
  function setSizeLive(dialog, value) {
    emoSize = normalizeEmoticonSize(value);
    applySizeStyle();
    refresh(dialog);
    clearTimeout(sizeSaveTimer);
    sizeSaveTimer = setTimeout(() => saveSetting(SIZE_KEY, emoSize), 250);
  }

  function setMaxDraft(dialog, value) {
    const v = normalizeRecentMax(value);
    const list = readRecent() || [];
    const group = dialog.querySelector("#recent_emoticon");
    const visibleIds = new Set(group ? recentItems(group)
      .filter((li) => !li.hasAttribute("data-cheemo-emo-hide")).map(liEmojiId) : []);
    // 새 개수 밖으로 밀려나는 것 중 지금 보이는 것이 있는지(숨은 못 쓰는 이모티콘만 밀리면 바로 저장).
    const dropsVisible = list.slice(v).some((e) => visibleIds.has(e?.emojiId));
    if (dropsVisible) {
      dialog._cheemoEmoPendingMax = v;
    } else {
      dialog._cheemoEmoPendingMax = null;
      commitMax(v);
    }
    refresh(dialog);
  }

  function commitMax(v) {
    recentMax = v;
    saveSetting(MAX_KEY, v);
    postMaxToMain();
    trimToMax();
  }

  function applyPendingMax(dialog) {
    const v = dialog._cheemoEmoPendingMax;
    if (v == null) return;
    const before = readRecent() || [];
    const prevMax = recentMax;
    dialog._cheemoEmoPendingMax = null;
    commitMax(v);
    const removed = before.length - (readRecent() || []).length;
    refresh(dialog);
    showToast(dialog, {
      html: `최대 개수를 <b>${v}개</b>로 줄여 <b>${removed}개</b>를 지웠어요`,
      undo: () => {
        recentMax = prevMax;
        saveSetting(MAX_KEY, prevMax);
        postMaxToMain();
        const cur = readRecent() || [];
        writeRecent(mergeRestore(before, cur, Math.max(prevMax, before.length)));
        if (dialog.isConnected) refresh(dialog);
      },
      ms: UNDO_MS,
      countdown: true,
    });
  }

  // 편집 중에는 이모티콘을 눌러도 채팅에 넣지 않고 최근 목록에서 지운다. 치지직은 루트 컨테이너에서
  // 클릭을 받으므로 document 캡처 단계에서 막으면 닿지 않는다.
  document.addEventListener(
    "click",
    (e) => {
      const t = e.target instanceof Element ? e.target : null;
      const li = t?.closest('#recent_emoticon ul[class*="_list_"] > li');
      if (!li) return;
      const dialog = li.closest(DIALOG_SEL);
      if (!dialog || dialog.dataset.cheemoEmoEditing !== "1" || !active()) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const id = liEmojiId(li);
      const list = readRecent();
      if (!list) return;
      const index = list.findIndex((x) => x?.emojiId === id);
      if (index < 0) return;
      const [entry] = list.splice(index, 1);
      writeRecent(list);
      refresh(dialog);
      deletedStack.push({ entry, index });
      showDeleteUndo(dialog);
    },
    true,
  );

  // 하나씩 지운 것은 지운 차례대로 쌓아, 마지막에 지운 것부터 하나씩 원래 자리에 되돌린다.
  // 알림 줄이 사라지면(15초·다른 알림·창 닫힘) 쌓인 것도 버린다.
  const deletedStack = [];
  function restoreDeleted({ entry, index }) {
    const cur = readRecent() || [];
    if (cur.some((e) => e?.emojiId === entry.emojiId)) return;
    cur.splice(Math.min(index, cur.length), 0, entry);
    writeRecent(cur);
  }

  function showDeleteUndo(dialog) {
    const top = deletedStack.at(-1);
    if (!top) return;
    const n = deletedStack.length;
    showToast(dialog, {
      html: `<img class="cheemo-emo-toast-img" alt="">이모티콘을 지웠어요${n > 1 ? ` <small>되돌릴 수 있는 것 ${n}개 · 마지막에 지운 것부터</small>` : ""}`,
      img: top.entry.imageUrl,
      undo: () => {
        const item = deletedStack.pop();
        if (item) restoreDeleted(item);
        if (dialog.isConnected) refresh(dialog);
        if (deletedStack.length && dialog.isConnected) showDeleteUndo(dialog);
      },
      onClose: () => {
        deletedStack.length = 0;
      },
      keepStack: true,
      ms: UNDO_MS,
      countdown: true,
    });
  }

  function clearAll(dialog) {
    const before = readRecent();
    if (!before || !before.length) return;
    writeRecent([]);
    refresh(dialog);
    showToast(dialog, {
      html: `최근 이모티콘 <b>${before.length}개</b>를 지웠어요`,
      undo: () => {
        const cur = readRecent() || [];
        writeRecent(mergeRestore(before, cur, Math.max(recentMax, CHZZK_LIMIT)));
        if (dialog.isConnected) refresh(dialog);
      },
      ms: UNDO_MS,
      countdown: true,
    });
  }

  // ── 자동 정리 ───────────────────────────────────────────────────────────
  async function loadPacks() {
    const hash = idHash();
    if (!hash) return null;
    if (packsCache && packsCache.hash === hash && Date.now() - packsCache.at < PACKS_TTL_MS) {
      return packsCache.content;
    }
    try {
      const res = await fetch(`https://api.chzzk.naver.com/service/v1/channels/${hash}/emoji-packs`, {
        credentials: "include",
        headers: { accept: "application/json" },
      });
      if (!res.ok) return null;
      const content = (await res.json())?.content;
      if (!content || !Array.isArray(content.emojiPacks)) return null;
      packsCache = { hash, at: Date.now(), content };
      return content;
    } catch {
      return null;
    }
  }

  // late=true 는 창을 열고 1.5초 뒤의 호출이다. 그때까지 최근 칸이 없으면 보일 게 하나도 없다고 본다.
  async function runAutoClean(dialog, late = false) {
    if (!autoClean || cleanedDialogs.has(dialog)) return;
    const list = readRecent();
    if (!list || !list.length) return;
    const group = dialog.querySelector("#recent_emoticon");
    if (!group && !late) return;
    cleanedDialogs.add(dialog);
    const rendered = new Set(group ? recentItems(group).map(liEmojiId) : []);
    const hidden = list.filter((e) => !rendered.has(e?.emojiId));
    if (!hidden.length) return;
    const content = await loadPacks();
    if (!content) return;
    const drop = new Map();
    for (const entry of hidden) {
      const reason = classifyHiddenEmoticon(entry, content);
      if (REASON_LABEL[reason]) drop.set(entry.emojiId, reason);
    }
    if (!drop.size) return;
    const before = readRecent();
    if (!before) return;
    const next = before.filter((e) => !drop.has(e?.emojiId));
    if (next.length === before.length) return;
    writeRecent(next);
    const counts = {};
    for (const reason of drop.values()) counts[reason] = (counts[reason] || 0) + 1;
    const detail = Object.keys(REASON_LABEL)
      .filter((k) => counts[k])
      .map((k) => `${REASON_LABEL[k]} ${counts[k]}`)
      .join(" · ");
    if (dialog.isConnected) {
      showToast(dialog, {
        html: `못 쓰게 된 이모티콘 <b>${before.length - next.length}개</b>를 정리했어요<small>${detail}</small>`,
        undo: () => {
          const cur = readRecent() || [];
          writeRecent(mergeRestore(before, cur, Math.max(recentMax, CHZZK_LIMIT)));
        },
        ms: CLEAN_TOAST_MS,
      });
    }
  }

  // ── 알림 줄 ─────────────────────────────────────────────────────────────
  // onClose 는 알림이 사라질 때(시간·다른 알림·되돌리기 끝·창 닫힘) 한 번 부른다. keepStack 이면
  // 다음 알림이 같은 쌓인 되돌리기를 이어 보여 주므로, 바꿔 그릴 때는 onClose 를 부르지 않는다.
  function showToast(dialog, { html, img, undo, ms, countdown, onClose, keepStack }) {
    const prev = dialog.querySelector(".cheemo-emo-toast");
    if (prev) prev._cheemoClose?.(keepStack && prev._cheemoKeepStack);
    const toast = document.createElement("div");
    toast.className = "cheemo-emo-toast";
    toast._cheemoKeepStack = Boolean(keepStack);
    const text = document.createElement("span");
    text.innerHTML = html;
    const image = text.querySelector(".cheemo-emo-toast-img");
    if (image) {
      if (img) image.src = img;
      else image.remove();
    }
    toast.appendChild(text);
    let left = Math.round(ms / 1000);
    let timer = 0;
    let closed = false;
    const close = (handover = false) => {
      if (closed) return;
      closed = true;
      clearInterval(timer);
      toast.remove();
      if (!handover) onClose?.();
    };
    toast._cheemoClose = close;
    if (undo) {
      // 되돌리기: 글자(좁으면 rotate-ccw 아이콘, CSS 컨테이너 쿼리) + 남은 초.
      const b = document.createElement("button");
      b.type = "button";
      b.className = "cheemo-emo-undo";
      b.setAttribute("aria-label", "되돌리기");
      b.innerHTML =
        `<svg class="cheemo-emo-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS.rotate}</svg>` +
        `<span class="cheemo-emo-label">되돌리기</span><span class="cheemo-emo-sec"></span>`;
      const sec = b.querySelector(".cheemo-emo-sec");
      const label = () => {
        const t = countdown ? ` (${left})` : "";
        if (sec.textContent !== t) sec.textContent = t;
      };
      label();
      b.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        // 쌓인 되돌리기는 undo 가 다음 것을 다시 그리므로 넘겨준다(onClose 로 비우지 않게).
        close(Boolean(keepStack));
        undo();
        if (keepStack && !dialog.querySelector(".cheemo-emo-toast")) onClose?.();
      });
      toast.appendChild(b);
      timer = setInterval(() => {
        left -= 1;
        if (left <= 0 || !toast.isConnected) close();
        else label();
      }, 1000);
    } else {
      timer = setTimeout(close, ms);
    }
    const x = document.createElement("button");
    x.type = "button";
    x.className = "cheemo-emo-toast-x";
    x.setAttribute("aria-label", "닫기");
    x.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS.x}</svg>`;
    x.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      close();
    });
    toast.appendChild(x);
    dialog.appendChild(toast);
  }

  // ── 높이 ────────────────────────────────────────────────────────────────
  function setDialogHeight(dialog, px) {
    if (px == null) {
      dialog.style.removeProperty("--cheemo-emo-h");
      dialog.removeAttribute("data-cheemo-emo-h");
      return;
    }
    const v = `${Math.round(px)}px`;
    if (dialog.style.getPropertyValue("--cheemo-emo-h") !== v) dialog.style.setProperty("--cheemo-emo-h", v);
    if (!dialog.hasAttribute("data-cheemo-emo-h")) dialog.setAttribute("data-cheemo-emo-h", "");
  }

  // 크기·최대 개수 칸이 열려 있으면 칸 아래 끝까지 한 번에 보이는 높이(창 위 머리·카테고리 줄 포함).
  function panelNeed(dialog, group) {
    const panel = group?.querySelector(".cheemo-emo-panel");
    const area = dialog.querySelector("#emoji_area");
    if (!panel || !area) return 0;
    const a = area.getBoundingClientRect();
    const overhead = dialog.getBoundingClientRect().height - a.height;
    return Math.ceil(overhead + panel.getBoundingClientRect().bottom - a.top + area.scrollTop + 12);
  }

  function applyHeight(dialog, group) {
    if (dialog.dataset.cheemoEmoDragging === "1") return;
    // 칸이 열려 있는 동안만 직접 정한 높이(또는 치지직 높이)보다 키운다. 닫으면 원래 높이로 돌아간다.
    const need = panelNeed(dialog, group);
    if (manualHeight != null) {
      setDialogHeight(dialog, Math.max(manualHeight, need));
      return;
    }
    // 최근 칸이 보일 때만 다시 잰다. 팩 화면에서는 그 높이를 그대로 둔다(창이 들썩이지 않게).
    const area = dialog.querySelector("#emoji_area");
    if (!group || !area) return;
    const overhead = dialog.getBoundingClientRect().height - area.getBoundingClientRect().height;
    const want = Math.max(
      CHZZK_WINDOW_HEIGHT,
      need,
      Math.ceil(overhead + group.getBoundingClientRect().height + AREA_BOTTOM_PAD),
    );
    setDialogHeight(dialog, want);
  }

  function addGrip(dialog) {
    if (dialog.querySelector(":scope > .cheemo-emo-grip")) return;
    const grip = document.createElement("div");
    grip.className = "cheemo-emo-grip";
    grip.dataset.cheemoEmoTip = GRIP_TIP;
    grip.dataset.cheemoEmoTipAlways = "1";
    grip.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      const startY = e.clientY;
      const startH = dialog.getBoundingClientRect().height;
      const maxH = parseFloat(getComputedStyle(dialog).maxHeight) || HEIGHT_MAX;
      let last = startH;
      dialog.dataset.cheemoEmoDragging = "1";
      hideTip();
      grip.setPointerCapture?.(e.pointerId);
      const move = (ev) => {
        last = Math.min(maxH, Math.max(HEIGHT_MIN, startH + (startY - ev.clientY)));
        setDialogHeight(dialog, last);
      };
      const up = () => {
        grip.removeEventListener("pointermove", move);
        grip.removeEventListener("pointerup", up);
        grip.removeEventListener("pointercancel", up);
        delete dialog.dataset.cheemoEmoDragging;
        if (Math.abs(last - startH) >= 2) {
          manualHeight = normalizeWindowHeight(last);
          saveManualHeight(manualHeight);
          refresh(dialog);
        }
      };
      grip.addEventListener("pointermove", move);
      grip.addEventListener("pointerup", up);
      grip.addEventListener("pointercancel", up);
    });
    grip.addEventListener("dblclick", (e) => {
      e.preventDefault();
      e.stopPropagation();
      manualHeight = null;
      saveManualHeight(null);
      refresh(dialog);
    });
    dialog.appendChild(grip);
  }

  // ── 팩 순서 ─────────────────────────────────────────────────────────────
  // 치지직은 팩 줄을 egjs Flicking 으로 넘긴다(번들 실측 2026-12-20). Flicking 은 칸 위치를 DOM 자리가
  // 아니라 내부 순번대로 앞 칸 끝에 이어 붙여 계산하고(Panel.updatePosition), 팩을 누르면
  // moveTo(내부 순번)으로 줄을 넘긴다. 그래서 DOM 을 옮겨 순서를 바꾸면, 뒤에 있던 팩을 앞으로 옮긴 뒤
  // 누를 때 줄이 그 팩의 원래 자리(맨 뒤)로 넘어갔다(1.6 까지 있던 문제). 치지직의 다른 경로는
  // DOM 자식 순번으로 getPanel 을 부르므로 DOM 을 옮기면 엉뚱한 팩을 고를 수도 있다.
  // → DOM 은 그대로 두고 보이는 차례만 CSS order 로 바꾼다. 바꾼 동안에는 줄 넘김(transform)을 우리가
  //   맡는다(화살표·끌기·고른 팩 보이기). 치지직 차례와 같으면 손대지 않는다.
  function currentChannelId() {
    const m = location.pathname.match(/(?:^|\/)([0-9a-f]{32})(?:\/|$)/i);
    return m ? m[1].toLowerCase() : "";
  }

  function packCamera(dialog) {
    const camera = dialog.querySelector(".flicking-camera");
    return camera?.parentElement?.classList.contains("flicking-viewport") ? camera : null;
  }

  function itemPackId(item) {
    const b = item.querySelector(`button[id^="${PACK_BTN_PREFIX}"]`);
    return b ? b.id.slice(PACK_BTN_PREFIX.length) : "";
  }

  function pinnedPackId(ids) {
    const cur = currentChannelId();
    return (cur && ids.find((id) => id.toLowerCase() === cur)) || "";
  }

  function toggleAttr(el, name, on) {
    if (on) {
      if (!el.hasAttribute(name)) el.setAttribute(name, "");
    } else if (el.hasAttribute(name)) {
      el.removeAttribute(name);
    }
  }

  function applyPackOrder(dialog) {
    const camera = packCamera(dialog);
    if (!camera) return;
    const viewport = camera.parentElement;
    const menu = viewport.parentElement;
    const items = Array.from(camera.children);
    const ids = items.map(itemPackId);
    const pinnedId = pinnedPackId(ids);
    const editing = dialog.dataset.cheemoEmoEditing === "1";
    const order = computePackOrder(ids, packOrder, pinnedId);
    const rank = order.some((n, pos) => n !== pos) ? new Map(order.map((n, pos) => [n, pos])) : null;
    items.forEach((item, i) => {
      const want = rank ? String(rank.get(i)) : "";
      if (item.style.order !== want) item.style.order = want;
      const id = ids[i];
      toggleAttr(item, "data-cheemo-emo-pinned", editing && Boolean(pinnedId) && id === pinnedId);
      toggleAttr(item, "data-cheemo-emo-movable", editing && Boolean(id) && id !== pinnedId);
      // 편집 중에는 팩 이름 말풍선(아이콘만으로는 비슷한 팩을 헷갈린다).
      const name = editing && id ? (item.querySelector(".blind")?.textContent || "").trim() : "";
      const tip = name ? (id === pinnedId ? `${name} · 지금 채널(맨 앞 고정)` : name) : "";
      if (tip) {
        if (item.dataset.cheemoEmoTip !== tip) item.dataset.cheemoEmoTip = tip;
        if (!item.dataset.cheemoEmoTipAlways) item.dataset.cheemoEmoTipAlways = "1";
      } else if (item.dataset.cheemoEmoTip != null) {
        delete item.dataset.cheemoEmoTip;
        delete item.dataset.cheemoEmoTipAlways;
      }
    });
    toggleAttr(menu, "data-cheemo-emo-menu", true);
    toggleAttr(dialog, "data-cheemo-emo-packedit", editing);
    // 편집 중에는 여러 줄로 펼치므로(넘김 없음) 맡지 않는다.
    if (rank && !editing) {
      const fresh = !viewport.hasAttribute("data-cheemo-emo-order");
      if (fresh) {
        viewport.setAttribute("data-cheemo-emo-order", "");
        viewport._cheemoEmoX = 0;
      }
      watchPackSelection(camera);
      setPackScroll(viewport, viewport._cheemoEmoX || 0);
      if (fresh) showSelectedPack(viewport);
    } else {
      releasePackScroll(viewport);
    }
    renderPackHint(dialog, menu, editing);
  }

  function clearPackOrder(dialog) {
    cancelPackDrag();
    const camera = packCamera(dialog);
    if (camera) {
      for (const item of camera.children) {
        if (item.style.order) item.style.order = "";
        item.removeAttribute("data-cheemo-emo-pinned");
        item.removeAttribute("data-cheemo-emo-movable");
        delete item.dataset.cheemoEmoTip;
        delete item.dataset.cheemoEmoTipAlways;
      }
      releasePackScroll(camera.parentElement);
      camera.parentElement.parentElement?.removeAttribute("data-cheemo-emo-menu");
    }
    dialog.removeAttribute("data-cheemo-emo-packedit");
    dialog.querySelectorAll(".cheemo-emo-packhint").forEach((el) => el.remove());
  }

  // 줄 넘김 위치(x = 왼쪽으로 민 px)를 정한다. 카메라 transform 은 CSS(!important)가 이 값으로 덮는다.
  function setPackScroll(viewport, x) {
    const camera = viewport.querySelector(":scope > .flicking-camera");
    if (!camera) return;
    const max = Math.max(0, camera.scrollWidth - camera.clientWidth);
    const v = Math.round(Math.min(max, Math.max(0, x)));
    viewport._cheemoEmoX = v;
    const css = `${-v}px`;
    if (viewport.style.getPropertyValue("--cheemo-emo-x") !== css) viewport.style.setProperty("--cheemo-emo-x", css);
    toggleAttr(viewport, "data-cheemo-emo-at-start", v <= 0);
    toggleAttr(viewport, "data-cheemo-emo-at-end", v >= max - 1);
  }

  function releasePackScroll(viewport) {
    if (!viewport?.hasAttribute("data-cheemo-emo-order")) return;
    for (const name of ["data-cheemo-emo-order", "data-cheemo-emo-at-start", "data-cheemo-emo-at-end", "data-cheemo-emo-panning"]) {
      viewport.removeAttribute(name);
    }
    viewport.style.removeProperty("--cheemo-emo-x");
    viewport._cheemoEmoX = 0;
  }

  // 고른 팩(aria-current)이 가려져 있으면 다 보이게 민다.
  function showSelectedPack(viewport) {
    const camera = viewport.querySelector(":scope > .flicking-camera");
    const btn = camera?.querySelector('button[aria-current="true"]');
    const item = btn ? Array.from(camera.children).find((c) => c.contains(btn)) : null;
    if (!item) return;
    const x = viewport._cheemoEmoX || 0;
    const w = camera.clientWidth;
    const left = item.offsetLeft;
    const right = left + item.offsetWidth;
    if (left < x) setPackScroll(viewport, left);
    else if (right > x + w) setPackScroll(viewport, right - w);
  }

  const watchedCameras = new WeakSet();
  function watchPackSelection(camera) {
    if (watchedCameras.has(camera)) return;
    watchedCameras.add(camera);
    new MutationObserver(() => {
      const viewport = camera.parentElement;
      if (viewport?.hasAttribute("data-cheemo-emo-order")) showSelectedPack(viewport);
    }).observe(camera, { attributes: true, subtree: true, attributeFilter: ["aria-current"] });
  }

  // 순서를 바꾼 동안의 화살표: Flicking 화살표(내부 위치 기준)에 닿기 전에 받아 한 화면씩 민다.
  document.addEventListener(
    "click",
    (e) => {
      const t = e.target instanceof Element ? e.target : null;
      const arrow = t?.closest(".flicking-arrow-prev, .flicking-arrow-next");
      const viewport = arrow?.closest(".flicking-viewport[data-cheemo-emo-order]");
      if (!viewport || !active()) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const camera = viewport.querySelector(":scope > .flicking-camera");
      const dir = arrow.classList.contains("flicking-arrow-prev") ? -1 : 1;
      setPackScroll(viewport, (viewport._cheemoEmoX || 0) + dir * (camera?.clientWidth || 0));
    },
    true,
  );

  // 순서를 바꾼 동안의 끌어 넘기기. 치지직의 누름 처리(팩 고르기)는 그대로 둔다.
  document.addEventListener(
    "pointerdown",
    (e) => {
      if (e.button !== 0 || !active()) return;
      const t = e.target instanceof Element ? e.target : null;
      const viewport = t?.closest(".flicking-viewport[data-cheemo-emo-order]");
      if (!viewport || t.closest(".flicking-arrow-prev, .flicking-arrow-next")) return;
      const startX = e.clientX;
      const startScroll = viewport._cheemoEmoX || 0;
      let moved = false;
      const move = (ev) => {
        if (ev.pointerId !== e.pointerId) return;
        const dx = ev.clientX - startX;
        if (!moved && Math.abs(dx) < 4) return;
        moved = true;
        toggleAttr(viewport, "data-cheemo-emo-panning", true);
        setPackScroll(viewport, startScroll - dx);
      };
      const up = (ev) => {
        if (ev.pointerId !== e.pointerId) return;
        window.removeEventListener("pointermove", move, true);
        window.removeEventListener("pointerup", up, true);
        window.removeEventListener("pointercancel", up, true);
        viewport.removeAttribute("data-cheemo-emo-panning");
      };
      window.addEventListener("pointermove", move, true);
      window.addEventListener("pointerup", up, true);
      window.addEventListener("pointercancel", up, true);
    },
    true,
  );

  // 편집 중 팩 줄: 치지직의 팩 고르기(Flicking 누름)와 줄 끌기에 닿지 않게 하고, 끌어 옮기기만 받는다.
  function packEditHit(e) {
    const t = e.target instanceof Element ? e.target : null;
    const dialog = t?.closest(DIALOG_SEL);
    if (!dialog?.hasAttribute("data-cheemo-emo-packedit") || !active()) return null;
    const camera = packCamera(dialog);
    if (!camera || !camera.parentElement.contains(t)) return null;
    return { dialog, camera, t };
  }

  for (const type of ["mousedown", "touchstart"]) {
    document.addEventListener(
      type,
      (e) => {
        if (packEditHit(e)) e.stopPropagation();
      },
      { capture: true, passive: true },
    );
  }

  document.addEventListener(
    "pointerdown",
    (e) => {
      const hit = packEditHit(e);
      if (!hit) return;
      e.stopPropagation();
      if (e.button !== 0) return;
      e.preventDefault();
      const item = Array.from(hit.camera.children).find((c) => c.contains(hit.t));
      if (item?.hasAttribute("data-cheemo-emo-movable")) startPackDrag(hit.dialog, hit.camera, item, e);
    },
    true,
  );

  document.addEventListener(
    "click",
    (e) => {
      if (!packEditHit(e)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
    },
    true,
  );

  let packDrag = null;

  function startPackDrag(dialog, camera, item, e) {
    cancelPackDrag();
    const r = item.getBoundingClientRect();
    packDrag = {
      dialog,
      camera,
      item,
      pointerId: e.pointerId,
      x0: e.clientX,
      y0: e.clientY,
      offX: e.clientX - r.left,
      offY: e.clientY - r.top,
      on: false,
      index: -1,
      cands: [],
      ghost: null,
      slot: null,
    };
    window.addEventListener("pointermove", onPackDragMove, true);
    window.addEventListener("pointerup", onPackDragUp, true);
    window.addEventListener("pointercancel", cancelPackDrag, true);
  }

  // 놓을 수 있는 자리 후보(끄는 팩·고정 팩·최근 칸 제외)를 보이는 차례(줄 → 왼쪽부터)로.
  function packCandidates(camera, src) {
    return Array.from(camera.children)
      .filter((c) => c !== src && c.hasAttribute("data-cheemo-emo-movable"))
      .map((el) => ({ el, id: itemPackId(el), r: el.getBoundingClientRect() }))
      .sort((a, b) => (Math.abs(a.r.top - b.r.top) > 4 ? a.r.top - b.r.top : a.r.left - b.r.left));
  }

  // 포인터 자리 → 후보 몇 번째 앞에 놓을지. 위 줄이면 그 줄 끝, 같은 줄이면 칸 가운데를 기준으로.
  function packDropIndex(cands, x, y) {
    for (let i = 0; i < cands.length; i += 1) {
      const r = cands[i].r;
      if (y < r.top) return i;
      if (y <= r.bottom && x < r.left + r.width / 2) return i;
    }
    return cands.length;
  }

  function placeInDialog(el, dialog, left, top) {
    const d = dialog.getBoundingClientRect();
    el.style.left = `${Math.round(left - d.left - dialog.clientLeft)}px`;
    el.style.top = `${Math.round(top - d.top - dialog.clientTop)}px`;
  }

  function onPackDragMove(ev) {
    const d = packDrag;
    if (!d || ev.pointerId !== d.pointerId) return;
    if (!d.on) {
      if (Math.hypot(ev.clientX - d.x0, ev.clientY - d.y0) < 4) return;
      d.on = true;
      d.cands = packCandidates(d.camera, d.item);
      hideTip();
      d.dialog.setAttribute("data-cheemo-emo-pack-dragging", "");
      d.item.setAttribute("data-cheemo-emo-pack-src", "");
      d.ghost = document.createElement("div");
      d.ghost.className = "cheemo-emo-pack-ghost";
      const img = d.item.querySelector("img");
      if (img) d.ghost.appendChild(img.cloneNode(false));
      d.slot = document.createElement("div");
      d.slot.className = "cheemo-emo-pack-slot";
      d.dialog.append(d.ghost, d.slot);
    }
    ev.preventDefault();
    placeInDialog(d.ghost, d.dialog, ev.clientX - d.offX, ev.clientY - d.offY);
    d.index = packDropIndex(d.cands, ev.clientX, ev.clientY);
    const at = d.cands[d.index]?.r;
    const last = d.cands[d.cands.length - 1]?.r;
    d.slot.hidden = !at && !last;
    if (at) {
      placeInDialog(d.slot, d.dialog, at.left - 2, at.top + 4);
      d.slot.style.height = `${Math.max(8, at.height - 8)}px`;
    } else if (last) {
      placeInDialog(d.slot, d.dialog, last.right - 1, last.top + 4);
      d.slot.style.height = `${Math.max(8, last.height - 8)}px`;
    }
  }

  function onPackDragUp(ev) {
    const d = packDrag;
    if (!d || ev.pointerId !== d.pointerId) return;
    const commit = d.on && d.index >= 0 && d.cands.length > 0;
    cancelPackDrag();
    if (!commit) return;
    const moved = d.cands.map((c) => c.id);
    moved.splice(d.index, 0, itemPackId(d.item));
    savePackOrder(d.dialog, moved);
  }

  function cancelPackDrag() {
    const d = packDrag;
    if (!d) return;
    packDrag = null;
    window.removeEventListener("pointermove", onPackDragMove, true);
    window.removeEventListener("pointerup", onPackDragUp, true);
    window.removeEventListener("pointercancel", cancelPackDrag, true);
    d.ghost?.remove();
    d.slot?.remove();
    d.item.removeAttribute("data-cheemo-emo-pack-src");
    d.dialog.removeAttribute("data-cheemo-emo-pack-dragging");
  }

  function savePackOrder(dialog, moved) {
    const camera = packCamera(dialog);
    if (!camera) return;
    const ids = Array.from(camera.children).map(itemPackId);
    const pinnedId = pinnedPackId(ids);
    // 제자리에 놓았으면 저장하지 않는다(치지직 차례를 그대로 굳혀 두지 않게).
    const shown = computePackOrder(ids, packOrder, pinnedId)
      .map((i) => ids[i])
      .filter((id) => id && id !== pinnedId);
    if (shown.join() === moved.join()) return;
    packOrder = mergePackOrder(moved, packOrder, pinnedId);
    saveSetting(ORDER_KEY, packOrder);
    refresh(dialog);
  }

  function resetPackOrder(dialog) {
    const before = packOrder.slice();
    if (!before.length) return;
    packOrder = [];
    try {
      void chrome.storage.local.remove(ORDER_KEY);
    } catch {}
    refresh(dialog);
    showToast(dialog, {
      html: "팩 순서를 <b>치지직 순서</b>로 되돌렸어요",
      undo: () => {
        packOrder = before;
        saveSetting(ORDER_KEY, before);
        if (dialog.isConnected) refresh(dialog);
      },
      ms: UNDO_MS,
      countdown: true,
    });
  }

  // 편집 중 팩 줄 아래 안내 줄(+ 저장한 순서가 있으면 '순서 초기화').
  function renderPackHint(dialog, menu, editing) {
    let hint = menu.querySelector(":scope > .cheemo-emo-packhint");
    if (!editing) {
      hint?.remove();
      return;
    }
    if (!hint) {
      hint = document.createElement("div");
      hint.className = "cheemo-emo-packhint";
      const text = document.createElement("span");
      text.textContent = PACK_HINT;
      const reset = document.createElement("button");
      reset.type = "button";
      reset.className = "cheemo-emo-packreset";
      reset.textContent = "순서 초기화";
      reset.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        resetPackOrder(dialog);
      });
      hint.append(text, reset);
      menu.appendChild(hint);
    }
    const reset = hint.querySelector(".cheemo-emo-packreset");
    const hide = !packOrder.length;
    if (reset.hidden !== hide) reset.hidden = hide;
  }

  // ── 단축키 E · Esc · J ─────────────────────────────────────────────────
  // 치지직 번들 실측(2026-12-20): 플레이어 단축키 j/ㅓ 는 라이브 채팅 접기, Esc 는 넓은 화면 등에서
  // 빠져나오기다. 이모티콘 창은 Esc 로 닫히지 않고 E 는 쓰지 않는다. 그래서 J 는 채팅 접기가 없는
  // 팝업 채팅에서만 쓴다.
  // 키는 물리 키(code)로 본다(한글 입력 상태에서도 같게).
  function isTypingTarget(t) {
    return Boolean(t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || "")));
  }

  function isPopupChatPage() {
    return /\/chat\/?$/.test(location.pathname);
  }

  function chatEmoticonButton() {
    return Array.from(document.querySelectorAll(EMO_BUTTON_SEL)).find((b) => b.getClientRects().length > 0) || null;
  }

  // 채팅 입력칸: 포커스가 있으면 pre[contenteditable], 없으면 textarea(사용자 확인 2026-12-20).
  function chatInputTarget(t) {
    if (!t?.closest?.("#aside-chatting")) return null;
    return t.isContentEditable || t.tagName === "TEXTAREA" ? t : null;
  }

  function chatTextarea() {
    return Array.from(document.querySelectorAll('#aside-chatting textarea[class*="_input_"]'))
      .find((el) => el.getClientRects().length > 0 && !el.disabled) || null;
  }

  function closeEmoticonDialog(dialog) {
    const btn = chatEmoticonButton();
    if (btn?.getAttribute("aria-expanded") === "true" && btn.closest("#aside-chatting")?.contains(dialog)) {
      btn.click();
      return;
    }
    const action = dialog.querySelector('[class*="_action_"]');
    (action?.tagName === "BUTTON" ? action : action?.querySelector("button"))?.click();
  }

  function onEscapeKey(e, t) {
    const dialogs = findDialogs();
    const input = chatInputTarget(t);
    if (input) {
      const empty = input.tagName === "TEXTAREA"
        ? !input.value.trim()
        : !input.textContent.trim() && !input.querySelector("img");
      if (empty) {
        e.preventDefault();
        e.stopImmediatePropagation();
        input.blur();
        dialogs.forEach(closeEmoticonDialog);
        return;
      }
    } else if (isTypingTarget(t) && !t.closest(DIALOG_SEL)) {
      return; // 다른 입력칸(검색 등)의 Esc 는 그대로
    }
    if (!dialogs.length) return;
    // 창을 닫는 Esc 가 치지직의 넓은 화면 빠져나오기까지 하지 않게 여기서 멈춘다.
    e.preventDefault();
    e.stopImmediatePropagation();
    dialogs.forEach(closeEmoticonDialog);
  }

  window.addEventListener(
    "keydown",
    (e) => {
      if (!e.isTrusted) return;
      if (packDrag && e.key === "Escape") {
        e.preventDefault();
        e.stopImmediatePropagation();
        cancelPackDrag();
        return;
      }
      if (!active() || !shortcutsOn) return;
      if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
      const t = e.target instanceof Element ? e.target : null;
      if (e.key === "Escape") {
        onEscapeKey(e, t);
        return;
      }
      if (e.shiftKey || e.repeat || isTypingTarget(t)) return;
      if (e.code === "KeyE") {
        const b = chatEmoticonButton();
        if (!b) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        hideKeyTip();
        b.click();
      } else if (e.code === "KeyJ" && isPopupChatPage()) {
        const input = chatTextarea();
        if (!input) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        input.focus();
      }
    },
    true,
  );

  // 이모티콘 단추에 '(E)' 말풍선, 팝업 채팅 입력칸 안내 글에 '(J)'.
  function updateKeyHints() {
    if (!document.getElementById("aside-chatting")) return;
    const on = active() && shortcutsOn;
    for (const b of document.querySelectorAll(EMO_BUTTON_SEL)) toggleAttr(b, "data-cheemo-emo-keyhint", on);
    if (!on) hideKeyTip();
    if (!isPopupChatPage()) return;
    for (const ta of document.querySelectorAll('#aside-chatting textarea[class*="_input_"][placeholder]')) {
      const p = ta.getAttribute("placeholder") || "";
      const has = p.endsWith(KEY_HINT_J);
      if (on && !has && p) ta.setAttribute("placeholder", p + KEY_HINT_J);
      else if (!on && has) ta.setAttribute("placeholder", p.slice(0, -KEY_HINT_J.length));
    }
  }

  // 입력줄은 채팅을 접고 펼치거나 팝업 채팅이 다시 그릴 때 새로 생긴다. 가볍게 2초마다 맞춘다.
  setInterval(() => {
    if (enabled) updateKeyHints();
  }, 2000);

  // E 말풍선은 body 에 붙인다(본문 section 의 transform 밖이라 자리가 밀리지 않는다).
  let keyTipEl = null;
  let keyTipTarget = null;
  function hideKeyTip() {
    if (keyTipEl) keyTipEl.hidden = true;
    keyTipTarget = null;
  }
  document.addEventListener(
    "mouseover",
    (e) => {
      const b = e.target instanceof Element ? e.target.closest("[data-cheemo-emo-keyhint]") : null;
      if (b === keyTipTarget) return;
      if (!b || !active() || !shortcutsOn || b.getAttribute("aria-expanded") === "true") {
        hideKeyTip();
        return;
      }
      if (!keyTipEl) {
        keyTipEl = document.createElement("div");
        keyTipEl.className = "cheemo-emo-keytip";
        keyTipEl.setAttribute("role", "tooltip");
        keyTipEl.textContent = KEY_HINT_E;
      }
      if (keyTipEl.parentElement !== document.body) document.body.appendChild(keyTipEl);
      const dark = document.documentElement.classList.contains("theme_dark") || Boolean(b.closest(".theme_dark"));
      toggleAttr(keyTipEl, "data-dark", dark);
      keyTipEl.hidden = false;
      keyTipTarget = b;
      const r = b.getBoundingClientRect();
      const t = keyTipEl.getBoundingClientRect();
      const vw = document.documentElement.clientWidth;
      const left = Math.max(4, Math.min(vw - t.width - 4, r.left + r.width / 2 - t.width / 2));
      let top = r.top - t.height - 6;
      if (top < 4) top = r.bottom + 6;
      keyTipEl.style.left = `${Math.round(left + window.scrollX)}px`;
      keyTipEl.style.top = `${Math.round(top + window.scrollY)}px`;
    },
    true,
  );
  document.addEventListener("click", () => hideKeyTip(), true);

  // 팝업이 이 탭에 지금 버전이 들어가 있는지 묻는다(설치·업데이트 전에 연 탭은 새로고침해야 한다).
  chrome.runtime?.onMessage?.addListener((message, _sender, sendResponse) => {
    if (message?.type === "CHEEMO_PING") sendResponse({ alive: true });
  });

  void loadSettings();
})();
