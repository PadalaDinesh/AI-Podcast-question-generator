const { AppError } = require('../validation');
let firebaseApp;

function configured() {
  return Boolean(process.env.FIREBASE_PROJECT_ID && process.env.FIREBASE_CLIENT_EMAIL && process.env.FIREBASE_PRIVATE_KEY);
}

function app() {
  if (!configured()) throw new AppError(503, 'Cloud storage needs Firebase admin configuration in backend/.env.');
  if (!firebaseApp) {
    try {
      const admin = require('firebase-admin');
      firebaseApp = admin.initializeApp({ credential: admin.credential.cert({ projectId: process.env.FIREBASE_PROJECT_ID, clientEmail: process.env.FIREBASE_CLIENT_EMAIL, privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n') }) }, 'podcast-studio');
    } catch { throw new AppError(503, 'Firebase configuration is invalid. Check the service-account values in backend/.env.'); }
  }
  return firebaseApp;
}

async function authenticate(request, response, next) {
  try {
    const token = request.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
    if (!token) throw new AppError(401, 'Sign in to access your library.');
    const instance = app();
    try { request.userId = (await instance.auth().verifyIdToken(token, true)).uid; }
    catch { throw new AppError(401, 'Your sign-in has expired or is invalid. Please sign in again.'); }
    next();
  } catch (error) { next(error); }
}

function collection(userId) { return app().firestore().collection('users').doc(userId).collection('podcasts'); }

async function savePodcastScript(userId, data, id) {
  if (id && (typeof id !== 'string' || !/^[\w-]{1,128}$/.test(id))) throw new AppError(400, 'Invalid episode ID.');
  const ref = id ? collection(userId).doc(id) : collection(userId).doc();
  const previous = await ref.get();
  const now = new Date().toISOString();
  await ref.set({ ...data, createdAt: previous.exists ? previous.data().createdAt : now, updatedAt: now });
  return { id: ref.id };
}

async function getPodcasts(userId) {
  const snapshot = await collection(userId).orderBy('updatedAt', 'desc').limit(100).get();
  return snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id }));
}

async function getPodcastById(userId, id) {
  if (!/^[\w-]{1,128}$/.test(id)) throw new AppError(400, 'Invalid episode ID.');
  const doc = await collection(userId).doc(id).get();
  if (!doc.exists) throw new AppError(404, 'Episode not found.');
  return { ...doc.data(), id: doc.id };
}

module.exports = { configured, authenticate, savePodcastScript, getPodcasts, getPodcastById };
