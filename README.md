# Auto Calendar Chrome Extension
Payal Mistry
Built at Norse Hacks Hackathon
A Chrome extension that converts selected webpage text into structured calendar events and exports them as universal `.ics` files.

## Overview
This project was developed during the Norse Hacks hackathon to streamline the process of adding events from webpages into personal calendars. Users can highlight event details (such as title, date, time, and location), and the extension automatically parses the information and generates a downloadable calendar file.

## Features
- Extracts event information from selected or pasted text
- Parses unstructured text into structured event data (title, date, time, location, URL)
- Generates standards-compliant `.ics` files
- Compatible with Google Calendar, Apple Calendar, and Outlook
- Provides an interactive popup UI for previewing and editing event details
- Includes fallback parsing for reliability across different websites

## Tech Stack
- JavaScript
- HTML/CSS
- Chrome Extensions API (Manifest V3)
- Chrome APIs: `tabs`, `scripting`, `runtime messaging`, `downloads`

## My Contributions
- Developed the `.ics` file generation system (`ics.js`) for cross-platform calendar compatibility
- Implemented reliable file download handling using the Chrome Downloads API
- Debugged and integrated extension components (popup, content scripts, messaging)
- Designed and implemented the extension UI, including a custom calendar icon

## How It Works
1. Highlight event-related text on a webpage
2. Open the extension popup
3. Review or edit parsed event details
4. Export the event as a `.ics` file
5. Open the file to add it to your calendar

## Future Improvements
- OCR support for extracting event details from images/flyers
- Direct integration with Google Calendar API
- Enhanced natural language parsing for more complex event formats
