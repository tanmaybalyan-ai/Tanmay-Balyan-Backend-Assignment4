const express = require("express");
const { ObjectId } = require("mongodb");
const { getDB } = require("../config/db");
const { authenticateToken } = require("../middleware/auth");
const { eventBus } = require("../services/events");

const router = express.Router();
router.use(authenticateToken);

function validId(id) {
  return ObjectId.isValid(id) && String(new ObjectId(id)) === id;
}

router.get("/", async (req, res, next) => {
  try {
    const notes = await getDB().collection("notes")
      .find({ ownerId: req.user.id })
      .sort({ createdAt: -1 })
      .toArray();
    res.json({ count: notes.length, notes });
  } catch (error) { next(error); }
});

router.post("/", async (req, res, next) => {
  try {
    const { title, content } = req.body || {};
    if (typeof title !== "string" || !title.trim() ||
        typeof content !== "string" || !content.trim()) {
      return res.status(400).json({ message: "title and content are required." });
    }
    if (title.trim().length > 120 || content.trim().length > 10000) {
      return res.status(400).json({ message: "Title max 120 characters; content max 10000 characters." });
    }

    const note = {
      title: title.trim(),
      content: content.trim(),
      ownerId: req.user.id,
      createdAt: new Date(),
      updatedAt: new Date()
    };
    const result = await getDB().collection("notes").insertOne(note);
    note._id = result.insertedId;
    eventBus.emit("note:created", { noteId: note._id.toString(), ownerId: req.user.id });
    res.status(201).json({ message: "Note created.", note });
  } catch (error) { next(error); }
});

router.get("/:id", async (req, res, next) => {
  try {
    if (!validId(req.params.id)) return res.status(400).json({ message: "Invalid note ID." });
    const note = await getDB().collection("notes").findOne({
      _id: new ObjectId(req.params.id),
      ownerId: req.user.id
    });
    if (!note) return res.status(404).json({ message: "Note not found." });
    res.json({ note });
  } catch (error) { next(error); }
});

router.put("/:id", async (req, res, next) => {
  try {
    if (!validId(req.params.id)) return res.status(400).json({ message: "Invalid note ID." });
    const { title, content } = req.body || {};
    if (typeof title !== "string" || !title.trim() ||
        typeof content !== "string" || !content.trim()) {
      return res.status(400).json({ message: "title and content are required." });
    }
    if (title.trim().length > 120 || content.trim().length > 10000) {
      return res.status(400).json({ message: "Title max 120 characters; content max 10000 characters." });
    }
    const result = await getDB().collection("notes").findOneAndUpdate(
      { _id: new ObjectId(req.params.id), ownerId: req.user.id },
      { $set: { title: title.trim(), content: content.trim(), updatedAt: new Date() } },
      { returnDocument: "after" }
    );
    if (!result) return res.status(404).json({ message: "Note not found." });
    res.json({ message: "Note updated.", note: result });
  } catch (error) { next(error); }
});

router.delete("/:id", async (req, res, next) => {
  try {
    if (!validId(req.params.id)) return res.status(400).json({ message: "Invalid note ID." });
    const result = await getDB().collection("notes").deleteOne({
      _id: new ObjectId(req.params.id),
      ownerId: req.user.id
    });
    if (!result.deletedCount) return res.status(404).json({ message: "Note not found." });
    res.json({ message: "Note deleted successfully." });
  } catch (error) { next(error); }
});

module.exports = router;
