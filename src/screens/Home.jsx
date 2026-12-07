import React, { useContext, useState, useEffect, useRef } from 'react'
import { UserContext } from '../context/user.context'
import axios from "../config/axios"
import { useLocation, useNavigate } from 'react-router-dom'
import AppHeader from '../components/AppHeader'
import { AvatarStack } from '../components/Avatar'
import { apiErrorMessage } from '../utils/apiError'
import ProjectMenu from '../components/ProjectMenu'

const Home = () => {

    const { user } = useContext(UserContext)
    const [ isModalOpen, setIsModalOpen ] = useState(false)
    const [ projectName, setProjectName ] = useState('')
    const [ project, setProject ] = useState([])
    const [ isLoading, setIsLoading ] = useState(true)
    const [ createError, setCreateError ] = useState('')
    const [ isCreating, setIsCreating ] = useState(false)
    const nameInputRef = useRef(null)

    // Rename / delete / leave dialogs: { type, project }
    const [ dialog, setDialog ] = useState(null)
    const [ renameValue, setRenameValue ] = useState('')
    const [ dialogError, setDialogError ] = useState('')
    const [ isDialogBusy, setIsDialogBusy ] = useState(false)

    const ownerIdOf = (p) => String(p.owner || p.users?.[ 0 ]?._id || p.users?.[ 0 ] || '')
    const isOwner = (p) => ownerIdOf(p) === String(user?._id)

    function openDialog(type, p) {
        setDialog({ type, project: p })
        setRenameValue(p.name)
        setDialogError('')
    }

    function closeDialog() {
        if (isDialogBusy) return
        setDialog(null)
        setDialogError('')
    }

    async function confirmDialog(e) {
        e?.preventDefault()
        const { type, project: p } = dialog
        setDialogError('')
        setIsDialogBusy(true)
        try {
            if (type === 'rename') {
                const res = await axios.patch(`/projects/${p._id}`, { name: renameValue })
                setProject(prev => prev.map(x => x._id === p._id ? { ...x, name: res.data.project.name } : x))
            } else if (type === 'delete') {
                await axios.delete(`/projects/${p._id}`)
                setProject(prev => prev.filter(x => x._id !== p._id))
            } else if (type === 'leave') {
                await axios.post(`/projects/${p._id}/leave`)
                setProject(prev => prev.filter(x => x._id !== p._id))
            }
            setDialog(null)
        } catch (err) {
            setDialogError(apiErrorMessage(err))
        } finally {
            setIsDialogBusy(false)
        }
    }

    const navigate = useNavigate()
    const location = useLocation()
    const [ notice, setNotice ] = useState(location.state?.notice || '')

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
                setProject((prev) => [ { ...res.data, owner: user._id, users: [ user ] }, ...prev ])
                closeModal()
            })
            .catch((error) => {
                setCreateError(apiErrorMessage(error, 'Couldn’t create the project. Please try again.'))
            })
            .finally(() => setIsCreating(false))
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
        if (!isModalOpen && !dialog) return
        const onKey = (e) => { if (e.key === 'Escape') { closeModal(); closeDialog() } }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [ isModalOpen, dialog ])

    return (
        <div className="min-h-screen">
            <AppHeader />

            <main className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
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

                {notice && (
                    <div role="status" className="mt-6 flex items-center justify-between gap-3 rounded-2xl bg-saffron-soft px-4 py-3 text-sm text-ink">
                        {notice}
                        <button onClick={() => setNotice('')} aria-label="Dismiss" className="text-mist hover:text-ink"><i className="ri-close-line" aria-hidden="true"></i></button>
                    </div>
                )}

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
                            <li key={p._id} className="relative">
                                <button
                                    onClick={() => navigate(`/project`, { state: { project: p } })}
                                    className="group flex h-full w-full flex-col rounded-2xl border border-line bg-paper p-5 pr-14 text-left transition-colors hover:border-ink">
                                    <div className="flex items-start gap-3">
                                        <h2 className="truncate text-xl font-bold">{p.name}</h2>
                                    </div>
                                    <p className="mt-1 text-xs text-mist">{isOwner(p) ? 'Created by you' : 'Shared with you'}</p>
                                    <div className="mt-6 flex items-center gap-3">
                                        <AvatarStack users={(p.users || []).filter(u => u && typeof u === 'object')} />
                                        <span className="text-sm text-mist">
                                            {p.users.length} {p.users.length === 1 ? 'member' : 'members'}
                                        </span>
                                    </div>
                                </button>
                                <ProjectMenu
                                    projectName={p.name}
                                    isOwner={isOwner(p)}
                                    onRename={() => openDialog('rename', p)}
                                    onDelete={() => openDialog('delete', p)}
                                    onLeave={() => openDialog('leave', p)}
                                />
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
            {dialog && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4 backdrop-blur-xs" onClick={closeDialog}>
                    <div role="dialog" aria-modal="true" aria-labelledby="project-dialog-title"
                        className="w-full max-w-md rounded-3xl bg-paper p-7" onClick={(e) => e.stopPropagation()}>
                        {dialog.type === 'rename' ? (
                            <form onSubmit={confirmDialog}>
                                <h2 id="project-dialog-title" className="text-2xl font-bold">Rename project</h2>
                                <p className="mt-1 text-sm text-mist">Everyone in the project sees the new name.</p>
                                <label className="label mt-6" htmlFor="rename-input">Project name</label>
                                <input id="rename-input" autoFocus value={renameValue} maxLength={50}
                                    onChange={(e) => setRenameValue(e.target.value)} className="field" />
                                {dialogError && <p role="alert" className="mt-2 text-sm text-red-700">{dialogError}</p>}
                                <div className="mt-6 flex justify-end gap-2">
                                    <button type="button" className="btn-ghost" onClick={closeDialog}>Cancel</button>
                                    <button type="submit" disabled={isDialogBusy || !renameValue.trim() || renameValue.trim().toLowerCase() === dialog.project.name}
                                        className="btn-ink">{isDialogBusy ? 'Saving…' : 'Save name'}</button>
                                </div>
                            </form>
                        ) : (
                            <div>
                                <h2 id="project-dialog-title" className="text-2xl font-bold">
                                    {dialog.type === 'delete' ? `Delete “${dialog.project.name}”?` : `Leave “${dialog.project.name}”?`}
                                </h2>
                                <p className="mt-2 text-mist">
                                    {dialog.type === 'delete'
                                        ? 'The project, its chat and its files are deleted for everyone. This can’t be undone.'
                                        : 'It disappears from your Projects. Someone in the project can add you back later.'}
                                </p>
                                {dialogError && <p role="alert" className="mt-3 text-sm text-red-700">{dialogError}</p>}
                                <div className="mt-6 flex justify-end gap-2">
                                    <button type="button" className="btn-ghost" onClick={closeDialog} autoFocus>Cancel</button>
                                    <button onClick={confirmDialog} disabled={isDialogBusy} className="btn bg-red-600 text-white hover:bg-red-700">
                                        {isDialogBusy ? 'Working…' : dialog.type === 'delete' ? 'Delete project' : 'Leave project'}
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    )
}

export default Home
