import { 
  sendEmailVerification, 
  sendPasswordResetEmail as firebaseSendPasswordResetEmail 
} from 'firebase/auth';
import { addDoc, collection } from 'firebase/firestore';
import { db } from '../config/firebase';

/**
 * Sends verification email using Firestore Email Trigger with dynamic link
 * @param {string} email - User's email address
 * @param {string} verificationLink - Verification link with token
 * @returns {Promise} - Success/failure object
 */
export const sendVerificationEmailWithLink = async (email, verificationLink) => {
  try {
    await addDoc(collection(db, 'mail'), {
      to: email,
      template: {
        name: 'verification-email',
        data: {
          verificationLink,
          expirationHours: 24,
        },
      },
      createdAt: new Date(),
    });

    console.log('Verification email with link sent successfully via Firestore trigger');

    return {
      success: true,
      message: 'Verification email sent successfully',
    };
  } catch (error) {
    console.error('Error sending verification email via Firestore trigger:', error);
    return {
      success: false,
      error: error.message,
    };
  }
};

/**
 * Sends OTP email using Firestore Email Trigger extension
 * @param {string} email
 * @param {string} otp
 * @param {number} expirationMinutes
 */
export const sendOTPEmail = async (email, otp, expirationMinutes = 10) => {
  try {
    // Write both a message payload (explicit subject/text/html) and
    // a template reference as a fallback; some extension configs prefer
    // the `message` shape while others use `template`.
    await addDoc(collection(db, 'mail'), {
      to: [email],
      categories: ['verification-otp'],
      message: {
        subject: 'Your verification code',
        text: `Your verification code is ${otp}. It expires in ${expirationMinutes} minutes.`,
        html: `<p>Your verification code is <strong>${otp}</strong>. It expires in ${expirationMinutes} minutes.</p>`,
      },
      template: {
        name: 'verification-otp',
        data: {
          otp,
          expirationMinutes,
        },
      },
      createdAt: new Date(),
    });

    console.log('OTP email enqueued via Firestore trigger for', email);
    return { success: true };
  } catch (error) {
    console.error('Error enqueueing OTP email:', error);
    return { success: false, error: error.message };
  }
};

/**
 * Sends verification email using Firebase Auth
 * @param {object} user - Firebase Auth user object
 * @returns {Promise} - Success/failure object
 */
export const sendVerificationEmail = async (user) => {
  try {
    // Send without actionCodeSettings for React Native
    // Firebase will use default verification email template
    await sendEmailVerification(user);
    
    console.log('Verification email sent successfully');
    
    return { 
      success: true,
      message: 'Verification email sent successfully'
    };
  } catch (error) {
    console.error('Error sending verification email:', error);
    return { 
      success: false, 
      error: error.message 
    };
  }
};

/**
 * Sends password reset email using Firebase Auth
 * @param {object} auth - Firebase Auth instance
 * @param {string} email - User's email address
 * @returns {Promise} - Success/failure object
 */
export const sendPasswordResetEmail = async (auth, email) => {
  try {
    // Send without actionCodeSettings for React Native
    // Users will need to reset password via web link sent in email
    await firebaseSendPasswordResetEmail(auth, email);

    console.log('Password reset email sent successfully');

    return {
      success: true,
      message: 'Password reset email sent successfully'
    };
  } catch (error) {
    console.error('Error sending password reset email:', error);
    return {
      success: false,
      error: error.message,
      code: error.code || null,
    };
  }
};
