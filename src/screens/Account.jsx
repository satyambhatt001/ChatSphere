import React, { useContext, useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import axios from '../config/axios'
import { UserContext } from '../context/user.context'
import AppHeader, { useCopy } from '../components/AppHeader'
import Avatar from '../components/Avatar'
import { PasswordField, ErrorNote } from '../components/AuthFields'
import { apiErrorMessage } from '../utils/apiError'
import { downloadBlob } from '../utils/csv'

const Section = ({ id, title, description, children, tone = 'default' }) => (
    <section id={id} className={`scroll-mt-6 rounded-3xl border bg-paper p-6 sm:p-8 ${tone === 'danger' ? 'border-red-200' : 'border-line'}`}>
        <h2 className={`text-xl font-bold ${tone === 'danger' ? 'text-red-700' : ''}`}>{title}</h2>
        {description && <p className="mt-1 text-sm text-mist">{description}</p>}
        <div className="mt-6">{children}</div>
    </section>
)

const Saved = ({ children }) => children ? <p role="status" className="text-sm text-emerald-700">{children}</p> : null

const Account = () => {
    const { user, setUser } = useContext(UserContext)
    const navigate = useNavigate()
    const location = useLocation()
    const [ copied, copy ] = useCopy()

    // Profile
    const [ name, setName ] = useState(user?.name || '')
    const [ nameState, setNameState ] = useState({ error: '', saved: '' })
    useEffect(() => { setName(user?.name || '') }, [ user?.name ])

    // Password
    const [ currentPassword, setCurrentPassword ] = useState('')
    const [ newPassword, setNewPassword ] = useState('')
    const [ pwState, setPwState ] = useState({ error: '', saved: '', busy: false })

    // Export
    const [ exportState, setExportState ] = useState({ error: '', busy: false })

    // Delete
    const [ isDeleteOpen, setIsDeleteOpen ] = useState(false)
    const [ deletePassword, setDeletePassword ] = useState('')
    const [ deleteConfirm, setDeleteConfirm ] = useState('')
    const [ deleteState, setDeleteState ] = useState({ error: '', busy: false })

    // Opened from the menu: jump to the right section
    useEffect(() => {
        const id = location.hash.replace('#', '')
        if (!id) return
        if (id === 'delete') setIsDeleteOpen(true)
        setTimeout(() => {
            document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
            document.querySelector(`#${id} input`)?.focus({ preventScroll: true })
        }, 50)
    }, [ location.hash ])

    function saveName(e) {
        e.preventDefault()
        setNameState({ error: '', saved: '' })
        axios.patch('/users/me', { name })
            .then(res => { setUser(res.data.user); setNameState({ error: '', saved: 'Name saved.' }) })
            .catch(err => setNameState({ error: apiErrorMessage(err), saved: '' }))
    }

    function savePassword(e) {
        e.preventDefault()
        setPwState({ error: '', saved: '', busy: true })
        axios.post('/users/me/password', { currentPassword, newPassword })
            .then(() => {
                setPwState({ error: '', saved: 'Password changed.', busy: false })
                setCurrentPassword('')
                setNewPassword('')
            })
            .catch(err => setPwState({ error: apiErrorMessage(err), saved: '', busy: false }))
    }

    async function exportCsv() {
        setExportState({ error: '', busy: true })
        try {
            const res = await axios.get('/users/me/export', { responseType: 'blob' })
            const day = new Date().toISOString().slice(0, 10)
            downloadBlob(res.data, `chatsphere-messages-${day}.csv`)
            setExportState({ error: '', busy: false })
        } catch (err) {
            setExportState({ error: 'Couldn’t create the file. Please try again.', busy: false })
        }
    }

    function deleteAccount(e) {
        e.preventDefault()
        setDeleteState({ error: '', busy: true })
        axios.delete('/users/me', { data: { password: deletePassword } })
            .then(() => {
                localStorage.removeItem('token')
                setUser(null)
                navigate('/login')
            })
            .catch(err => setDeleteState({ error: apiErrorMessage(err), busy: false }))
    }

    return (
        <div className="min-h-screen">
            <AppHeader />
            <main className="mx-auto max-w-2xl space-y-6 px-4 py-12 sm:px-6">
                <div className="flex items-center gap-4">
                    <Avatar name={user?.name || user?.email} size="md" />
                    <div className="min-w-0">
                        <h1 className="truncate text-3xl font-extrabold">{user?.name || 'Your account'}</h1>
                        <p className="truncate text-mist">{user?.email}</p>
                    </div>
                </div>

                <Section title="Profile" description="Your name is what other people see in chats and projects.">
                    <form onSubmit={saveName} className="space-y-4">
                        <div>
                            <label className="label" htmlFor="name">Name</label>
                            <div className="flex gap-2">
                                <input id="name" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} className="field" />
                                <button type="submit" disabled={!name.trim() || name.trim() === user?.name} className="btn-ink shrink-0">Save</button>
                            </div>
                        </div>
                        <ErrorNote>{nameState.error}</ErrorNote>
                        <Saved>{nameState.saved}</Saved>
                        <div className="grid gap-4 sm:grid-cols-2">
                            <div>
                                <p className="label">Email</p>
                                <p className="rounded-xl bg-sky px-4 py-3 text-ink">{user?.email}</p>
                            </div>
                            <div>
                                <p className="label">ChatSphere ID</p>
                                <button type="button" onClick={() => user?.userCode && copy(user.userCode)}
                                    className="flex w-full items-center justify-between rounded-xl bg-sky px-4 py-3 font-mono tracking-wide hover:bg-sky-deep">
                                    {user?.userCode || '…'}
                                    <span className="font-sans text-sm text-mist">
                                        <i className={copied ? 'ri-check-line text-emerald-600' : 'ri-file-copy-line'} aria-hidden="true"></i> {copied ? 'Copied' : 'Copy'}
                                    </span>
                                </button>
                            </div>
                        </div>
                    </form>
                </Section>

                <Section id="password" title="Password">
                    <form onSubmit={savePassword} className="space-y-4">
                        <PasswordField id="current-password" label="Current password" value={currentPassword} onChange={setCurrentPassword} />
                        <PasswordField id="new-password" label="New password" value={newPassword} onChange={setNewPassword} isNew />
                        <ErrorNote>{pwState.error}</ErrorNote>
                        <Saved>{pwState.saved}</Saved>
                        <button type="submit" disabled={pwState.busy || !currentPassword || newPassword.length < 8} className="btn-ink">
                            {pwState.busy ? 'Saving…' : 'Change password'}
                        </button>
                    </form>
                </Section>

                <Section title="Download your messages" description="Every message from your 1-to-1 chats and your projects, as a CSV file you can open in Excel or Google Sheets.">
                    <button onClick={exportCsv} disabled={exportState.busy} className="btn border border-line bg-paper hover:border-ink">
                        <i className="ri-file-download-line" aria-hidden="true"></i>
                        {exportState.busy ? 'Preparing…' : 'Download CSV'}
                    </button>
                    {exportState.error && <p role="alert" className="mt-3 text-sm text-red-700">{exportState.error}</p>}
                </Section>

                <Section id="delete" title="Delete account" tone="danger"
                    description="This permanently deletes your account and your 1-to-1 chats (for both people). You’ll leave your projects; projects with no one left are deleted. This can’t be undone.">
                    {!isDeleteOpen ? (
                        <button onClick={() => setIsDeleteOpen(true)} className="btn border border-red-300 bg-paper text-red-700 hover:bg-red-50">
                            Delete my account
                        </button>
                    ) : (
                        <form onSubmit={deleteAccount} className="space-y-4">
                            <p className="text-sm">Want a copy first? Use <span className="font-semibold">Download CSV</span> above before you delete.</p>
                            <PasswordField id="delete-password" label="Enter your password to confirm" value={deletePassword} onChange={setDeletePassword} />
                            <div>
                                <label className="label" htmlFor="delete-confirm">Type DELETE to confirm</label>
                                <input id="delete-confirm" value={deleteConfirm} onChange={(e) => setDeleteConfirm(e.target.value)}
                                    autoComplete="off" className="field font-mono" />
                            </div>
                            <ErrorNote>{deleteState.error}</ErrorNote>
                            <div className="flex gap-2">
                                <button type="submit" disabled={deleteState.busy || !deletePassword || deleteConfirm !== 'DELETE'}
                                    className="btn bg-red-600 text-white hover:bg-red-700">
                                    {deleteState.busy ? 'Deleting…' : 'Delete my account forever'}
                                </button>
                                <button type="button" onClick={() => { setIsDeleteOpen(false); setDeletePassword(''); setDeleteConfirm('') }} className="btn-ghost">Cancel</button>
                            </div>
                        </form>
                    )}
                </Section>
            </main>
        </div>
    )
}

export default Account
