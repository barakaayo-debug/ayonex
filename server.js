```javascript
const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const API_KEY = process.env.YOUTUBE_API_KEY;

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

const cache = new Map();
const CACHE_TIME = 12 * 60 * 60 * 1000;

app.get("/api/health", (req, res) => {
  res.json({
    status: "online",
    service: "AYONEX API"
  });
});

app.get("/api/videos", async (req, res) => {
  try {
    const query = String(req.query.q || "Tanzania trending")
      .slice(0, 100);

    const regionCode = "TZ";
    const maxResults = Math.min(
      Math.max(Number(req.query.maxResults) || 15, 1),
      25
    );

    if (!API_KEY) {
      return res.status(500).json({
        error: "YouTube API key haijawekwa kwenye server."
      });
    }

    const cacheKey = `${query}_${regionCode}_${maxResults}`;
    const cached = cache.get(cacheKey);

    if (cached && Date.now() - cached.time < CACHE_TIME) {
      return res.json({
        ...cached.data,
        cached: true
      });
    }

    const searchURL = new URL(
      "https://www.googleapis.com/youtube/v3/search"
    );

    searchURL.search = new URLSearchParams({
      part: "snippet",
      type: "video",
      q: query,
      regionCode,
      relevanceLanguage: "sw",
      maxResults: String(maxResults),
      key: API_KEY
    });

    const searchResponse = await fetch(searchURL);

    if (!searchResponse.ok) {
      const error = await searchResponse.json();
      return res.status(searchResponse.status).json({
        error: error.error?.message || "YouTube search failed"
      });
    }

    const searchData = await searchResponse.json();

    const videos = (searchData.items || []).map(item => ({
      id: item.id.videoId,
      title: item.snippet.title,
      description: item.snippet.description,
      channel: item.snippet.channelTitle,
      thumbnail:
        item.snippet.thumbnails?.high?.
