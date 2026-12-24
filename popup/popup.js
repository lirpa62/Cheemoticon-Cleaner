// 확장 팝업: 켜고 끄기, 자동 정리·단축키 스위치, 차단한 이모티콘 풀기, 안내.
// 크기·최대 개수·팩 순서·높이는 이모티콘 창의 편집에서 바꾼다(emoticonWindow.js).
(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const BLOCK_KEY = "chzzkEmojiBlocklist";
  const UNDO_MS = 8000;
  // 치즈 플래터 스토어 주소(Firefox 는 스토어에 없어 GitHub 로 둔다).
  const PLATTER = {
    Whale: "https://store.whale.naver.com/detail/hibpggljdgdpkghfaiicjogkkalmfkmh",
    "Edg/": "https://microsoftedge.microsoft.com/addons/detail/fbmmcpelagojjjmgekkagglgcdlenddp",
    "Chrome/": "https://chromewebstore.google.com/detail/mmcdopjdafojenfpidgohjbejlckageb",
  };

  const store = chrome.storage.local;
  let blocked = [];

  $("version").textContent = `버전 ${chrome.runtime.getManifest().version}`;
  const browser = Object.keys(PLATTER).find((name) => navigator.userAgent.includes(name));
  if (browser) $("platter-link").href = PLATTER[browser];

  function bindSwitch(id, save) {
    $(id).addEventListener("change", (e) => void store.set(save(e.target.checked)));
  }
  bindSwitch("enabled", (on) => ({ isPaused: !on }));
  bindSwitch("auto-clean", (on) => ({ cheemoAutoClean: on }));
  bindSwitch("shortcuts", (on) => ({ cheemoShortcuts: on }));

  async function render() {
    const data = await store.get(["isPaused", "cheemoAutoClean", "cheemoShortcuts", "showWhatsNew", BLOCK_KEY]);
    const on = data.isPaused !== true;
    $("enabled").checked = on;
    document.body.classList.toggle("is-off", !on);
    $("auto-clean").checked = data.cheemoAutoClean !== false;
    $("shortcuts").checked = data.cheemoShortcuts !== false;
    $("whats-new").hidden = data.showWhatsNew !== true;
    blocked = Array.isArray(data[BLOCK_KEY]) ? data[BLOCK_KEY] : [];
    renderBlocks();
  }

  function renderBlocks() {
    const box = $("blocks");
    const has = blocked.length > 0;
    $("block-count").textContent = has ? blocked.length : "";
    $("block-clear").hidden = !has;
    box.hidden = !has;
    $("block-hint").hidden = !has;
    $("block-lead").hidden = has;
    box.replaceChildren(
      ...blocked.map((url) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "block";
        button.setAttribute("aria-label", "차단 해제");
        const img = document.createElement("img");
        img.alt = "";
        img.loading = "lazy";
        img.referrerPolicy = "no-referrer";
        img.src = url;
        button.append(img);
        button.addEventListener("click", () => void unblock([url], "차단을 풀었습니다"));
        return button;
      }),
    );
  }

  async function saveBlocked(change) {
    const data = await store.get(BLOCK_KEY);
    await store.set({ [BLOCK_KEY]: change(Array.isArray(data[BLOCK_KEY]) ? data[BLOCK_KEY] : []) });
  }

  async function unblock(urls, text) {
    const before = blocked.slice();
    await saveBlocked((list) => list.filter((url) => !urls.includes(url)));
    // 되돌리면 원래 자리로. 그사이 새로 차단한 것은 뒤에 남긴다.
    showToast(text, () => saveBlocked((list) => [...before, ...list.filter((url) => !before.includes(url))]));
  }

  $("block-clear").addEventListener("click", () => {
    void unblock(blocked.slice(), `${blocked.length}개의 차단을 모두 풀었습니다`);
  });

  let toastTimer = 0;
  function showToast(text, undo) {
    clearTimeout(toastTimer);
    $("toast-text").textContent = text;
    $("toast").hidden = false;
    $("toast-undo").onclick = () => {
      $("toast").hidden = true;
      void undo();
    };
    toastTimer = setTimeout(() => ($("toast").hidden = true), UNDO_MS);
  }

  $("whats-new-ok").addEventListener("click", () => void store.remove("showWhatsNew"));

  // 설치·업데이트 전에 연 치지직 탭에는 지금 버전이 들어가 있지 않다.
  async function checkTab() {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.url?.startsWith("https://chzzk.naver.com/")) return;
    const pong = await chrome.tabs.sendMessage(tab.id, { type: "CHEEMO_PING" }).catch(() => null);
    if (pong?.alive) return;
    $("reload-note").hidden = false;
    $("reload-tab").addEventListener("click", () => {
      void chrome.tabs.reload(tab.id);
      window.close();
    });
  }

  chrome.storage.onChanged.addListener((_changes, area) => {
    if (area === "local") void render();
  });
  void chrome.action.setBadgeText({ text: "" });
  void render();
  void checkTab();
})();
