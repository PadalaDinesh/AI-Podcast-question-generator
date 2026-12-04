const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');

const firebaseNames = ['API_KEY', 'AUTH_DOMAIN', 'PROJECT_ID', 'APP_ID'];
function parseFile(file) { return fs.existsSync(file) ? dotenv.parse(fs.readFileSync(file)) : {}; }
function normalize(values) {
  const result = { ...values };
  for (const name of firebaseNames) {
    result[`FIREBASE_${name}`] = values[`FIREBASE_${name}`] || values[`REACT_APP_FIREBASE_${name}`] || '';
    delete result[`REACT_APP_FIREBASE_${name}`];
  }
  delete result.REACT_APP_API_URL;
  return result;
}
function readConfig(
  root = process.env.PODCAST_PROJECT_ROOT || path.join(__dirname, '..'),
  environment = process.env
) {
  const rootFile = path.join(root, '.env');

  let fileValues;
  let source;

  if (fs.existsSync(rootFile)) {
    fileValues = normalize(parseFile(rootFile));
    source = 'project-root';
  } else {
    const frontend = normalize(parseFile(path.join(root, 'frontend/.env')));
    const backend = normalize(parseFile(path.join(root, 'backend/.env')));

    fileValues = { ...frontend, ...backend };

    for (const name of firebaseNames) {
      fileValues[`FIREBASE_${name}`] =
        frontend[`FIREBASE_${name}`] ||
        backend[`FIREBASE_${name}`] ||
        '';
    }

    source = 'legacy-merge';
  }

  // Environment variables take priority over .env files.
  const configuration = normalize({
    ...fileValues,
    ...environment,
  });

  configuration.PORT = environment.PORT || configuration.PORT || '5000';
  configuration.HOST = environment.HOST || configuration.HOST || '0.0.0.0';

  return { values: configuration, source };
}
function usable(value) { return typeof value === 'string' && value.trim() && !/^(YOUR_|your[-_]|replace[-_])/i.test(value); }
function publicConfig() {
  const { values, source } = readConfig();
  const firebase = {
    apiKey: usable(values.FIREBASE_API_KEY) ? values.FIREBASE_API_KEY.trim() : undefined,
    projectId: usable(values.FIREBASE_PROJECT_ID) ? values.FIREBASE_PROJECT_ID.trim() : undefined,
    authDomain: usable(values.FIREBASE_AUTH_DOMAIN) ? values.FIREBASE_AUTH_DOMAIN.trim() : values.FIREBASE_PROJECT_ID ? `${values.FIREBASE_PROJECT_ID}.firebaseapp.com` : undefined,
    appId: usable(values.FIREBASE_APP_ID) ? values.FIREBASE_APP_ID.trim() : undefined,
  };
  return { source, firebase, authConfigured: Boolean(firebase.apiKey && firebase.projectId), aiConfigured: Boolean(usable(values.GROQ_API_KEY) || usable(values.LLM_API_KEY)), cloudConfigured: Boolean(usable(values.FIREBASE_PROJECT_ID) && usable(values.FIREBASE_PRIVATE_KEY) && usable(values.FIREBASE_CLIENT_EMAIL)) };
}

module.exports = { readConfig, publicConfig, normalize, usable };
