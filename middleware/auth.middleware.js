import jwt from 'jsonwebtoken';
import { isTokenRevoked } from '../models/revokedToken.model.js';
import userModel from '../models/user.model.js';


export const authUser = async (req,res,next) =>{
    try{
        const token =req.cookies.token || req.headers.authorization.split(' ')[ 1];

        if(!token) {
            return res.status(401).send({error: 'Unuthorized User'})
        }
        const isBlackListed= await isTokenRevoked(token);
        
        if(isBlackListed){
            res.cookie('token','');
             return res.status(401).send({error: 'Unauthorized User'});
        }


        const decoded= jwt.verify(token,process.env.JWT_SECRET);
        if (!decoded._id && decoded.email) {
            // Older tokens only carried the email
            const u = await userModel.findOne({ email: decoded.email }).select('_id');
            if (!u) return res.status(401).send({ error: 'Unauthorized user' });
            decoded._id = String(u._id);
        }
        req.user=decoded;
        next();

    }catch(error){
        res.status(401).send({error: 'Unuthorized user'})
    }
} 