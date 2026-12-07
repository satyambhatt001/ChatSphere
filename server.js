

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

const port = process.env.PORT || 3000;



const server = http.createServer(app);
const io = new Server(server, {
    cors: {
        origin: '*'
    }
});


io.use(async (socket, next) => {

    try {

        const token = socket.handshake.auth?.token || socket.handshake.headers.authorization?.split(' ')[ 1 ];
        const projectId = socket.handshake.query.projectId;

        if (!mongoose.Types.ObjectId.isValid(projectId)) {
            console.log('chat connection rejected:', 'Invalid projectId'); return next(new Error('Invalid projectId'));
        }


        socket.project = await projectModel.findById(projectId);


        if (!token) {
            console.log('chat connection rejected:', 'Authentication error'); return next(new Error('Authentication error'))
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        if (!decoded) {
            console.log('chat connection rejected:', 'Authentication error'); return next(new Error('Authentication error'))
        }


        if (!socket.project) {
            console.log('chat connection rejected:', 'Project not found'); return next(new Error('Project not found'))
        }

        const dbUser = await userModel.findOne({ email: decoded.email });
        if (!dbUser) {
            console.log('chat connection rejected:', 'Authentication error'); return next(new Error('Authentication error'))
        }

        // Only members of the project may join its chat
        const isMember = socket.project.users.some(id => id.toString() === dbUser._id.toString());
        if (!isMember) {
            console.log('chat connection rejected:', 'You are not a member of this project'); return next(new Error('You are not a member of this project'))
        }

        socket.user = { _id: dbUser._id.toString(), email: dbUser.email };

        next();

    } catch (error) {
        console.log('chat connection rejected:', error.message)
        next(error)
    }

})


io.on('connection', socket => {
    socket.roomId = socket.project._id.toString()


    console.log(`chat: ${socket.user.email} joined project "${socket.project.name}"`);



    socket.join(socket.roomId);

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
            console.log(`chat: ${socket.user.email} -> "${socket.project.name}" (delivered live to ${listeners} other window(s))`);

            if (message.includes('@ai')) {
                const prompt = message.replace('@ai', '').trim();
                let aiText;
                try {
                    aiText = await generateResult(prompt);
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
                    sender: { _id: 'ai', email: 'AI' },
                    message: aiText,
                });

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
            socket.emit('message-error', { error: 'Message could not be sent.' });
        }
    })

    socket.on('disconnect', () => {
        console.log(`chat: ${socket.user?.email} left project "${socket.project?.name}"`);
        socket.leave(socket.roomId)
    });
});




server.listen(port, () => {
    console.log(`Server is running on port ${port}`);
})