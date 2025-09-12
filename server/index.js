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

// In-memory saved items
let savedItems = [];

// ---- Helper: Clean titles ----
function cleanTitle(title) {
  if (!title) return "";
  // Replace punctuation like - or : with space and collapse multiple spaces
  let cleaned = title.replace(/[-:]+/g, " ").replace(/\s+/g, " ").trim();

  // Trim at "+" if present
  const plusIndex = cleaned.indexOf("+");
  if (plusIndex !== -1) {
    cleaned = cleaned.substring(0, plusIndex).trim();
  }

  return cleaned;
}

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

// --- Mock helpers ---
function mockLookup(code, condition) {
  return [
    { title: "Super Mario Bros NES", price: 52.4 },
    { title: "Super Mario Bros NES + Extras", price: 55.0 },
    { title: "Super Mario Bros NES Classic", price: 50.0 },
  ];
}

function mockSearch(query, condition) {
  return [
    { title: `Mock result for ${query}`, price: 42.0 },
    { title: `Another mock for ${query}`, price: 45.0 },
  ];
}

// ---- Lookup API ----
app.get("/api/lookup/:code", async (req, res) => {
  const { code } = req.params;
  const { condition = "all" } = req.query;

  if (useMock) return res.json({ matches: mockLookup(code, condition), combinedResult: null });

  try {
    const identifierType = detectIdentifier(code);
    const token = await getEbayAppToken();

    let url = `https://api.ebay.com/buy/browse/v1/item_summary/search?q=${encodeURIComponent(code)}`;
    if (condition !== "all") url += `&filter=conditionIds:${encodeURIComponent(condition)}`;

    const response = await axios.get(url, { headers: { Authorization: `Bearer ${token}` } });

    const items = response.data.itemSummaries || [];
    if (!items.length) return res.json({ matches: [], combinedResult: null });

    const cleanedItems = items.map((i) => ({
      ...i,
      cleanedTitle: cleanTitle(i.title),
      priceValue: parseFloat(i.price?.value) || 0,
    }));

    // Shortest cleaned title
    const combinedResult = cleanedItems.reduce((shortest, item) => {
      if (!shortest) return item;
      return item.cleanedTitle.length < shortest.cleanedTitle.length ? item : shortest;
    }, null);

    // Top 5 for debug
    const matches = cleanedItems.slice(0, 5).map((i) => ({
      title: i.cleanedTitle,
      price: i.priceValue,
    }));

    // Average price of top 5
    const avgPrice =
      matches.length > 0
        ? (matches.reduce((sum, i) => sum + i.price, 0) / matches.length).toFixed(2)
        : "N/A";

    res.json({
      matches,
      combinedResult: {
        title: combinedResult.cleanedTitle,
        avgPrice,
        condition,
        totalItems: items.length,
        thumbnail: combinedResult.image?.imageUrl || combinedResult.image?.[0]?.imageUrl || null,
        code,
        identifierType,
      },
    });
  } catch (err) {
    console.error("eBay API error:", err.message);
    res.status(500).json({ error: "eBay lookup failed" });
  }
});

// ---- Search API ----
app.get("/api/search/:query", async (req, res) => {
  const { query } = req.params;
  const { condition = "all" } = req.query;

  if (useMock) return res.json({ matches: mockSearch(query, condition), combinedResult: null });

  try {
    const token = await getEbayAppToken();
    let url = `https://api.ebay.com/buy/browse/v1/item_summary/search?q=${encodeURIComponent(query)}`;
    if (condition !== "all") url += `&filter=conditionIds:${encodeURIComponent(condition)}`;

    const response = await axios.get(url, { headers: { Authorization: `Bearer ${token}` } });
    const items = response.data.itemSummaries || [];
    if (!items.length) return res.json({ matches: [], combinedResult: null });

    const cleanedItems = items.map((i) => ({
      ...i,
      cleanedTitle: cleanTitle(i.title),
      priceValue: parseFloat(i.price?.value) || 0,
    }));

    const combinedResult = cleanedItems.reduce((shortest, item) => {
      if (!shortest) return item;
      return item.cleanedTitle.length < shortest.cleanedTitle.length ? item : shortest;
    }, null);

    const matches = cleanedItems.slice(0, 5).map((i) => ({
      title: i.cleanedTitle,
      price: i.priceValue,
    }));

    const avgPrice =
      matches.length > 0
        ? (matches.reduce((sum, i) => sum + i.price, 0) / matches.length).toFixed(2)
        : "N/A";

    res.json({
      matches,
      combinedResult: {
        title: combinedResult.cleanedTitle,
        avgPrice,
        condition,
        totalItems: items.length,
        thumbnail: combinedResult.image?.imageUrl || combinedResult.image?.[0]?.imageUrl || null,
        query,
      },
    });
  } catch (err) {
    console.error("eBay API error:", err.message);
    res.status(500).json({ error: "eBay search failed" });
  }
});

// ---- Saved Items ----
app.post("/api/save", (req, res) => {
  const item = req.body;
  if (!item) return res.status(400).json({ error: "No item provided" });

  savedItems.push(item);
  res.json({ success: true, items: savedItems });
});

app.get("/api/saved", (req, res) => res.json(savedItems));

// ---- Start server ----
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`Mock mode: ${useMock ? "ON" : "OFF"}`);
});