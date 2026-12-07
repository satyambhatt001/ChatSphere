import { io } from 'socket.io-client'

// One personal connection per window: 1-to-1 chats, requests, contact presence
let userSocket = null

export function connectUserSocket() {
    disconnectUserSocket()
    userSocket = io(import.meta.env.VITE_API_URL, {
        auth: { token: localStorage.getItem('token') },
    })
    return userSocket
}

export function disconnectUserSocket() {
    if (userSocket) {
        userSocket.removeAllListeners()
        userSocket.disconnect()
        userSocket = null
    }
}

export const getUserSocket = () => userSocket
