const crypto = require("crypto");
const { getAdminDb, readCollection } = require("./_firebase");
const {
  MANIFEST_PATH,
  saveSnapshot,
  readBlobJson,
} = require("./_snapshot");
const localSfx = require("../data/sfx.json");

function safeEqual(a, b) {
  const left = Buffer.from(String(a || ""));
  const right = Buffer.from(String(b || ""));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ success: false, error: "Method not allowed" });
  }

  const secret = process.env.SYNC_SECRET;
  if (!secret || !safeEqual(req.headers["x-sync-secret"], secret)) {
    return res.status(401).json({ success: false, error: "Unauthorized" });
  }

  try {
    const currentManifest = await readBlobJson(MANIFEST_PATH);
    if (currentManifest && currentManifest.success === true) {
      return res.status(200).json({
        success: true,
        alreadySynced: true,
        message: "Migration has already completed. Firebase was not queried.",
        counts: currentManifest.counts,
        completedAt: currentManifest.completedAt,
      });
    }

    const db = getAdminDb();
    const [midi, mp3] = await Promise.all([
      readCollection(db, "midi_list"),
      readCollection(db, "mp3_list"),
    ]);
    const sfx = localSfx;

    const datasets = {
      midi_list: midi,
      mp3_list: mp3,
      sfx_list: sfx,
    };

    for (const [name, data] of Object.entries(datasets)) {
      if (!Array.isArray(data)) {
        throw new Error(`Dataset ${name} bukan array.`);
      }
    }

    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    const prefix = `snapshots/${stamp}`;
    const files = {};
    const counts = {};

    // Upload each immutable data file, then read it back and verify its contents.
    for (const [name, data] of Object.entries(datasets)) {
      const pathname = `${prefix}/${name}.json`;
      await saveSnapshot(pathname, data, { allowOverwrite: false });

      const saved = await readBlobJson(pathname);
      if (!Array.isArray(saved) || JSON.stringify(saved) !== JSON.stringify(data)) {
        throw new Error(`Verifikasi snapshot ${name} gagal.`);
      }

      files[name] = pathname;
      counts[name] = saved.length;
    }

    const manifest = {
      success: true,
      version: 1,
      completedAt: new Date().toISOString(),
      source: {
        firestoreCollections: ["midi_list", "mp3_list"],
        sfx: "existing data/sfx.json",
      },
      counts,
      files,
    };

    // Publish the manifest only after all three snapshots pass read-back verification.
    await saveSnapshot(MANIFEST_PATH, manifest, { allowOverwrite: true });

    const verifiedManifest = await readBlobJson(MANIFEST_PATH);
    if (
      !verifiedManifest ||
      verifiedManifest.success !== true ||
      JSON.stringify(verifiedManifest.files) !== JSON.stringify(files)
    ) {
      throw new Error("Verifikasi manifest migrasi gagal.");
    }

    return res.status(200).json({
      success: true,
      migrated: true,
      message: "All datasets copied and verified. List APIs now read private Blob snapshots.",
      counts: verifiedManifest.counts,
      completedAt: verifiedManifest.completedAt,
    });
  } catch (error) {
    console.error("VGA TECH one-time migration failed:", error);
    return res.status(500).json({
      success: false,
      error: "Migration failed. Completion manifest was not confirmed.",
      detail: String((error && error.message) || error).slice(0, 220),
    });
  }
};
