// Download messages as a CSV file that opens in Excel / Google Sheets
function cell(value) {
    let text = value == null ? '' : String(value)
    if (/^[=+\-@\t\r]/.test(text)) text = `'${text}` // don't let spreadsheets run it as a formula
    return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

export function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function downloadCsv(filename, header, rows) {
    const csv = '﻿' + [ header, ...rows ].map(r => r.map(cell).join(',')).join('\r\n')
    downloadBlob(new Blob([ csv ], { type: 'text/csv;charset=utf-8' }), filename)
}

const aiText = (m) => { try { return JSON.parse(m.message).text || m.message } catch { return m.message } }

export function downloadMessages(filename, messages) {
    const rows = messages
        .filter(m => !m.pending)
        .map(m => [
            m.createdAt ? new Date(m.createdAt).toLocaleString() : '',
            m.sender?._id === 'ai' ? 'AI' : (m.sender?.name || m.sender?.email || ''),
            m.sender?._id === 'ai' ? aiText(m) : m.message,
        ])
    downloadCsv(filename, [ 'Time', 'From', 'Message' ], rows)
}

export const safeFileName = (text = 'chat') =>
    text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'chat'
