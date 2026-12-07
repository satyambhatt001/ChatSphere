import projectModel from "../models/project.model.js";
import messageModel from "../models/message.model.js";
import connectionModel from "../models/connection.model.js";
import directMessageModel from "../models/directMessage.model.js";
import otpChallengeModel from "../models/otpChallenge.model.js";
import { toCsv, messageText, senderLabel } from "../services/csv.js";
import userModel from "../models/user.model.js";
import { revokeToken } from "../models/revokedToken.model.js";
import jwt from "jsonwebtoken";


export const profileController = async (req, res) => {
  try {
    const user = await userModel.findById(req.user._id);
    if (!user) return res.status(404).json({ error: "User not found" });
    if (!user.userCode) await user.save(); // assigns an ID if missing
    res.status(200).json({ user });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

export const logoutController = async (req, res) => {
  try {
    const token = req.cookies.token || req.headers.authorization.split(" ")[1];
    await revokeToken(token, jwt.decode(token)?.exp);

    res.status(200).json({
      message: "Logged out Successfully",
    });
  } catch (err) {
    console.log(err);
    res.status(400).send(err.message);
  }
};

// ---------- Account settings ----------

const PASSWORD_RULE = (p) =>
  typeof p === "string" && p.length >= 8 && p.length <= 128 && /[A-Za-z]/.test(p) && /\d/.test(p);

export const updateProfile = async (req, res) => {
  try {
    const name = String(req.body.name || "").trim();
    if (name.length < 1 || name.length > 40) {
      return res.status(400).json({ error: "Enter a name up to 40 characters." });
    }
    const user = await userModel.findByIdAndUpdate(req.user._id, { name }, { new: true });
    res.json({ user });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

export const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await userModel.findById(req.user._id).select("+password");
    if (!user || !(await user.isValidPassword(String(currentPassword || "")))) {
      return res.status(401).json({ error: "Your current password isn’t right." });
    }
    if (!PASSWORD_RULE(newPassword)) {
      return res.status(400).json({ error: "Use at least 8 characters, with letters and numbers." });
    }
    user.password = await userModel.hashPassword(newPassword);
    await user.save();
    res.json({ message: "Password changed." });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

const dateText = (d) => (d ? new Date(d).toISOString().replace("T", " ").slice(0, 19) + " UTC" : "");

// Every message the user can see: their 1-to-1 chats and their projects' chats
export const exportMyData = async (req, res) => {
  try {
    const me = await userModel.findById(req.user._id);
    const rows = [];

    const conns = await connectionModel
      .find({ status: "accepted", $or: [ { requester: me._id }, { recipient: me._id } ] })
      .populate("requester", "name email")
      .populate("recipient", "name email")
      .lean();
    for (const c of conns) {
      const other = String(c.requester._id) === String(me._id) ? c.recipient : c.requester;
      const msgs = await directMessageModel.find({ connection: c._id }).sort({ createdAt: 1 }).lean();
      for (const m of msgs) {
        rows.push([ "Chat", `Chat with ${other?.name || other?.email || "deleted user"}`, dateText(m.createdAt), senderLabel(m), messageText(m) ]);
      }
    }

    const projects = await projectModel.find({ users: me._id }).lean();
    for (const p of projects) {
      const msgs = await messageModel.find({ project: p._id }).sort({ createdAt: 1 }).lean();
      for (const m of msgs) {
        rows.push([ "Project", p.name, dateText(m.createdAt), senderLabel(m), messageText(m) ]);
      }
    }

    const csv = toCsv([ "Type", "Conversation", "Time", "From", "Message" ], rows);
    const day = new Date().toISOString().slice(0, 10);
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="chatsphere-messages-${day}.csv"`);
    res.send(csv);
  } catch (err) {
    console.log(err);
    res.status(400).json({ error: err.message });
  }
};

export const deleteAccount = async (req, res) => {
  try {
    const user = await userModel.findById(req.user._id).select("+password");
    if (!user) return res.status(404).json({ error: "Account not found." });
    if (!(await user.isValidPassword(String(req.body.password || "")))) {
      return res.status(401).json({ error: "That password isn’t right." });
    }
    const uid = user._id;

    // 1-to-1 chats and requests disappear for both people
    const conns = await connectionModel.find({ $or: [ { requester: uid }, { recipient: uid } ] }).select("_id");
    const connIds = conns.map(c => c._id);
    await directMessageModel.deleteMany({ connection: { $in: connIds } });
    await connectionModel.deleteMany({ _id: { $in: connIds } });

    // Leave projects; projects with nobody left are deleted with their chat
    await projectModel.updateMany({ users: uid }, { $pull: { users: uid } });
    const empty = await projectModel.find({ users: { $size: 0 } }).select("_id");
    const emptyIds = empty.map(p => p._id);
    await messageModel.deleteMany({ project: { $in: emptyIds } });
    await projectModel.deleteMany({ _id: { $in: emptyIds } });

    // Messages left in shared projects no longer show who sent them
    await messageModel.updateMany(
      { "sender._id": String(uid) },
      { $set: { "sender.name": "Deleted user" }, $unset: { "sender.email": "" } }
    );

    await otpChallengeModel.deleteMany({ $or: [ { user: uid }, { destination: user.email } ] });
    await user.deleteOne();

    // End this session
    const token = req.headers.authorization?.split(" ")[ 1 ];
    if (token) await revokeToken(token, jwt.decode(token)?.exp);

    res.json({ message: "Your account has been deleted." });
  } catch (err) {
    console.log(err);
    res.status(400).json({ error: err.message });
  }
};
