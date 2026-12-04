const { AppError } = require('../validation');
const { readConfig } = require('../config');

let firebaseApp;

function getConfig() {
  return readConfig().values;
}

function configured() {
  const config = getConfig();

  return Boolean(
    config.FIREBASE_PROJECT_ID?.trim() &&
    config.FIREBASE_CLIENT_EMAIL?.trim() &&
    config.FIREBASE_PRIVATE_KEY?.trim()
  );
}

function app() {
  const config = getConfig();

  if (!configured()) {
    console.error('Missing Firebase Admin configuration:', {
      projectId: Boolean(config.FIREBASE_PROJECT_ID),
      clientEmail: Boolean(config.FIREBASE_CLIENT_EMAIL),
      privateKey: Boolean(config.FIREBASE_PRIVATE_KEY),
    });

    throw new AppError(503, 'Firebase Admin configuration is incomplete.');
  }

  if (!firebaseApp) {
    try {
      const admin = require('firebase-admin');

      const existingApps = admin.apps;

      firebaseApp =
        existingApps.find(a => a.name === 'podcast-studio') ||
        admin.initializeApp(
          {
            credential: admin.credential.cert({
              projectId: config.FIREBASE_PROJECT_ID.trim(),
              clientEmail: config.FIREBASE_CLIENT_EMAIL.trim(),
              privateKey: config.FIREBASE_PRIVATE_KEY
                .replace(/\\n/g, '\n')
                .trim(),
            }),
          },
          'podcast-studio'
        );
    } catch (error) {
      console.error('Firebase initialization error:', {
        code: error.code,
        message: error.message,
      });

      throw new AppError(
        503,
        'Firebase initialization failed. Check backend deployment logs.'
      );
    }
  }

  return firebaseApp;
}

async function authenticate(request, response, next) {
  try {
    const token = request.headers.authorization?.match(/^Bearer (.+)$/)?.[1];

    if (!token) {
      throw new AppError(401, 'Sign in to access your library.');
    }

    const instance = app();

    try {
      request.userId = (
        await instance.auth().verifyIdToken(token, true)
      ).uid;
    } catch (error) {
      console.error('Firebase token verification error:', error.code);

      throw new AppError(
        401,
        'Your sign-in has expired or is invalid. Please sign in again.'
      );
    }

    next();
  } catch (error) {
    next(error);
  }
}

function collection(userId) {
  return app()
    .firestore()
    .collection('users')
    .doc(userId)
    .collection('podcasts');
}

async function savePodcastScript(userId, data, id) {
  if (id && (typeof id !== 'string' || !/^[\w-]{1,128}$/.test(id))) {
    throw new AppError(400, 'Invalid episode ID.');
  }

  const ref = id ? collection(userId).doc(id) : collection(userId).doc();

  const previous = await ref.get();
  const now = new Date().toISOString();

  await ref.set({
    ...data,
    createdAt: previous.exists ? previous.data().createdAt : now,
    updatedAt: now,
  });

  return { id: ref.id };
}

async function getPodcasts(userId) {
  const snapshot = await collection(userId)
    .orderBy('updatedAt', 'desc')
    .limit(100)
    .get();

  return snapshot.docs.map(doc => ({
    ...doc.data(),
    id: doc.id,
  }));
}

async function getPodcastById(userId, id) {
  if (!/^[\w-]{1,128}$/.test(id)) {
    throw new AppError(400, 'Invalid episode ID.');
  }

  const doc = await collection(userId).doc(id).get();

  if (!doc.exists) {
    throw new AppError(404, 'Episode not found.');
  }

  return { ...doc.data(), id: doc.id };
}

module.exports = {
  configured,
  authenticate,
  savePodcastScript,
  getPodcasts,
  getPodcastById,
};