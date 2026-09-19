const admin = require("firebase-admin");
require("dotenv").config();

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n"),
    }),
    databaseURL: `https://\${process.env.FIREBASE_PROJECT_ID}.firebaseio.com`,
  });
}

const db = admin.firestore();

async function savePodcastScript(userId, scriptData) {
  try {
    const docRef = db.collection("podcasts").doc();
    await docRef.set({
      userId,
      ...scriptData,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    return { id: docRef.id };
  } catch (error) {
    console.error("Firebase Save Error:", error);
    throw new Error("Failed to save podcast script.");
  }
}

async function getPodcasts(userId) {
  try {
    const snapshot = await db.collection("podcasts").where("userId", "==", userId).get();
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  } catch (error) {
    console.error("Firebase Fetch Error:", error);
    throw new Error("Failed to fetch podcasts.");
  }
}

async function getPodcastById(id) {
  try {
    const doc = await db.collection("podcasts").doc(id).get();
    if (!doc.exists) throw new Error("Podcast not found.");
    return { id: doc.id, ...doc.data() };
  } catch (error) {
    console.error("Firebase FetchById Error:", error);
    throw new Error("Failed to fetch podcast details.");
  }
}

module.exports = { savePodcastScript, getPodcasts, getPodcastById };
