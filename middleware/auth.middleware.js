import jwt from 'jsonwebtoken';
import { isTokenRevoked } from '../models/revokedToken.model.js';
import userModel from '../models/user.model.js';

const unauthorized = (res, error = 'Your session has ended. Please log in again.') =>
    res.status(401).send({ error });

export const authUser = async (req, res, next) => {
    try {
        const token = req.cookies.token || req.headers.authorization?.split(' ')[ 1 ];
        if (!token || token === 'null' || token === 'undefined') return unauthorized(res);

        if (await isTokenRevoked(token)) {
            res.cookie('token', '');
            return unauthorized(res);
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        // The account must still exist (it may have been deleted)
        const user = decoded._id
            ? await userModel.findById(decoded._id).select('_id email')
            : await userModel.findOne({ email: decoded.email }).select('_id email'); // older tokens
        if (!user) return unauthorized(res, 'This account no longer exists. Please log in again.');

        req.user = { ...decoded, _id: String(user._id), email: user.email };
        next();
    } catch (error) {
        unauthorized(res);
    }
};
