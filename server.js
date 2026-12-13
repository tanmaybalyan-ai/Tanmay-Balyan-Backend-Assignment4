require("dotenv").config();

const http = require("http");
const express = require("express");
const { Server } = require("socket.io");
const { connectDB } = require("./src/config/db");
const authRoutes = require("./src/routes/auth.routes");
const noteRoutes = require("./src/routes/notes.routes");
const { authenticateToken } = require("./src/middleware/auth");
const { requireRole } = require("./src/middleware/roles");
const { eventBus } = require("./src/services/events");
const { registerChatHandlers } = require("./src/services/chat");

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: "*" }
});

app.use(express.json({ limit: "20kb" }));

app.get("/", (_req, res) => {
  res.json({
    name: "Secure Connect and Communication Platform",
    status: "running",
    endpoints: ["/api/auth/signup", "/api/auth/login", "/api/auth/me", "/api/notes"],
    realtime: "Socket.IO"
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/notes", noteRoutes);

app.get("/api/protected", authenticateToken, (req, res) => {
  res.json({ message: "You accessed a protected route.", user: req.user });
});

app.get("/api/admin", authenticateToken, requireRole("admin"), (req, res) => {
  res.json({ message: "Admin access granted.", user: req.user });
});

app.use((req, res) => res.status(404).json({ message: "Route not found." }));

app.use((err, _req, res, _next) => {
  console.error("Request error:", err.message);
  res.status(err.status || 500).json({
    message: err.status ? err.message : "Internal server error."
  });
});

eventBus.on("user:registered", ({ userId, username }) => {
  console.log(`[EVENT] user:registered userId=${userId} username=${username}`);
});
eventBus.on("note:created", ({ noteId, ownerId }) => {
  console.log(`[EVENT] note:created noteId=${noteId} ownerId=${ownerId}`);
});
eventBus.on("chat:message", ({ username, room }) => {
  console.log(`[EVENT] chat:message username=${username} room=${room}`);
});

io.use((socket, next) => {
  try {
    const token = socket.handshake.auth && socket.handshake.auth.token;
    if (!token) return next(new Error("Authentication token required."));
    const jwt = require("jsonwebtoken");
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    socket.user = { id: decoded.id, username: decoded.username, role: decoded.role };
    next();
  } catch (_error) {
    next(new Error("Invalid or expired token."));
  }
});

io.on("connection", (socket) => registerChatHandlers(io, socket));

const PORT = Number(process.env.PORT) || 5000;

async function start() {
  try {
    await connectDB();
    server.listen(PORT, () => {
      console.log(`Server listening on http://localhost:${PORT}`);
      console.log("Socket.IO chat is ready.");
    });
  } catch (error) {
    console.error("Unable to start server:", error.message);
    process.exit(1);
  }
}

start();
