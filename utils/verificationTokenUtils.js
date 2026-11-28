import { collection, addDoc, query, where, getDocs, deleteDoc, updateDoc } from 'firebase/firestore';
import { db } from '../config/firebase';
import Constants from 'expo-constants';

/**
 * Generate a random verification token (32 chars)
 * @returns {string} Random token
 */
export const generateVerificationToken = () => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let token = '';
  for (let i = 0; i < 32; i++) {
    token += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return token;
};

/**
 * Create verification token in Firestore
 * @param {string} userId - Firebase user ID
 * @param {string} email - User email
 * @returns {Promise<string>} Verification token
 */
export const createVerificationToken = async (userId, email) => {
  try {
    const token = generateVerificationToken();
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

    const tokenDoc = await addDoc(collection(db, 'users', userId, 'verificationTokens'), {
      token,
      email,
      createdAt: new Date(),
      expiresAt,
      used: false,
    });

    console.log('Verification token created:', tokenDoc.id);
    return token;
  } catch (error) {
    console.error('Error creating verification token:', error);
    throw error;
  }
};

/**
 * Validate and consume verification token
 * @param {string} userId - Firebase user ID
 * @param {string} token - Verification token
 * @returns {Promise<{valid: boolean, error?: string}>}
 */
export const validateVerificationToken = async (userId, token) => {
  try {
    const q = query(
      collection(db, 'users', userId, 'verificationTokens'),
      where('token', '==', token),
      where('used', '==', false)
    );

    const querySnap = await getDocs(q);

    if (querySnap.empty) {
      return { valid: false, error: 'Invalid or already used verification token' };
    }

    const tokenDoc = querySnap.docs[0];
    const tokenData = tokenDoc.data();

    // Check expiry
    if (new Date() > tokenData.expiresAt.toDate()) {
      return { valid: false, error: 'Verification token has expired' };
    }

    // Mark as used
    await updateDoc(tokenDoc.ref, { used: true });

    return { valid: true };
  } catch (error) {
    console.error('Error validating verification token:', error);
    return { valid: false, error: 'Error validating token' };
  }
};

/**
 * Generate dynamic link for email verification
 * @param {string} token - Verification token
 * @param {string} userId - Firebase user ID
 * @returns {string} Dynamic link URL
 */
export const generateVerificationLink = (token, userId) => {
  const scheme = Constants.expoConfig.scheme || 'sitwb'; // Update with your app scheme
  const verifyUrl = `${scheme}://verify?token=${token}&userId=${userId}`;

  // For Firebase Dynamic Links (optional for more robust handling)
  // You can generate a Firebase Dynamic Link that wraps this, or use the direct deep link
  return verifyUrl;
};

/**
 * Cleanup expired tokens
 * @param {string} userId - Firebase user ID
 * @returns {Promise<number>} Number of deleted tokens
 */
export const cleanupExpiredTokens = async (userId) => {
  try {
    const now = new Date();
    const q = query(
      collection(db, 'users', userId, 'verificationTokens'),
      where('expiresAt', '<', now)
    );

    const querySnap = await getDocs(q);
    let deletedCount = 0;

    for (const doc of querySnap.docs) {
      await deleteDoc(doc.ref);
      deletedCount++;
    }

    return deletedCount;
  } catch (error) {
    console.error('Error cleaning up expired tokens:', error);
    return 0;
  }
};
