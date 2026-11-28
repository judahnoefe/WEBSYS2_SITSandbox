import { doc, setDoc, getDoc } from 'firebase/firestore';
import { db } from '../config/firebase';

// Generate a 6-digit numeric OTP as a string
export const generateOTP = () => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

/**
 * Create or replace OTP document in users/{userId}/verification/otp
 * @param {string} userId
 * @param {string} email
 * @param {string} [otp] optional - provide to control the code
 * @returns {Promise<string>} otp
 */
export const createOTPDocument = async (userId, email, otp) => {
  const code = otp || generateOTP();
  const docRef = doc(db, 'users', userId, 'verification', 'otp');
  const now = new Date();
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

  try {
    await setDoc(docRef, {
      code,
      email,
      createdAt: now,
      expiresAt,
      attempts: 0,
      maxAttempts: 5,
      verified: false,
    });
    return code;
  } catch (error) {
    console.error('createOTPDocument error', error);
    // Re-throw so caller can handle (and provide clearer guidance)
    throw error;
  }
};

/**
 * Validate entered OTP against the stored OTP document
 * @param {string} userId
 * @param {string} enteredCode
 * @returns {Promise<{valid: boolean, error?: string}>}
 */
export const validateOTP = async (userId, enteredCode) => {
  try {
    const docRef = doc(db, 'users', userId, 'verification', 'otp');
    const snap = await getDoc(docRef);
    if (!snap.exists()) return { valid: false, error: 'No OTP found. Please request a new code.' };

    const data = snap.data();
    if (data.verified) return { valid: false, error: 'OTP already used.' };
    // handle server timestamp object or Date
    const expiresAt = data.expiresAt && data.expiresAt.toDate ? data.expiresAt.toDate() : new Date(data.expiresAt);
    if (new Date() > expiresAt) {
      return { valid: false, error: 'OTP has expired. Please request a new code.' };
    }
    if ((data.attempts || 0) >= (data.maxAttempts || 5)) {
      return { valid: false, error: 'Maximum attempts exceeded. Please request a new code.' };
    }

    if (enteredCode === data.code) {
      return { valid: true };
    }

    return { valid: false, error: 'Incorrect code. Please try again.' };
  } catch (error) {
    console.error('validateOTP error', error);
    return { valid: false, error: 'Error validating code' };
  }
};
