const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

export async function fetchHistory() {
  const res = await fetch(`${API_URL}/history`);
  if (!res.ok) throw new Error("Failed to fetch history");
  return res.json();
}

export async function saveHistoryEntry(expression, result) {
  const res = await fetch(`${API_URL}/history`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ expression, result }),
  });
  if (!res.ok) throw new Error("Failed to save history entry");
  return res.json();
}

export async function clearHistoryApi() {
  const res = await fetch(`${API_URL}/history`, { method: "DELETE" });
  if (!res.ok) throw new Error("Failed to clear history");
  return res.json();
}