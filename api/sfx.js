const localSfx = require('../data/sfx.json');
const { applyCors } = require('./_cors');
const { readSnapshot } = require('./_snapshot');

module.exports = async (req, res) => {
  if (!applyCors(req, res)) return;
  try {
    const snapshot = await readSnapshot('sfx_list');
    const sfx = snapshot ? snapshot.data : localSfx;
    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
    return res.status(200).json({ success: true, count: sfx.length, data: sfx });
  } catch (error) {
    console.error('SFX snapshot read failed; using local source:', error);
    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
    return res.status(200).json({ success: true, count: localSfx.length, data: localSfx, source: 'local-fallback' });
  }
};
