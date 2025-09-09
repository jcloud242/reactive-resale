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

// Mock helpers
function mockLookup(upc) {
  return { upc, title: "Super Mario Bros NES", avgPrice: 52.4 };
}
function mockSearch(query) {
  return { query, title: `Mock result for ${query}`, avgPrice: 42.0 };
}

//----API Routes----//

// Lookup by UPC (Barcode)
app.get("/api/lookup/:upc", async (req, res) => {
  const { upc } = req.params;

  if (useMock) return res.json(mockLookup(upc));

  try {
    const token = await getEbayAppToken();
    const response = await axios.get(
      `https://api.ebay.com/buy/browse/v1/item_summary/search?q=${upc}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );

    const first = response.data.itemSummaries?.[0] || {};
    res.json({
      upc,
      title: first.title || "No title found",
      avgPrice: first.price?.value || "N/A",
    });
  } catch (err) {
    console.error("eBay API error:", err.message);
    res.status(500).json({ error: "eBay lookup failed" });
  }
});

// Manual Search (Query)
app.get("/api/search/:query", async (req, res) => {
  const { query } = req.params;

  if (useMock) return res.json(mockSearch(query));

  try {
    const token = await getEbayAppToken();
    const response = await axios.get(
      `https://api.ebay.com/buy/browse/v1/item_summary/search?q=${query}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );

    const first = response.data.itemSummaries?.[0] || {};
    res.json({
      query,
      title: first.title || "No title found",
      avgPrice: first.price?.value || "N/A",
    });
  } catch (err) {
    console.error("eBay API error:", err.message);
    res.status(500).json({ error: "eBay search failed" });
  }
});

// Saved Items (In-memory for Now)
let savedItems = [];
app.post("/api/save", (req, res) => {
  const item = req.body;
  if (!item) return res.status(400).json({ error: "No item provided" });

  savedItems.push(item);
  res.json({ success: true, items: savedItems });
});
app.get("/api/saved", (req, res) => res.json(savedItems));

// Start backend server
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`Mock mode: ${useMock ? "ON" : "OFF"}`);
});