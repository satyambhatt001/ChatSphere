import React, { useState, useEffect, useContext, useRef } from 'react'
import { UserContext } from '../context/user.context'
import { useNavigate, useLocation } from 'react-router-dom'
import axios from '../config/axios'
import { initializeSocket, receiveMessage, sendMessage, getSocket, disconnectSocket } from '../config/socket'
import Markdown from 'markdown-to-jsx'
import { getWebContainer } from '../config/webContainer'
import Avatar, { AvatarStack } from '../components/Avatar'
import Editor from '@monaco-editor/react'
import hljs from 'highlight.js/lib/common'
import 'highlight.js/styles/nord.css'
import { languageFor } from '../config/monaco'
import TerminalPanel, { appendOutput } from '../components/TerminalPanel'
import KebabMenu from '../components/KebabMenu'

import { labelOf, firstNameOf } from '../utils/people'
import { downloadMessages, safeFileName } from '../utils/csv'



function SyntaxHighlightedCode(props) {
    const ref = useRef(null)

    React.useEffect(() => {
        if (ref.current && props.className?.includes('lang-')) {
            hljs.highlightElement(ref.current)

            // hljs won't reprocess the element unless this attribute is removed
            ref.current.removeAttribute('data-highlighted')
        }
    }, [ props.className, props.children ])

    return <code {...props} ref={ref} />
}


const Project = () => {

    const location = useLocation()
    const navigate = useNavigate()

    // Opening /project directly (e.g. after a refresh) has no project data - go home instead of crashing
    if (!location.state?.project) {
        return <RedirectHome navigate={navigate} />
    }

    return <ProjectView location={location} />
}

function RedirectHome({ navigate }) {
    useEffect(() => { navigate('/projects') }, [ navigate ])
    return null
}

const ProjectView = ({ location }) => {

    const navigate = useNavigate()

    const [ isSidePanelOpen, setIsSidePanelOpen ] = useState(false)
    const [ isModalOpen, setIsModalOpen ] = useState(false)
    const [ selectedUserId, setSelectedUserId ] = useState(new Set()) // Initialized as Set
    const [ project, setProject ] = useState(location.state.project)
    const [ message, setMessage ] = useState('')
    const { user } = useContext(UserContext)
    const messageBox = React.createRef()

    const [ users, setUsers ] = useState([]) // your chat contacts
    const [ collabCode, setCollabCode ] = useState('')
    const [ collabError, setCollabError ] = useState('')
    const [ chatError, setChatError ] = useState('')
    const [ isAdding, setIsAdding ] = useState(false)
    const [ messages, setMessages ] = useState([]) // New state variable for messages
    const [ fileTree, setFileTree ] = useState({})

    const [ currentFile, setCurrentFile ] = useState(null)
    const [ openFiles, setOpenFiles ] = useState([])

    const [ webContainer, setWebContainer ] = useState(null)
    const [ iframeUrl, setIframeUrl ] = useState(null)

    const [ runProcess, setRunProcess ] = useState(null)

    const [ onlineIds, setOnlineIds ] = useState(new Set())
    const [ typingUsers, setTypingUsers ] = useState({}) // userId -> display name
    const [ aiThinking, setAiThinking ] = useState(false)
    const [ terminalLines, setTerminalLines ] = useState([])
    const [ isTerminalOpen, setIsTerminalOpen ] = useState(false)
    const typingState = useRef({ active: false, timer: null })
    const saveTimer = useRef(null)
    const serverReadyBound = useRef(false)

    const handleUserClick = (id) => {
        setSelectedUserId(prevSelectedUserId => {
            const newSelectedUserId = new Set(prevSelectedUserId);
            if (newSelectedUserId.has(id)) {
                newSelectedUserId.delete(id);
            } else {
                newSelectedUserId.add(id);
            }

            return newSelectedUserId;
        });


    }


    function refreshProject() {
        return axios.get(`/projects/get-project/${location.state.project._id}`).then(res => {
            setProject(res.data.project)
            return res.data.project
        })
    }

    function addCollaborators() {
        setCollabError('')

        if (selectedUserId.size === 0) {
            setCollabError('Select at least one user to add.')
            return
        }

        setIsAdding(true)
        axios.put("/projects/add-user", {
            projectId: location.state.project._id,
            users: Array.from(selectedUserId)
        }).then(() => refreshProject())
            .then(() => {
                // Show the updated collaborator list right away
                setSelectedUserId(new Set())
                setIsModalOpen(false)
                setIsSidePanelOpen(true)
            })
            .catch(err => {
                const data = err.response?.data
                setCollabError(
                    data?.error || data?.errors?.[0]?.msg ||
                    (typeof data === 'string' && data) ||
                    'Could not add collaborators. Please try again.'
                )
            })
            .finally(() => setIsAdding(false))
    }

    function closeCollabModal() {
        setIsModalOpen(false)
        setSelectedUserId(new Set())
        setCollabError('')
        setCollabCode('')
    }

    function addByCode(e) {
        e.preventDefault()
        if (!collabCode.trim()) return
        setCollabError('')
        setIsAdding(true)
        axios.put('/projects/add-user-by-code', {
            projectId: location.state.project._id,
            code: collabCode,
        }).then(res => {
            setProject(res.data.project)
            closeCollabModal()
            setIsSidePanelOpen(true)
        }).catch(err => {
            const data = err.response?.data
            setCollabError(data?.error || data?.errors?.[ 0 ]?.msg || 'Could not add that person. Please try again.')
        }).finally(() => setIsAdding(false))
    }

    // Users who aren't in this project yet
    const memberIds = new Set((project.users || []).map(u => (typeof u === 'string' ? u : u._id)))
    const availableUsers = users.filter(u => !memberIds.has(u._id))

    // Add a message unless one with the same _id is already shown
    const addMessage = (msg) => {
        setMessages(prev => (msg._id && prev.some(m => m._id === msg._id)) ? prev : [ ...prev, msg ])
    }

    function stopTyping() {
        const t = typingState.current
        clearTimeout(t.timer)
        if (t.active) {
            sendMessage('typing', { isTyping: false })
            t.active = false
        }
    }

    function notifyTyping() {
        const t = typingState.current
        if (!t.active) {
            sendMessage('typing', { isTyping: true })
            t.active = true
        }
        clearTimeout(t.timer)
        t.timer = setTimeout(stopTyping, 2000)
    }

    function openFile(file) {
        setCurrentFile(file)
        setOpenFiles(prev => prev.includes(file) ? prev : [ ...prev, file ])
    }

    const send = () => {
        const text = message.trim()
        if (!text) return
        stopTyping()

        sendMessage('project-message', { message: text })
        // Show our own message immediately (the server sends it to everyone else)
        setMessages(prevMessages => [ ...prevMessages, { sender: { _id: user._id, name: user.name, email: user.email }, message: text } ])
        setMessage("")
    }

    function WriteAiMessage(message) {

        let messageObject
        try {
            messageObject = JSON.parse(message)
        } catch {
            messageObject = { text: String(message) }
        }

        return (
            <div
                className='ai-message w-full overflow-auto rounded-2xl rounded-bl-md border border-saffron/40 bg-saffron-soft px-4 py-3 text-[15px] leading-relaxed text-ink'
            >
                <Markdown
                    children={messageObject.text || ''}
                    options={{
                        overrides: {
                            code: SyntaxHighlightedCode,
                        },
                    }}
                />
                {Array.isArray(messageObject.changedFiles) && messageObject.changedFiles.length > 0 && (
                    <div className='mt-3 flex flex-wrap items-center gap-1.5 border-t border-saffron/30 pt-2.5'>
                        <span className='text-xs font-medium text-saffron-deep'>Updated</span>
                        {messageObject.changedFiles.map(f => (
                            <button key={f} onClick={() => openFile(f)}
                                className='rounded-md bg-white/80 px-2 py-0.5 font-mono text-xs text-ink hover:bg-white'>
                                {f}
                            </button>
                        ))}
                    </div>
                )}
            </div>)
    }

    useEffect(() => {

        initializeSocket(project._id)

        if (!webContainer) {
            getWebContainer().then(container => {
                setWebContainer(container)
                console.log("container started")
            })
        }


        receiveMessage('project-message', data => {

            console.log(data)
            
            if (data.sender._id == 'ai') {

                let message = {}
                try { message = JSON.parse(data.message) } catch { /* plain text */ }

                if (message.fileTree) {
                    setFileTree(message.fileTree)
                    const changed = message.changedFiles?.length ? message.changedFiles : Object.keys(message.fileTree)
                    if (changed[ 0 ]) openFile(changed[ 0 ])
                }
                addMessage(data)
            } else {
                // They sent it, so they're not typing any more
                setTypingUsers(prev => {
                    if (!prev[ data.sender?._id ]) return prev
                    const next = { ...prev }
                    delete next[ data.sender._id ]
                    return next
                })
                addMessage(data)
            }
        })


        const socket = getSocket()
        socket.on('connect', () => setChatError(''))
        socket.on('connect_error', err => setChatError(`Chat not connected: ${err.message}`))
        socket.on('message-error', data => setChatError(data?.error || 'Message could not be sent.'))
        socket.on('presence', data => setOnlineIds(new Set(data?.online || [])))
        socket.on('removed-from-project', () => {
            navigate('/projects', { state: { notice: `You were removed from “${location.state.project.name}”.` } })
        })
        socket.on('ai-thinking', data => setAiThinking(Boolean(data?.isThinking)))

        // Clear a typing indicator if we stop hearing from that person
        const typingTimeouts = {}
        socket.on('typing', ({ user: who, isTyping }) => {
            if (!who?._id) return
            clearTimeout(typingTimeouts[ who._id ])
            setTypingUsers(prev => {
                const next = { ...prev }
                if (isTyping) next[ who._id ] = firstNameOf(who)
                else delete next[ who._id ]
                return next
            })
            if (isTyping) {
                typingTimeouts[ who._id ] = setTimeout(() => {
                    setTypingUsers(prev => {
                        const next = { ...prev }
                        delete next[ who._id ]
                        return next
                    })
                }, 5000)
            }
        })

        // Load earlier messages
        axios.get(`/projects/messages/${location.state.project._id}`).then(res => {
            setMessages(prev => {
                const shown = new Set(prev.map(m => m._id).filter(Boolean))
                const history = (res.data.messages || []).filter(m => !shown.has(m._id))
                return [ ...history, ...prev ]
            })
        }).catch(err => console.log(err))

        refreshProject().then(p => {
            const tree = p?.fileTree || {}
            setFileTree(tree)
            // Open the first file so the editor isn't empty
            const first = Object.keys(tree).find(f => !f.endsWith('package-lock.json')) || Object.keys(tree)[ 0 ]
            if (first) openFile(first)
        }).catch(err => console.log(err))

        // Your chat contacts, for quick picking in "Add collaborators"
        axios.get('/connections').then(res => {

            setUsers((res.data.chats || []).map(c => c.other))

        }).catch(err => {

            console.log(err)

        })

        // Close the chat connection when leaving the page (or on hot reload)
        return () => disconnectSocket()

    }, [])

    function saveFileTree(ft) {
        axios.put('/projects/update-file-tree', {
            projectId: project._id,
            fileTree: ft
        }).then(res => {
            console.log(res.data)
        }).catch(err => {
            console.log(err)
        })
    }


    const [ runStatus, setRunStatus ] = useState('idle') // idle | installing | running

    // ---------- Remove / block collaborators (owner only) ----------
    const ownerId = String(project.owner || project.users?.[ 0 ]?._id || project.users?.[ 0 ] || '')
    const amOwner = ownerId === String(user?._id)
    const [ memberDialog, setMemberDialog ] = useState(null) // { type: 'remove' | 'block', member }
    const [ memberError, setMemberError ] = useState('')
    const [ isMemberBusy, setIsMemberBusy ] = useState(false)

    async function confirmMemberAction() {
        const { type, member } = memberDialog
        setMemberError('')
        setIsMemberBusy(true)
        try {
            const res = type === 'block'
                ? await axios.post(`/projects/${project._id}/members/${member._id}/block`)
                : await axios.delete(`/projects/${project._id}/members/${member._id}`)
            setProject(res.data.project)
            setMemberDialog(null)
        } catch (err) {
            const data = err.response?.data
            setMemberError(data?.error || 'Something went wrong. Please try again.')
        } finally {
            setIsMemberBusy(false)
        }
    }

    async function unblock(member) {
        try {
            const res = await axios.delete(`/projects/${project._id}/blocked/${member._id}`)
            setProject(res.data.project)
        } catch (err) {
            console.log(err)
        }
    }

    // ---------- Rename / delete files ----------
    const [ fileDialog, setFileDialog ] = useState(null) // { type: 'rename' | 'delete', file }
    const [ newFileName, setNewFileName ] = useState('')
    const [ fileError, setFileError ] = useState('')

    function openFileDialog(type, file) {
        setFileDialog({ type, file })
        setNewFileName(file)
        setFileError('')
    }

    function renameFile(e) {
        e.preventDefault()
        const from = fileDialog.file
        const to = newFileName.trim()
        if (!to) return setFileError('Enter a file name.')
        if (to === from) return setFileDialog(null)
        if (/[\/\\]/.test(to)) return setFileError('File names can’t contain / or \\.')
        if (to.length > 100) return setFileError('That name is too long.')
        if (fileTree[ to ]) return setFileError(`There’s already a file called ${to}.`)

        // Rebuild the tree with the new name, keeping the file order
        const ft = Object.fromEntries(Object.entries(fileTree).map(([ name, value ]) => [ name === from ? to : name, value ]))
        setFileTree(ft)
        saveFileTree(ft)
        setOpenFiles(prev => prev.map(f => f === from ? to : f))
        if (currentFile === from) setCurrentFile(to)
        webContainer?.fs.rm(from).catch(() => { })
        setFileDialog(null)
    }

    function deleteFile() {
        const target = fileDialog.file
        const ft = { ...fileTree }
        delete ft[ target ]
        setFileTree(ft)
        saveFileTree(ft)
        const remaining = openFiles.filter(f => f !== target)
        setOpenFiles(remaining)
        if (currentFile === target) setCurrentFile(remaining[ remaining.length - 1 ] || Object.keys(ft)[ 0 ] || null)
        webContainer?.fs.rm(target).catch(() => { })
        setFileDialog(null)
    }

    // Keep the newest message in view
    useEffect(() => {
        if (messageBox.current) {
            messageBox.current.scrollTop = messageBox.current.scrollHeight
        }
    }, [ messages ])

    const writeTerminal = (chunk) => setTerminalLines(prev => appendOutput(prev, chunk))

    async function runProject() {
        if (!webContainer) return
        try {
            setIsTerminalOpen(true)
            setRunStatus('installing')
            await webContainer.mount(fileTree)

            writeTerminal('\n$ npm install\n')
            const installProcess = await webContainer.spawn("npm", [ "install" ])
            installProcess.output.pipeTo(new WritableStream({ write: writeTerminal }))
            const installCode = await installProcess.exit
            if (installCode !== 0) {
                writeTerminal(`\nnpm install failed (exit code ${installCode}).\n`)
                setRunStatus('error')
                return
            }

            if (runProcess) {
                runProcess.kill()
            }

            writeTerminal('\n$ npm start\n')
            const tempRunProcess = await webContainer.spawn("npm", [ "start" ])
            tempRunProcess.output.pipeTo(new WritableStream({ write: writeTerminal }))
            setRunProcess(tempRunProcess)
            setRunStatus('running')
            tempRunProcess.exit.then(code => {
                if (code !== 0) {
                    writeTerminal(`\nProcess exited with code ${code}.\n`)
                    setRunStatus('error')
                }
            })

            if (!serverReadyBound.current) {
                serverReadyBound.current = true
                webContainer.on('server-ready', (port, url) => {
                    writeTerminal(`\nApp is ready on port ${port}.\n`)
                    setIframeUrl(url)
                })
            }
        } catch (err) {
            writeTerminal(`\n${err.message}\n`)
            setRunStatus('error')
        }
    }

    function handleEditorChange(value) {
        const file = currentFile
        setFileTree(prev => {
            const ft = { ...prev, [ file ]: { file: { contents: value } } }
            // Save shortly after typing stops
            clearTimeout(saveTimer.current)
            saveTimer.current = setTimeout(() => saveFileTree(ft), 800)
            return ft
        })
    }

    const typingNames = Object.entries(typingUsers)
        .filter(([ id ]) => String(id) !== String(user?._id))
        .map(([ , name ]) => name)
    const typingText = typingNames.length === 0 ? ''
        : typingNames.length === 1 ? `${typingNames[ 0 ]} is typing…`
            : typingNames.length === 2 ? `${typingNames[ 0 ]} and ${typingNames[ 1 ]} are typing…`
                : 'Several people are typing…'
    const onlineCount = (project.users || []).filter(u => onlineIds.has(String(u._id || u))).length

    const isMine = (msg) => String(msg.sender?._id) === String(user?._id)
    const isAi = (msg) => msg.sender?._id === 'ai'
    const hasFiles = Object.keys(fileTree).length > 0

    return (
        <main className='flex h-screen w-screen overflow-hidden bg-sky'>

            {/* ---------- Chat ---------- */}
            <section className="relative flex h-screen w-full min-w-0 flex-col border-r border-line bg-sky md:w-[400px] md:min-w-[400px]">
                <header className='flex items-center gap-3 bg-ink px-4 py-3 text-white'>
                    <button onClick={() => navigate('/projects')} className='rounded-lg p-1.5 text-white/70 hover:bg-white/10 hover:text-white' aria-label="Back to projects">
                        <i className="ri-arrow-left-line text-lg" aria-hidden="true"></i>
                    </button>
                    <div className='min-w-0 flex-grow'>
                        <h1 className='truncate text-lg font-bold leading-tight'>{project.name}</h1>
                        <button onClick={() => setIsSidePanelOpen(true)} className='text-xs text-white/60 underline-offset-2 hover:text-white hover:underline'>
                            {(project.users || []).length} {(project.users || []).length === 1 ? 'member' : 'members'}, {onlineCount} online
                        </button>
                    </div>
                    <button onClick={() => setIsSidePanelOpen(true)} aria-label="Show collaborators" className='hidden sm:block'>
                        <AvatarStack users={(project.users || []).filter(u => u && typeof u === 'object')} max={3} onlineIds={onlineIds} />
                    </button>
                    <button
                        onClick={() => downloadMessages(`project-${safeFileName(project.name)}-chat.csv`, messages)}
                        disabled={messages.length === 0}
                        className='rounded-lg p-2 text-white/70 hover:bg-white/10 hover:text-white disabled:opacity-40'
                        aria-label="Download this chat as a CSV file" title="Download chat as CSV">
                        <i className="ri-file-download-line text-lg" aria-hidden="true"></i>
                    </button>
                    <button onClick={() => setIsModalOpen(true)} className='btn bg-saffron px-3 py-2 text-ink hover:bg-white' aria-label="Add collaborators">
                        <i className="ri-user-add-line" aria-hidden="true"></i>
                    </button>
                </header>

                <div
                    ref={messageBox}
                    className="message-box flex flex-grow flex-col gap-4 overflow-y-auto px-4 py-5">
                    {messages.length === 0 && (
                        <div className='m-auto max-w-xs text-center'>
                            <p className='font-display text-xl font-bold'>Start the conversation</p>
                            <p className='mt-1 text-sm text-mist'>Messages are shared with everyone in this project. Start one with @ai to ask the assistant for code.</p>
                        </div>
                    )}
                    {messages.map((msg, index) => {
                        const mine = isMine(msg)
                        const ai = isAi(msg)
                        return (
                            <div key={msg._id || index} className={`flex items-end gap-2 ${mine ? 'flex-row-reverse' : ''}`}>
                                {!mine && <Avatar name={labelOf(msg.sender)} isAi={ai} size="xs" />}
                                <div className={`flex min-w-0 flex-col ${mine ? 'items-end' : 'items-start'} ${ai ? 'max-w-[92%]' : 'max-w-[78%]'}`}>
                                    {!mine && (
                                        <span className='mb-1 px-1 text-xs font-medium text-mist'>
                                            {ai ? 'AI assistant' : labelOf(msg.sender)}
                                        </span>
                                    )}
                                    {ai ? (
                                        WriteAiMessage(msg.message)
                                    ) : (
                                        <p className={`whitespace-pre-wrap break-words rounded-2xl px-4 py-2.5 text-[15px] leading-relaxed ${mine
                                            ? 'rounded-br-md bg-ink text-white'
                                            : 'rounded-bl-md bg-paper text-ink'}`}>
                                            {msg.message}
                                        </p>
                                    )}
                                </div>
                            </div>
                        )
                    })}
                </div>

                <p className='h-6 px-5 text-xs text-mist' aria-live="polite">
                    {aiThinking ? (
                        <span className='inline-flex items-center gap-1.5 font-medium text-saffron-deep'>
                            <i className="ri-sparkling-2-fill animate-pulse" aria-hidden="true"></i>
                            AI is working on it…
                        </span>
                    ) : typingText}
                </p>
                {chatError && (
                    <p role="alert" className='mx-4 mb-2 rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700'>{chatError}</p>
                )}
                <div className="border-t border-line bg-paper p-3">
                    <div className='flex items-center gap-2 rounded-2xl border border-line bg-sky px-2 focus-within:border-ink'>
                        <input
                            value={message}
                            onChange={(e) => { setMessage(e.target.value); if (e.target.value) notifyTyping(); else stopTyping() }}
                            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); send() } }}
                            aria-label="Message"
                            className='min-w-0 flex-grow bg-transparent px-2 py-3 text-[15px] outline-none placeholder:text-mist'
                            type="text"
                            placeholder='Message the team, or start with @ai' />
                        <button
                            onClick={send}
                            disabled={!message.trim()}
                            aria-label="Send message"
                            className='flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-ink text-white transition-colors hover:bg-ink-2 disabled:bg-line disabled:text-mist'>
                            <i className="ri-send-plane-2-fill" aria-hidden="true"></i>
                        </button>
                    </div>
                </div>

                {/* Collaborators panel */}
                <div className={`absolute inset-0 z-20 flex flex-col bg-paper transition-transform duration-300 ease-out ${isSidePanelOpen ? 'translate-x-0' : '-translate-x-full'}`}
                    aria-hidden={!isSidePanelOpen}>
                    <header className='flex items-center justify-between bg-ink px-4 py-4 text-white'>
                        <h2 className='text-lg font-bold'>People in {project.name}</h2>
                        <button onClick={() => setIsSidePanelOpen(false)} className='rounded-lg p-1.5 text-white/70 hover:bg-white/10 hover:text-white' aria-label="Close">
                            <i className="ri-close-line text-lg" aria-hidden="true"></i>
                        </button>
                    </header>
                    <ul className="flex flex-col p-2">
                        {project.users && project.users.map(member => {
                            const isMe = String(member._id) === String(user?._id)
                            const isOwnerRow = String(member._id) === ownerId
                            return (
                                <li key={member._id || member} className="flex items-center gap-3 rounded-xl p-3 hover:bg-sky">
                                    <Avatar name={labelOf(member)} size="md" online={onlineIds.has(String(member._id))} />
                                    <div className='min-w-0 flex-grow'>
                                        <p className='flex items-center gap-2 truncate font-medium'>
                                            <span className='truncate'>{labelOf(member)}</span>
                                            {isOwnerRow && <span className='shrink-0 rounded-md bg-saffron-soft px-1.5 py-0.5 text-[11px] font-semibold text-saffron-deep'>Owner</span>}
                                        </p>
                                        <p className='text-xs text-mist'>
                                            {isMe ? 'You' : onlineIds.has(String(member._id)) ? 'Online now' : 'Offline'}
                                        </p>
                                    </div>
                                    {amOwner && !isMe && (
                                        <KebabMenu
                                            label={`Options for ${labelOf(member)}`}
                                            buttonClassName='flex h-8 w-8 items-center justify-center rounded-lg text-mist hover:bg-sky-deep hover:text-ink'
                                            items={[
                                                { label: 'Remove from project', icon: 'ri-user-unfollow-line', onClick: () => { setMemberError(''); setMemberDialog({ type: 'remove', member }) } },
                                                { label: 'Block', icon: 'ri-forbid-line', danger: true, onClick: () => { setMemberError(''); setMemberDialog({ type: 'block', member }) } },
                                            ]}
                                        />
                                    )}
                                </li>
                            )
                        })}
                    </ul>
                    {amOwner && project.blocked?.length > 0 && (
                        <div className='border-t border-line p-2'>
                            <p className='px-3 pb-1 pt-2 text-sm font-semibold'>Blocked</p>
                            <ul>
                                {project.blocked.map(b => (
                                    <li key={b._id} className='flex items-center gap-3 rounded-xl p-3'>
                                        <Avatar name={labelOf(b)} size="sm" />
                                        <span className='min-w-0 flex-grow truncate text-sm text-mist'>{labelOf(b)}</span>
                                        <button onClick={() => unblock(b)} className='text-sm font-semibold text-ink underline decoration-saffron decoration-2 underline-offset-4 hover:text-saffron-deep'>Unblock</button>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                    <div className='mt-auto border-t border-line p-4'>
                        <button onClick={() => { setIsSidePanelOpen(false); setIsModalOpen(true) }} className='btn-primary w-full'>
                            <i className="ri-user-add-line" aria-hidden="true"></i>
                            Add collaborators
                        </button>
                    </div>
                </div>
            </section>

            {/* ---------- Workspace ---------- */}
            <section className="hidden h-full min-w-0 flex-grow md:flex">

                <nav className="flex h-full w-56 shrink-0 flex-col border-r border-line bg-paper" aria-label="Files">
                    <p className='px-4 pb-2 pt-4 font-display text-sm font-bold'>Files</p>
                    <div className="flex flex-col gap-0.5 px-2">
                        {Object.keys(fileTree).map((file) => {
                            const active = currentFile === file
                            return (
                                <div key={file} className={`group flex items-center rounded-lg transition-colors ${active ? 'bg-ink text-white' : 'text-ink hover:bg-sky'}`}>
                                    <button
                                        onClick={() => openFile(file)}
                                        className='flex min-w-0 flex-grow items-center gap-2 px-3 py-2 text-left text-sm'>
                                        <i className="ri-file-code-line opacity-70" aria-hidden="true"></i>
                                        <span className='truncate'>{file}</span>
                                    </button>
                                    <KebabMenu
                                        label={`Options for ${file}`}
                                        align="left"
                                        buttonClassName={`mr-1 flex h-7 w-7 items-center justify-center rounded-md transition-opacity focus:opacity-100 group-hover:opacity-100 aria-expanded:opacity-100 ${active ? 'text-white/70 hover:bg-white/10 hover:text-white opacity-100' : 'text-mist opacity-0 hover:bg-sky-deep hover:text-ink'}`}
                                        items={[
                                            { label: 'Rename', icon: 'ri-edit-line', onClick: () => openFileDialog('rename', file) },
                                            { label: 'Delete file', icon: 'ri-delete-bin-line', danger: true, onClick: () => openFileDialog('delete', file) },
                                        ]}
                                    />
                                </div>
                            )
                        })}
                    </div>
                    {!hasFiles && (
                        <p className='px-4 text-sm leading-relaxed text-mist'>
                            No files yet. Ask in the chat, for example “@ai create an express server”, and the files appear here.
                        </p>
                    )}
                </nav>

                <div className="flex h-full min-w-0 flex-grow flex-col bg-ink-3">
                    <div className="flex items-center justify-between border-b border-white/10 bg-ink">
                        <div className="flex min-w-0 overflow-x-auto">
                            {openFiles.map((file) => (
                                <button
                                    key={file}
                                    onClick={() => setCurrentFile(file)}
                                    className={`shrink-0 border-r border-white/10 px-4 py-3 font-mono text-xs transition-colors ${currentFile === file ? 'bg-ink-3 text-white' : 'text-white/50 hover:text-white'}`}>
                                    {file}
                                </button>
                            ))}
                        </div>
                        <div className="shrink-0 p-2">
                            <button
                                onClick={runProject}
                                disabled={!hasFiles || !webContainer || runStatus === 'installing'}
                                className='btn-primary px-4 py-2'>
                                <i className={runStatus === 'installing' ? 'ri-loader-4-line animate-spin' : 'ri-play-fill'} aria-hidden="true"></i>
                                {runStatus === 'installing' ? 'Installing…' : runStatus === 'running' ? 'Run again' : 'Run'}
                            </button>
                        </div>
                    </div>

                    <div className="flex min-h-0 flex-grow overflow-hidden">
                        {fileTree[ currentFile ] ? (
                            <div className="h-full min-w-0 flex-grow">
                                <Editor
                                    path={currentFile}
                                    language={languageFor(currentFile)}
                                    value={fileTree[ currentFile ].file.contents}
                                    theme="chatsphere"
                                    onChange={(value) => handleEditorChange(value ?? '')}
                                    loading={<p className='p-4 text-sm text-white/50'>Loading editor…</p>}
                                    options={{
                                        fontFamily: '"JetBrains Mono", ui-monospace, monospace',
                                        fontSize: 13,
                                        lineHeight: 22,
                                        minimap: { enabled: false },
                                        scrollBeyondLastLine: false,
                                        automaticLayout: true,
                                        padding: { top: 12 },
                                        tabSize: 2,
                                        renderLineHighlight: 'line',
                                    }}
                                />
                            </div>
                        ) : (
                            <div className='m-auto max-w-sm px-6 text-center'>
                                <p className='font-display text-lg font-bold text-white'>
                                    {hasFiles ? 'Pick a file to open it' : 'Code from @ai shows up here'}
                                </p>
                                <p className='mt-1 text-sm text-white/50'>
                                    {hasFiles ? 'Your edits save automatically.' : 'Then press Run to install and start it right in your browser.'}
                                </p>
                            </div>
                        )}
                    </div>

                    <TerminalPanel
                        lines={terminalLines}
                        isOpen={isTerminalOpen}
                        status={runStatus}
                        onToggle={() => setIsTerminalOpen(o => !o)}
                        onClear={() => setTerminalLines([])}
                    />
                </div>

                {iframeUrl && webContainer && (
                    <div className="flex h-full w-[400px] shrink-0 flex-col border-l border-line bg-paper">
                        <div className="flex items-center gap-1 border-b border-line p-2">
                            <i className="ri-global-line pl-1 pr-1 text-mist" aria-hidden="true"></i>
                            <input type="text"
                                aria-label="Preview address"
                                onChange={(e) => setIframeUrl(e.target.value)}
                                value={iframeUrl}
                                className="min-w-0 flex-grow rounded-lg bg-sky px-3 py-1.5 font-mono text-xs outline-none focus:ring-1 focus:ring-ink" />
                            <a href={iframeUrl} target="_blank" rel="noopener noreferrer"
                                className="rounded-lg p-1.5 text-mist hover:bg-sky hover:text-ink" title="Open preview in a new tab" aria-label="Open preview in a new tab">
                                <i className="ri-external-link-line" aria-hidden="true"></i>
                            </a>
                            <button onClick={() => setIframeUrl(null)}
                                className="rounded-lg p-1.5 text-mist hover:bg-sky hover:text-ink" title="Close preview" aria-label="Close preview">
                                <i className="ri-close-line" aria-hidden="true"></i>
                            </button>
                        </div>
                        <iframe src={iframeUrl} title="App preview" className="h-full w-full"></iframe>
                    </div>
                )}
            </section>

            {/* ---------- Remove / block collaborator ---------- */}
            {memberDialog && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4 backdrop-blur-xs" onClick={() => !isMemberBusy && setMemberDialog(null)}>
                    <div role="dialog" aria-modal="true" aria-labelledby="member-dialog-title"
                        className="w-full max-w-md rounded-3xl bg-paper p-7" onClick={(e) => e.stopPropagation()}
                        onKeyDown={(e) => { if (e.key === 'Escape' && !isMemberBusy) setMemberDialog(null) }}>
                        <h2 id="member-dialog-title" className="text-2xl font-bold">
                            {memberDialog.type === 'block' ? `Block ${labelOf(memberDialog.member)}?` : `Remove ${labelOf(memberDialog.member)}?`}
                        </h2>
                        <p className="mt-2 text-mist">
                            {memberDialog.type === 'block'
                                ? `They’re removed from ${project.name} right away and nobody can add them back until you unblock them.`
                                : `They’re removed from ${project.name} right away. You or another member can add them back later.`}
                        </p>
                        {memberError && <p role="alert" className="mt-3 text-sm text-red-700">{memberError}</p>}
                        <div className="mt-6 flex justify-end gap-2">
                            <button type="button" className="btn-ghost" onClick={() => setMemberDialog(null)} autoFocus>Cancel</button>
                            <button onClick={confirmMemberAction} disabled={isMemberBusy} className="btn bg-red-600 text-white hover:bg-red-700">
                                {isMemberBusy ? 'Working…' : memberDialog.type === 'block' ? 'Block' : 'Remove'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ---------- Rename / delete file ---------- */}
            {fileDialog && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4 backdrop-blur-xs" onClick={() => setFileDialog(null)}>
                    <div role="dialog" aria-modal="true" aria-labelledby="file-dialog-title"
                        className="w-full max-w-md rounded-3xl bg-paper p-7" onClick={(e) => e.stopPropagation()}
                        onKeyDown={(e) => { if (e.key === 'Escape') setFileDialog(null) }}>
                        {fileDialog.type === 'rename' ? (
                            <form onSubmit={renameFile}>
                                <h2 id="file-dialog-title" className="text-2xl font-bold">Rename file</h2>
                                <label className="label mt-5" htmlFor="file-name">File name</label>
                                <input id="file-name" autoFocus value={newFileName} spellCheck={false}
                                    onChange={(e) => setNewFileName(e.target.value)}
                                    onFocus={(e) => { const dot = e.target.value.lastIndexOf('.'); e.target.setSelectionRange(0, dot > 0 ? dot : e.target.value.length) }}
                                    className="field font-mono" />
                                {fileError && <p role="alert" className="mt-2 text-sm text-red-700">{fileError}</p>}
                                <div className="mt-6 flex justify-end gap-2">
                                    <button type="button" className="btn-ghost" onClick={() => setFileDialog(null)}>Cancel</button>
                                    <button type="submit" disabled={!newFileName.trim()} className="btn-ink">Rename</button>
                                </div>
                            </form>
                        ) : (
                            <div>
                                <h2 id="file-dialog-title" className="text-2xl font-bold">Delete {fileDialog.file}?</h2>
                                <p className="mt-2 text-mist">The file is removed from this project for everyone. This can’t be undone.</p>
                                <div className="mt-6 flex justify-end gap-2">
                                    <button type="button" className="btn-ghost" onClick={() => setFileDialog(null)} autoFocus>Cancel</button>
                                    <button onClick={deleteFile} className="btn bg-red-600 text-white hover:bg-red-700">Delete file</button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* ---------- Add collaborators ---------- */}
            {isModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4 backdrop-blur-xs" onClick={closeCollabModal}>
                    <div role="dialog" aria-modal="true" aria-labelledby="add-people-title"
                        className="flex max-h-[80vh] w-full max-w-md flex-col rounded-3xl bg-paper p-6"
                        onClick={(e) => e.stopPropagation()}>
                        <header className='flex items-start justify-between'>
                            <div>
                                <h2 id="add-people-title" className='text-2xl font-bold'>Add collaborators</h2>
                                <p className='mt-1 text-sm text-mist'>They’ll see {project.name} in their Projects and can join the chat.</p>
                            </div>
                            <button onClick={closeCollabModal} className='rounded-lg p-1.5 text-mist hover:bg-sky hover:text-ink' aria-label="Close">
                                <i className="ri-close-line text-lg" aria-hidden="true"></i>
                            </button>
                        </header>

                        <form onSubmit={addByCode} className='mt-5'>
                            <label htmlFor="collab-code" className='label'>Add by ChatSphere ID</label>
                            <div className='flex gap-2'>
                                <input
                                    id="collab-code"
                                    value={collabCode}
                                    onChange={(e) => setCollabCode(e.target.value.toUpperCase())}
                                    placeholder='e.g. CS-7K4Q9P'
                                    autoComplete="off"
                                    spellCheck={false}
                                    className='field py-2.5 font-mono tracking-wide placeholder:font-sans placeholder:tracking-normal' />
                                <button type="submit" disabled={isAdding || !collabCode.trim()} className='btn-ink shrink-0'>Add</button>
                            </div>
                        </form>

                        <p className='mt-6 text-sm font-semibold'>Or pick from your chats</p>
                        <ul className="mt-2 flex min-h-0 flex-col gap-1 overflow-auto">
                            {availableUsers.length === 0 && (
                                <li className='rounded-2xl bg-sky p-4 text-sm text-mist'>
                                    {users.length === 0
                                        ? 'People you chat with appear here. You can also add anyone by their ID above.'
                                        : 'Everyone you chat with is already in this project.'}
                                </li>
                            )}
                            {availableUsers.map(u => {
                                const selected = selectedUserId.has(u._id)
                                return (
                                    <li key={u._id}>
                                        <button
                                            onClick={() => handleUserClick(u._id)}
                                            aria-pressed={selected}
                                            className={`flex w-full items-center gap-3 rounded-2xl p-3 text-left transition-colors ${selected ? 'bg-ink text-white' : 'hover:bg-sky'}`}>
                                            <Avatar name={labelOf(u)} size="md" />
                                            <span className='min-w-0 flex-grow'>
                                                <span className='block truncate font-medium'>{labelOf(u)}</span>
                                                <span className={`block font-mono text-xs ${selected ? 'text-white/60' : 'text-mist'}`}>{u.userCode}</span>
                                            </span>
                                            <i className={`text-xl ${selected ? 'ri-checkbox-circle-fill text-saffron' : 'ri-checkbox-blank-circle-line text-line'}`} aria-hidden="true"></i>
                                        </button>
                                    </li>
                                )
                            })}
                        </ul>

                        {collabError && (
                            <p role="alert" className='mt-4 text-sm text-red-700'>{collabError}</p>
                        )}
                        <div className='mt-6 flex justify-end gap-2'>
                            <button onClick={closeCollabModal} className='btn-ghost'>Cancel</button>
                            <button
                                onClick={addCollaborators}
                                disabled={isAdding || selectedUserId.size === 0}
                                className='btn-ink'>
                                {isAdding ? 'Adding…' : selectedUserId.size > 1 ? `Add ${selectedUserId.size} people` : 'Add selected'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </main>
    )
}

export default Project

