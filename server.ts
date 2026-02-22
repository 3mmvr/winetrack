import express from "express";
import { createServer as createViteServer } from "vite";
// Removed server-side SQLite and AI usage — persistence is now handled in-browser via localStorage.
import dotenv from "dotenv";
import path from "path";

dotenv.config();

// No server-side DB initialization here — using client-side localStorage for persistence.

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: "50mb" }));

  // API Routes
  // Persistence is done in-browser. The server keeps lightweight dummy endpoints to avoid breaking external calls.
  app.get("/api/stats", (req, res) => {
    res.json({ totalBottles: 0, activeRegions: 0, avgScore: 0 });
  });

  app.get("/api/bottles", (req, res) => {
    res.json([]);
  });

  app.patch("/api/bottles/:id", (req, res) => {
    res.status(501).json({ error: "Server-side persistence disabled. Use client localStorage." });
  });

  app.get("/api/map/aggregated", (req, res) => {
    res.json({ production: [], consumption: [] });
  });

  app.post("/api/bottles", (req, res) => {
    res.status(501).json({ error: "Server-side persistence disabled. Use client localStorage." });
  });

  app.post("/api/scan", (req, res) => {
    // Scanning via cloud AI is disabled in local mode to avoid sending images to external services.
    res.status(501).json({ error: "Label scanning disabled in local mode. Use manual entry." });
  });

  // Proxy for WFS data (Geoportal.de)
  // Example URL: https://sg.geodatenzentrum.de/wfs_weinbau?service=WFS&version=2.0.0&request=GetFeature&typeNames=weinbau:anbaugebiete&outputFormat=application/json
  app.get("/api/external/regions", async (req, res) => {
    try {
      // Try to fetch a public GeoJSON for Germany. 
      // Using a more reliable source or fallback to a simple mock if it fails.
      const response = await fetch("https://raw.githubusercontent.com/johan/world.geo.json/master/countries/DEU.geo.json");
      if (!response.ok) throw new Error("Fetch failed");
      const data = await response.json();
      res.json(data);
    } catch (error) {
      console.error("GeoJSON Fetch Error:", error);
      // Fallback: A very simple bounding box for Germany if fetch fails
      res.json({
        type: "FeatureCollection",
        features: [{
          type: "Feature",
          properties: { name: "Germany (Fallback)" },
          geometry: {
            type: "Polygon",
            coordinates: [[[5.8, 47.2], [15.0, 47.2], [15.0, 55.0], [5.8, 55.0], [5.8, 47.2]]]
          }
        }]
      });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(process.cwd(), "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(process.cwd(), "dist/index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
