const { MongoClient } = require("mongodb");

let client;
let db;

async function connectDB() {
  const uri = process.env.MONGODB_URI;
  const dbName = process.env.DB_NAME || "secure_connect";
  if (!uri) throw new Error("MONGODB_URI is missing. Copy .env.example to .env and configure it.");

  client = new MongoClient(uri);
  await client.connect();
  db = client.db(dbName);

  await db.collection("users").createIndex({ email: 1 }, { unique: true });
  await db.collection("users").createIndex({ username: 1 }, { unique: true });
  await db.collection("notes").createIndex({ ownerId: 1, createdAt: -1 });
  console.log(`Connected to MongoDB database: ${dbName}`);
}

function getDB() {
  if (!db) throw new Error("Database is not connected.");
  return db;
}

async function closeDB() {
  if (client) await client.close();
}

module.exports = { connectDB, getDB, closeDB };
