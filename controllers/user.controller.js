import userModel from "../models/user.model.js";
import redisClient from "../services/redis.service.js";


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
    redisClient.set(token, "logout", "EX", 60 * 60 * 24);

    res.status(200).json({
      message: "Logged out Successfully",
    });
  } catch (err) {
    console.log(err);
    res.status(400).send(err.message);
  }
};
