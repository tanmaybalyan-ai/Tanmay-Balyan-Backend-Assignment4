# Lab 4 — Secure Connect and Communication Platform

A Node.js backend implementing the Lab 4 requirements: signup/login, bcrypt password hashing, JWT authentication, protected routes, role-based access control (RBAC), a user-owned Notes CRUD API, authenticated real-time chat with Socket.IO, dotenv configuration, and Node.js EventEmitter events.

## 1. Requirements

- Node.js 18 or newer
- MongoDB Community Server running locally, or a MongoDB Atlas connection string
- Postman (recommended for testing)

## 2. Installation

1. Extract the ZIP and open this project folder in VS Code.
2. Open a terminal in the project folder.
3. Install dependencies:

   ```bash
   npm install
   ```

4. Create your environment file:

   **Windows PowerShell**
   ```powershell
   Copy-Item .env.example .env
   ```

   **macOS/Linux**
   ```bash
   cp .env.example .env
   ```

5. Open `.env`. Set `MONGODB_URI` and replace `JWT_SECRET` with a long, random secret. Do not share or commit `.env`.
6. Start MongoDB.
7. Start the server:

   ```bash
   npm start
   ```

Expected console output:
```text
Connected to MongoDB database: secure_connect
Server listening on http://localhost:5000
Socket.IO chat is ready.
```

Open `http://localhost:5000` to check the server.

## 3. REST API

Base URL: `http://localhost:5000`

| Method | Endpoint | Authentication | Purpose |
|---|---|---|---|
| POST | `/api/auth/signup` | No | Register a user |
| POST | `/api/auth/login` | No | Login and receive JWT |
| GET | `/api/auth/me` | Bearer token | Current user profile |
| GET | `/api/protected` | Bearer token | Demonstrate a protected route |
| GET | `/api/admin` | Bearer token + admin role | Demonstrate RBAC |
| GET | `/api/notes` | Bearer token | List own notes |
| POST | `/api/notes` | Bearer token | Create a note |
| GET | `/api/notes/:id` | Bearer token | Read one own note |
| PUT | `/api/notes/:id` | Bearer token | Update one own note |
| DELETE | `/api/notes/:id` | Bearer token | Delete one own note |

### Signup

`POST /api/auth/signup`

```json
{
  "username": "victor",
  "email": "victor@example.com",
  "password": "123456"
}
```

Successful response (201):
```json
{
  "message": "User registered successfully.",
  "user": {
    "id": "MONGODB_GENERATED_ID",
    "username": "victor",
    "email": "victor@example.com",
    "role": "user"
  }
}
```

The password is hashed using bcrypt; the original password is never stored or returned.

### Login

`POST /api/auth/login`

```json
{
  "email": "victor@example.com",
  "password": "123456"
}
```

Copy the `token` from the response. In Postman, use **Authorization → Bearer Token** and paste it. You can also add this header manually:

`Authorization: Bearer YOUR_JWT_TOKEN`

### Protected route and RBAC

- `GET /api/protected` returns the authenticated user's safe profile.
- `GET /api/admin` returns 403 to ordinary users and succeeds only for a user whose database `role` is `admin`.

To demonstrate the admin route locally, update your own user's role in MongoDB Compass or mongosh:

```javascript
use secure_connect
db.users.updateOne(
  { email: "victor@example.com" },
  { $set: { role: "admin" } }
)
```

Log in again, then call `/api/admin` with the new token. Role changes are intentionally not exposed through a public API.

### Notes API

Every note operation is scoped to the authenticated user's `ownerId`. A user cannot read, edit, or delete another user's note by guessing its ID.

Create note — `POST /api/notes`:
```json
{
  "title": "My First Note",
  "content": "This is my first note of web dev."
}
```

List notes — `GET /api/notes`

Read one — `GET /api/notes/NOTE_ID`

Update — `PUT /api/notes/NOTE_ID`:
```json
{
  "title": "Updated title",
  "content": "Updated note content."
}
```

Delete — `DELETE /api/notes/NOTE_ID`

Try `GET /api/notes` without a token. The expected response is HTTP 401 with:
```json
{ "message": "No token provided. Use Authorization: Bearer <token>." }
```

## 4. Real-time chat with Socket.IO

The Socket.IO server runs on the same URL/port as Express. Clients must authenticate with the JWT received from login.

Example browser client (run in a separate HTML page after starting the server):

```html
<script src="http://localhost:5000/socket.io/socket.io.js"></script>
<script>
  const token = "PASTE_LOGIN_JWT_HERE";
  const socket = io("http://localhost:5000", {
    auth: { token }
  });

  socket.on("connect", () => {
    console.log("Connected:", socket.id);
    socket.emit("join-room", "general", console.log);
  });

  socket.on("chat-message", (data) => console.log("New message:", data));

  // Send a message:
  socket.emit("chat-message", {
    room: "general",
    message: "Hello team!"
  });
</script>
```

Events:
- Client → server: `join-room` with a room name (letters, digits, `_`, `-`, max 30 chars).
- Server → room: `user-joined`.
- Client → server: `chat-message` with `{ "room": "general", "message": "Hello" }`.
- Server → room: `chat-message` with sender, message, room and timestamp.
- Connection is rejected if the JWT is missing, invalid or expired.

For a quick two-user demonstration, open the same client page in two browser tabs and connect both using valid login tokens.

## 5. EventEmitter

`src/services/events.js` creates a Node.js built-in `EventEmitter`. The application emits:
- `user:registered` after successful signup
- `note:created` after a note is saved
- `chat:message` after a chat message is broadcast

Listeners in `server.js` log each event to the terminal.

## 6. Suggested lab demonstration sequence

1. Start MongoDB and run `npm start`.
2. Signup a user in Postman.
3. Login and copy the JWT.
4. Call `/api/protected` with Bearer token.
5. Call `/api/notes` without a token and show the 401 response.
6. Create a note with the token, then list, update and delete it.
7. Call `/api/admin` as a normal user and show 403. Promote the test account using the MongoDB command above, log in again and show admin access.
8. Connect two Socket.IO clients with valid JWTs, join `general`, and exchange messages.
9. Show EventEmitter logs in the server terminal.

## 7. Project structure

```text
secure-connect-communication-platform/
├── server.js
├── package.json
├── .env.example
├── .gitignore
├── README.md
├── postman/
│   └── Secure-Connect-Lab4.postman_collection.json
└── src/
    ├── config/db.js
    ├── middleware/auth.js
    ├── middleware/roles.js
    ├── routes/auth.routes.js
    ├── routes/notes.routes.js
    └── services/
        ├── chat.js
        └── events.js
```

## 8. Security notes

- Passwords are hashed with bcrypt.
- JWT secret and database credentials are read from `.env`.
- Protected REST endpoints verify JWTs.
- Socket.IO connections also verify JWTs.
- Notes are restricted to their owner.
- User input is validated and request body size is limited.
- The sample admin role is changed directly in the database for the lab demonstration; never let an unauthenticated user set their own role.

This is a learning-lab implementation, not a complete production deployment. Before production, add HTTPS, rate limiting, stricter CORS policy, refresh-token/session revocation strategy, structured logging and automated tests.
