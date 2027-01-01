
const ALLOWED_ORIGINS = [
  "https://vgatech.web.id",
  "http://127.0.0.1:8158"
];

function send(res, status, data) {
  return res.status(status).json(data);
}

module.exports = async (req, res) => {
  const origin = req.headers.origin;

  res.setHeader("Vary", "Origin");

  if (!ALLOWED_ORIGINS.includes(origin)) {
    return send(res, 403, {
      success: false,
      error: "Origin not allowed"
    });
  }

  res.setHeader("Access-Control-Allow-Origin", origin);
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("X-Content-Type-Options", "nosniff");

  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET, OPTIONS");
    return send(res, 405, {
      success: false,
      error: "Method not allowed"
    });
  }

  try {
    let source = req.query.url;

    if (Array.isArray(source)) source = source[0];

    if (!source || typeof source !== "string") {
      return send(res, 400, {
        success: false,
        error: "URL diperlukan"
      });
    }

    const page = new URL(source);

    if (
      !["myinstants.com", "www.myinstants.com"].includes(
        page.hostname
      ) ||
      !/^\/(?:[a-z]{2}\/)?instant\/[^/]+\/?(?:embed\/)?$/i.test(
        page.pathname
      )
    ) {
      return send(res, 400, {
        success: false,
        error: "URL MyInstants tidak valid"
      });
    }

    page.search = "";
    page.hash = "";

    const response = await fetch(page.href, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36",
        "Accept": "text/html"
      },
      redirect: "follow"
    });

    if (!response.ok) {
      throw new Error(
        "MyInstants HTTP " + response.status
      );
    }

    let html = await response.text();

    // Normalisasi URL yang di-escape di HTML/JavaScript.
    html = html
      .replace(/\\\//g, "/")
      .replace(/&amp;/g, "&")
      .replace(/&#x2F;/gi, "/")
      .replace(/&#47;/g, "/");

    const match = html.match(
      /\/media\/sounds\/[^"'\\\s<>]+?\.(?:mp3|ogg|wav)(?:\?[^"'\\\s<>]*)?/i
    );

    if (!match) {
      return send(res, 404, {
        success: false,
        error: "Sumber audio tidak ditemukan pada halaman MyInstants"
      });
    }

    const audioPath = match[0];

    const audioURL = new URL(
      audioPath,
      "https://www.myinstants.com"
    );

    if (
      audioURL.hostname !== "www.myinstants.com" &&
      audioURL.hostname !== "myinstants.com"
    ) {
      throw new Error("Sumber audio tidak valid");
    }

    res.setHeader(
      "Cache-Control",
      "public, s-maxage=3600, stale-while-revalidate=86400"
    );

    return send(res, 200, {
      success: true,
      audio: audioURL.href
    });

  } catch (error) {
    console.error("SFX resolver:", error);

    return send(res, 500, {
      success: false,
      error: "Gagal mengambil sumber audio"
    });
  }
};
