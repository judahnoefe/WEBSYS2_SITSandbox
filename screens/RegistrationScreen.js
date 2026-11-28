import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform
} from 'react-native';
import { collection, query, where, getDocs, doc, setDoc } from 'firebase/firestore';
import { db } from '../config/firebase';
import { validateEmail, validatePassword, validateProgram, getRoleFromEmail } from '../utils/validation';
import { sendOTPEmail } from '../services/mailsender';
import { generateOTP, createOTPDocument } from '../utils/otpUtils';
import { hashPassword } from '../utils/passwordUtils';

const RegistrationScreen = ({ onNavigateToLogin, onRegistrationSuccess }) => {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [program, setProgram] = useState('');
  const [loading, setLoading] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [showProgramPicker, setShowProgramPicker] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Password validation states
  const [passwordValidation, setPasswordValidation] = useState({
    minLength: false,
    hasUpperCase: false,
    hasLowerCase: false,
    hasNumber: false,
    hasSpecialChar: false,
    passwordsMatch: false,
  });

  const programs = ['BSIT', 'BSCS', 'BSCoE', 'ACT-SDE', 'ACT-SM'];

  // Update password validation on password change
  const handlePasswordChange = (text) => {
    setPassword(text);
    
    setPasswordValidation({
      minLength: text.length >= 8,
      hasUpperCase: /[A-Z]/.test(text),
      hasLowerCase: /[a-z]/.test(text),
      hasNumber: /[0-9]/.test(text),
      hasSpecialChar: /[!@#$%^&*(),.?":{}|<>_\-+=\[\]\\/~`;']/.test(text),
      passwordsMatch: text.length > 0 && text === confirmPassword,
    });
  };

  // Update password match validation on confirm password change
  const handleConfirmPasswordChange = (text) => {
    setConfirmPassword(text);
    
    setPasswordValidation(prev => ({
      ...prev,
      passwordsMatch: password.length > 0 && password === text,
    }));
  };

  const handleRegister = async () => {
    // Reset success message
    setShowSuccess(false);

    // Validate first name
    if (!firstName.trim()) {
      Alert.alert('Invalid Name', 'First name is required');
      return;
    }

    // Validate last name
    if (!lastName.trim()) {
      Alert.alert('Invalid Name', 'Last name is required');
      return;
    }

    // Validate email
    if (!validateEmail(email)) {
      Alert.alert('Invalid Email', 'Email must end with @s.ubaguio.edu or @e.ubaguio.edu');
      return;
    }

    // Validate password
    const passwordValidation = validatePassword(password);
    if (!passwordValidation.isValid) {
      Alert.alert('Invalid Password', passwordValidation.error);
      return;
    }

    // Check password confirmation
    if (password !== confirmPassword) {
      Alert.alert('Password Mismatch', 'Passwords do not match');
      return;
    }

    // Validate program
    if (!validateProgram(program)) {
      Alert.alert('Invalid Program', 'Please select a valid program');
      return;
    }

    setLoading(true);

    try {
      const emailLower = email.trim().toLowerCase();

      // Check if email already exists in Firestore
      const existingUserQuery = query(
        collection(db, 'users'),
        where('email', '==', emailLower)
      );
      const existingUsers = await getDocs(existingUserQuery);

      if (!existingUsers.empty) {
        Alert.alert(
          'Email Already Registered',
          'This email address is already registered. Please login instead or use a different email.'
        );
        setLoading(false);
        return;
      }

      // Generate custom user ID using timestamp and email hash
      const userId = `user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

      // Hash the password
      const hashedPassword = await hashPassword(password);

      // Get role based on email domain
      const userRole = getRoleFromEmail(emailLower);

      // Save user data to Firestore with hashed password
      await setDoc(doc(db, 'users', userId), {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: emailLower,
        password: hashedPassword,
        program: program,
        role: userRole,
        status: 'unverified',
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      // Generate OTP and store it
      const otpCode = generateOTP();
      await createOTPDocument(userId, emailLower, otpCode);

      // Send OTP email
      const emailResult = await sendOTPEmail(emailLower, otpCode, 10);

      if (!emailResult.success) {
        console.warn('OTP email send failed:', emailResult.error);
        Alert.alert(
          'Warning',
          'Registration successful but we could not send the verification code. You can request a new code on the next screen.',
          [{ text: 'Continue' }]
        );
      }

      // Navigate to verification screen with userId
      onRegistrationSuccess(emailLower, userId);
    } catch (error) {
      console.error('Registration error:', error);
      let errorMessage = 'An error occurred during registration. Please try again.';

      if (error.message?.includes('permission')) {
        errorMessage = 'Permission denied. Please try again or contact support.';
      } else if (error.message) {
        errorMessage = error.message;
      }

      Alert.alert('Registration Failed', errorMessage);
    } finally {
      setLoading(false);
    }
  };

  if (showSuccess) {
    return (
      <View style={styles.successContainer}>
        <View style={styles.successBox}>
          <Text style={styles.successIcon}>✓</Text>
          <Text style={styles.successTitle}>Registration Successful!</Text>
          <Text style={styles.successMessage}>
            A verification email has been sent to:
          </Text>
          <Text style={styles.successEmail}>{email}</Text>
          <Text style={styles.successNote}>
            Please check your email and click the verification link within 30 minutes.
          </Text>
          <TouchableOpacity
            style={styles.backButton}
            onPress={onNavigateToLogin}
          >
            <Text style={styles.backButtonText}>Go to Login</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView 
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}
    >
      <ScrollView 
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.formContainer}>
        <Text style={styles.title}>SIT Sandbox</Text>
        <Text style={styles.subtitle}>Student Registration</Text>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>First Name</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter your first name"
            value={firstName}
            onChangeText={setFirstName}
            autoCapitalize="words"
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Last Name</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter your last name"
            value={lastName}
            onChangeText={setLastName}
            autoCapitalize="words"
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Email Address</Text>
          <TextInput
            style={styles.input}
            placeholder="idnumber@s.ubaguio.edu"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Password</Text>
          <View style={styles.passwordContainer}>
            <TextInput
              style={styles.passwordInput}
              placeholder="Enter password"
              value={password}
              onChangeText={handlePasswordChange}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
            />
            <TouchableOpacity
              style={styles.eyeIcon}
              onPress={() => setShowPassword(!showPassword)}
            >
              <Text style={styles.eyeIconText}>{showPassword ? 'Hide' : 'Show'}</Text>
            </TouchableOpacity>
          </View>
        </View>

        {password.length > 0 && (
          <View style={styles.validationBox}>
            <Text style={styles.validationTitle}>Password Requirements:</Text>
            <View style={styles.validationItem}>
              <Text style={[
                styles.validationIcon,
                passwordValidation.minLength ? styles.validIcon : styles.invalidIcon
              ]}>
                {passwordValidation.minLength ? '✓' : '○'}
              </Text>
              <Text style={[
                styles.validationText,
                passwordValidation.minLength && styles.validText
              ]}>
                At least 8 characters
              </Text>
            </View>
            <View style={styles.validationItem}>
              <Text style={[
                styles.validationIcon,
                passwordValidation.hasUpperCase ? styles.validIcon : styles.invalidIcon
              ]}>
                {passwordValidation.hasUpperCase ? '✓' : '○'}
              </Text>
              <Text style={[
                styles.validationText,
                passwordValidation.hasUpperCase && styles.validText
              ]}>
                One uppercase letter
              </Text>
            </View>
            <View style={styles.validationItem}>
              <Text style={[
                styles.validationIcon,
                passwordValidation.hasLowerCase ? styles.validIcon : styles.invalidIcon
              ]}>
                {passwordValidation.hasLowerCase ? '✓' : '○'}
              </Text>
              <Text style={[
                styles.validationText,
                passwordValidation.hasLowerCase && styles.validText
              ]}>
                One lowercase letter
              </Text>
            </View>
            <View style={styles.validationItem}>
              <Text style={[
                styles.validationIcon,
                passwordValidation.hasNumber ? styles.validIcon : styles.invalidIcon
              ]}>
                {passwordValidation.hasNumber ? '✓' : '○'}
              </Text>
              <Text style={[
                styles.validationText,
                passwordValidation.hasNumber && styles.validText
              ]}>
                One number
              </Text>
            </View>
            <View style={styles.validationItem}>
              <Text style={[
                styles.validationIcon,
                passwordValidation.hasSpecialChar ? styles.validIcon : styles.invalidIcon
              ]}>
                {passwordValidation.hasSpecialChar ? '✓' : '○'}
              </Text>
              <Text style={[
                styles.validationText,
                passwordValidation.hasSpecialChar && styles.validText
              ]}>
                One special character (!@#$%^&*...)
              </Text>
            </View>
          </View>
        )}

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Confirm Password</Text>
          <View style={styles.passwordContainer}>
            <TextInput
              style={styles.passwordInput}
              placeholder="Re-enter password"
              value={confirmPassword}
              onChangeText={handleConfirmPasswordChange}
              secureTextEntry={!showConfirmPassword}
              autoCapitalize="none"
            />
            <TouchableOpacity
              style={styles.eyeIcon}
              onPress={() => setShowConfirmPassword(!showConfirmPassword)}
            >
              <Text style={styles.eyeIconText}>{showConfirmPassword ? 'Hide' : 'Show'}</Text>
            </TouchableOpacity>
          </View>
        </View>

        {confirmPassword.length > 0 && (
          <View style={styles.matchContainer}>
            {passwordValidation.passwordsMatch ? (
              <View style={styles.validationItem}>
                <Text style={[styles.validationIcon, styles.validIcon]}>✓</Text>
                <Text style={[styles.validationText, styles.validText]}>
                  Passwords match
                </Text>
              </View>
            ) : (
              <View style={styles.validationItem}>
                <Text style={[styles.validationIcon, styles.invalidIcon]}>✕</Text>
                <Text style={[styles.validationText, styles.invalidText]}>
                  Passwords do not match
                </Text>
              </View>
            )}
          </View>
        )}

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Program</Text>
          <TouchableOpacity
            style={styles.pickerButton}
            onPress={() => setShowProgramPicker(!showProgramPicker)}
          >
            <Text style={[styles.pickerText, !program && styles.pickerPlaceholder]}>
              {program || 'Select a program'}
            </Text>
            <Text style={styles.pickerArrow}>▼</Text>
          </TouchableOpacity>
          {showProgramPicker && (
            <View style={styles.dropdownList}>
              {programs.map((prog) => (
                <TouchableOpacity
                  key={prog}
                  style={styles.dropdownItem}
                  onPress={() => {
                    setProgram(prog);
                    setShowProgramPicker(false);
                  }}
                >
                  <Text style={styles.dropdownItemText}>{prog}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        <TouchableOpacity
          style={[styles.registerButton, loading && styles.registerButtonDisabled]}
          onPress={handleRegister}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.registerButtonText}>Register</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.loginLink}
          onPress={onNavigateToLogin}
        >
          <Text style={styles.loginLinkText}>
            Already have an account? <Text style={styles.loginLinkBold}>Login</Text>
          </Text>
        </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    padding: 20,
  },
  formContainer: {
    padding: 20,
  },
  validationBox: {
    backgroundColor: '#f9f9f9',
    padding: 15,
    borderRadius: 8,
    marginBottom: 15,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  validationTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 10,
    color: '#333',
  },
  validationItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  validationIcon: {
    fontSize: 16,
    fontWeight: 'bold',
    marginRight: 8,
    width: 20,
  },
  validIcon: {
    color: '#4CAF50',
  },
  invalidIcon: {
    color: '#999',
  },
  validationText: {
    fontSize: 13,
    color: '#666',
  },
  validText: {
    color: '#4CAF50',
    fontWeight: '500',
  },
  invalidText: {
    color: '#f44336',
    fontWeight: '500',
  },
  matchContainer: {
    padding: 10,
    marginBottom: 15,
    borderRadius: 8,
    backgroundColor: '#f9f9f9',
  },
  title: {
    fontSize: 24,
    textAlign: 'center',
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 20,
  },
  inputGroup: {
    marginBottom: 15,
  },
  label: {
    marginBottom: 5,
  },
  input: {
    borderWidth: 1,
    borderColor: '#000',
    padding: 10,
  },
  passwordContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#000',
  },
  passwordInput: {
    flex: 1,
    padding: 10,
  },
  eyeIcon: {
    padding: 10,
    paddingHorizontal: 15,
  },
  eyeIconText: {
    fontSize: 12,
    color: '#666',
    fontWeight: '600',
  },
  pickerContainer: {},
  pickerButton: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#000',
    padding: 10,
  },
  pickerText: {},
  pickerPlaceholder: {},
  pickerArrow: {},
  dropdownList: {
    borderWidth: 1,
    borderColor: '#000',
    borderTopWidth: 0,
    marginTop: -1,
  },
  dropdownItem: {
    padding: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#ddd',
  },
  dropdownItemText: {},
  registerButton: {
    borderWidth: 1,
    borderColor: '#000',
    padding: 15,
    alignItems: 'center',
    marginTop: 10,
  },
  registerButtonDisabled: {},
  registerButtonText: {},
  successContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  successBox: {
    padding: 20,
    alignItems: 'center',
  },
  successIcon: {
    fontSize: 40,
    marginBottom: 10,
  },
  successTitle: {
    fontSize: 20,
    marginBottom: 10,
  },
  successMessage: {
    textAlign: 'center',
    marginBottom: 10,
  },
  successEmail: {
    marginBottom: 10,
  },
  successNote: {
    textAlign: 'center',
    marginBottom: 20,
  },
  backButton: {
    padding: 10,
    borderWidth: 1,
    borderColor: '#000',
  },
  backButtonText: {},
  loginLink: {
    alignItems: 'center',
    marginTop: 15,
  },
  loginLinkText: {},
  loginLinkBold: {},
});

export default RegistrationScreen;
