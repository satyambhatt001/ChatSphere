import mongoose from 'mongoose';
import connectionModel from '../models/connection.model.js';
import directMessageModel from '../models/directMessage.model.js';
import { answerInChat } from './ai.service.js';
import { userRoom, emitToUser, markOnline, markOffline } from './realtime.js';

// Find an accepted chat the user belongs to, and the other person's id
async function loadChat(connectionId, userId) {
    if (!mongoose.Types.ObjectId.isValid(connectionId)) return null;
    const conn = await connectionModel.findOne({
        _id: connectionId,
        status: 'accepted',
        $or: [ { requester: userId }, { recipient: userId } ],
    });
    if (!conn) return null;
    const otherId = String(conn.requester) === String(userId) ? String(conn.recipient) : String(conn.requester);
    return { conn, otherId };
}

async function contactIdsOf(userId) {
    const conns = await connectionModel.find({
        status: 'accepted',
        $or: [ { requester: userId }, { recipient: userId } ],
    }).lean();
    return conns.map(c => String(c.requester) === String(userId) ? String(c.recipient) : String(c.requester));
}

async function announcePresence(userId, online) {
    const contacts = await contactIdsOf(userId);
    for (const id of contacts) emitToUser(id, 'contact-presence', { userId, online });
}

const toClient = (m) => ({
    _id: String(m._id),
    connection: String(m.connection),
    message: m.message,
    sender: m.sender,
    createdAt: m.createdAt,
});

export function handleDirectChatSocket(io, socket) {
    const me = socket.user;
    socket.join(userRoom(me._id));
    if (markOnline(me._id)) announcePresence(me._id, true).catch(() => { });
    console.log(`chats: ${me.name} is online`);

    socket.on('dm-typing', async ({ connectionId, isTyping } = {}) => {
        try {
            const chat = await loadChat(connectionId, me._id);
            if (!chat) return;
            emitToUser(chat.otherId, 'dm-typing', { connectionId, user: me, isTyping: Boolean(isTyping) });
        } catch { /* ignore */ }
    });

    socket.on('dm-message', async ({ connectionId, message, clientId } = {}) => {
        try {
            const text = typeof message === 'string' ? message.trim() : '';
            if (!text) return;
            const chat = await loadChat(connectionId, me._id);
            if (!chat) {
                socket.emit('dm-error', { connectionId, error: 'You can’t message this chat.' });
                return;
            }

            const saved = await directMessageModel.create({ connection: chat.conn._id, sender: me, message: text });
            chat.conn.lastMessageAt = saved.createdAt;
            await chat.conn.save();

            const payload = { ...toClient(saved), clientId };
            emitToUser(chat.otherId, 'dm-message', payload);
            emitToUser(me._id, 'dm-message', payload); // also updates my other windows
            console.log(`chats: ${me.name} sent a message`);

            if (text.includes('@ai')) {
                const both = [ me._id, chat.otherId ];
                both.forEach(id => emitToUser(id, 'dm-ai-thinking', { connectionId, isThinking: true }));

                let aiText;
                try {
                    const recent = await directMessageModel.find({ connection: chat.conn._id })
                        .sort({ createdAt: -1 }).limit(21).lean();
                    aiText = await answerInChat({
                        request: text.replace('@ai', '').trim(),
                        requestedBy: me.name,
                        history: recent.reverse().slice(0, -1),
                    });
                } catch (err) {
                    console.error('AI error:', err.message);
                    aiText = JSON.stringify({
                        text: process.env.GOOGLE_AI_KEY
                            ? `Sorry, the AI request failed: ${err.message}`
                            : 'The AI assistant is not set up yet. Add GOOGLE_AI_KEY to the .env file and restart the server.',
                    });
                }

                const aiSaved = await directMessageModel.create({
                    connection: chat.conn._id,
                    sender: { _id: 'ai', name: 'AI', email: 'AI' },
                    message: aiText,
                });
                chat.conn.lastMessageAt = aiSaved.createdAt;
                await chat.conn.save();

                both.forEach(id => {
                    emitToUser(id, 'dm-ai-thinking', { connectionId, isThinking: false });
                    emitToUser(id, 'dm-message', toClient(aiSaved));
                });
            }
        } catch (err) {
            console.error('dm-message error:', err);
            socket.emit('dm-error', { connectionId, error: 'Message could not be sent.' });
        }
    });

    socket.on('disconnect', () => {
        if (markOffline(me._id)) {
            announcePresence(me._id, false).catch(() => { });
            console.log(`chats: ${me.name} went offline`);
        }
    });
}
