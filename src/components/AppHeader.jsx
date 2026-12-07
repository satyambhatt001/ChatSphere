import React, { useContext, useEffect, useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import axios from '../config/axios'
import { UserContext } from '../context/user.context'
import Logo from './Logo'
import Avatar from './Avatar'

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

const AppHeader = ({ badge = 0 }) => {
    const { user, setUser } = useContext(UserContext)
    const navigate = useNavigate()
    const [ copied, copy ] = useCopy()

    // Refresh the profile so the ID is there even for older saved logins
    useEffect(() => {
        axios.get('/users/profile')
            .then(res => res.data.user && setUser(res.data.user))
            .catch(() => { })
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    function logout() {
        axios.get('/users/logout').catch(() => { })
        localStorage.removeItem('token')
        setUser(null)
        navigate('/login')
    }

    return (
        <header className="border-b border-line bg-paper">
            <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3 sm:px-6">
                <Logo />
                <nav className="ml-2 flex gap-1" aria-label="Main">
                    <NavLink to="/" end className={tabClass}>
                        Chats
                        {badge > 0 && <span className="ml-1.5 rounded-full bg-saffron px-1.5 py-0.5 text-[11px] text-ink">{badge}</span>}
                    </NavLink>
                    <NavLink to="/projects" className={tabClass}>Projects</NavLink>
                </nav>

                <div className="ml-auto flex items-center gap-2">
                    {user?.userCode && (
                        <button
                            onClick={() => copy(user.userCode)}
                            title="Copy your ChatSphere ID"
                            className="hidden items-center gap-2 rounded-lg border border-line px-3 py-1.5 text-sm hover:border-ink sm:inline-flex">
                            <span className="text-mist">Your ID</span>
                            <span className="font-mono font-medium tracking-wide">{user.userCode}</span>
                            <i className={copied ? 'ri-check-line text-emerald-600' : 'ri-file-copy-line text-mist'} aria-hidden="true"></i>
                            <span className="sr-only" aria-live="polite">{copied ? 'Copied' : ''}</span>
                        </button>
                    )}
                    <NavLink to="/account" title="Account settings"
                        className={({ isActive }) => `flex items-center gap-2 rounded-lg py-1 pl-1 pr-2 text-sm font-semibold transition-colors ${isActive ? 'bg-ink text-white' : 'text-ink hover:bg-sky'}`}>
                        <Avatar name={user?.name || user?.email} size="sm" />
                        <span className="hidden md:inline">Account</span>
                    </NavLink>
                    <button onClick={logout} className="btn-ghost px-3" aria-label="Log out" title="Log out">
                        <i className="ri-logout-box-r-line" aria-hidden="true"></i>
                        <span className="hidden md:inline">Log out</span>
                    </button>
                </div>
            </div>
        </header>
    )
}

export default AppHeader
