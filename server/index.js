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

// ---- Helper: Detect barcode type ---- //
function detectIdentifier(code) {
  if (/^\d{13}$/.test(code) && (code.startsWith("978") || code.startsWith("979"))) {
    return "ISBN"; // Book barcodes
  } else if (/^\d{13}$/.test(code)) {
    return "EAN";  // 13-digit product barcodes
  } else if (/^\d{12}$/.test(code)) {
    return "UPC";  // 12-digit product barcodes
  }
  return "UNKNOWN";
}

// ---- Mock helpers ---- //
function mockLookup(code) {
  const identifierType = detectIdentifier(code);
  console.log(`[Mock Lookup] code: ${code}, identifierType: ${identifierType}`);
  return {
    code,
    identifierType,
    title: "Super Mario Bros NES",
    avgPrice: 52.4,
  };
}

function mockSearch(query) {
  console.log(`[Mock Search] query: ${query}`);
  return {
    query,
    code: "000000000000",
    identifierType: "Search",
    title: `Mock result for ${query}`,
    avgPrice: 42.0,
  };
}

// ---- API Routes ---- //

// Lookup by barcode (UPC, ISBN, EAN)
app.get("/api/lookup/:code", async (req, res) => {
  const { code } = req.params;

  if (useMock) return res.json(mockLookup(code));

  try {
    const identifierType = detectIdentifier(code);
    const token = await getEbayAppToken();

    const url = `https://api.ebay.com/buy/browse/v1/item_summary/search?q=${encodeURIComponent(code)}`;
    console.log("[Lookup] URL:", url);
    console.log("[Lookup] Token (first 10 chars):", token.slice(0, 10) + "...");

    const response = await axios.get(url, {
      headers: { Authorization: `Bearer ${token}` },
    });

    const first = response.data.itemSummaries?.[0] || {};
    res.json({
      code,
      identifierType,
      title: first.title || "No title found",
      avgPrice: first.price?.value || "N/A",
    });
  } catch (err) {
    console.error("eBay API error:", err.response?.status, err.response?.data || err.message);
    res.status(500).json({ error: "eBay lookup failed" });
  }
});

// Manual search
app.get("/api/search/:query", async (req, res) => {
  const { query } = req.params;

  if (useMock) return res.json(mockSearch(query));

  try {
    const token = await getEbayAppToken();
    const url = `https://api.ebay.com/buy/browse/v1/item_summary/search?q=${encodeURIComponent(query)}`;
    console.log("[Search] URL:", url);
    console.log("[Search] Token (first 10 chars):", token.slice(0, 10) + "...");

    const response = await axios.get(url, {
      headers: { Authorization: `Bearer ${token}` },
    });

    const first = response.data.itemSummaries?.[0] || {};
    res.json({
      query,
      code: "N/A",
      identifierType: "Search",
      title: first.title || "No title found",
      avgPrice: first.price?.value || "N/A",
    });
  } catch (err) {
    console.error("eBay API error:", err.response?.status, err.response?.data || err.message);
    res.status(500).json({ error: "eBay search failed" });
  }
});

// Saved Items (in-memory for now)
let savedItems = [];
app.post("/api/save", (req, res) => {
  const item = req.body;
  if (!item) return res.status(400).json({ error: "No item provided" });

  savedItems.push(item);
  console.log("[Saved Item] Added:", item);
  res.json({ success: true, items: savedItems });
});

app.get("/api/saved", (req, res) => res.json(savedItems));

// Start backend server
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`Mock mode: ${useMock ? "ON" : "OFF"}`);
});