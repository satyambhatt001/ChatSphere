import mongoose from 'mongoose';
import userModel, { normalizeUserCode, PUBLIC_FIELDS } from '../models/user.model.js';
import connectionModel, { pairKeyOf } from '../models/connection.model.js';
import directMessageModel from '../models/directMessage.model.js';
import { emitToUser, isOnline } from '../services/realtime.js';

async function currentUser(req) {
    return userModel.findById(req.user._id);
}

const publicUser = (u) => u && ({ _id: String(u._id), name: u.name, email: u.email, phone: u.phone, userCode: u.userCode });
const labelOf = (u) => u?.name || u?.email || u?.phone;

// Shape a connection from one user's point of view
export async function describeConnection(conn, meId) {
    const isRequester = String(conn.requester._id || conn.requester) === String(meId);
    const other = isRequester ? conn.recipient : conn.requester;
    const last = conn.status === 'accepted'
        ? await directMessageModel.findOne({ connection: conn._id }).sort({ createdAt: -1 }).lean()
        : null;
    let lastText = last?.message;
    if (last?.sender?._id === 'ai') {
        try { lastText = JSON.parse(last.message).text } catch { /* keep raw */ }
    }
    return {
        _id: String(conn._id),
        status: conn.status,
        direction: isRequester ? 'outgoing' : 'incoming',
        other: publicUser(other),
        online: conn.status === 'accepted' ? isOnline(other._id) : false,
        lastMessage: last ? { message: lastText, sender: last.sender, createdAt: last.createdAt } : null,
        updatedAt: last?.createdAt || conn.updatedAt,
    };
}

export const listConnections = async (req, res) => {
    try {
        const me = await currentUser(req);
        const conns = await connectionModel.find({ $or: [ { requester: me._id }, { recipient: me._id } ] })
            .populate('requester', PUBLIC_FIELDS)
            .populate('recipient', PUBLIC_FIELDS);

        const described = await Promise.all(conns.map(c => describeConnection(c, me._id)));
        const byRecent = (a, b) => new Date(b.updatedAt) - new Date(a.updatedAt);

        res.json({
            me: publicUser(me),
            chats: described.filter(c => c.status === 'accepted').sort(byRecent),
            incoming: described.filter(c => c.status === 'pending' && c.direction === 'incoming').sort(byRecent),
            outgoing: described.filter(c => c.status === 'pending' && c.direction === 'outgoing').sort(byRecent),
        });
    } catch (err) {
        console.log(err);
        res.status(400).json({ error: err.message });
    }
};

export const sendRequest = async (req, res) => {
    try {
        const code = normalizeUserCode(req.body.code);
        if (!code) {
            return res.status(400).json({ error: 'That doesn’t look like a ChatSphere ID. IDs look like CS-7K4Q9P.' });
        }

        const me = await currentUser(req);
        const other = await userModel.findOne({ userCode: code });
        if (!other) return res.status(404).json({ error: `No one has the ID ${code}. Check it and try again.` });
        if (String(other._id) === String(me._id)) return res.status(400).json({ error: 'That’s your own ID. Share it with someone so they can add you.' });

        const pairKey = pairKeyOf(me._id, other._id);
        let conn = await connectionModel.findOne({ pairKey });

        if (conn?.status === 'accepted') {
            return res.status(409).json({ error: `You can already chat with ${labelOf(other)}.`, connectionId: String(conn._id) });
        }
        if (conn && String(conn.requester) === String(me._id)) {
            return res.status(409).json({ error: `You already sent ${labelOf(other)} a request. Waiting for them to accept.` });
        }

        if (conn) {
            // They had already asked us, so sending one back means yes
            conn.status = 'accepted';
            await conn.save();
        } else {
            conn = await connectionModel.create({ requester: me._id, recipient: other._id, pairKey });
        }

        await conn.populate([ { path: 'requester', select: PUBLIC_FIELDS }, { path: 'recipient', select: PUBLIC_FIELDS } ]);
        const forMe = await describeConnection(conn, me._id);
        const forThem = await describeConnection(conn, other._id);
        emitToUser(other._id, 'connection-update', forThem);
        emitToUser(me._id, 'connection-update', forMe);

        res.status(201).json({ connection: forMe });
    } catch (err) {
        if (err.code === 11000) return res.status(409).json({ error: 'A request between you two already exists.' });
        console.log(err);
        res.status(400).json({ error: err.message });
    }
};

async function loadOwnPending(req, res) {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
        res.status(400).json({ error: 'Invalid request id' });
        return null;
    }
    const me = await currentUser(req);
    const conn = await connectionModel.findById(id)
        .populate('requester', PUBLIC_FIELDS)
        .populate('recipient', PUBLIC_FIELDS);
    if (!conn || conn.status !== 'pending') {
        res.status(404).json({ error: 'This request no longer exists.' });
        return null;
    }
    return { me, conn };
}

export const acceptRequest = async (req, res) => {
    try {
        const found = await loadOwnPending(req, res);
        if (!found) return;
        const { me, conn } = found;
        if (String(conn.recipient._id) !== String(me._id)) {
            return res.status(403).json({ error: 'Only the person who received the request can accept it.' });
        }
        conn.status = 'accepted';
        await conn.save();

        const forMe = await describeConnection(conn, me._id);
        emitToUser(conn.requester._id, 'connection-update', await describeConnection(conn, conn.requester._id));
        emitToUser(me._id, 'connection-update', forMe);
        res.json({ connection: forMe });
    } catch (err) {
        console.log(err);
        res.status(400).json({ error: err.message });
    }
};

// Decline an incoming request, or cancel one you sent
export const removeRequest = async (req, res) => {
    try {
        const found = await loadOwnPending(req, res);
        if (!found) return;
        const { me, conn } = found;
        const involved = [ conn.requester._id, conn.recipient._id ].map(String);
        if (!involved.includes(String(me._id))) {
            return res.status(403).json({ error: 'This request isn’t yours.' });
        }
        await conn.deleteOne();
        for (const uid of involved) {
            emitToUser(uid, 'connection-removed', { _id: String(conn._id) });
        }
        res.json({ removed: String(conn._id) });
    } catch (err) {
        console.log(err);
        res.status(400).json({ error: err.message });
    }
};

export const getMessages = async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) return res.status(400).json({ error: 'Invalid chat id' });
        const me = await currentUser(req);
        const conn = await connectionModel.findOne({
            _id: id,
            status: 'accepted',
            $or: [ { requester: me._id }, { recipient: me._id } ],
        });
        if (!conn) return res.status(404).json({ error: 'Chat not found' });

        const messages = await directMessageModel.find({ connection: id })
            .sort({ createdAt: 1 }).limit(500).lean();
        res.json({ messages });
    } catch (err) {
        console.log(err);
        res.status(400).json({ error: err.message });
    }
};
