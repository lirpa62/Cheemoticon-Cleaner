// 최근 사용한 이모티콘 최대 개수 — 50개보다 많이 남기기 (MAIN world)
// 치지직은 이모티콘을 누를 때마다 저장값을 다시 읽어
//   [방금 쓴 것, ...기존.filter(같은 emojiId 빼기)].slice(0, 50)
// 으로 `livechat-emoticon#<idhash>` 에 쓴다(2026-12-20 번들 실측). 그래서 저장값을 100개로
// 늘려 두어도 다음에 누르면 50개로 잘린다. 그릴 때는 개수를 자르지 않으므로, 쓰는 순간만
// 막으면 설정한 개수까지 보인다.
// - 설정이 50 이하이면 아무것도 감싸지 않는다(줄이기는 emoticonWindow.js 가 창을 열 때 자른다).
// - ⚠ `localStorage.setItem = fn` 은 쓰지 않는다. Storage 는 이름 속성 설정자가 있어 대입이
//   덮어쓰기가 아니라 'setItem' 이라는 키 저장으로 처리될 수 있다. 원형(Storage.prototype)을
//   감싸고, 이 창의 localStorage 이면서 그 키일 때만 손댄다.
// 설정은 emoticonWindow.js(격리)가 cheemoticon-recent-max postMessage 로 준다.
(() => {
  "use strict";
  if (window.__cheemoRecentMax) return;
  window.__cheemoRecentMax = true;

  const CHZZK_LIMIT = 50;
  const KEY_PREFIX = "livechat-emoticon#";
  let max = CHZZK_LIMIT;
  let wrapped = false;

  function parseList(raw) {
    try {
      const v = JSON.parse(raw || "[]");
      return Array.isArray(v) ? v : null;
    } catch {
      return null;
    }
  }

  function wrap() {
    if (wrapped) return;
    const proto = window.Storage?.prototype;
    const original = proto?.setItem;
    if (typeof original !== "function") return;
    wrapped = true;
    proto.setItem = function cheemoSetItem(key, value) {
      if (
        max > CHZZK_LIMIT &&
        this === window.localStorage &&
        typeof key === "string" &&
        key.startsWith(KEY_PREFIX)
      ) {
        const next = parseList(value);
        const prev = parseList(this.getItem(key));
        // 빈 목록(전체 삭제)이나 읽을 수 없는 값은 그대로 둔다.
        if (next && next.length && prev) {
          const ids = new Set(next.map((e) => e?.emojiId));
          const merged = next.concat(prev.filter((e) => !ids.has(e?.emojiId))).slice(0, max);
          return original.call(this, key, JSON.stringify(merged));
        }
      }
      return original.apply(this, arguments);
    };
  }

  window.addEventListener("message", (e) => {
    if (e.source !== window || e.data?.source !== "cheemoticon-recent-max") return;
    const n = Math.round(Number(e.data.max));
    max = Number.isFinite(n) ? Math.min(100, Math.max(3, n)) : CHZZK_LIMIT;
    if (max > CHZZK_LIMIT) wrap();
  });
  // 격리 스크립트가 먼저 보낸 값을 놓쳤을 수 있으니 한 번 요청한다.
  window.postMessage({ source: "cheemoticon-recent-max-request" }, "*");
})();
