/**
 * Validates if the email ends with @s.ubaguio.edu or @e.ubaguio.edu
 * @param {string} email - The email address to validate
 * @returns {boolean} - True if valid, false otherwise
 */
export const validateEmail = (email) => {
  if (!email) return false;
  const emailRegex = /^[^\s@]+@(s|e)\.ubaguio\.edu$/;
  return emailRegex.test(email);
};

/**
 * Gets the role based on email domain
 * @param {string} email - The email address
 * @returns {number} - Role: 3 for students (@s.ubaguio.edu), 2 for educators (@e.ubaguio.edu)
 */
export const getRoleFromEmail = (email) => {
  if (email.endsWith('@s.ubaguio.edu')) {
    return 3; // Student
  } else if (email.endsWith('@e.ubaguio.edu')) {
    return 2; // Educator/Professor
  }
  return null;
};

/**
 * Validates if the password meets all requirements:
 * - At least 1 uppercase letter
 * - At least 1 lowercase letter
 * - At least 1 number
 * - At least 1 special character
 * - Minimum 8 characters
 * @param {string} password - The password to validate
 * @returns {object} - Object containing isValid boolean and error message
 */
export const validatePassword = (password) => {
  if (!password) {
    return { isValid: false, error: 'Password is required' };
  }

  if (password.length < 8) {
    return { isValid: false, error: 'Password must be at least 8 characters long' };
  }

  const hasUppercase = /[A-Z]/.test(password);
  const hasLowercase = /[a-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSpecialChar = /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password);

  if (!hasUppercase) {
    return { isValid: false, error: 'Password must contain at least 1 uppercase letter' };
  }

  if (!hasLowercase) {
    return { isValid: false, error: 'Password must contain at least 1 lowercase letter' };
  }

  if (!hasNumber) {
    return { isValid: false, error: 'Password must contain at least 1 number' };
  }

  if (!hasSpecialChar) {
    return { isValid: false, error: 'Password must contain at least 1 special character' };
  }

  return { isValid: true, error: null };
};

/**
 * Validates if the selected program is valid
 * @param {string} program - The program to validate
 * @returns {boolean} - True if valid, false otherwise
 */
export const validateProgram = (program) => {
  const validPrograms = ['BSIT', 'BSCS', 'BSCoE', 'ACT-SDE', 'ACT-SM'];
  return validPrograms.includes(program);
};
