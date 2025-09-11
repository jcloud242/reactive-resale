import express from "express";
import cors from "cors";
import axios from "axios";
import dotenv from "dotenv";
import { getEbayAppToken } from "./ebayAuth.js";

dotenv.config();
const app = express();
const PORT = process.env.PORT || 5000;
const useMock = process.env.USE_MOCK === "true";

app.use(cors());
app.use(express.json());

// ---- Helper: Detect barcode type ----
function detectIdentifier(code) {
  if (/^\d{13}$/.test(code) && (code.startsWith("978") || code.startsWith("979"))) {
    return "ISBN"; // Book barcodes
  } else if (/^\d{13}$/.test(code)) {
    return "EAN"; // 13-digit product barcodes
  } else if (/^\d{12}$/.test(code)) {
    return "UPC"; // 12-digit product barcodes
  }
  return "UNKNOWN";
}

// ---- Mock helpers ----
function mockLookup(code, condition) {
  const identifierType = detectIdentifier(code);
  console.log(`[Mock Lookup] code: ${code}, identifierType: ${identifierType}, condition: ${condition}`);
  return {
    code,
    identifierType,
    title: "Super Mario Bros NES",
    avgPrice: 52.4,
    condition,
    totalItems: 5,
    thumbnail: null,
  };
}

function mockSearch(query, condition) {
  console.log(`[Mock Search] query: ${query}, condition: ${condition}`);
  return {
    query,
    code: "000000000000",
    identifierType: "Search",
    title: `Mock result for ${query}`,
    avgPrice: 42.0,
    condition,
    totalItems: 3,
    thumbnail: null,
  };
}

// ---- API Routes ---- //

// Lookup by barcode
app.get("/api/lookup/:code", async (req, res) => {
  const { code } = req.params;
  const { condition = "all" } = req.query;

  if (useMock) return res.json(mockLookup(code, condition));

  try {
    const identifierType = detectIdentifier(code);
    const token = await getEbayAppToken();

    let url = `https://api.ebay.com/buy/browse/v1/item_summary/search?q=${encodeURIComponent(code)}`;
    if (condition && condition !== "all") {
      url += `&filter=conditionIds:${encodeURIComponent(condition)}`;
    }

    console.log("[Lookup] URL:", url);
    const response = await axios.get(url, {
      headers: { Authorization: `Bearer ${token}` },
    });

    const items = response.data.itemSummaries || [];
    if (!items.length) {
      return res.json({
        code,
        identifierType,
        title: "No items found",
        avgPrice: "N/A",
        condition,
        totalItems: 0,
        thumbnail: null,
      });
    }

    const first = items.reduce((shortest, item) => {
      if (!shortest) return item;
      return item.title.length < shortest.title.length ? item : shortest;
    }, null);

    const prices = items
      .map((i) => parseFloat(i.price?.value))
      .filter((p) => !isNaN(p));
    const avgPrice =
      prices.length > 0 ? (prices.reduce((a, b) => a + b, 0) / prices.length).toFixed(2) : "N/A";

    const thumbnail = first?.image?.imageUrl || first?.image?.[0]?.imageUrl || null;

    res.json({
      code,
      identifierType,
      title: first?.title || "No title found",
      avgPrice,
      thumbnail,
      totalItems: items.length,
      condition,
    });
  } catch (err) {
    console.error("eBay API error:", err.message);
    res.status(500).json({ error: "eBay lookup failed" });
  }
});

// Manual Search
app.get("/api/search/:query", async (req, res) => {
  const { query } = req.params;
  const { condition = "all" } = req.query;

  if (useMock) return res.json(mockSearch(query, condition));

  try {
    const token = await getEbayAppToken();
    let url = `https://api.ebay.com/buy/browse/v1/item_summary/search?q=${encodeURIComponent(query)}`;
    if (condition && condition !== "all") {
      url += `&filter=conditionIds:${encodeURIComponent(condition)}`;
    }

    console.log("[Search] URL:", url);
    const response = await axios.get(url, {
      headers: { Authorization: `Bearer ${token}` },
    });

    const items = response.data.itemSummaries || [];
    if (!items.length) {
      return res.json({
        query,
        title: "No items found",
        avgPrice: "N/A",
        condition,
        totalItems: 0,
        thumbnail: null,
      });
    }

    const first = items.reduce((shortest, item) => {
      if (!shortest) return item;
      return item.title.length < shortest.title.length ? item : shortest;
    }, null);

    const prices = items
      .map((i) => parseFloat(i.price?.value))
      .filter((p) => !isNaN(p));
    const avgPrice =
      prices.length > 0 ? (prices.reduce((a, b) => a + b, 0) / prices.length).toFixed(2) : "N/A";

    const thumbnail = first?.image?.imageUrl || first?.image?.[0]?.imageUrl || null;

    res.json({
      query,
      title: first?.title || "No title found",
      avgPrice,
      thumbnail,
      totalItems: items.length,
      condition,
    });
  } catch (err) {
    console.error("eBay API error:", err.message);
    res.status(500).json({ error: "eBay search failed" });
  }
});

// Saved Items (in-memory)
let savedItems = [];
app.post("/api/save", (req, res) => {
  const item = req.body;
  if (!item) return res.status(400).json({ error: "No item provided" });

  savedItems.push(item);
  res.json({ success: true, items: savedItems });
});

app.get("/api/saved", (req, res) => res.json(savedItems));

// Start server
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`Mock mode: ${useMock ? "ON" : "OFF"}`);
});