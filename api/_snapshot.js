// TARO_DISINI: api/_snapshot.js
// Private Vercel Blob snapshot helpers.

const { put, get } = require("@vercel/blob");

const TOKEN = process.env.BLOB_READ_WRITE_TOKEN;
const MANIFEST_PATH = "snapshots/current.json";

function requireToken() {
  if (!TOKEN) {
    throw new Error("BLOB_READ_WRITE_TOKEN belum diatur.");
  }
}

async function readBlobJson(pathname) {
  requireToken();

  try {
    const result = await get(pathname, {
      access: "private",
      token: TOKEN,
      useCache: false,
    });

    if (!result || result.statusCode !== 200 || !result.stream) {
      return null;
    }

    const content = await new Response(result.stream).text();
    return JSON.parse(content);
  } catch (error) {
    // A missing Blob object means the snapshot has not been created yet.
    if (
      error &&
      (error.status === 404 ||
        error.statusCode === 404 ||
        error.code === "BLOB_NOT_FOUND")
    ) {
      return null;
    }
    throw error;
  }
}

async function saveSnapshot(pathname, data, options = {}) {
  requireToken();

  return put(pathname, JSON.stringify(data), {
    access: "private",
    contentType: "application/json; charset=utf-8",
    addRandomSuffix: false,
    allowOverwrite: options.allowOverwrite === true,
    token: TOKEN,
  });
}

async function readManifest() {
  return readBlobJson(MANIFEST_PATH);
}

async function readSnapshot(datasetName) {
  const manifest = await readManifest();
  if (!manifest || !manifest.success || !manifest.files) {
    return null;
  }

  const pathname = manifest.files[datasetName];
  if (typeof pathname !== "string" || !pathname) {
    return null;
  }

  const data = await readBlobJson(pathname);
  if (!Array.isArray(data)) {
    throw new Error(`Snapshot ${datasetName} tidak valid.`);
  }

  return { data, manifest };
}

module.exports = {
  MANIFEST_PATH,
  saveSnapshot,
  readBlobJson,
  readManifest,
  readSnapshot,
};
