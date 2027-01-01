const { applyCors } = require("./_cors");

function decodeHtml(value) {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&#x2F;/gi, "/")
    .replace(/&#47;/g, "/")
    .replace(/\\u002F/g, "/")
    .replace(/\\\//g, "/");
}

function findAudioUrl(html, pageUrl) {
  const source = decodeHtml(html);

  // Common HTML audio/source attributes.
  const patterns = [
    /<audio\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/i,
    /<source\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/i,
    /(?:audio|sound|file|mp3)[_\w]*\s*[:=]\s*["']([^"']+\.(?:mp3|m4a|ogg|wav)(?:\?[^"']*)?)["']/i,
    /["']((?:https?:)?\/\/[^"' ]+\/media\/sounds\/[^"' ]+\.(?:mp3|m4a|ogg|wav)(?:\?[^"' ]*)?)["']/i,
    /["'](\/media\/sounds\/[^"' ]+\.(?:mp3|m4a|ogg|wav)(?:\?[^"' ]*)?)["']/i
  ];

  let candidate = null;
  for (const pattern of patterns) {
    const match = source.match(pattern);
    if (match && match[1]) { candidate = match[1]; break; }
  }

  // Last-resort search for a media asset path in inline player scripts.
  if (!candidate) {
    const match = source.match(/((?:https?:)?\/\/[^"'\\\s]+\/media\/sounds\/[^"'\\\s]+\.(?:mp3|m4a|ogg|wav)(?:\?[^"'\\\s]*)?|\/media\/sounds\/[^"'\\\s]+\.(?:mp3|m4a|ogg|wav)(?:\?[^"'\\\s]*)?)/i);
    if (match) candidate = match[1];
  }

  if (!candidate) return null;
  try {
    const resolved = new URL(candidate, pageUrl);
    if (resolved.protocol !== "https:") return null;
    if (!/(^|\.)myinstants\.com$/i.test(resolved.hostname)) return null;
    if (!/\.(mp3|m4a|ogg|wav)(\?|$)/i.test(resolved.pathname + resolved.search)) return null;
    return resolved.toString();
  } catch (_) {
    return null;
  }
}

module.exports = async (req, res) => {
  if (!applyCors(req, res)) return;

  const id = String(req.query.id || "");
  if (!/^[a-z0-9-]{2,180}$/i.test(id)) {
    return res.status(400).json({ success: false, error: "Invalid sound ID" });
  }

  const pageUrl = `https://www.myinstants.com/instant/${id}/embed/`;
  try {
    const upstream = await fetch(pageUrl, {
      method: "GET",
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; VGA-TECH-SFX/1.0)",
        "Accept": "text/html,application/xhtml+xml"
      },
      redirect: "follow"
    });

    if (!upstream.ok) {
      return res.status(502).json({ success: false, error: `MyInstants returned HTTP ${upstream.status}` });
    }

    const html = await upstream.text();
    const audioUrl = findAudioUrl(html, upstream.url || pageUrl);
    if (!audioUrl) {
      return res.status(404).json({
        success: false,
        error: "Audio source was not found on the MyInstants embed page."
      });
    }

    res.setHeader("Cache-Control", "public, s-maxage=3600, stale-while-revalidate=86400");
    res.setHeader("Location", audioUrl);
    return res.status(302).end();
  } catch (error) {
    return res.status(502).json({
      success: false,
      error: "Unable to resolve MyInstants audio source.",
      detail: String(error && error.message || error).slice(0, 180)
    });
  }
};
