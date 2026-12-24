// 설치·업데이트 때 한 번만 하는 일. 나머지는 콘텐츠 스크립트와 팝업이 한다.
// 1.7.0 에서 더 쓰지 않는 저장값: 삭제 잠금(편집 단추로 바뀜), 팩 목록 캐시, 재실행·업데이트 표시.
const OLD_KEYS = ["isDeletionLocked", "updateNeeded", "isManualReload", "justUpdated"];
const OLD_CACHE_KEY = /^emoji_(cache|expiry)_/;
// 1.6 까지의 최대 개수 기본값. 기본값으로 쓰던 사람은 새 기본값(치지직과 같은 50개)을 따르게 저장값을 지운다.
const OLD_DEFAULT_MAX = 20;
// 1.6 까지는 창 머리를 누르기만 해도 그때 높이가 저장됐다. 치지직 기본 높이면 자동으로 되돌린다.
const CHZZK_WINDOW_HEIGHT = 298;

function isBefore17(version) {
  const [major, minor] = String(version || "").split(".").map(Number);
  return major < 1 || (major === 1 && minor < 7);
}

async function migrateFrom16() {
  const all = await chrome.storage.local.get(null);
  const drop = Object.keys(all).filter((key) => OLD_KEYS.includes(key) || OLD_CACHE_KEY.test(key));
  if (Math.abs(Number(all.chzzkEmoticonPopupHeight) - CHZZK_WINDOW_HEIGHT) <= 2) drop.push("chzzkEmoticonPopupHeight");
  if (Number(all.chzzkRecentMax) === OLD_DEFAULT_MAX) drop.push("chzzkRecentMax");
  if (drop.length) await chrome.storage.local.remove(drop);
  await chrome.storage.local.set({ showWhatsNew: true });
  // 크기·순서 자리가 옮겨졌으니 팝업을 열어 볼 때까지 알린다(팝업이 지운다).
  await chrome.action.setBadgeBackgroundColor({ color: "#00a35c" });
  await chrome.action.setBadgeText({ text: "N" });
}

chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === "update" && isBefore17(details.previousVersion)) void migrateFrom16();
});
