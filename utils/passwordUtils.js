/**
 * Simple hash function for password hashing (client-side)
 * Uses character codes + salt iterations for basic security
 * Note: For production, consider server-side password hashing
 * @param {string} input - The string to hash
 * @param {string} salt - The salt
 * @returns {string} - The hashed value
 */
const simpleHash = (input, salt) => {
  const combined = input + salt;
  let hash = 0;
  
  for (let i = 0; i < combined.length; i++) {
    const char = combined.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32-bit integer
  }
  
  // Apply multiple rounds of hashing
  let hashStr = Math.abs(hash).toString(16);
  for (let i = 0; i < 5; i++) {
    hashStr = hashStr + Math.abs(parseInt(hashStr, 16) ^ combined.charCodeAt(i % combined.length)).toString(16);
  }
  
  return hashStr;
};

/**
 * Generate a random salt
 * @returns {string} - Random salt string
 */
const generateSalt = () => {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 15);
  return `${timestamp}${random}`;
};

/**
 * Hash a password using salt
 * @param {string} password - The password to hash
 * @returns {Promise<string>} - Salted hash in format: salt$hash
 */
export const hashPassword = async (password) => {
  try {
    const salt = generateSalt();
    const hash = simpleHash(password, salt);
    return `${salt}$${hash}`;
  } catch (error) {
    console.error('Error hashing password:', error);
    throw error;
  }
};

/**
 * Compare a plaintext password with a hashed password
 * @param {string} password - The plaintext password
 * @param {string} storedHash - The salted hash from database (format: salt$hash)
 * @returns {Promise<boolean>} - True if passwords match, false otherwise
 */
export const comparePassword = async (password, storedHash) => {
  try {
    // Extract salt and hash from stored value
    const parts = storedHash.split('$');
    if (parts.length !== 2) {
      console.error('Invalid hash format');
      return false;
    }

    const [salt, originalHash] = parts;
    
    // Hash the entered password with the same salt
    const newHash = simpleHash(password, salt);
    
    // Compare hashes
    return newHash === originalHash;
  } catch (error) {
    console.error('Error comparing passwords:', error);
    return false;
  }
};
