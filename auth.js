const jwt = require("jsonwebtoken");
const { ObjectId } = require("mongodb");
const { getDB } = require("../config/db");

async function authenticateToken(req, res, next) {
  const header = req.headers.authorization || "";
  const [scheme, token] = header.split(" ");

  if (scheme !== "Bearer" || !token) {
    return res.status(401).json({ message: "No token provided. Use Authorization: Bearer <token>." });
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);

    const user = await getDB().collection("users").findOne(
        { _id: new ObjectId(payload.id) },
        { projection: { passwordHash: 0 } }
    );

    if (!user) {
        return res.status(401).json({
            message: "User account no longer exists."
        });
    }

    req.user = {
        id: user._id.toString(),
        username: user.username,
        email: user.email,
        role: user.role
    };

    next();

} catch (error) {
    console.error("Authentication error:", error.name, error.message);

    return res.status(401).json({
        message: "Invalid or expired token.",
        error: error.name
    });
}

}
module.exports = { authenticateToken };
