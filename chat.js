const { eventBus } = require("./events");

function registerChatHandlers(io, socket) {
  const username = socket.user.username;
  console.log(`User connected: ${username}`);

  socket.on("join-room", (roomName, callback) => {
    const room = typeof roomName === "string" && /^[a-zA-Z0-9_-]{1,30}$/.test(roomName)
      ? roomName
      : "general";
    socket.join(room);
    socket.to(room).emit("user-joined", { username, room });
    if (typeof callback === "function") callback({ success: true, room });
  });

  socket.on("chat-message", (payload) => {
    if (!payload || typeof payload.message !== "string") return;
    const message = payload.message.trim();
    const room = typeof payload.room === "string" && /^[a-zA-Z0-9_-]{1,30}$/.test(payload.room)
      ? payload.room
      : "general";
    if (!message || message.length > 1000) return;

    const chatMessage = {
      id: `${Date.now()}-${socket.id}`,
      username,
      userId: socket.user.id,
      room,
      message,
      sentAt: new Date().toISOString()
    };
    io.to(room).emit("chat-message", chatMessage);
    eventBus.emit("chat:message", { username, room });
  });

  socket.on("disconnect", (reason) => {
    console.log(`User disconnected: ${username} (${reason})`);
  });
}

module.exports = { registerChatHandlers };
