import React, { useEffect, useRef, useState } from 'react'

// A small ⋮ button with a list of actions: items = [{ label, icon, onClick, danger }]
const KebabMenu = ({ label, items, buttonClassName = '', align = 'right' }) => {
    const [ open, setOpen ] = useState(false)
    const menuRef = useRef(null)
    const buttonRef = useRef(null)

    useEffect(() => {
        if (!open) return
        const list = () => [ ...(menuRef.current?.querySelectorAll('[role="menuitem"]') || []) ]
        list()[ 0 ]?.focus()
        const onClick = (e) => {
            if (!menuRef.current?.contains(e.target) && !buttonRef.current?.contains(e.target)) setOpen(false)
        }
        const onKey = (e) => {
            if (e.key === 'Escape') { setOpen(false); buttonRef.current?.focus() }
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault()
                const all = list()
                const i = all.indexOf(document.activeElement)
                all[ e.key === 'ArrowDown' ? (i + 1) % all.length : (i - 1 + all.length) % all.length ]?.focus()
            }
        }
        document.addEventListener('mousedown', onClick)
        document.addEventListener('keydown', onKey)
        return () => {
            document.removeEventListener('mousedown', onClick)
            document.removeEventListener('keydown', onKey)
        }
    }, [ open ])

    return (
        <div className="relative">
            <button
                ref={buttonRef}
                onClick={(e) => { e.stopPropagation(); setOpen(o => !o) }}
                aria-haspopup="menu"
                aria-expanded={open}
                aria-label={label}
                title={label}
                className={buttonClassName}>
                <i className="ri-more-2-fill" aria-hidden="true"></i>
            </button>
            {open && (
                <div ref={menuRef} role="menu" aria-label={label}
                    className={`absolute z-40 mt-1 w-44 rounded-2xl border border-line bg-paper p-1.5 shadow-[0_12px_32px_-12px_rgba(26,33,64,0.35)] ${align === 'right' ? 'right-0' : 'left-0'}`}>
                    {items.map(item => (
                        <button
                            key={item.label}
                            role="menuitem"
                            onClick={(e) => { e.stopPropagation(); setOpen(false); item.onClick() }}
                            className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-medium focus:outline-none ${item.danger
                                ? 'text-red-700 hover:bg-red-50 focus:bg-red-50'
                                : 'text-ink hover:bg-sky focus:bg-sky'}`}>
                            <i className={`${item.icon} text-base ${item.danger ? '' : 'text-mist'}`} aria-hidden="true"></i>
                            {item.label}
                        </button>
                    ))}
                </div>
            )}
        </div>
    )
}

export default KebabMenu
