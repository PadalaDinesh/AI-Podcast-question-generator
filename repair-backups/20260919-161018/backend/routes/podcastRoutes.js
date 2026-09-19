const express = require("express");
const router = express.Router();
const { generatePodcastOutline } = require("../services/llmService");
const { savePodcastScript, getPodcasts, getPodcastById } = require("../services/firebaseService");

router.post("/generate", async (req, res) => {
  try {
    const { data, language } = req.body;
    if (!data || !data.topic) {
      return res.status(400).json({ error: "Topic is required." });
    }
    const outline = await generatePodcastOutline(data, language);
    res.json(outline);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post("/save", async (req, res) => {
  try {
    const { userId, scriptData } = req.body;
    if (!userId || !scriptData) {
      return res.status(400).json({ error: "userId and scriptData are required." });
    }
    const result = await savePodcastScript(userId, scriptData);
    res.json({ success: true, id: result.id });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get("/my-podcasts", async (req, res) => {
  try {
    const { userId } = req.query;
    if (!userId) {
      return res.status(400).json({ error: "userId is required." });
    }
    const podcasts = await getPodcasts(userId);
    res.json(podcasts);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get("/podcast/:id", async (req, res) => {
  try {
    const podcast = await getPodcastById(req.params.id);
    res.json(podcast);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
