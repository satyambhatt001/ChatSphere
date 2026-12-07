import React, { useContext, useEffect, useMemo, useRef, useState } from 'react'
import Markdown from 'markdown-to-jsx'
import axios from '../config/axios'
import { UserContext } from '../context/user.context'
import { connectUserSocket, disconnectUserSocket, getUserSocket } from '../config/userSocket'
import AppHeader, { useCopy } from '../components/AppHeader'
import Avatar from '../components/Avatar'
import { apiErrorMessage } from '../utils/apiError'
import { downloadMessages, safeFileName } from '../utils/csv'
import KebabMenu from '../components/KebabMenu'

import { labelOf, firstNameOf } from '../utils/people'

function timeLabel(date) {
    if (!date) return ''
    const d = new Date(date)
    const now = new Date()
    if (d.toDateString() === now.toDateString()) {
        return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
    }
    return d.toLocaleDateString([], { day: 'numeric', month: 'short' })
}

function aiText(message) {
    try { return JSON.parse(message).text || '' } catch { return String(message) }
}

const Chats = () => {
    const { user } = useContext(UserContext)
    const [ chats, setChats ] = useState([])
    const [ incoming, setIncoming ] = useState([])
    const [ outgoing, setOutgoing ] = useState([])
    const [ blocked, setBlocked ] = useState([])
    const [ chatDialog, setChatDialog ] = useState(null) // { type: 'delete' | 'block', conn }
    const [ dialogError, setDialogError ] = useState('')
    const [ isDialogBusy, setIsDialogBusy ] = useState(false)
    const [ notice, setNotice ] = useState('')
    const [ isLoading, setIsLoading ] = useState(true)

    const [ code, setCode ] = useState('')
    const [ requestState, setRequestState ] = useState({ type: '', text: '' })
    const [ isSending, setIsSending ] = useState(false)

    const [ activeId, setActiveId ] = useState(null)
    const [ messages, setMessages ] = useState([])
    const [ draft, setDraft ] = useState('')
    const [ unread, setUnread ] = useState({}) // connectionId -> count
    const [ typing, setTyping ] = useState({}) // connectionId -> true
    const [ aiThinking, setAiThinking ] = useState({}) // connectionId -> true
    const [ chatError, setChatError ] = useState('')

    const [ copied, copy ] = useCopy()
    const messageBox = useRef(null)
    const activeRef = useRef(null)
    const typingState = useRef({ active: false, timer: null, connectionId: null })

    activeRef.current = activeId
    const activeChat = chats.find(c => c._id === activeId)

    function upsert(list, conn) {
        const rest = list.filter(c => c._id !== conn._id)
        return [ conn, ...rest ]
    }

    function applyConnection(conn) {
        // Put the connection in the right list, removing it from the others
        setChats(prev => conn.status === 'accepted' ? upsert(prev, conn) : prev.filter(c => c._id !== conn._id))
        setIncoming(prev => conn.status === 'pending' && conn.direction === 'incoming' ? upsert(prev, conn) : prev.filter(c => c._id !== conn._id))
        setOutgoing(prev => conn.status === 'pending' && conn.direction === 'outgoing' ? upsert(prev, conn) : prev.filter(c => c._id !== conn._id))
    }

    function loadConnections() {
        return axios.get('/connections').then(res => {
            setChats(res.data.chats)
            setIncoming(res.data.incoming)
            setOutgoing(res.data.outgoing)
            setBlocked(res.data.blocked || [])
        }).catch(err => console.log(err))
            .finally(() => setIsLoading(false))
    }

    // ----- realtime -----
    useEffect(() => {
        loadConnections()
        const socket = connectUserSocket()

        socket.on('connect', () => setChatError(''))
        socket.on('connect_error', err => setChatError(`Not connected: ${err.message}`))
        socket.on('connection-update', applyConnection)
        socket.on('connection-removed', ({ _id }) => {
            setIncoming(prev => prev.filter(c => c._id !== _id))
            setOutgoing(prev => prev.filter(c => c._id !== _id))
            setChats(prev => prev.filter(c => c._id !== _id))
            if (activeRef.current === _id) {
                setActiveId(null)
                setNotice('This chat was deleted.')
            }
        })
        socket.on('contact-presence', ({ userId, online }) => {
            setChats(prev => prev.map(c => c.other?._id === userId ? { ...c, online } : c))
        })
        socket.on('dm-message', msg => {
            const cid = msg.connection
            if (cid === activeRef.current) {
                setMessages(prev => {
                    if (prev.some(m => m._id === msg._id)) return prev
                    const withoutPending = msg.clientId ? prev.filter(m => m.clientId !== msg.clientId) : prev
                    return [ ...withoutPending, msg ]
                })
            } else if (msg.sender?._id !== user?._id) {
                setUnread(prev => ({ ...prev, [ cid ]: (prev[ cid ] || 0) + 1 }))
            }
            if (msg.sender?._id !== user?._id) setTyping(prev => ({ ...prev, [ cid ]: false }))
            // Move the chat to the top with a fresh preview
            setChats(prev => {
                const chat = prev.find(c => c._id === cid)
                if (!chat) { loadConnections(); return prev }
                const preview = msg.sender?._id === 'ai' ? aiText(msg.message) : msg.message
                return upsert(prev, { ...chat, lastMessage: { message: preview, sender: msg.sender, createdAt: msg.createdAt }, updatedAt: msg.createdAt })
            })
        })
        const typingTimers = {}
        socket.on('dm-typing', ({ connectionId, isTyping }) => {
            clearTimeout(typingTimers[ connectionId ])
            setTyping(prev => ({ ...prev, [ connectionId ]: isTyping }))
            if (isTyping) {
                typingTimers[ connectionId ] = setTimeout(() => setTyping(prev => ({ ...prev, [ connectionId ]: false })), 5000)
            }
        })
        socket.on('dm-ai-thinking', ({ connectionId, isThinking }) => {
            setAiThinking(prev => ({ ...prev, [ connectionId ]: isThinking }))
        })
        socket.on('dm-error', ({ error }) => setChatError(error))

        return () => disconnectUserSocket()
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    // ----- open a chat -----
    useEffect(() => {
        if (!activeId) return
        setMessages([])
        setChatError('')
        setUnread(prev => ({ ...prev, [ activeId ]: 0 }))
        axios.get(`/connections/${activeId}/messages`)
            .then(res => setMessages(res.data.messages))
            .catch(err => setChatError(apiErrorMessage(err)))
    }, [ activeId ])

    useEffect(() => {
        if (messageBox.current) messageBox.current.scrollTop = messageBox.current.scrollHeight
    }, [ messages, activeId ])

    // ----- actions -----
    function sendRequest(e) {
        e.preventDefault()
        if (!code.trim()) return
        setIsSending(true)
        setRequestState({ type: '', text: '' })
        axios.post('/connections/request', { code })
            .then(res => {
                const conn = res.data.connection
                applyConnection(conn)
                setCode('')
                if (conn.status === 'accepted') {
                    setRequestState({ type: 'ok', text: `You and ${labelOf(conn.other)} can chat now.` })
                    setActiveId(conn._id)
                } else {
                    setRequestState({ type: 'ok', text: `Request sent to ${labelOf(conn.other)}. You can chat once they accept.` })
                }
            })
            .catch(err => {
                const id = err.response?.data?.connectionId
                if (id) setActiveId(id)
                setRequestState({ type: 'error', text: apiErrorMessage(err) })
            })
            .finally(() => setIsSending(false))
    }

    function accept(conn) {
        axios.post(`/connections/${conn._id}/accept`)
            .then(res => {
                applyConnection(res.data.connection)
                setActiveId(res.data.connection._id)
            })
            .catch(err => setRequestState({ type: 'error', text: apiErrorMessage(err) }))
    }

    function removeRequest(conn) {
        axios.delete(`/connections/${conn._id}`)
            .then(() => {
                setIncoming(prev => prev.filter(c => c._id !== conn._id))
                setOutgoing(prev => prev.filter(c => c._id !== conn._id))
            })
            .catch(err => setRequestState({ type: 'error', text: apiErrorMessage(err) }))
    }

    function openChatDialog(type, conn) {
        setDialogError('')
        setChatDialog({ type, conn })
    }

    async function confirmChatDialog() {
        const { type, conn } = chatDialog
        setDialogError('')
        setIsDialogBusy(true)
        try {
            if (type === 'block') {
                await axios.post(`/connections/block/${conn.other._id}`)
                setBlocked(prev => prev.some(b => b._id === conn.other._id) ? prev : [ ...prev, conn.other ])
                setNotice(`You blocked ${labelOf(conn.other)}. They can’t send you requests or add you to projects.`)
            } else {
                await axios.delete(`/connections/${conn._id}/chat`)
                setNotice(`Chat with ${labelOf(conn.other)} deleted.`)
            }
            setChats(prev => prev.filter(c => c._id !== conn._id))
            if (activeId === conn._id) setActiveId(null)
            setChatDialog(null)
        } catch (err) {
            setDialogError(apiErrorMessage(err))
        } finally {
            setIsDialogBusy(false)
        }
    }

    function unblock(person) {
        axios.delete(`/connections/block/${person._id}`)
            .then(() => {
                setBlocked(prev => prev.filter(b => b._id !== person._id))
                setNotice(`You unblocked ${labelOf(person)}. You can send each other requests again.`)
            })
            .catch(err => setRequestState({ type: 'error', text: apiErrorMessage(err) }))
    }

    const chatMenuItems = (conn) => [
        { label: 'Delete chat', icon: 'ri-delete-bin-line', onClick: () => openChatDialog('delete', conn) },
        { label: `Block ${firstNameOf(conn.other)}`, icon: 'ri-forbid-line', danger: true, onClick: () => openChatDialog('block', conn) },
    ]

    function stopTyping() {
        const t = typingState.current
        clearTimeout(t.timer)
        if (t.active) {
            getUserSocket()?.emit('dm-typing', { connectionId: t.connectionId, isTyping: false })
            t.active = false
        }
    }

    function notifyTyping() {
        const t = typingState.current
        if (!t.active || t.connectionId !== activeId) {
            t.connectionId = activeId
            getUserSocket()?.emit('dm-typing', { connectionId: activeId, isTyping: true })
            t.active = true
        }
        clearTimeout(t.timer)
        t.timer = setTimeout(stopTyping, 2000)
    }

    function send() {
        const text = draft.trim()
        if (!text || !activeId) return
        stopTyping()
        const clientId = `c${Date.now()}${Math.random().toString(36).slice(2, 6)}`
        setMessages(prev => [ ...prev, { clientId, connection: activeId, sender: { _id: user._id, name: user.name, email: user.email }, message: text, createdAt: new Date().toISOString(), pending: true } ])
        getUserSocket()?.emit('dm-message', { connectionId: activeId, message: text, clientId })
        setDraft('')
    }

    const totalUnread = useMemo(() => Object.values(unread).reduce((a, b) => a + b, 0) + incoming.length, [ unread, incoming ])

    return (
        <div className="flex h-screen flex-col">
            <AppHeader badge={totalUnread} />

            <div className="mx-auto flex min-h-0 w-full max-w-7xl flex-grow">
                {/* ---------- Sidebar ---------- */}
                <aside className={`${activeId ? 'hidden md:flex' : 'flex'} w-full flex-col border-r border-line bg-paper md:w-[360px] md:shrink-0`}>
                    <div className="border-b border-line p-5">
                        <p className="text-sm text-mist">Your ChatSphere ID</p>
                        <div className="mt-1 flex items-center justify-between gap-3">
                            <span className="font-display text-3xl font-extrabold tracking-wide">{user?.userCode || '…'}</span>
                            <button onClick={() => user?.userCode && copy(user.userCode)} className="btn-ghost border border-line px-3 py-2">
                                <i className={copied ? 'ri-check-line text-emerald-600' : 'ri-file-copy-line'} aria-hidden="true"></i>
                                {copied ? 'Copied' : 'Copy'}
                            </button>
                        </div>
                        <p className="mt-1 text-xs text-mist">Share it with someone so they can send you a chat request.</p>

                        <form onSubmit={sendRequest} className="mt-5">
                            <label htmlFor="add-code" className="label">Start a chat</label>
                            <div className="flex gap-2">
                                <input
                                    id="add-code"
                                    value={code}
                                    onChange={e => setCode(e.target.value.toUpperCase())}
                                    placeholder="CS-XXXXXX"
                                    autoComplete="off"
                                    spellCheck={false}
                                    className="field py-2.5 font-mono tracking-wide placeholder:font-sans placeholder:tracking-normal"
                                />
                                <button type="submit" disabled={isSending || !code.trim()} className="btn-ink shrink-0">
                                    {isSending ? 'Sending…' : 'Send request'}
                                </button>
                            </div>
                            {requestState.text && (
                                <p role={requestState.type === 'error' ? 'alert' : 'status'}
                                    className={`mt-2 text-sm ${requestState.type === 'error' ? 'text-red-700' : 'text-emerald-700'}`}>
                                    {requestState.text}
                                </p>
                            )}
                        </form>
                    </div>

                    <div className="min-h-0 flex-grow overflow-y-auto">
                        {incoming.length > 0 && (
                            <section className="border-b border-line p-3" aria-labelledby="req-title">
                                <h2 id="req-title" className="px-2 pb-2 font-sans text-sm font-semibold">Chat requests</h2>
                                <ul className="flex flex-col gap-1">
                                    {incoming.map(conn => (
                                        <li key={conn._id} className="rounded-2xl bg-saffron-soft p-3">
                                            <div className="flex items-center gap-3">
                                                <Avatar name={labelOf(conn.other)} size="md" />
                                                <div className="min-w-0">
                                                    <p className="truncate font-medium">{labelOf(conn.other)}</p>
                                                    <p className="font-mono text-xs text-mist">{conn.other.userCode}</p>
                                                </div>
                                            </div>
                                            <div className="mt-3 flex gap-2">
                                                <button onClick={() => accept(conn)} className="btn-ink flex-1 py-2">Accept</button>
                                                <button onClick={() => removeRequest(conn)} className="btn flex-1 border border-line bg-paper py-2 hover:border-ink">Decline</button>
                                            </div>
                                        </li>
                                    ))}
                                </ul>
                            </section>
                        )}

                        <section className="p-3" aria-labelledby="chats-title">
                            <h2 id="chats-title" className="px-2 pb-2 font-sans text-sm font-semibold">Chats</h2>
                            {isLoading ? (
                                <p className="px-2 text-sm text-mist">Loading…</p>
                            ) : chats.length === 0 ? (
                                <p className="px-2 text-sm leading-relaxed text-mist">
                                    No chats yet. Enter someone’s ID above, or share yours. Once a request is accepted, the chat appears here.
                                </p>
                            ) : (
                                <ul className="flex flex-col gap-0.5">
                                    {chats.map(conn => {
                                        const isActive = conn._id === activeId
                                        const preview = conn.lastMessage
                                            ? `${conn.lastMessage.sender?._id === user?._id ? 'You: ' : conn.lastMessage.sender?._id === 'ai' ? 'AI: ' : ''}${conn.lastMessage.message}`
                                            : 'Say hello'
                                        return (
                                            <li key={conn._id} className="group relative">
                                                <div className="absolute right-2 top-2 z-10">
                                                    <KebabMenu
                                                        label={`Options for chat with ${labelOf(conn.other)}`}
                                                        items={chatMenuItems(conn)}
                                                        buttonClassName={`flex h-7 w-7 items-center justify-center rounded-md transition-opacity focus:opacity-100 group-hover:opacity-100 aria-expanded:opacity-100 ${isActive ? 'text-white/70 opacity-100 hover:bg-white/10 hover:text-white' : 'text-mist opacity-0 hover:bg-sky-deep hover:text-ink'}`}
                                                    />
                                                </div>
                                                <button
                                                    onClick={() => setActiveId(conn._id)}
                                                    className={`flex w-full items-center gap-3 rounded-2xl p-3 pr-10 text-left transition-colors ${isActive ? 'bg-ink text-white' : 'hover:bg-sky'}`}>
                                                    <Avatar name={labelOf(conn.other)} size="md" online={conn.online} />
                                                    <div className="min-w-0 flex-grow">
                                                        <div className="flex items-baseline justify-between gap-2">
                                                            <p className="truncate font-semibold">{labelOf(conn.other)}</p>
                                                            <span className={`shrink-0 text-xs ${isActive ? 'text-white/60' : 'text-mist'}`}>{timeLabel(conn.lastMessage?.createdAt)}</span>
                                                        </div>
                                                        <div className="flex items-center justify-between gap-2">
                                                            <p className={`truncate text-sm ${isActive ? 'text-white/70' : 'text-mist'}`}>
                                                                {typing[ conn._id ] ? 'typing…' : preview}
                                                            </p>
                                                            {unread[ conn._id ] > 0 && (
                                                                <span className="shrink-0 rounded-full bg-saffron px-1.5 text-xs font-semibold text-ink">{unread[ conn._id ]}</span>
                                                            )}
                                                        </div>
                                                    </div>
                                                </button>
                                            </li>
                                        )
                                    })}
                                </ul>
                            )}
                        </section>

                        {outgoing.length > 0 && (
                            <section className="border-t border-line p-3" aria-labelledby="sent-title">
                                <h2 id="sent-title" className="px-2 pb-2 font-sans text-sm font-semibold">Waiting for a reply</h2>
                                <ul className="flex flex-col gap-0.5">
                                    {outgoing.map(conn => (
                                        <li key={conn._id} className="flex items-center gap-3 rounded-2xl p-3">
                                            <Avatar name={labelOf(conn.other)} size="sm" />
                                            <p className="min-w-0 flex-grow truncate text-sm">{labelOf(conn.other)}</p>
                                            <button onClick={() => removeRequest(conn)} className="text-xs font-medium text-mist hover:text-ink">Cancel</button>
                                        </li>
                                    ))}
                                </ul>
                            </section>
                        )}

                        {blocked.length > 0 && (
                            <section className="border-t border-line p-3" aria-labelledby="blocked-title">
                                <h2 id="blocked-title" className="px-2 pb-2 font-sans text-sm font-semibold">Blocked</h2>
                                <ul className="flex flex-col gap-0.5">
                                    {blocked.map(person => (
                                        <li key={person._id} className="flex items-center gap-3 rounded-2xl p-3">
                                            <Avatar name={labelOf(person)} size="sm" />
                                            <p className="min-w-0 flex-grow truncate text-sm text-mist">{labelOf(person)}</p>
                                            <button onClick={() => unblock(person)} className="text-xs font-semibold text-ink underline decoration-saffron decoration-2 underline-offset-4 hover:text-saffron-deep">Unblock</button>
                                        </li>
                                    ))}
                                </ul>
                            </section>
                        )}
                    </div>
                </aside>

                {/* ---------- Conversation ---------- */}
                <main className={`${activeId ? 'flex' : 'hidden md:flex'} min-w-0 flex-grow flex-col bg-sky`}>
                    {!activeChat ? (
                        <div className="m-auto max-w-sm px-6 text-center">
                            {notice && (
                                <p role="status" className="mb-6 rounded-2xl bg-saffron-soft px-4 py-3 text-sm text-ink">{notice}</p>
                            )}
                            <p className="font-display text-2xl font-bold">Pick a chat</p>
                            <p className="mt-2 text-mist">
                                Or start a new one: ask a friend for their ChatSphere ID and enter it on the left.
                            </p>
                        </div>
                    ) : (
                        <>
                            <header className="flex items-center gap-3 border-b border-line bg-paper px-4 py-3">
                                <button onClick={() => setActiveId(null)} className="rounded-lg p-1.5 text-mist hover:bg-sky hover:text-ink md:hidden" aria-label="Back to chats">
                                    <i className="ri-arrow-left-line text-lg" aria-hidden="true"></i>
                                </button>
                                <Avatar name={labelOf(activeChat.other)} size="md" online={activeChat.online} />
                                <div className="min-w-0">
                                    <h1 className="truncate text-lg font-bold leading-tight">{labelOf(activeChat.other)}</h1>
                                    <p className="text-xs text-mist">
                                        {typing[ activeId ] ? `${firstNameOf(activeChat.other)} is typing…` : activeChat.online ? 'Online now' : 'Offline'}
                                        <span className="ml-2 font-mono">{activeChat.other.userCode}</span>
                                    </p>
                                </div>
                                <button
                                    onClick={() => downloadMessages(`chat-with-${safeFileName(labelOf(activeChat.other))}.csv`, messages)}
                                    disabled={messages.length === 0}
                                    className="btn-ghost ml-auto border border-line px-3 py-2"
                                    title="Download this chat as a CSV file">
                                    <i className="ri-file-download-line" aria-hidden="true"></i>
                                    <span className="hidden sm:inline">Download CSV</span>
                                </button>
                                <KebabMenu
                                    label={`Options for chat with ${labelOf(activeChat.other)}`}
                                    items={chatMenuItems(activeChat)}
                                    buttonClassName="flex h-10 w-10 items-center justify-center rounded-xl border border-line text-lg text-ink hover:bg-sky"
                                />
                            </header>

                            <div ref={messageBox} className="message-box flex min-h-0 flex-grow flex-col gap-3 overflow-y-auto px-4 py-5 sm:px-8">
                                {messages.length === 0 && (
                                    <div className="m-auto max-w-xs text-center">
                                        <p className="font-display text-xl font-bold">Say hello to {firstNameOf(activeChat.other)}</p>
                                        <p className="mt-1 text-sm text-mist">Only the two of you can see this chat. Start a message with @ai to ask the assistant something.</p>
                                    </div>
                                )}
                                {messages.map((msg, i) => {
                                    const mine = msg.sender?._id === user?._id
                                    const ai = msg.sender?._id === 'ai'
                                    return (
                                        <div key={msg._id || msg.clientId || i} className={`flex items-end gap-2 ${mine ? 'flex-row-reverse' : ''}`}>
                                            {ai && <Avatar isAi size="xs" />}
                                            <div className={`flex min-w-0 flex-col ${mine ? 'items-end' : 'items-start'} ${ai ? 'max-w-[85%]' : 'max-w-[70%]'}`}>
                                                {ai ? (
                                                    <div className="ai-message rounded-2xl rounded-bl-md border border-saffron/40 bg-saffron-soft px-4 py-3 text-[15px] leading-relaxed">
                                                        <Markdown children={aiText(msg.message)} />
                                                    </div>
                                                ) : (
                                                    <p className={`whitespace-pre-wrap break-words rounded-2xl px-4 py-2.5 text-[15px] leading-relaxed ${mine ? 'rounded-br-md bg-ink text-white' : 'rounded-bl-md bg-paper'} ${msg.pending ? 'opacity-60' : ''}`}>
                                                        {msg.message}
                                                    </p>
                                                )}
                                                <span className="mt-1 px-1 text-[11px] text-mist">
                                                    {msg.pending ? 'Sending…' : timeLabel(msg.createdAt)}
                                                </span>
                                            </div>
                                        </div>
                                    )
                                })}
                            </div>

                            <p className="h-6 px-5 text-xs text-mist sm:px-9" aria-live="polite">
                                {aiThinking[ activeId ] && (
                                    <span className="inline-flex items-center gap-1.5 font-medium text-saffron-deep">
                                        <i className="ri-sparkling-2-fill animate-pulse" aria-hidden="true"></i>
                                        AI is writing a reply…
                                    </span>
                                )}
                            </p>
                            {chatError && (
                                <p role="alert" className="mx-4 mb-2 rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700 sm:mx-8">{chatError}</p>
                            )}
                            <div className="border-t border-line bg-paper p-3 sm:px-8">
                                <div className="flex items-center gap-2 rounded-2xl border border-line bg-sky px-2 focus-within:border-ink">
                                    <input
                                        value={draft}
                                        onChange={(e) => { setDraft(e.target.value); if (e.target.value) notifyTyping(); else stopTyping() }}
                                        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); send() } }}
                                        aria-label={`Message ${labelOf(activeChat.other)}`}
                                        placeholder={`Message ${firstNameOf(activeChat.other)}, or start with @ai`}
                                        className="min-w-0 flex-grow bg-transparent px-2 py-3 text-[15px] outline-none placeholder:text-mist"
                                    />
                                    <button
                                        onClick={send}
                                        disabled={!draft.trim()}
                                        aria-label="Send message"
                                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-ink text-white transition-colors hover:bg-ink-2 disabled:bg-line disabled:text-mist">
                                        <i className="ri-send-plane-2-fill" aria-hidden="true"></i>
                                    </button>
                                </div>
                            </div>
                        </>
                    )}
                </main>
            </div>
            {chatDialog && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4 backdrop-blur-xs" onClick={() => !isDialogBusy && setChatDialog(null)}>
                    <div role="dialog" aria-modal="true" aria-labelledby="chat-dialog-title"
                        className="w-full max-w-md rounded-3xl bg-paper p-7" onClick={(e) => e.stopPropagation()}
                        onKeyDown={(e) => { if (e.key === 'Escape' && !isDialogBusy) setChatDialog(null) }}>
                        <h2 id="chat-dialog-title" className="text-2xl font-bold">
                            {chatDialog.type === 'block' ? `Block ${labelOf(chatDialog.conn.other)}?` : `Delete chat with ${labelOf(chatDialog.conn.other)}?`}
                        </h2>
                        <p className="mt-2 text-mist">
                            {chatDialog.type === 'block'
                                ? 'The chat and its messages are deleted for both of you. They won’t be able to send you chat requests or add you to projects until you unblock them. They aren’t told they’re blocked.'
                                : 'The chat and all its messages are deleted for both of you. You can send a new chat request later.'}
                        </p>
                        {chatDialog.type === 'delete' && (
                            <p className="mt-3 text-sm text-mist">Want a copy first? Use <span className="font-semibold text-ink">Download CSV</span> in the chat header.</p>
                        )}
                        {dialogError && <p role="alert" className="mt-3 text-sm text-red-700">{dialogError}</p>}
                        <div className="mt-6 flex justify-end gap-2">
                            <button type="button" className="btn-ghost" onClick={() => setChatDialog(null)} autoFocus>Cancel</button>
                            <button onClick={confirmChatDialog} disabled={isDialogBusy} className="btn bg-red-600 text-white hover:bg-red-700">
                                {isDialogBusy ? 'Working…' : chatDialog.type === 'block' ? 'Block' : 'Delete chat'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}

export default Chats
