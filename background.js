/*
background.js
This file runs as the extension service worker. It handles background extension
tasks such as setup, event listeners, and coordination that does not belong in
the popup or content script.
*/

// Create a right-click menu item as soon as the extension is installed.
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "addToCalendar",
    title: "Add to Google Calendar",
    contexts: ["selection"] // Only show when the user highlighted text
  });
});

// When the user clicks our menu item, ask the content script to parse
// the currently highlighted text into an event and open Calendar.
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === "addToCalendar") {
    chrome.tabs.sendMessage(tab.id, {
      action: "extractEventData",
      selectedText: info.selectionText,
      pageUrl: info.pageUrl
    });
  }
});