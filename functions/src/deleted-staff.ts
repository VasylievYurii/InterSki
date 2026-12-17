/**
 * Staff deleted an instructor or another admin in the app (users/{uid}.deleted, see deleteStaff
 * in src/lib/api.ts): remove their sign-in too. The app can't delete someone else's login, and
 * while it exists its email can't be used for a new account.
 */
import { getAuth } from 'firebase-admin/auth';
import { onDocumentUpdated } from 'firebase-functions/v2/firestore';

export const removeDeletedLogin = onDocumentUpdated(
  { document: 'users/{uid}', region: 'europe-west1', retry: true },
  async (event) => {
    const before = event.data?.before.data();
    const after = event.data?.after.data();
    if (before?.deleted === true || after?.deleted !== true) return;
    // Never the owner: the rules keep other staff out of that profile, this is the second lock.
    if (before?.owner === true || after.owner === true) return;
    try {
      await getAuth().deleteUser(event.params.uid);
    } catch (e) {
      // Already gone: a retried event, or removed by hand in the console.
      if ((e as { code?: string }).code !== 'auth/user-not-found') throw e;
    }
  },
);
