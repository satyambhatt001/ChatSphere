import React, { useEffect, useRef } from 'react'

// Strip colour codes and keep only the last redraw of lines that use \r (npm spinners)
// eslint-disable-next-line no-control-regex
const ANSI = /\u001b\[[0-9;?]*[ -/]*[@-~]/g

export function appendOutput(lines, chunk, max = 600) {
    // Terminals end lines with \r\n; a lone \r means "redraw this line" (spinners, progress)
    const text = String(chunk)
        .replace(/\u001b\[1?G/g, '\r') // "move to start of line" = redraw
        .replace(ANSI, '')
        .replace(/\r\n/g, '\n')
    const next = lines.length ? [ ...lines ] : [ '' ]
    text.split('\n').forEach((piece, i) => {
        if (i > 0) next.push('')
        const redraws = piece.split('\r')
        if (redraws.length === 1) {
            next[ next.length - 1 ] += piece
        } else {
            // the line was redrawn: keep what was drawn last (empty if it was cleared)
            next[ next.length - 1 ] = redraws[ redraws.length - 1 ]
        }
    })
    // Drop runs of empty lines left behind by spinners
    const tidy = next.filter((l, i) => !(l.trim() === '' && i > 0 && next[ i - 1 ].trim() === '' && i < next.length - 1))
    return tidy.length > max ? tidy.slice(tidy.length - max) : tidy
}

const TerminalPanel = ({ lines, isOpen, onToggle, onClear, status }) => {
    const bodyRef = useRef(null)

    useEffect(() => {
        if (bodyRef.current) bodyRef.current.scrollTop = bodyRef.current.scrollHeight
    }, [ lines, isOpen ])

    const statusText = {
        idle: 'Not running',
        installing: 'Installing packages…',
        running: 'Running',
        error: 'Stopped with an error',
    }[ status ] || ''

    return (
        <div className={`flex shrink-0 flex-col border-t border-white/10 bg-ink ${isOpen ? 'h-56' : ''}`}>
            <div className="flex items-center gap-3 px-3 py-1.5">
                <button onClick={onToggle} className="flex items-center gap-2 rounded px-1 py-0.5 text-xs font-semibold text-white/80 hover:text-white" aria-expanded={isOpen}>
                    <i className={isOpen ? 'ri-arrow-down-s-line' : 'ri-arrow-up-s-line'} aria-hidden="true"></i>
                    Terminal
                </button>
                <span className="flex items-center gap-1.5 text-xs text-white/50">
                    <span className={`h-1.5 w-1.5 rounded-full ${status === 'running' ? 'bg-emerald-400' : status === 'installing' ? 'bg-saffron' : status === 'error' ? 'bg-red-400' : 'bg-white/30'}`}></span>
                    {statusText}
                </span>
                {isOpen && lines.length > 0 && (
                    <button onClick={onClear} className="ml-auto text-xs text-white/50 hover:text-white">Clear</button>
                )}
            </div>
            {isOpen && (
                <pre ref={bodyRef} className="min-h-0 flex-grow overflow-auto px-4 pb-3 font-mono text-[12px] leading-5 text-white/80">
                    {lines.length ? lines.join('\n') : 'Output from npm install and npm start appears here when you press Run.'}
                </pre>
            )}
        </div>
    )
}

export default TerminalPanel
