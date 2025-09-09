// server/ebayAuth.js
import axios from "axios";

let cachedToken = null;
let tokenExpiry = null;

export async function getEbayAppToken() {
  // Reuse token if it's still valid
  if (cachedToken && tokenExpiry && Date.now() < tokenExpiry) {
    return cachedToken;
  }

  const clientId = process.env.EBAY_CLIENT_ID;
  const clientSecret = process.env.EBAY_CLIENT_SECRET;

  const base64 = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");

  try {
    const response = await axios.post(
      "https://api.ebay.com/identity/v1/oauth2/token",
      "grant_type=client_credentials&scope=https://api.ebay.com/oauth/api_scope",
      {
        headers: {
          Authorization: `Basic ${base64}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
      }
    );

    cachedToken = response.data.access_token;
    // expires_in is in seconds → convert to ms
    tokenExpiry = Date.now() + response.data.expires_in * 1000;

    return cachedToken;
  } catch (err) {
    console.error("Failed to fetch eBay token:", err.message);
    throw new Error("Could not fetch eBay app token");
  }
}