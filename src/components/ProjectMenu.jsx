import React, { useEffect, useRef, useState } from 'react'

// ⋮ menu on a project tile
const ProjectMenu = ({ isOwner, onRename, onDelete, onLeave, projectName }) => {
    const [ open, setOpen ] = useState(false)
    const menuRef = useRef(null)
    const buttonRef = useRef(null)

    useEffect(() => {
        if (!open) return
        const items = () => [ ...(menuRef.current?.querySelectorAll('[role="menuitem"]') || []) ]
        items()[ 0 ]?.focus()
        const onClick = (e) => {
            if (!menuRef.current?.contains(e.target) && !buttonRef.current?.contains(e.target)) setOpen(false)
        }
        const onKey = (e) => {
            if (e.key === 'Escape') { setOpen(false); buttonRef.current?.focus() }
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault()
                const list = items()
                const i = list.indexOf(document.activeElement)
                list[ e.key === 'ArrowDown' ? (i + 1) % list.length : (i - 1 + list.length) % list.length ]?.focus()
            }
        }
        document.addEventListener('mousedown', onClick)
        document.addEventListener('keydown', onKey)
        return () => {
            document.removeEventListener('mousedown', onClick)
            document.removeEventListener('keydown', onKey)
        }
    }, [ open ])

    const pick = (fn) => () => { setOpen(false); fn() }
    const itemClass = 'flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-medium focus:outline-none'

    return (
        <div className="absolute right-3 top-3 z-10">
            <button
                ref={buttonRef}
                onClick={(e) => { e.stopPropagation(); setOpen(o => !o) }}
                aria-haspopup="menu"
                aria-expanded={open}
                aria-label={`Options for ${projectName}`}
                className={`flex h-9 w-9 items-center justify-center rounded-xl text-mist transition-colors hover:bg-sky hover:text-ink ${open ? 'bg-sky text-ink' : ''}`}>
                <i className="ri-more-2-fill text-lg" aria-hidden="true"></i>
            </button>
            {open && (
                <div ref={menuRef} role="menu" aria-label={`${projectName} options`}
                    className="absolute right-0 mt-1 w-48 rounded-2xl border border-line bg-paper p-1.5 shadow-[0_12px_32px_-12px_rgba(26,33,64,0.35)]">
                    {isOwner ? (
                        <>
                            <button role="menuitem" onClick={pick(onRename)} className={`${itemClass} text-ink hover:bg-sky focus:bg-sky`}>
                                <i className="ri-edit-line text-base text-mist" aria-hidden="true"></i>
                                Rename
                            </button>
                            <button role="menuitem" onClick={pick(onDelete)} className={`${itemClass} text-red-700 hover:bg-red-50 focus:bg-red-50`}>
                                <i className="ri-delete-bin-line text-base" aria-hidden="true"></i>
                                Delete project
                            </button>
                        </>
                    ) : (
                        <button role="menuitem" onClick={pick(onLeave)} className={`${itemClass} text-red-700 hover:bg-red-50 focus:bg-red-50`}>
                            <i className="ri-logout-circle-r-line text-base" aria-hidden="true"></i>
                            Leave project
                        </button>
                    )}
                </div>
            )}
        </div>
    )
}

export default ProjectMenu
