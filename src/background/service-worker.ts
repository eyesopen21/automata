// Abrir Autómata como panel lateral: se acopla a la derecha sin tapar el portal.
void chrome.sidePanel
  .setPanelBehavior({ openPanelOnActionClick: true })
  .catch(() => {});
chrome.runtime.onMessage.addListener((m, s) => {
  if (!s.tab?.id) return;
  const id = "automata-" + s.tab.id;
  if (m.action === "clearNotice") {
    void chrome.notifications.clear(id);
    void chrome.action.setBadgeText({ tabId: s.tab.id, text: "" });
    return;
  }
  if (m.action !== "notice") return;
  chrome.action.setBadgeText({ tabId: s.tab.id, text: m.ok ? "✓" : "!" });
  chrome.notifications
    .create(id, {
      type: "basic",
      iconUrl: "icons/automata.png",
      title: "Autómata · " + m.title,
      message: m.message,
    })
    .catch(() => {});
});
