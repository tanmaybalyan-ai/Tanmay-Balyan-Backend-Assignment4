const express = require("express");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const { getDB } = require("../config/db");
const { ObjectId } = require("mongodb");
const { authenticateToken } = require("../middleware/auth");
const { eventBus } = require("../services/events");

const router = express.Router();

function createToken(user) {
  return jwt.sign(
    { id: user._id.toString(), username: user.username, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || "1d" }
  );
}

router.post("/signup", async (req, res, next) => {
  try {
    const { username, email, password } = req.body || {};
    if (![username, email, password].every((v) => typeof v === "string" && v.trim())) {
      return res.status(400).json({ message: "username, email and password are required." });
    }
    const cleanUsername = username.trim();
    const cleanEmail = email.trim().toLowerCase();
    if (cleanUsername.length < 3 || cleanUsername.length > 30) {
      return res.status(400).json({ message: "Username must be 3–30 characters." });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ message: "Please provide a valid email address." });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: "Password must contain at least 6 characters." });
    }

    const users = getDB().collection("users");
    const existing = await users.findOne({
      $or: [{ email: cleanEmail }, { username: cleanUsername }]
    });
    if (existing) return res.status(409).json({ message: "Email or username already registered." });

    const rounds = Math.min(Math.max(Number(process.env.BCRYPT_ROUNDS) || 12, 8), 14);
    const passwordHash = await bcrypt.hash(password, rounds);
    const user = {
      username: cleanUsername,
      email: cleanEmail,
      passwordHash,
      role: "user",
      createdAt: new Date()
    };
    const result = await users.insertOne(user);
    user._id = result.insertedId;

    eventBus.emit("user:registered", { userId: user._id.toString(), username: user.username });
    return res.status(201).json({
      message: "User registered successfully.",
      user: { id: user._id.toString(), username: user.username, email: user.email, role: user.role }
    });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: "Email or username already registered." });
    next(error);
  }
});

router.post("/login", async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    if (typeof email !== "string" || typeof password !== "string") {
      return res.status(400).json({ message: "Email and password are required." });
    }

    const user = await getDB().collection("users").findOne({ email: email.trim().toLowerCase() });
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ message: "Invalid email or password." });
    }

    const token = createToken(user);
    return res.json({
      message: "Login successful.",
      token,
      user: { id: user._id.toString(), username: user.username, email: user.email, role: user.role }
    });
  } catch (error) {
    next(error);
  }
});

router.get("/me", authenticateToken, (req, res) => {
  res.json({ user: req.user });
});

// For lab demonstration only: promote the first account manually in MongoDB.
// Do not expose a public role-changing endpoint in a production application.
module.exports = router;
