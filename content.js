/*
content.js
This file runs inside web pages. It receives selected text from the page and
helps extract event details so the extension can turn webpage content into
structured calendar data.
*/
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  // The popup asks us to parse highlighted text into structured data.
  if (request.action === "parseEvent") {
    try {
      const eventData = parseEventFromText(request.selectedText, request.pageUrl);
      sendResponse({ eventData: eventData });
    } catch (error) {
      // If parsing fails, return a safe fallback so the UI can still proceed.
      console.error('Parsing error:', error);
      sendResponse({ 
        eventData: {
          title: request.selectedText.split('\n')[0].trim().slice(0, 100) || 'New Event',
          start: '',
          end: '',
          location: '',
          description: request.selectedText,
          link: request.pageUrl
        }
      });
    }
  } else if (request.action === "createCalendar") {
    // Build the Google Calendar URL and open it in a new tab.
    const url = createCalendarEvent(request.eventData);
    window.open(url, '_blank');
  } else if (request.action === "extractEventData") {
    // One-click path from the context menu: parse and immediately open.
    const eventData = parseEventFromText(request.selectedText, request.pageUrl);
    const url = createCalendarEvent(eventData);
    window.open(url, '_blank');
  }
  
  // Returning true tells Chrome we will respond asynchronously if needed.
  return true;
});