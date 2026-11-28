import AsyncStorage from '@react-native-async-storage/async-storage';
import { collection, query, where, getDocs, addDoc, doc, updateDoc, setDoc } from 'firebase/firestore';
import { db } from '../config/firebase';
import bcrypt from 'bcryptjs';

/**
 * Hash a password using bcryptjs
 * @param {string} password - Plain text password
 * @returns {Promise<string>} - Hashed password
 */
export const hashPassword = async (password) => {
  try {
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);
    return hashedPassword;
  } catch (error) {
    console.error('Error hashing password:', error);
    throw new Error('Failed to hash password');
  }
};

/**
 * Verify a password against its hash
 * @param {string} password - Plain text password
 * @param {string} hash - Hashed password
 * @returns {Promise<boolean>} - True if password matches
 */
export const verifyPassword = async (password, hash) => {
  try {
    return await bcrypt.compare(password, hash);
  } catch (error) {
    console.error('Error verifying password:', error);
    return false;
  }
};

/**
 * Register a new user with email, password, and profile info
 * @param {Object} userData - {email, password, firstName, lastName, program}
 * @returns {Promise<Object>} - {success: boolean, userId?: string, error?: string}
 */
export const registerUser = async (userData) => {
  const { email, password, firstName, lastName, program } = userData;

  if (!email || !password || !firstName || !lastName || !program) {
    return { success: false, error: 'Missing required fields' };
  }

  // Validate email domain
  const validDomains = ['@s.ubaguio.edu', '@e.ubaguio.edu'];
  const isValidEmail = validDomains.some(domain => email.toLowerCase().endsWith(domain));
  if (!isValidEmail) {
    return { success: false, error: 'Email must end with @s.ubaguio.edu or @e.ubaguio.edu' };
  }

  try {
    // Check if email already exists
    const existingQuery = query(collection(db, 'users'), where('email', '==', email.toLowerCase()));
    const existingSnap = await getDocs(existingQuery);
    if (!existingSnap.empty) {
      return { success: false, error: 'Email already registered' };
    }

    // Hash password
    const hashedPassword = await hashPassword(password);

    // Create user document
    const userRef = await addDoc(collection(db, 'users'), {
      email: email.toLowerCase(),
      password: hashedPassword,
      firstName,
      lastName,
      program,
      role: 0, // 0 = user, 1 = admin
      status: 'unverified', // unverified, verified, suspended, banned
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    return { success: true, userId: userRef.id };
  } catch (error) {
    console.error('Error registering user:', error);
    return { success: false, error: error.message || 'Registration failed' };
  }
};

/**
 * Login user with email and password
 * @param {string} email - User email
 * @param {string} password - User password (plain text)
 * @returns {Promise<Object>} - {success: boolean, userData?: Object, error?: string}
 */
export const loginUser = async (email, password) => {
  if (!email || !password) {
    return { success: false, error: 'Email and password are required' };
  }

  try {
    // Query for user by email
    const usersQuery = query(collection(db, 'users'), where('email', '==', email.toLowerCase()));
    const usersSnap = await getDocs(usersQuery);

    if (usersSnap.empty) {
      return { success: false, error: 'Invalid email or password' };
    }

    const userDoc = usersSnap.docs[0];
    const userData = userDoc.data();

    // Check if account is banned
    if (userData.status === 'banned') {
      return { success: false, error: 'This account has been banned' };
    }

    // Check if account is suspended
    if (userData.status === 'suspended') {
      const suspendedUntil = new Date(userData.suspendedUntil);
      if (new Date() < suspendedUntil) {
        return { success: false, error: `Account suspended until ${suspendedUntil.toDateString()}` };
      }
      // If suspension expired, remove the suspended status
      await updateDoc(doc(db, 'users', userDoc.id), {
        status: 'verified',
        suspendedAt: null,
        suspendedUntil: null,
      });
      userData.status = 'verified';
    }

    // Verify password
    const isPasswordValid = await verifyPassword(password, userData.password);
    if (!isPasswordValid) {
      return { success: false, error: 'Invalid email or password' };
    }

    // Check if email is verified
    if (userData.status !== 'verified') {
      return { success: false, error: 'Please verify your email first' };
    }

    // Store user session in AsyncStorage
    const sessionData = {
      id: userDoc.id,
      email: userData.email,
      firstName: userData.firstName,
      lastName: userData.lastName,
      program: userData.program,
      role: userData.role,
      status: userData.status,
    };

    await AsyncStorage.setItem('userData', JSON.stringify(sessionData));

    return { success: true, userData: sessionData };
  } catch (error) {
    console.error('Error logging in:', error);
    return { success: false, error: error.message || 'Login failed' };
  }
};

/**
 * Logout user (clear session)
 * @returns {Promise<Object>} - {success: boolean}
 */
export const logoutUser = async () => {
  try {
    await AsyncStorage.removeItem('userData');
    return { success: true };
  } catch (error) {
    console.error('Error logging out:', error);
    return { success: false, error: error.message };
  }
};

/**
 * Get current logged-in user from AsyncStorage
 * @returns {Promise<Object|null>} - User data or null if not logged in
 */
export const getCurrentUser = async () => {
  try {
    const userData = await AsyncStorage.getItem('userData');
    return userData ? JSON.parse(userData) : null;
  } catch (error) {
    console.error('Error getting current user:', error);
    return null;
  }
};

/**
 * Reset password with OTP verification (used by ResetPasswordOTP screen)
 * @param {string} userId - User document ID
 * @param {string} newPassword - New password (plain text)
 * @returns {Promise<Object>} - {success: boolean, error?: string}
 */
export const resetPasswordWithOtp = async (userId, newPassword) => {
  if (!userId || !newPassword) {
    return { success: false, error: 'Missing userId or newPassword' };
  }

  if (newPassword.length < 6) {
    return { success: false, error: 'Password must be at least 6 characters' };
  }

  try {
    // Hash new password
    const hashedPassword = await hashPassword(newPassword);

    // Update user password in Firestore
    await updateDoc(doc(db, 'users', userId), {
      password: hashedPassword,
      updatedAt: new Date().toISOString(),
    });

    return { success: true };
  } catch (error) {
    console.error('Error resetting password:', error);
    return { success: false, error: error.message || 'Failed to reset password' };
  }
};

/**
 * Update user password directly (for authenticated users)
 * @param {string} userId - User document ID
 * @param {string} currentPassword - Current password (for verification)
 * @param {string} newPassword - New password (plain text)
 * @returns {Promise<Object>} - {success: boolean, error?: string}
 */
export const updateUserPassword = async (userId, currentPassword, newPassword) => {
  if (!userId || !currentPassword || !newPassword) {
    return { success: false, error: 'Missing required fields' };
  }

  if (newPassword.length < 6) {
    return { success: false, error: 'Password must be at least 6 characters' };
  }

  try {
    const userDoc = await (await import('firebase/firestore')).getDoc(doc(db, 'users', userId));
    if (!userDoc.exists()) {
      return { success: false, error: 'User not found' };
    }

    const userData = userDoc.data();

    // Verify current password
    const isPasswordValid = await verifyPassword(currentPassword, userData.password);
    if (!isPasswordValid) {
      return { success: false, error: 'Current password is incorrect' };
    }

    // Hash and update new password
    const hashedPassword = await hashPassword(newPassword);
    await updateDoc(doc(db, 'users', userId), {
      password: hashedPassword,
      updatedAt: new Date().toISOString(),
    });

    return { success: true };
  } catch (error) {
    console.error('Error updating password:', error);
    return { success: false, error: error.message || 'Failed to update password' };
  }
};

/**
 * Deactivate (delete) user account
 * @param {string} userId - User document ID
 * @param {string} password - User password (for verification)
 * @returns {Promise<Object>} - {success: boolean, error?: string}
 */
export const deactivateAccount = async (userId, password) => {
  if (!userId || !password) {
    return { success: false, error: 'Missing userId or password' };
  }

  try {
    const userDoc = await (await import('firebase/firestore')).getDoc(doc(db, 'users', userId));
    if (!userDoc.exists()) {
      return { success: false, error: 'User not found' };
    }

    const userData = userDoc.data();

    // Verify password
    const isPasswordValid = await verifyPassword(password, userData.password);
    if (!isPasswordValid) {
      return { success: false, error: 'Incorrect password' };
    }

    // Delete user document (including subcollections)
    await (await import('firebase/firestore')).deleteDoc(doc(db, 'users', userId));

    // Clear session
    await AsyncStorage.removeItem('userData');

    return { success: true };
  } catch (error) {
    console.error('Error deactivating account:', error);
    return { success: false, error: error.message || 'Failed to deactivate account' };
  }
};
