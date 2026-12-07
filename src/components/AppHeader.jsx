import React, { useContext, useEffect, useRef, useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import axios from '../config/axios'
import { UserContext } from '../context/user.context'
import Logo from './Logo'
import Avatar from './Avatar'
import { downloadBlob } from '../utils/csv'

export function useCopy() {
    const [ copied, setCopied ] = useState(false)
    const copy = async (text) => {
        try {
            await navigator.clipboard.writeText(text)
        } catch {
            // Fallback for browsers that block the clipboard API
            const el = document.createElement('textarea')
            el.value = text
            document.body.appendChild(el)
            el.select()
            document.execCommand('copy')
            el.remove()
        }
        setCopied(true)
        setTimeout(() => setCopied(false), 1800)
    }
    return [ copied, copy ]
}

const tabClass = ({ isActive }) =>
    `rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${isActive ? 'bg-ink text-white' : 'text-mist hover:bg-sky hover:text-ink'}`

const MenuItem = ({ icon, children, onClick, danger = false }) => (
    <button
        role="menuitem"
        onClick={onClick}
        className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-colors focus:outline-none ${danger
            ? 'text-red-700 hover:bg-red-50 focus:bg-red-50'
            : 'text-ink hover:bg-sky focus:bg-sky'}`}>
        <i className={`${icon} text-base ${danger ? '' : 'text-mist'}`} aria-hidden="true"></i>
        {children}
    </button>
)

const AppHeader = ({ badge = 0 }) => {
    const { user, setUser } = useContext(UserContext)
    const navigate = useNavigate()
    const [ copied, copy ] = useCopy()
    const [ isMenuOpen, setIsMenuOpen ] = useState(false)
    const [ isExporting, setIsExporting ] = useState(false)
    const menuRef = useRef(null)
    const buttonRef = useRef(null)

    // Refresh the profile so the ID is there even for older saved logins
    useEffect(() => {
        axios.get('/users/profile')
            .then(res => res.data.user && setUser(res.data.user))
            .catch(() => { })
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    // Close the menu on outside click or Escape; arrow keys move between items
    useEffect(() => {
        if (!isMenuOpen) return
        const items = () => [ ...(menuRef.current?.querySelectorAll('[role="menuitem"]') || []) ]
        items()[ 0 ]?.focus()
        const onClick = (e) => {
            if (!menuRef.current?.contains(e.target) && !buttonRef.current?.contains(e.target)) setIsMenuOpen(false)
        }
        const onKey = (e) => {
            if (e.key === 'Escape') { setIsMenuOpen(false); buttonRef.current?.focus() }
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault()
                const list = items()
                const i = list.indexOf(document.activeElement)
                const next = e.key === 'ArrowDown' ? (i + 1) % list.length : (i - 1 + list.length) % list.length
                list[ next ]?.focus()
            }
        }
        document.addEventListener('mousedown', onClick)
        document.addEventListener('keydown', onKey)
        return () => {
            document.removeEventListener('mousedown', onClick)
            document.removeEventListener('keydown', onKey)
        }
    }, [ isMenuOpen ])

    function go(path) {
        setIsMenuOpen(false)
        navigate(path)
    }

    async function exportCsv() {
        setIsExporting(true)
        try {
            const res = await axios.get('/users/me/export', { responseType: 'blob' })
            downloadBlob(res.data, `chatsphere-messages-${new Date().toISOString().slice(0, 10)}.csv`)
            setIsMenuOpen(false)
        } catch {
            alert('Couldn’t create the file. Please try again.')
        } finally {
            setIsExporting(false)
        }
    }

    function logout() {
        axios.get('/users/logout').catch(() => { })
        localStorage.removeItem('token')
        setUser(null)
        navigate('/login')
    }

    return (
        <header className="relative z-30 border-b border-line bg-paper">
            <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3 sm:px-6">
                <Logo />
                <nav className="ml-2 flex gap-1" aria-label="Main">
                    <NavLink to="/" end className={tabClass}>
                        Chats
                        {badge > 0 && <span className="ml-1.5 rounded-full bg-saffron px-1.5 py-0.5 text-[11px] text-ink">{badge}</span>}
                    </NavLink>
                    <NavLink to="/projects" className={tabClass}>Projects</NavLink>
                </nav>

                <div className="relative ml-auto">
                    <button
                        ref={buttonRef}
                        onClick={() => setIsMenuOpen(o => !o)}
                        aria-haspopup="menu"
                        aria-expanded={isMenuOpen}
                        aria-label="Account menu"
                        className={`flex items-center gap-2 rounded-xl py-1 pl-1 pr-2 text-sm font-semibold transition-colors ${isMenuOpen ? 'bg-sky' : 'hover:bg-sky'}`}>
                        <Avatar name={user?.name || user?.email} size="sm" />
                        <span className="hidden max-w-[10rem] truncate md:inline">{user?.name || 'Account'}</span>
                        <i className={`ri-arrow-down-s-line text-mist transition-transform ${isMenuOpen ? 'rotate-180' : ''}`} aria-hidden="true"></i>
                    </button>

                    {isMenuOpen && (
                        <div ref={menuRef} role="menu" aria-label="Account"
                            className="absolute right-0 mt-2 w-72 rounded-2xl border border-line bg-paper p-2 shadow-[0_12px_32px_-12px_rgba(26,33,64,0.35)]">
                            <div className="flex items-center gap-3 px-3 pb-3 pt-2">
                                <Avatar name={user?.name || user?.email} size="md" />
                                <div className="min-w-0">
                                    <p className="truncate font-semibold">{user?.name}</p>
                                    <p className="truncate text-xs text-mist">{user?.email}</p>
                                </div>
                            </div>
                            {user?.userCode && (
                                <MenuItem icon={copied ? 'ri-check-line' : 'ri-file-copy-line'} onClick={() => copy(user.userCode)}>
                                    <span className="flex-grow">{copied ? 'Copied!' : 'Copy my ID'}</span>
                                    <span className="font-mono text-xs text-mist">{user.userCode}</span>
                                </MenuItem>
                            )}
                            <MenuItem icon="ri-user-settings-line" onClick={() => go('/account')}>Account settings</MenuItem>
                            <MenuItem icon="ri-lock-password-line" onClick={() => go('/account#password')}>Change password</MenuItem>
                            <MenuItem icon="ri-file-download-line" onClick={exportCsv}>
                                {isExporting ? 'Preparing CSV…' : 'Download my messages (CSV)'}
                            </MenuItem>
                            <div className="my-2 border-t border-line"></div>
                            <MenuItem icon="ri-logout-box-r-line" onClick={logout}>Log out</MenuItem>
                            <MenuItem icon="ri-delete-bin-line" onClick={() => go('/account#delete')} danger>Delete account</MenuItem>
                        </div>
                    )}
                </div>
            </div>
        </header>
    )
}

export default AppHeader
