/*
ics.js
This file builds a standards-compliant .ics calendar event and downloads it.
It is used by popup.js so the extension can export events to any calendar
system that supports the iCalendar format, including Google, Apple, and Outlook.
*/

// Pad a number to 2 digits (example: 3 -> "03")
function pad2(n) {
  return String(n).padStart(2, "0");
}

// Convert a JavaScript Date into ICS UTC format: YYYYMMDDTHHMMSSZ
function toICSDateUTC(date) {
  return (
    date.getUTCFullYear() +
    pad2(date.getUTCMonth() + 1) +
    pad2(date.getUTCDate()) +
    "T" +
    pad2(date.getUTCHours()) +
    pad2(date.getUTCMinutes()) +
    pad2(date.getUTCSeconds()) +
    "Z"
  );
}

// Escape special characters required by the ICS specification
function icsEscape(s = "") {
  return String(s)
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

// Expose globally so popup.js can call it
window.buildICS = function buildICS(event) {
  if (!event?.title) throw new Error("Missing title");
  if (!event?.start) throw new Error("Missing start datetime");

  const startDate = new Date(event.start);
  if (isNaN(startDate)) throw new Error("Invalid start datetime");

  let endDate = event.end
    ? new Date(event.end)
    : new Date(startDate.getTime() + 60 * 60 * 1000);

  if (isNaN(endDate)) {
    endDate = new Date(startDate.getTime() + 60 * 60 * 1000);
  }

  const uid = `${Math.random().toString(36).slice(2)}@selection-to-calendar`;
  const dtstamp = toICSDateUTC(new Date());

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Selection to Calendar//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${dtstamp}`,
    `DTSTART:${toICSDateUTC(startDate)}`,
    `DTEND:${toICSDateUTC(endDate)}`,
    `SUMMARY:${icsEscape(event.title)}`
  ];

  if (event.location) {
    lines.push(`LOCATION:${icsEscape(event.location)}`);
  }

  if (event.url) {
    lines.push(`URL:${icsEscape(event.url)}`);
  }

  const descriptionParts = [];
  if (event.description) descriptionParts.push(event.description);
  if (event.url) descriptionParts.push(`Source: ${event.url}`);

  if (descriptionParts.length > 0) {
    lines.push(`DESCRIPTION:${icsEscape(descriptionParts.join("\n"))}`);
  }

  lines.push("END:VEVENT", "END:VCALENDAR");

  return lines.join("\r\n");
};

// Fallback download using a hidden anchor element
function fallbackDownload(filename, icsText) {
  const blob = new Blob([icsText], { type: "text/calendar;charset=utf-8" });
  const blobUrl = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = blobUrl;
  a.download = filename;
  a.style.display = "none";

  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);

  setTimeout(() => URL.revokeObjectURL(blobUrl), 3000);
}

// Download the generated ICS file using the Chrome downloads API
window.downloadICS = function downloadICS(filename, icsText) {
  try {
    const blob = new Blob([icsText], { type: "text/calendar;charset=utf-8" });
    const blobUrl = URL.createObjectURL(blob);

    if (!chrome?.downloads?.download) {
      console.warn("chrome.downloads API unavailable, using fallback download.");
      fallbackDownload(filename, icsText);
      return;
    }

    chrome.downloads.download(
      {
        url: blobUrl,
        filename: filename,
        saveAs: false
      },
      (downloadId) => {
        if (chrome.runtime.lastError || !downloadId) {
          console.error("Download failed:", chrome.runtime.lastError?.message || "Unknown error");
          fallbackDownload(filename, icsText);
          return;
        }

        console.log(`ICS download started successfully. Download ID: ${downloadId}`);
        setTimeout(() => URL.revokeObjectURL(blobUrl), 3000);
      }
    );
  } catch (error) {
    console.error("ICS download threw an error:", error);
    fallbackDownload(filename, icsText);
  }
};