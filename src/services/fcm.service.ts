import admin from 'firebase-admin';
import { env } from '../config/env';

let initialized = false;

function getMessaging(): admin.messaging.Messaging {
  if (!initialized && env.FIREBASE_PROJECT_ID && env.FIREBASE_PRIVATE_KEY && env.FIREBASE_CLIENT_EMAIL) {
    admin.initializeApp({
      credential: admin.credential.cert({
        projectId: env.FIREBASE_PROJECT_ID,
        privateKey: env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
        clientEmail: env.FIREBASE_CLIENT_EMAIL,
      }),
    });
    initialized = true;
  }
  return admin.messaging();
}

export async function sendPushNotification(
  fcmToken: string,
  notification: { title: string; body: string },
  data?: Record<string, string>,
): Promise<void> {
  if (!env.FIREBASE_PROJECT_ID) return;

  await getMessaging().send({
    token: fcmToken,
    notification,
    data,
    android: { priority: 'high' },
    apns: { payload: { aps: { sound: 'default' } } },
  });
}
