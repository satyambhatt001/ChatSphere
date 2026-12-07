import React from 'react'

export const LogoMark = ({ className = 'h-8 w-8' }) => (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
        <rect width="32" height="32" rx="9" fill="#1A2140" />
        <ellipse cx="16" cy="16" rx="11" ry="5.5" fill="none" stroke="#8C96C2" strokeWidth="1.6" transform="rotate(-25 16 16)" />
        <circle cx="16" cy="16" r="4.5" fill="#FFFFFF" />
        <circle cx="25.2" cy="11.6" r="2.6" fill="#F2A93B" />
    </svg>
)

const Logo = ({ light = false }) => (
    <span className="inline-flex items-center gap-2.5">
        <LogoMark />
        <span className={`font-display text-xl font-extrabold tracking-tight ${light ? 'text-white' : 'text-ink'}`}>
            ChatSphere
        </span>
    </span>
)

export default Logo
