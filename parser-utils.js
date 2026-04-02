/*
parser-utils.js
This file contains shared parsing helpers used by both the popup and content
script. It extracts structured event fields such as title, start time, end
time, location, and description from raw selected text.
*/
// Helper: Convert AM/PM time to 24-hour format so we can build ISO strings.
function convertTo24Hour(hours, meridiem) {
  if (meridiem === 'pm' && hours !== 12) return hours + 12;
  if (meridiem === 'am' && hours === 12) return 0;
  return hours;
}

// Helper: Calculate the next calendar date that matches a weekday name
// (e.g., next Tuesday from today).
function getNextDayOfWeek(dayIndex) {
  const now = new Date();
  const today = now.getDay();
  let daysUntil = dayIndex - today;
  if (daysUntil <= 0) daysUntil += 7;
  
  const futureDate = new Date(now);
  futureDate.setDate(now.getDate() + daysUntil);
  return futureDate.toISOString().slice(0, 10);
}

// Day name to index mapping to translate strings into Date.getDay() values.
const DAY_NAMES = {
  'monday': 1, 'tuesday': 2, 'wednesday': 3, 'thursday': 4,
  'friday': 5, 'saturday': 6, 'sunday': 0,
  'mon': 1, 'tue': 2, 'tues': 2, 'wed': 3,
  'thu': 4, 'thurs': 4, 'fri': 5, 'sat': 6, 'sun': 0
};

const DAYS_OF_WEEK = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

// Date pattern definitions. We match several human formats and convert them
// into YYYY-MM-DD. Each pattern has a regex and a parser function.
function getDatePatterns() {
  const now = new Date();
  
  return [
    {
      pattern: /(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday),?\s+(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(\d{4}))?/i,
      parse: (match) => {
        const month = match[1];
        const day = match[2];
        const year = match[3] || now.getFullYear();
        const dateObj = new Date(`${month} ${day}, ${year}`);
        return dateObj.toISOString().slice(0, 10);
      }
    },
    {
      pattern: /\b(mondays|tuesdays|wednesdays|thursdays|fridays|saturdays|sundays)\b/i,
      parse: (match) => {
        const dayName = match[1].toLowerCase().slice(0, -1);
        const targetDay = DAYS_OF_WEEK.indexOf(dayName);
        return getNextDayOfWeek(targetDay);
      }
    },
    {
      pattern: /\b(Mon|Tues?|Wed|Thurs?|Fri|Sat|Sun)\b/i,
      parse: (match) => {
        const targetDay = DAY_NAMES[match[1].toLowerCase()];
        return getNextDayOfWeek(targetDay);
      }
    },
    {
      pattern: /\b(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\b/i,
      parse: (match) => {
        const targetDay = DAYS_OF_WEEK.indexOf(match[1].toLowerCase());
        return getNextDayOfWeek(targetDay);
      }
    }
  ];
}

// Time pattern definitions. These look for start times such as "7 pm" or
// "7:30pm" and return HH:MM in 24-hour form.
function getTimePatterns() {
  return [
    {
      pattern: /\b(noon|midday)\b/i,
      parse: () => '12:00'
    },
    {
      pattern: /\b(midnight)\b/i,
      parse: () => '00:00'
    },
    {
      pattern: /(\d{1,2})\s*pm\s+show/i,
      parse: (match) => {
        const hours = convertTo24Hour(parseInt(match[1]), 'pm');
        return `${hours.toString().padStart(2, '0')}:00`;
      }
    },
    {
      pattern: /(\d{1,2})\s*(?:to|-|–|through)\s*\d{1,2}\s*[ap]\.?m\.?/i,
      parse: (match) => {
        const hours = parseInt(match[1]);
        const meridiem = match[0].toLowerCase().replace(/\./g, '').match(/[ap]m/)[0];
        const converted = convertTo24Hour(hours, meridiem);
        return `${converted.toString().padStart(2, '0')}:00`;
      }
    },
    {
      pattern: /(\d{1,2})\s*(?:to|-|–|through)\s*\d{1,2}(?!\s*[ap]\.?m)/i,
      parse: (match) => {
        const hours = convertTo24Hour(parseInt(match[1]), 'pm');
        return `${hours.toString().padStart(2, '0')}:00`;
      }
    },
    {
      pattern: /(\d{1,2}):(\d{2})\s*[ap]\.?m\.?/i,
      parse: (match) => {
        const hours = parseInt(match[1]);
        const minutes = match[2];
        const meridiem = match[0].toLowerCase().replace(/\./g, '').match(/[ap]m/)[0];
        const converted = convertTo24Hour(hours, meridiem);
        return `${converted.toString().padStart(2, '0')}:${minutes}`;
      }
    },
    {
      pattern: /(?:from|at|by|starts?\s+(?:at|by))\s*(\d{1,2})\s*[ap]\.?m\b/i,
      parse: (match) => {
        const hours = parseInt(match[1]);
        const meridiem = match[0].toLowerCase().replace(/\./g, '').match(/[ap]m/)[0];
        const converted = convertTo24Hour(hours, meridiem);
        return `${converted.toString().padStart(2, '0')}:00`;
      }
    },
    {
      pattern: /(\d{1,2})\s*[ap]\.?m\b/i,
      parse: (match) => {
        const hours = parseInt(match[1]);
        const meridiem = match[0].toLowerCase().replace(/\./g, '').match(/[ap]m/)[0];
        const converted = convertTo24Hour(hours, meridiem);
        return `${converted.toString().padStart(2, '0')}:00`;
      }
    }
  ];
}

// End time pattern definitions. Similar to start times but keyed to words
// like "until" or ranges ("7 to 9 pm").
function getEndTimePatterns() {
  return [
    {
      pattern: /(?:until|to|through)\s*\b(noon|midday)\b/i,
      parse: () => '12:00'
    },
    {
      pattern: /(?:until|to|through)\s*\b(midnight)\b/i,
      parse: () => '00:00'
    },
    {
      pattern: /(?:until|to|through)\s*(\d{1,2}):(\d{2})\s*[ap]\.?m\.?/i,
      parse: (match) => {
        const hours = parseInt(match[1]);
        const minutes = match[2];
        const meridiem = match[0].toLowerCase().replace(/\./g, '').match(/[ap]m/)[0];
        const converted = convertTo24Hour(hours, meridiem);
        return `${converted.toString().padStart(2, '0')}:${minutes}`;
      }
    },
    {
      pattern: /(?:until|to|through)\s*(\d{1,2})\s*[ap]\.?m\b/i,
      parse: (match) => {
        const hours = parseInt(match[1]);
        const meridiem = match[0].toLowerCase().replace(/\./g, '').match(/[ap]m/)[0];
        const converted = convertTo24Hour(hours, meridiem);
        return `${converted.toString().padStart(2, '0')}:00`;
      }
    },
    {
      pattern: /(?:until|to|through)\s*(\d{1,2})(?!\s*[ap]\.?m)(?!\s*:\d{2})/i,
      parse: (match) => {
        const hours = convertTo24Hour(parseInt(match[1]), 'pm');
        return `${hours.toString().padStart(2, '0')}:00`;
      }
    },
    {
      pattern: /\d{1,2}\s*(?:to|-|–|through)\s*(\d{1,2})\s*[ap]\.?m\.?/i,
      parse: (match) => {
        const hours = parseInt(match[1]);
        const meridiem = match[0].toLowerCase().replace(/\./g, '').match(/[ap]m/)[0];
        const converted = convertTo24Hour(hours, meridiem);
        return `${converted.toString().padStart(2, '0')}:00`;
      }
    },
    {
      pattern: /\d{1,2}\s*(?:to|-|–|through)\s*(\d{1,2})(?!\s*[ap]\.?m)/i,
      parse: (match) => {
        const hours = convertTo24Hour(parseInt(match[1]), 'pm');
        return `${hours.toString().padStart(2, '0')}:00`;
      }
    }
  ];
}

function extractTitle(text) {
  // Grab something short that looks like a title: first non-empty line,
  // cleaned of dates or separators. Fallback is the first sentence.
  try {
    const lines = text.split('\n').filter(line => line.trim().length > 0);
    
    if (lines.length > 0) {
      let title = lines[0].trim();
      
      // Remove date prefixes
      title = title.replace(/^(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday),?\s*/i, '');
      title = title.replace(/^(?:mondays|tuesdays|wednesdays|thursdays|fridays|saturdays|sundays)\b/i, '');
      title = title.replace(/^(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2}(?:st|nd|rd|th)?,?\s*/i, '');
      title = title.replace(/^\d{1,2}\/\d{1,2}\/\d{4}\s*/, '');
      
      // Stop at location markers (@) or separators (|)
      const stopMarkers = title.match(/^(.*?)(?:\s+@\s+|\s+\|\s+)/);
      if (stopMarkers) {
        title = stopMarkers[1].trim();
      }
      
      if (title.length > 3) {
        return title.slice(0, 100);
      }
    }
    
    const firstSentence = text.split(/[.!?]/)[0].trim();
    return firstSentence.slice(0, 100);
  } catch (error) {
    console.error('Error extracting title:', error);
    return '';
  }
}

function extractStartTime(text) {
  // Find a probable start date/time and return it as an ISO-like string.
  try {
    const now = new Date();
    const datePatterns = getDatePatterns();
    const timePatterns = getTimePatterns();
    
    let dateStr = null;
    let timeStr = null;
    let dateMatch = null;
    let timeMatch = null;
    
    // Find date
    for (const {pattern, parse} of datePatterns) {
      const match = text.match(pattern);
      if (match) {
        try {
          dateStr = parse(match);
          dateMatch = match[0];
          if (dateStr && dateStr !== 'Invalid Date') break;
        } catch (e) {}
      }
    }
    
    // Find time
    for (const {pattern, parse} of timePatterns) {
      const match = text.match(pattern);
      if (match) {
        try {
          timeStr = parse(match);
          timeMatch = match[0];
          if (timeStr) break;
        } catch (e) {}
      }
    }
    
    // If we have a time but no date, default to today
    if (!dateStr && timeStr) {
      dateStr = now.toISOString().slice(0, 10);
    }
    
    // Return object with time and matched text for cleaning purposes
    const fullTime = dateStr && timeStr ? `${dateStr}T${timeStr}` : '';
    const matchedText = [dateMatch, timeMatch].filter(Boolean).join(' ');
    
    return { time: fullTime, matchedText: matchedText };
  } catch (error) {
    console.error('Error extracting start time:', error);
    return { time: '', matchedText: '' };
  }
}

function extractEndTime(text, startTimeData) {
  // Use explicit end time if present; otherwise default to 1 hour after start.
  try {
    if (!startTimeData.time) return { time: '', matchedText: '' };
    
    const startTime = new Date(startTimeData.time);
    const endPatterns = getEndTimePatterns();
    
    let endTimeStr = null;
    let matchedText = '';
    
    // Try to find explicit end time
    for (const {pattern, parse} of endPatterns) {
      const match = text.match(pattern);
      if (match) {
        try {
          endTimeStr = parse(match);
          matchedText = match[0];
          if (endTimeStr) {
            const dateStr = startTime.toISOString().slice(0, 10);
            return { time: `${dateStr}T${endTimeStr}`, matchedText: matchedText };
          }
        } catch (e) {
          console.error('End time parsing error:', e);
        }
      }
    }
    
    // Default to 1 hour after start time
    const dateStr = startTimeData.time.slice(0, 10);
    const timeStr = startTimeData.time.slice(11, 16);
    
    if (timeStr) {
      const [hours, minutes] = timeStr.split(':').map(Number);
      let newHours = hours + 1;
      if (newHours >= 24) newHours = 0;
      
      const endTimeStr = `${newHours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
      return { time: `${dateStr}T${endTimeStr}`, matchedText: '' };
    }
    
    return { time: '', matchedText: '' };
  } catch (error) {
    console.error('Error extracting end time:', error);
    return { time: '', matchedText: '' };
  }
}

function extractLocation(text) {
  // Look for location clues like "Location:" lines, @ markers, or street
  // addresses. Returns a short cleaned string.
  try {
    const locationPatterns = [
      {
        pattern: /(?:location|venue|address):\s*([^\n]+)/i,
        extract: (match) => match[1]?.trim()
      },
      {
        pattern: /(?:at|@)\s+([A-Za-z0-9][^\n,|]*?)(?:\n|,|\||$)/,
        extract: (match) => match[1]?.trim()
      },
      {
        pattern: /(\d+)\s+(Northeast|Northwest|Southeast|Southwest|North|South|East|West|N\.E\.|N\.W\.|S\.E\.|S\.W\.|NE|NW|SE|SW|N\.|S\.|E\.|W\.|N|S|E|W)\s+(.+?)(?:Street|St|Avenue|Ave|Road|Rd|Boulevard|Blvd|Drive|Dr|Lane|Ln|Court|Ct|Circle|Cir|Place|Pl|Square|Sq)\.?(?:\s*(?:#|Apt|Suite|Ste)\.?\s*[A-Za-z0-9]+)?(?:\n|,|$)/i,
        extract: (match) => {
          const number = match[1];
          const direction = match[2];
          const streetName = match[3].trim();
          const streetType = match[0].match(/(?:Street|St|Avenue|Ave|Road|Rd|Boulevard|Blvd|Drive|Dr|Lane|Ln|Court|Ct|Circle|Cir|Place|Pl|Square|Sq)\.?/i)?.[0] || '';
          return `${number} ${direction} ${streetName} ${streetType}`.trim().replace(/\s+/g, ' ');
        }
      },
      {
        pattern: /(\d+)\s+([A-Za-z0-9\s]+?)(?:Street|St|Avenue|Ave|Road|Rd|Boulevard|Blvd|Drive|Dr|Lane|Ln|Court|Ct|Circle|Cir|Place|Pl|Square|Sq)\.?(?:\s*(?:#|Apt|Suite|Ste)\.?\s*[A-Za-z0-9]+)?(?:\n|,|$)/i,
        extract: (match) => match[0].split(/[\n,]/)[0].trim()
      },
      {
        pattern: /^([A-Z][A-Z\s]{2,58}[A-Z])$/m,
        extract: (match) => {
          const name = match[1].trim();
          if (name.length > 4 && !name.match(/^(AND|THE|FOR|WITH|FROM|TO|AT|BY|OR|IN|IS|AM|PM)$/)) {
            return name;
          }
          return null;
        }
      },
      {
        pattern: /\(([^)]{5,80})\)/,
        extract: (match) => {
          const text = match[1].trim();
          if (text.match(/\d|Street|St|Avenue|Ave|Road|Rd|Boulevard|Blvd|Drive|Dr|Lane|Ln|[A-Z]{2,}/)) {
            return text;
          }
          return null;
        }
      },
      {
        pattern: /^([A-Za-z0-9][A-Za-z0-9\s,]{4,99})$/m,
        extract: (match) => {
          const line = match[1].trim();
          if (line.length > 5 && (line.includes(' ') || line.match(/Street|St|Avenue|Ave|Road|Rd|Boulevard|Blvd|Drive|Dr|Lane|Ln|Hall|Center|Park|Building|Suite|Floor/i))) {
            return line;
          }
          return null;
        }
      }
    ];
    
    for (const {pattern, extract} of locationPatterns) {
      const match = text.match(pattern);
      if (match) {
        const result = extract(match);
        if (result) {
          let cleaned = result
            .replace(/[,;]+$/, '')
            .replace(/\|.*$/, '')
            .replace(/\s+/g, ' ')
            .trim();
          
          if (cleaned.length > 120) {
            cleaned = cleaned.substring(0, 120);
          }
          
          if (cleaned.length > 3) {
            return cleaned;
          }
        }
      }
    }
    
    return '';
  } catch (error) {
    console.error('Error extracting location:', error);
    return '';
  }
}

function extractRecurrence(text) {
  // Detect simple weekly recurrence patterns (e.g., "every Monday") and
  // return an RRULE string that Google Calendar understands.
  try {
    const dayCodeMap = {
      'monday': 'MO', 'tuesday': 'TU', 'wednesday': 'WE', 'thursday': 'TH',
      'friday': 'FR', 'saturday': 'SA', 'sunday': 'SU',
      'mon': 'MO', 'tue': 'TU', 'tues': 'TU', 'wed': 'WE',
      'thu': 'TH', 'thurs': 'TH', 'fri': 'FR', 'sat': 'SA', 'sun': 'SU'
    };
    
    const patterns = [
      /\b(mondays|tuesdays|wednesdays|thursdays|fridays|saturdays|sundays)\b/i,
      /\b(?:every\s+(?:week\s+)?on\s+|every\s+)(monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tue|tues|wed|thu|thurs|fri|sat|sun)\b/i,
      /\bweekly\s+on\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tue|tues|wed|thu|thurs|fri|sat|sun)\b/i,
      /\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tue|tues|wed|thu|thurs|fri|sat|sun)\s+every\s+week\b/i
    ];
    
    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (match) {
        const dayName = match[1].toLowerCase().replace(/s$/, ''); // Remove trailing 's' if plural
        const dayCode = dayCodeMap[dayName];
        if (dayCode) {
          return `RRULE:FREQ=WEEKLY;BYDAY=${dayCode}`;
        }
      }
    }
    
    return '';
  } catch (error) {
    console.error('Error extracting recurrence:', error);
    return '';
  }
}

function parseEventFromText(text, url) {
  // Main entry: take raw text and the page URL, return structured event data.
  const startTimeData = extractStartTime(text);
  const endTimeData = extractEndTime(text, startTimeData);
  
  // Remove matched time text from input to avoid duplication in location
  let cleanedText = text;
  if (startTimeData.matchedText) {
    cleanedText = cleanedText.replace(startTimeData.matchedText, '');
  }
  if (endTimeData.matchedText) {
    cleanedText = cleanedText.replace(endTimeData.matchedText, '');
  }
  
  return {
    title: extractTitle(text) || 'New Event',
    start: startTimeData.time || '',
    end: endTimeData.time || '',
    location: extractLocation(cleanedText) || '',
    description: text || '',
    link: url || '',
    recurrence: extractRecurrence(text) || ''
  };
}

function createCalendarEvent(eventData) {
  // Build a Google Calendar "render" URL that pre-fills the event form.
  const startFormatted = eventData.start.replace(/[-:]/g, '');
  const endFormatted = eventData.end.replace(/[-:]/g, '');
  
  const calendarUrl = new URL('https://calendar.google.com/calendar/render');
  calendarUrl.searchParams.append('action', 'TEMPLATE');
  calendarUrl.searchParams.append('text', eventData.title);
  calendarUrl.searchParams.append('dates', `${startFormatted}/${endFormatted}`);
  
  if (eventData.location) {
    calendarUrl.searchParams.append('location', eventData.location);
  }
  
  let details = '';
  if (eventData.link) {
    details = `Source: ${eventData.link}\n\n`;
  }
  if (eventData.description) {
    details += eventData.description;
  }
  if (eventData.recurrence) {
    details += `\n\n${eventData.recurrence}`;
  }
  
  if (details.trim()) {
    calendarUrl.searchParams.append('details', details.trim());
  }
  
  return calendarUrl.toString();
}

// Export for use in different contexts
if (typeof module !== 'undefined' && module.exports) {
  // Node.js environment
  module.exports = {
    parseEventFromText,
    extractTitle,
    extractStartTime,
    extractEndTime,
    extractLocation,
    extractRecurrence,
    createCalendarEvent
  };
}
