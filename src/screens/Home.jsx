import React, { useContext, useState, useEffect, useRef } from 'react'
import { UserContext } from '../context/user.context'
import axios from "../config/axios"
import { useNavigate } from 'react-router-dom'
import Logo from '../components/Logo'
import Avatar, { AvatarStack } from '../components/Avatar'
import { apiErrorMessage } from '../utils/apiError'

const Home = () => {

    const { user, setUser } = useContext(UserContext)
    const [ isModalOpen, setIsModalOpen ] = useState(false)
    const [ projectName, setProjectName ] = useState('')
    const [ project, setProject ] = useState([])
    const [ isLoading, setIsLoading ] = useState(true)
    const [ createError, setCreateError ] = useState('')
    const [ isCreating, setIsCreating ] = useState(false)
    const nameInputRef = useRef(null)

    const navigate = useNavigate()

    function openModal() {
        setIsModalOpen(true)
        setTimeout(() => nameInputRef.current?.focus(), 0)
    }

    function closeModal() {
        setIsModalOpen(false)
        setCreateError('')
        setProjectName('')
    }

    function createProject(e) {
        e.preventDefault()
        setCreateError('')
        if (!projectName.trim()) {
            setCreateError('Give your project a name.')
            return
        }
        setIsCreating(true)

        axios.post('/projects/create', {
            name: projectName.trim(),
        })
            .then((res) => {
                // Show the new project right away
                setProject((prev) => [ { ...res.data, users: [ user ] }, ...prev ])
                closeModal()
            })
            .catch((error) => {
                setCreateError(apiErrorMessage(error, 'Couldn’t create the project. Please try again.'))
            })
            .finally(() => setIsCreating(false))
    }

    function logout() {
        axios.get('/users/logout').catch(() => { /* log out locally either way */ })
        localStorage.removeItem('token')
        setUser(null)
        navigate('/login')
    }

    useEffect(() => {
        const loadProjects = () => {
            axios.get('/projects/all').then((res) => {
                setProject(res.data.projects)
            }).catch(err => {
                console.log(err)
            }).finally(() => setIsLoading(false))
        }

        loadProjects()
        // Re-check when you come back to this window, so projects someone
        // just shared with you show up without a manual refresh
        window.addEventListener('focus', loadProjects)
        return () => window.removeEventListener('focus', loadProjects)
    }, [])

    useEffect(() => {
        if (!isModalOpen) return
        const onKey = (e) => { if (e.key === 'Escape') closeModal() }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    }, [ isModalOpen ])

    return (
        <div className="min-h-screen">
            <header className="border-b border-line bg-paper">
                <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
                    <Logo />
                    <div className="flex items-center gap-3">
                        <span className="hidden text-sm text-mist sm:inline">{user?.email}</span>
                        <Avatar email={user?.email} size="sm" />
                        <button onClick={logout} className="btn-ghost">
                            <i className="ri-logout-box-r-line" aria-hidden="true"></i>
                            Log out
                        </button>
                    </div>
                </div>
            </header>

            <main className="mx-auto max-w-6xl px-6 py-12">
                <div className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <h1 className="text-4xl font-extrabold">Your projects</h1>
                        <p className="mt-1 text-mist">Each project has its own chat, files, and collaborators.</p>
                    </div>
                    <button onClick={openModal} className="btn-primary px-5 py-3">
                        <i className="ri-add-line text-base" aria-hidden="true"></i>
                        New project
                    </button>
                </div>

                {isLoading ? (
                    <p className="mt-16 text-mist">Loading your projects…</p>
                ) : project.length === 0 ? (
                    <div className="mt-12 rounded-3xl border-2 border-dashed border-line px-8 py-16 text-center">
                        <h2 className="text-2xl font-bold">No projects yet</h2>
                        <p className="mx-auto mt-2 max-w-md text-mist">
                            Create a project, invite your teammates, and start chatting. Mention @ai in a message to get code written for you.
                        </p>
                        <button onClick={openModal} className="btn-ink mt-6 px-5 py-3">Create your first project</button>
                    </div>
                ) : (
                    <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {project.map((p) => (
                            <li key={p._id}>
                                <button
                                    onClick={() => navigate(`/project`, { state: { project: p } })}
                                    className="group flex h-full w-full flex-col rounded-2xl border border-line bg-paper p-5 text-left transition-colors hover:border-ink">
                                    <div className="flex items-start justify-between gap-3">
                                        <h2 className="truncate text-xl font-bold">{p.name}</h2>
                                        <i className="ri-arrow-right-up-line text-lg text-mist transition-colors group-hover:text-ink" aria-hidden="true"></i>
                                    </div>
                                    <div className="mt-8 flex items-center gap-3">
                                        <AvatarStack users={(p.users || []).filter(u => u && u.email)} />
                                        <span className="text-sm text-mist">
                                            {p.users.length} {p.users.length === 1 ? 'member' : 'members'}
                                        </span>
                                    </div>
                                </button>
                            </li>
                        ))}
                    </ul>
                )}
            </main>

            {isModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4 backdrop-blur-xs" onClick={closeModal}>
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="new-project-title"
                        className="w-full max-w-md rounded-3xl bg-paper p-7"
                        onClick={(e) => e.stopPropagation()}>
                        <h2 id="new-project-title" className="text-2xl font-bold">New project</h2>
                        <p className="mt-1 text-sm text-mist">Names are unique across ChatSphere, so pick something specific.</p>
                        <form onSubmit={createProject} className="mt-6">
                            <label className="label" htmlFor="project-name">Project name</label>
                            <input
                                id="project-name"
                                ref={nameInputRef}
                                onChange={(e) => setProjectName(e.target.value)}
                                value={projectName}
                                type="text"
                                className="field"
                                placeholder="e.g. weather-app"
                            />
                            {createError && (
                                <p role="alert" className="mt-2 text-sm text-red-700">{createError}</p>
                            )}
                            <div className="mt-6 flex justify-end gap-2">
                                <button type="button" className="btn-ghost" onClick={closeModal}>Cancel</button>
                                <button type="submit" disabled={isCreating} className="btn-ink">
                                    {isCreating ? 'Creating…' : 'Create project'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    )
}

export default Home
