
import socket from 'socket.io-client';


let socketInstance = null;


export const initializeSocket = (projectId) => {

    // Close any previous connection so we never have two listening at once
    disconnectSocket();

    socketInstance = socket(import.meta.env.VITE_API_URL, {
        auth: {
            token: localStorage.getItem('token')
        },
        query: {
            projectId
        }
    });

    return socketInstance;

}

export const disconnectSocket = () => {
    if (socketInstance) {
        socketInstance.removeAllListeners();
        socketInstance.disconnect();
        socketInstance = null;
    }
}

export const getSocket = () => socketInstance;

export const receiveMessage = (eventName, cb) => {
    socketInstance.on(eventName, cb);
}

export const sendMessage = (eventName, data) => {
    socketInstance.emit(eventName, data);
}