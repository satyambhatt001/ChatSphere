import React from 'react'

// Muted tones that sit well next to ink and saffron
const TONES = [
    'bg-[#5B6CC8] text-white',
    'bg-[#3E8F86] text-white',
    'bg-[#B5647A] text-white',
    'bg-[#7A6AB8] text-white',
    'bg-[#4F7FA8] text-white',
    'bg-[#8A7B4E] text-white',
]

function toneFor(key = '') {
    let hash = 0
    for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) | 0
    return TONES[ Math.abs(hash) % TONES.length ]
}

export function initialsOf(label = '') {
    const name = (label.includes('@') ? label.split('@')[ 0 ] : label) || '?'
    const parts = name.split(/[\s._\-+]/).filter(Boolean)
    const letters = parts.length > 1 ? parts[ 0 ][ 0 ] + parts[ 1 ][ 0 ] : name.slice(0, 2)
    return letters.toUpperCase()
}

const SIZES = {
    xs: 'h-6 w-6 text-[10px]',
    sm: 'h-8 w-8 text-xs',
    md: 'h-10 w-10 text-sm',
}

const Avatar = ({ name, email, isAi = false, size = 'sm', online = false, className = '' }) => {
    const label = name || email || ''
    const tone = isAi ? 'bg-saffron text-ink' : toneFor(label)
    return (
        <span
            title={isAi ? 'AI assistant' : online ? `${label} (online)` : label}
            className={`relative inline-flex shrink-0 select-none items-center justify-center rounded-full font-semibold ${SIZES[ size ]} ${tone} ${className}`}>
            {isAi ? <i className="ri-sparkling-2-fill" aria-hidden="true"></i> : initialsOf(label)}
            {online && (
                <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-paper">
                    <span className="sr-only">online</span>
                </span>
            )}
        </span>
    )
}

export const AvatarStack = ({ users = [], max = 4, size = 'xs', onlineIds }) => {
    const shown = users.slice(0, max)
    const extra = users.length - shown.length
    return (
        <div className="flex -space-x-1.5">
            {shown.map(u => (
                <Avatar key={u._id || u.email || u} name={u.name || u.email || u.phone || String(u)} size={size} online={onlineIds?.has(String(u._id))} className="ring-2 ring-paper" />
            ))}
            {extra > 0 && (
                <span className={`inline-flex items-center justify-center rounded-full bg-sky-deep font-semibold text-ink ring-2 ring-paper ${SIZES[ size ]}`}>
                    +{extra}
                </span>
            )}
        </div>
    )
}

export default Avatar
