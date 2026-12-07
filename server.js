

import 'dotenv/config';
import http from 'http';
import app from './app.js';
import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import projectModel from './models/project.model.js';
import userModel from './models/user.model.js';
import messageModel from './models/message.model.js';
import { generateResult } from './services/ai.service.js';
import { setIO } from './services/realtime.js';
import { handleDirectChatSocket } from './services/directChat.socket.js';

const port = process.env.PORT || 3000;



const server = http.createServer(app);

// Who is online in a project: unique user ids across that room's sockets
async function broadcastPresence(io, roomId) {
    const sockets = await io.in(roomId).fetchSockets();
    const online = [ ...new Set(sockets.map(s => s.user?._id).filter(Boolean)) ];
    io.to(roomId).emit('presence', { online });
}
const io = new Server(server, {
    cors: {
        origin: '*'
    }
});
setIO(io);


const reject = (next, reason) => {
    console.log('chat connection rejected:', reason);
    return next(new Error(reason));
};

io.use(async (socket, next) => {
    try {
        const token = socket.handshake.auth?.token || socket.handshake.headers.authorization?.split(' ')[ 1 ];
        if (!token) return reject(next, 'Authentication error');

        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const dbUser = decoded && (decoded._id
            ? await userModel.findById(decoded._id)
            : await userModel.findOne({ email: decoded.email }));
        if (!dbUser) return reject(next, 'Authentication error');

        socket.user = { _id: dbUser._id.toString(), name: dbUser.name || dbUser.email || dbUser.phone, email: dbUser.email };

        const projectId = socket.handshake.query.projectId;
        if (!projectId) {
            // Personal connection: 1-to-1 chats, requests, contact presence
            socket.scope = 'user';
            return next();
        }

        if (!mongoose.Types.ObjectId.isValid(projectId)) return reject(next, 'Invalid projectId');
        socket.project = await projectModel.findById(projectId);
        if (!socket.project) return reject(next, 'Project not found');

        // Only members of the project may join its chat
        const isMember = socket.project.users.some(id => id.toString() === dbUser._id.toString());
        if (!isMember) return reject(next, 'You are not a member of this project');

        socket.scope = 'project';
        next();
    } catch (error) {
        reject(next, error.message);
    }
});

io.on('connection', socket => {
    if (socket.scope === 'user') return handleDirectChatSocket(io, socket);

    socket.roomId = socket.project._id.toString()


    console.log(`chat: ${socket.user.name} joined project "${socket.project.name}"`);



    socket.join(socket.roomId);
    broadcastPresence(io, socket.roomId).catch(() => {});

    // Typing indicator: relay to everyone else in the project
    socket.on('typing', data => {
        socket.broadcast.to(socket.roomId).emit('typing', {
            user: socket.user,
            isTyping: Boolean(data?.isTyping),
        });
    });

    socket.on('project-message', async data => {
        try {
            const message = typeof data?.message === 'string' ? data.message.trim() : '';
            if (!message) return;

            // Trust the authenticated user, not the sender the browser claims
            const saved = await messageModel.create({
                project: socket.project._id,
                sender: socket.user,
                message,
            });

            const outgoing = {
                _id: saved._id,
                message: saved.message,
                sender: saved.sender,
                createdAt: saved.createdAt,
            };

            socket.broadcast.to(socket.roomId).emit('project-message', outgoing);
            const listeners = (io.sockets.adapter.rooms.get(socket.roomId)?.size || 1) - 1;
            console.log(`chat: ${socket.user.name} -> "${socket.project.name}" (delivered live to ${listeners} other window(s))`);

            if (message.includes('@ai')) {
                const request = message.replace('@ai', '').trim();
                io.to(socket.roomId).emit('ai-thinking', { isThinking: true, requestedBy: socket.user });

                let aiText;
                try {
                    // Give the AI the project as it is now: files + recent conversation
                    const [ freshProject, recent ] = await Promise.all([
                        projectModel.findById(socket.project._id).lean(),
                        messageModel.find({ project: socket.project._id })
                            .sort({ createdAt: -1 }).limit(21).lean(),
                    ]);
                    const currentTree = freshProject?.fileTree || {};

                    aiText = await generateResult({
                        request,
                        requestedBy: socket.user.name,
                        fileTree: currentTree,
                        history: recent.reverse().slice(0, -1), // exclude the message just sent
                    });

                    // Merge changed/new files into the project's files and save them
                    let parsed = null;
                    try { parsed = JSON.parse(aiText); } catch { /* plain text reply */ }
                    if (parsed?.fileTree && typeof parsed.fileTree === 'object') {
                        const changedFiles = Object.keys(parsed.fileTree);
                        const merged = { ...currentTree, ...parsed.fileTree };
                        await projectModel.updateOne({ _id: socket.project._id }, { fileTree: merged });
                        parsed.fileTree = merged;
                        parsed.changedFiles = changedFiles;
                        aiText = JSON.stringify(parsed);
                    }
                } catch (err) {
                    console.error('AI error:', err.message);
                    aiText = JSON.stringify({
                        text: process.env.GOOGLE_AI_KEY
                            ? `Sorry, the AI request failed: ${err.message}`
                            : 'The AI assistant is not set up yet. Add GOOGLE_AI_KEY to the .env file and restart the server.'
                    });
                }

                const aiSaved = await messageModel.create({
                    project: socket.project._id,
                    sender: { _id: 'ai', name: 'AI', email: 'AI' },
                    message: aiText,
                });

                io.to(socket.roomId).emit('ai-thinking', { isThinking: false });
                io.to(socket.roomId).emit('project-message', {
                    _id: aiSaved._id,
                    message: aiSaved.message,
                    sender: aiSaved.sender,
                    createdAt: aiSaved.createdAt,
                });
            }
        } catch (err) {
            // Never let one bad message crash the server
            console.error('project-message error:', err);
            io.to(socket.roomId).emit('ai-thinking', { isThinking: false });
            socket.emit('message-error', { error: 'Message could not be sent.' });
        }
    })

    socket.on('disconnect', () => {
        console.log(`chat: ${socket.user?.name} left project "${socket.project?.name}"`);
        socket.broadcast.to(socket.roomId).emit('typing', { user: socket.user, isTyping: false });
        socket.leave(socket.roomId)
        broadcastPresence(io, socket.roomId).catch(() => {});
    });
});




server.listen(port, () => {
    console.log(`Server is running on port ${port}`);
})