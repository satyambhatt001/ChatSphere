// Shares the Socket.IO server with REST controllers, and tracks who is online.
let ioInstance = null;
const onlineSockets = new Map(); // userId -> number of open personal sockets

export const setIO = (io) => { ioInstance = io; };
export const getIO = () => ioInstance;

export const userRoom = (userId) => `user:${userId}`;

// Send an event to every open window of a user
export function emitToUser(userId, event, payload) {
    ioInstance?.to(userRoom(userId)).emit(event, payload);
}

export function markOnline(userId) {
    const n = (onlineSockets.get(userId) || 0) + 1;
    onlineSockets.set(userId, n);
    return n === 1; // true when the user just came online
}

export function markOffline(userId) {
    const n = (onlineSockets.get(userId) || 1) - 1;
    if (n <= 0) {
        onlineSockets.delete(userId);
        return true; // true when the user just went offline
    }
    onlineSockets.set(userId, n);
    return false;
}

export const isOnline = (userId) => onlineSockets.has(String(userId));
