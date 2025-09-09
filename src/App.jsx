import { useState } from "react";
import BarcodeScannerComponent from "react-qr-barcode-scanner";

function App() {
  const [result, setResult] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [savedItems, setSavedItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Handle barcode detection
  const handleDetected = async (code) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/lookup/${code}`);
      if (!res.ok) throw new Error("Lookup failed");
      const data = await res.json();
      setResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Handle manual search
  const handleManualSearch = async () => {
    if (!searchQuery.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/search/${encodeURIComponent(searchQuery)}`);
      if (!res.ok) throw new Error("Search failed");
      const data = await res.json();
      setResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Save item
  const saveItem = async (item) => {
    try {
      const res = await fetch("/api/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(item),
      });
      const data = await res.json();
      setSavedItems(data.items);
    } catch (err) {
      console.error("Save failed:", err);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <h1 className="text-3xl font-bold text-center text-blue-600 mb-6">
        Resale MVP
      </h1>

      {/* Barcode Scanner */}
      <div className="max-w-md mx-auto bg-white p-6 rounded-xl shadow mb-6">
        <h2 className="text-xl font-semibold mb-2">Scan Barcode</h2>
        <BarcodeScannerComponent
          width={300}
          height={300}
          onUpdate={(err, result) => {
            if (result) handleDetected(result.text);
          }}
        />
      </div>

      {/* Manual Search */}
      <div className="max-w-md mx-auto bg-white p-6 rounded-xl shadow mb-6">
        <h2 className="text-xl font-semibold mb-2">Manual Search</h2>
        <div className="flex gap-2">
          <input
            type="text"
            className="flex-1 p-2 border rounded"
            placeholder="Enter item name..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <button
            onClick={handleManualSearch}
            className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
          >
            Search
          </button>
        </div>
      </div>

      {/* Display result */}
      {loading && (
        <p className="text-center text-blue-600 font-medium mb-4">Loading...</p>
      )}

      {error && (
        <p className="text-center text-red-600 font-medium mb-4">{error}</p>
      )}
      {result && (
        <div className="max-w-md mx-auto bg-white p-4 rounded-xl shadow mb-6">
          <h3 className="text-lg font-bold">{result.title || result.query}</h3>
          {result.code && (
            <p>
              {result.identifierType}: {result.code}
            </p>
          )}
          <p>Avg Price: ${result.avgPrice ?? "N/A"}</p>
          <button
            onClick={() => saveItem(result)}
            className="mt-2 px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700"
          >
            Save to Collection
          </button>
        </div>
      )}

      {/* Saved List */}
      {savedItems.length > 0 && (
        <div className="max-w-md mx-auto bg-white p-4 rounded-xl shadow">
          <h2 className="text-xl font-semibold mb-2">Saved List</h2>
          <ul className="space-y-2">
            {savedItems.map((item, i) => (
              <li
                key={i}
                className="p-2 border rounded flex justify-between items-center"
              >
                <span>{item.title || item.query}</span>
                <span>${item.avgPrice ?? "N/A"}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export default App; 
