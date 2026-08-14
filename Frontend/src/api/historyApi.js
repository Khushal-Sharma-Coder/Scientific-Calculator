const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

// A private, anonymous ID unique to this browser/device — generated once,
// then reused forever from localStorage. This is what keeps your
// calculations separate from everyone else's, with no login required.
function getClientId() {
  let id = localStorage.getItem("calc_client_id");
  if (!id) {
    id = (crypto.randomUUID ? crypto.randomUUID() : `client-${Date.now()}-${Math.random().toString(36).slice(2)}`);
    localStorage.setItem("calc_client_id", id);
  }
  return id;
}

export async function fetchHistory() {
  const res = await fetch(`${API_URL}/history`, {
    headers: { "X-Client-Id": getClientId() },
  });
  if (!res.ok) throw new Error("Failed to fetch history");
  return res.json();
}

export async function saveHistoryEntry(expression, result) {
  const res = await fetch(`${API_URL}/history`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Client-Id": getClientId(),
    },
    body: JSON.stringify({ expression, result }),
  });
  if (!res.ok) throw new Error("Failed to save history entry");
  return res.json();
}

export async function clearHistoryApi() {
  const res = await fetch(`${API_URL}/history`, {
    method: "DELETE",
    headers: { "X-Client-Id": getClientId() },
  });
  if (!res.ok) throw new Error("Failed to clear history");
  return res.json();
}