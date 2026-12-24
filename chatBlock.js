// 채팅 이모티콘 차단 (격리 월드)
// 채팅(라이브·다시보기)의 이모티콘을 Alt+클릭하면 차단 목록에 넣고, 목록에 있는 이모티콘을 숨긴다.
// 목록(chzzkEmojiBlocklist)은 쿼리(?type=f60_60)를 뗀 그림 주소 배열이고, 풀기는 확장 팝업에서 한다.
// 이미지마다 Set 에서 찾아 표시(data-cheemo-blocked)만 붙이고, 숨기는 일은 CSS 규칙 하나가 한다.
(() => {
  "use strict";
  if (window.__cheemoChatBlock) return;
  window.__cheemoChatBlock = true;

  const PAUSED_KEY = "isPaused";
  const BLOCK_KEY = "chzzkEmojiBlocklist";
  const BLOCKED_ATTR = "data-cheemo-blocked";
  const ROOT_SEL =
    '[class*="live_chatting_list_container__"], [class*="vod_chatting_list__"], [role="log"]';
  const MESSAGE_SEL =
    '[class*="live_chatting_message_text__"], [class*="live_chatting_scroll_message__"], [class*="_chatting_message_"]';
  // 이모티콘 하나를 감싸는 단추(숨기는 단위). 없으면 이미지만 숨긴다.
  const HOLDER_SEL =
    '[class*="live_chatting_message_button__"], [class*="_chatting_message_"] [class*="_button_"]';

  let enabled = false;
  let blocked = new Set();
  let root = null;
  let observer = null;

  function emojiKey(src) {
    try {
      const url = new URL(src, location.href);
      url.search = "";
      return url.href;
    } catch {
      return String(src || "").split("?")[0];
    }
  }

  function mark(img) {
    if (!img.closest(MESSAGE_SEL)) return;
    const el = img.closest(HOLDER_SEL) || img;
    const on = enabled && blocked.has(emojiKey(img.src));
    if (on !== el.hasAttribute(BLOCKED_ATTR)) el.toggleAttribute(BLOCKED_ATTR, on);
    // 구독하지 않은 채널의 이모티콘은 단추가 disabled 라 클릭 이벤트가 오지 않는다. 그래야 Alt+클릭을 받는다.
    if (enabled && el.disabled) {
      el.disabled = false;
      el.dataset.cheemoUnlocked = "";
    } else if (!enabled && el.dataset.cheemoUnlocked != null) {
      el.disabled = true;
      delete el.dataset.cheemoUnlocked;
    }
  }

  function markAll() {
    root?.querySelectorAll("img").forEach(mark);
  }

  function bindRoot() {
    if (!enabled) return;
    if (root?.isConnected) return;
    const next = document.querySelector(ROOT_SEL);
    if (next === root) return;
    observer?.disconnect();
    root = next;
    if (!root) return;
    observer = new MutationObserver((mutations) => {
      for (const { type, target, addedNodes } of mutations) {
        if (type === "attributes") {
          if (target instanceof HTMLImageElement) mark(target);
          continue;
        }
        for (const node of addedNodes) {
          if (node instanceof HTMLImageElement) mark(node);
          else if (node instanceof Element) node.querySelectorAll("img").forEach(mark);
        }
      }
    });
    observer.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ["src"] });
    markAll();
  }

  async function load() {
    let data;
    try {
      data = await chrome.storage.local.get([PAUSED_KEY, BLOCK_KEY]);
    } catch {
      return;
    }
    enabled = data[PAUSED_KEY] !== true;
    blocked = new Set(Array.isArray(data[BLOCK_KEY]) ? data[BLOCK_KEY] : []);
    markAll();
    if (enabled) {
      bindRoot();
    } else {
      observer?.disconnect();
      observer = null;
      root = null;
    }
  }

  // 다른 탭에서 차단한 것을 덮지 않게 저장값을 다시 읽어 더한다.
  async function block(key) {
    try {
      const data = await chrome.storage.local.get(BLOCK_KEY);
      const list = Array.isArray(data[BLOCK_KEY]) ? data[BLOCK_KEY] : [];
      if (!list.includes(key)) await chrome.storage.local.set({ [BLOCK_KEY]: [...list, key] });
    } catch {}
  }

  document.addEventListener(
    "click",
    (e) => {
      if (!enabled || !e.altKey || !(e.target instanceof HTMLImageElement)) return;
      const img = e.target;
      if (!root?.contains(img) || !img.closest(MESSAGE_SEL)) return;
      e.preventDefault();
      e.stopPropagation();
      const key = emojiKey(img.src);
      blocked.add(key);
      markAll();
      void block(key);
    },
    true,
  );

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && (changes[PAUSED_KEY] || changes[BLOCK_KEY])) void load();
  });

  // 채팅 목록은 방송을 옮기거나 채팅을 접고 펴면 새로 생긴다. 본문 전체를 감시하지 않고 1초마다 확인한다.
  setInterval(bindRoot, 1000);
  void load();
})();
