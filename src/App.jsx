import React, { useState, useEffect } from "react";
import axios from "axios";
import BarcodeScannerComponent from "react-qr-barcode-scanner";

const App = () => {
  const [barcode, setBarcode] = useState("");
  const [manualQuery, setManualQuery] = useState("");
  const [condition, setCondition] = useState("all");
  const [result, setResult] = useState(null);
  const [saved, setSaved] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showScanner, setShowScanner] = useState(false);

  const conditionOptions = [
    { value: "all", label: "All Conditions" },
    { value: "new", label: "New" },
    { value: "like new", label: "Like New" },
    { value: "very good", label: "Very Good" },
    { value: "good", label: "Good" },
    { value: "acceptable", label: "Acceptable" },
  ];
  const handleLookup = async (code) => {
    if (!code) return;
    setLoading(true);
    setError("");
    try {
      const res = await axios.get(`/api/lookup/${code}?condition=${condition}`);
      setResult(res.data);
    } catch {
      setError("Lookup failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = async () => {
    if (!manualQuery) return;
    setLoading(true);
    setError("");
    try {
      const res = await axios.get(
        `/api/search/${encodeURIComponent(manualQuery)}?condition=${condition}`
      );
      setResult(res.data);
      setBarcode("");
    } catch {
      setError("Search failed.");
    } finally {
      setLoading(false);
    }
  };

  const saveItem = async (item) => {
    const res = await axios.post("/api/save", item);
    setSaved(res.data.items);
  };

  useEffect(() => {
    axios.get("/api/saved").then((res) => setSaved(res.data));
  }, []);

  return (
    <div className="p-4 max-w-2xl mx-auto">
      <h1 className="text-2xl font-bold mb-4 text-center">Responsive Resale</h1>

      {/* Condition filter */}
      <div className="mb-4">
        <label className="block mb-1 font-medium">Condition</label>
        <select
          value={condition}
          onChange={(e) => setCondition(e.target.value)}
          className="border p-2 rounded w-full"
        >
          {conditionOptions.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
      </div>
      {/* Manual search */}
      <div className="mb-4">
        <input
          type="text"
          value={manualQuery}
          onChange={(e) => setManualQuery(e.target.value)}
          placeholder="Enter search term"
          className="border p-2 rounded w-full"
        />
        <button
          onClick={handleSearch}
          className="mt-2 px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 w-full"
        >
          Search
        </button>
      </div>

      {/* Barcode input & scanner */}
      <div className="mb-4">
        <input
          type="text"
          value={barcode}
          onChange={(e) => setBarcode(e.target.value)}
          placeholder="Enter barcode (UPC/ISBN)"
          className="border p-2 rounded w-full"
        />
        <button
          onClick={() => handleLookup(barcode)}
          className="mt-2 px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 w-full"
        >
          Lookup
        </button>

        {/* Inline scanner toggle */}
        <button
          onClick={() => setShowScanner(!showScanner)}
          className="mt-2 px-4 py-2 bg-gray-600 text-white rounded hover:bg-gray-700 w-full"
        >
          {showScanner ? "Close Scanner" : "Start Scanner"}
        </button>

        {showScanner && (
          <div className="mt-4 border p-2 rounded bg-gray-50">
            <BarcodeScannerComponent
              width={400}
              height={300}
              onUpdate={(err, result) => {
                if (result) {
                  const code = result.text;
                  setBarcode(code);
                  handleLookup(code);
                  setShowScanner(false);
                }
              }}
            />
          </div>
        )}
      </div>

      {/* Debug Table */}
      {result?.matches?.length > 0 && (
        <div className="mb-4">
          <h3 className="text-lg font-bold mb-2">Top Matches (Debug)</h3>
          <table className="w-full border">
            <thead>
              <tr className="bg-gray-100">
                <th className="border px-2 py-1">Title</th>
                <th className="border px-2 py-1">Price</th>
              </tr>
            </thead>
            <tbody>
              {result.matches.map((item, idx) => (
                <tr key={idx}>
                  <td className="border px-2 py-1">{item.title}</td>
                  <td className="border px-2 py-1">${item.price}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Combined Result */}
      {result?.combinedResult && (
        <div className="max-w-md mx-auto bg-white p-4 rounded-xl shadow mb-6">
          <h3 className="text-lg font-bold">{result.combinedResult.title}</h3>
          <p>Condition: {result.combinedResult.condition || "N/A"}</p>
          <p>Avg Price: ${result.combinedResult.avgPrice}</p>
          {result.combinedResult.thumbnail && (
            <img
              src={result.combinedResult.thumbnail}
              alt={result.combinedResult.title}
              className="w-24 h-24 object-cover mt-2"
            />
          )}
          <button
            onClick={() => saveItem(result.combinedResult)}
            className="mt-2 px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700"
          >
            Save to Collection
          </button>
        </div>
      )}

      {/* Saved Items */}
      <h2 className="text-xl font-bold mt-6 mb-2">Saved Items</h2>
      <table className="w-full border">
        <thead>
          <tr className="bg-gray-100">
            <th className="border px-2 py-1">Title</th>
            <th className="border px-2 py-1">Condition</th>
            <th className="border px-2 py-1">Avg Price</th>
          </tr>
        </thead>
        <tbody>
          {saved.map((item, idx) => (
            <tr key={idx}>
              <td className="border px-2 py-1">{item.title}</td>
              <td className="border px-2 py-1">{item.condition}</td>
              <td className="border px-2 py-1">${item.avgPrice}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default App;