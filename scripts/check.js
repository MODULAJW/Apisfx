const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
for (const file of ['data/sfx.json', 'package.json', 'vercel.json']) JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
const files = fs.readdirSync(path.join(root, 'api')).filter((f) => f.endsWith('.js'));
for (const file of files) {
  const source = fs.readFileSync(path.join(root, 'api', file), 'utf8');
  // Syntax check without executing module dependencies.
  new Function('require', 'module', 'exports', 'process', source);
}
console.log(`Static checks passed. API files: ${files.length}; SFX entries: ${JSON.parse(fs.readFileSync(path.join(root,'data/sfx.json'),'utf8')).length}`);
