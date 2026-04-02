/*
popup.js
This file controls the popup behavior. It retrieves selected text from the page,
parses event details, populates the form, and generates downloadable .ics files.
*/
const parserScript = document.createElement('script');
parserScript.src = 'parser-utils.js';
document.head.appendChild(parserScript);

let currentTab = null;

document.addEventListener('DOMContentLoaded', async () => {
  const addButton = document.getElementById('addToCalendar');
  const statusDiv = document.getElementById('status');
  const previewDiv = document.getElementById('preview');
  const selectedTextDiv = document.getElementById('selectedText');
  const pasteSection = document.getElementById('pasteSection');
  const pasteInput = document.getElementById('pasteInput');
  const pasteButton = document.getElementById('usePaste');
  const eventForm = document.getElementById('eventForm');
  
  // Identify the tab the user had open when they clicked the extension.
  [currentTab] = await chrome.tabs.query({ active: true, currentWindow: true });
  
  try {
    // Try to capture any highlighted text across all frames (Google Docs and
    // iframes keep selections in separate "frames", so we check each one).
    const results = await chrome.scripting.executeScript({
      target: { tabId: currentTab.id, allFrames: true },
      world: 'MAIN',
      func: () => {
        const getSelectionText = () => {
          const sel = window.getSelection();
          if (sel && sel.toString().trim().length > 0) return sel.toString();
          const el = document.activeElement; // Text input with a cursor
          if (el) {
            // Text inputs / textareas
            if (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && (el.type === 'text' || el.type === 'search' || el.type === 'email' || el.type === 'url'))) {
              const start = el.selectionStart ?? 0;
              const end = el.selectionEnd ?? 0;
              if (typeof start === 'number' && typeof end === 'number' && end > start) {
                return el.value.substring(start, end);
              }
            }
            // contentEditable
            if (el.isContentEditable) {
              const s2 = window.getSelection();
              if (s2 && s2.toString().trim().length > 0) return s2.toString();
            }
          }
          return '';
        };
        return getSelectionText();
      }
    });
    
    const selectedText = results.map(r => r.result).find(t => t && t.trim().length > 0) || '';
    
    // If we found highlighted text, show a short preview in the popup.
    if (selectedText && selectedText.trim().length > 0) {
      selectedTextDiv.textContent = selectedText.substring(0, 200) + 
        (selectedText.length > 200 ? '...' : '');
      previewDiv.style.display = 'block';
      
      statusDiv.textContent = 'Parsing event details...';
      
      try {
        // Ask the content script to parse the selection (preferred path).
        chrome.tabs.sendMessage(currentTab.id, {
          action: 'parseEvent',
          selectedText: selectedText,
          pageUrl: currentTab.url
        }, (response) => {
          if (chrome.runtime.lastError || !response) {
            // If the content script is unavailable (e.g., blocked pages),
            // use the parser directly inside the popup.
            const eventData = parseEventFromText(selectedText, currentTab.url);
            populateForm(eventData);
            eventForm.style.display = 'block';
            statusDiv.textContent = '';
            return;
          }
          
          if (response && response.eventData) {
            populateForm(response.eventData);
            eventForm.style.display = 'block';
            statusDiv.textContent = '';
          }
        });
      } catch (error) {
        // Fallback if messaging fails entirely.
        const eventData = parseEventFromText(selectedText, currentTab.url);
        populateForm(eventData);
        eventForm.style.display = 'block';
        statusDiv.textContent = '';
      }
      
    } else {
      // Nothing was highlighted, so ask the user to paste event text.
      pasteSection.style.display = 'block';
    }
    
  } catch (error) {
    statusDiv.textContent = 'Error: Unable to access page content.';
    console.error(error);
  }
  
  addButton.addEventListener('click', async () => {
    const title = document.getElementById('title').value.trim();
    const start = document.getElementById('start').value;
    const end = document.getElementById('end').value;
    
    // Quick validation so Calendar receives complete data.
    if (!title || !start || !end) {
      statusDiv.textContent = 'Please fill in all required fields (*)';
      statusDiv.style.color = '#d93025';
      return;
    }
    
    const eventData = {
      title: title,
      start: start,
      end: end,
      location: document.getElementById('location').value.trim(),
      description: document.getElementById('description').value.trim(),
      link: document.getElementById('link').value.trim()
    };
    
    addButton.disabled = true;
    statusDiv.textContent = 'Downloading .ics file...';
    statusDiv.style.color = '#666';

    // Build + download a universal .ics file so the user can add the
   // event to Google, Apple, Outlook, or any other compatible calendar.
    const icsEvent = {
      title: eventData.title,
      start: eventData.start,
      end: eventData.end,
      location: eventData.location,
      description: eventData.description,
      url: eventData.link
    };

    const icsText = window.buildICS(icsEvent);
    window.downloadICS("event.ics", icsText);
    // Close the popup shortly after to keep the UI tidy.
   // setTimeout(() => {
    //  window.close();
   // }, 1000);
  });

  pasteButton.addEventListener('click', () => {
    const text = (pasteInput.value || '').trim();
    if (!text) {
      statusDiv.textContent = 'Paste event text first.';
      statusDiv.style.color = '#d93025';
      return;
    }
    statusDiv.textContent = 'Parsing event details...';
    statusDiv.style.color = '#666';
    // Hide paste UI after triggering parse to streamline the flow.
    pasteSection.style.display = 'none';
    pasteInput.value = '';
    selectedTextDiv.textContent = text.substring(0, 400) + (text.length > 400 ? '...' : '');
    previewDiv.style.display = 'block';
    // Reuse the content script parser; fall back to local parsing if needed.
    chrome.tabs.sendMessage(currentTab.id, {
      action: 'parseEvent',
      selectedText: text,
      pageUrl: currentTab.url
    }, (response) => {
      const eventData = (response && response.eventData) ? response.eventData : parseEventFromText(text, currentTab.url);
      populateForm(eventData);
      document.getElementById('eventForm').style.display = 'block';
      statusDiv.textContent = '';
    });
  });
});

function populateForm(eventData) {
  // Fill the form with whatever data the parser produced so the user can edit.
  document.getElementById('title').value = eventData.title || '';
  document.getElementById('start').value = eventData.start || '';
  document.getElementById('end').value = eventData.end || '';
  document.getElementById('location').value = eventData.location || '';
  document.getElementById('description').value = eventData.description || '';
  document.getElementById('link').value = eventData.link || '';
}
