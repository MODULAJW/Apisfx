const { applyCors } = require('./_cors');
const { readSnapshot } = require('./_snapshot');

module.exports = async (req, res) => {
  if (!applyCors(req, res)) return;
  try {
    const snapshot = await readSnapshot('midi_list');
    if (!snapshot) {
      return res.status(200).json({ success: true, migrated: false, message: 'Migration has not completed.' });
    }
    return res.status(200).json({
      success: true,
      migrated: true,
      completedAt: snapshot.manifest.completedAt,
      counts: snapshot.manifest.counts,
      source: 'private-blob-snapshot'
    });
  } catch (error) {
    console.error('Snapshot status failed:', error);
    return res.status(500).json({ success: false, error: 'Unable to read migration status' });
  }
};
