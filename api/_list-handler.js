const { applyCors } = require('./_cors');
const { readSnapshot } = require('./_snapshot');

function createListHandler(name) {
  return async (req, res) => {
    if (!applyCors(req, res)) return;
    try {
      const snapshot = await readSnapshot(name);
      if (!snapshot) {
        return res.status(503).json({
          success: false,
          error: 'Data migration has not completed yet',
          dataset: name
        });
      }
      res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
      return res.status(200).json({
        success: true,
        count: snapshot.data.length,
        data: snapshot.data,
        source: 'private-blob-snapshot',
        updatedAt: snapshot.manifest.completedAt
      });
    } catch (error) {
      console.error(`Read ${name} snapshot failed:`, error);
      return res.status(500).json({ success: false, error: 'Unable to read dataset snapshot' });
    }
  };
}

module.exports = createListHandler;
