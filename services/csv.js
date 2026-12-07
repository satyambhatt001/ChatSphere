// Build CSV that opens cleanly in Excel / Google Sheets.
function cell(value) {
    let text = value == null ? '' : String(value);
    // Stop spreadsheet apps from running text as a formula
    if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
    return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(header, rows) {
    const lines = [ header, ...rows ].map(r => r.map(cell).join(','));
    return '﻿' + lines.join('\r\n'); // BOM so Excel reads UTF-8 (emoji, Hindi, etc.)
}

// AI replies are stored as JSON; export just their text
export function messageText(m) {
    if (m.sender?._id === 'ai') {
        try { return JSON.parse(m.message).text || m.message } catch { return m.message }
    }
    return m.message;
}

export const senderLabel = (m) => (m.sender?._id === 'ai' ? 'AI' : (m.sender?.name || m.sender?.email || ''));
