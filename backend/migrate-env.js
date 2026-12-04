const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');
const { readConfig } = require('./config');

function migrate(root) {
  root = fs.realpathSync(root);
  const rootFile = path.join(root, '.env');
  if (!fs.existsSync(rootFile)) {
    const { values } = readConfig(root, {});
    const allowed = /^(FIREBASE_|GROQ_|LLM_|PORT$|HOST$|FRONTEND_URL$)/;
    const selected = Object.fromEntries(Object.entries(values).filter(([key, value]) => allowed.test(key) && typeof value === 'string' && value.length));
    const serialized = Object.entries(selected).map(([key, value]) => {
      const escaped = value.replace(/\r?\n/g, '\\n');
      if (escaped.includes('"')) throw new Error(`Cannot safely serialize ${key}. No files changed.`);
      return `${key}="${escaped}"`;
    }).join('\n') + '\n';
    const checked = dotenv.parse(serialized);
    for (const [key, value] of Object.entries(selected)) {
      if (checked[key].replace(/\\n/g, '\n') !== value.replace(/\\n/g, '\n')) throw new Error(`Configuration round-trip failed for ${key}. No files changed.`);
    }
    fs.writeFileSync(rootFile, serialized, { flag: 'wx', mode: 0o600 });
  }
  const rootValues = dotenv.parse(fs.readFileSync(rootFile));
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backup = path.join(root, 'repair-backups', `env-${stamp}`);
  for (const directory of ['frontend', 'backend']) {
    const legacy = path.join(root, directory, '.env');
    if (!fs.existsSync(legacy)) continue;
    const old = dotenv.parse(fs.readFileSync(legacy));
    const unmerged = Object.keys(old).filter(key => !key.startsWith('REACT_APP_') && !['PORT', 'HOST'].includes(key) && !rootValues[key]);
    if (unmerged.length) throw new Error(`Root .env is missing settings from ${directory}: ${unmerged.join(', ')}. Legacy files retained.`);
    fs.mkdirSync(backup, { recursive: true });
    fs.renameSync(legacy, path.join(backup, `${directory}.env.saved`));
  }
  console.log('One active configuration file: project-root .env. Previous files are preserved in ignored repair-backups. No secret values were printed.');
}
if (require.main === module) migrate(path.resolve(__dirname, '..'));
module.exports = { migrate };
