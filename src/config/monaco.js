// Load Monaco from this app (not a CDN): the dev server's cross-origin
// isolation headers, which WebContainers need, block CDN scripts.
import * as monaco from 'monaco-editor'
import { loader } from '@monaco-editor/react'
import EditorWorker from 'monaco-editor/esm/vs/editor/editor.worker?worker'
import JsonWorker from 'monaco-editor/esm/vs/language/json/json.worker?worker'
import CssWorker from 'monaco-editor/esm/vs/language/css/css.worker?worker'
import HtmlWorker from 'monaco-editor/esm/vs/language/html/html.worker?worker'
import TsWorker from 'monaco-editor/esm/vs/language/typescript/ts.worker?worker'

self.MonacoEnvironment = {
    getWorker(_, label) {
        if (label === 'json') return new JsonWorker()
        if ([ 'css', 'scss', 'less' ].includes(label)) return new CssWorker()
        if ([ 'html', 'handlebars', 'razor' ].includes(label)) return new HtmlWorker()
        if ([ 'typescript', 'javascript' ].includes(label)) return new TsWorker()
        return new EditorWorker()
    },
}

monaco.editor.defineTheme('chatsphere', {
    base: 'vs-dark',
    inherit: true,
    rules: [
        { token: 'comment', foreground: '7C86A3', fontStyle: 'italic' },
        { token: 'keyword', foreground: 'F2A93B' },
        { token: 'string', foreground: '9FD3B0' },
        { token: 'number', foreground: 'E7A0B4' },
    ],
    colors: {
        'editor.background': '#151B36',
        'editor.lineHighlightBackground': '#1E2547',
        'editorLineNumber.foreground': '#4A5486',
        'editorLineNumber.activeForeground': '#C9CEE3',
        'editorCursor.foreground': '#F2A93B',
        'editor.selectionBackground': '#33406F',
        'editorIndentGuide.background1': '#262E57',
        'editorWidget.background': '#1A2140',
        'scrollbarSlider.background': '#262E5780',
    },
})

loader.config({ monaco })

const LANGUAGES = {
    js: 'javascript', jsx: 'javascript', mjs: 'javascript', cjs: 'javascript',
    ts: 'typescript', tsx: 'typescript',
    json: 'json', html: 'html', css: 'css', scss: 'scss', md: 'markdown',
    py: 'python', yml: 'yaml', yaml: 'yaml', sh: 'shell', env: 'ini',
}

export function languageFor(fileName = '') {
    const ext = fileName.split('.').pop().toLowerCase()
    return LANGUAGES[ ext ] || 'plaintext'
}
