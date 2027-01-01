const ALLOWED_ORIGINS = new Set([
  "https://vgatech.web.id",
  "http://127.0.0.1:8158"
]);

function applyCors(req, res) {
  const origin = req.headers.origin;
  res.setHeader("Vary", "Origin");
  if (!origin || !ALLOWED_ORIGINS.has(origin)) {
    res.status(403).json({ success: false, error: "Origin not allowed" });
    return false;
  }
  res.setHeader("Access-Control-Allow-Origin", origin);
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (req.method === "OPTIONS") {
    res.status(204).end();
    return false;
  }
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET, OPTIONS");
    res.status(405).json({ success: false, error: "Method not allowed" });
    return false;
  }
  return true;
}

module.exports = { applyCors };
