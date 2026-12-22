
const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const API_KEY = process.env.YOUTUBE_API_KEY;

app.use(function(req, res, next) {
  res.setHeader(
    "Access-Control-Allow-Origin",
    "https://ayonex.onrender.com"
  );
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.sendStatus(204);
  }

  next();
});

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

const cache = new Map();
const CACHE_TIME = 12 * 60 * 60 * 1000;

app.get("/api/health", function(req, res) {
  res.json({
    status: "online",
    service: "AYONEX API"
  });
});

app.get("/api/videos", async function(req, res) {
  try {
    const query = String(req.query.q || "Tanzania trending").slice(0, 100);
    const maxResults = Math.min(
      Math.max(Number(req.query.maxResults) || 15, 1),
      25
    );

    if (!API_KEY) {
      return res.status(500).json({
        error: "YouTube API key haijawekwa kwenye Render."
      });
    }

    const cacheKey = [query, "TZ", maxResults].join("_");
    const cached = cache.get(cacheKey);

    if (cached && Date.now() - cached.time < CACHE_TIME) {
      return res.json({
        videos: cached.data.videos,
        total: cached.data.total,
        cached: true
      });
    }

    const params = new URLSearchParams({
      part: "snippet",
      type: "video",
      q: query,
      regionCode: "TZ",
      relevanceLanguage: "sw",
      maxResults: String(maxResults),
      key: API_KEY
    });

    const url =
      "https://www.googleapis.com/youtube/v3/search?" +
      params.toString();

    const response = await fetch(url);
    const data = await response.json();

    if (!response.ok) {
      return res.status(response.status).json({
        error: data.error && data.error.message
          ? data.error.message
          : "YouTube API request failed"
      });
    }

    const videos = (data.items || []).map(function(item) {
      return {
        id: item.id.videoId,
        title: item.snippet.title,
        description: item.snippet.description,
        channel: item.snippet.channelTitle,
        thumbnail:
          item.snippet.thumbnails.high?.url ||
          item.snippet.thumbnails.medium?.url ||
          "",
        publishedAt: item.snippet.publishedAt,
        url: "https://www.youtube.com/watch?v=" + item.id.videoId
      };
    });

    const result = {
      videos: videos,
      total: videos.length
    };

    cache.set(cacheKey, {
      time: Date.now(),
      data: result
    });

    res.json({
      videos: videos,
      total: videos.length,
      cached: false
    });

  } catch (error) {
    console.error("AYONEX ERROR:", error.message);

    res.status(500).json({
      error: "Hitilafu kwenye server. Jaribu tena."
    });
  }
});

app.get("*", function(req, res) {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(PORT, function() {
  console.log("AYONEX API running on port " + PORT);
});
