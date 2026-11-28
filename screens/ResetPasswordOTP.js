import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, ActivityIndicator, KeyboardAvoidingView, ScrollView, Platform } from 'react-native';
import { db } from '../config/firebase';
import { doc, updateDoc, getDoc } from 'firebase/firestore';
import { Ionicons } from '@expo/vector-icons';
import { validatePassword } from '../utils/validation';
import { validateOTP } from '../utils/otpUtils';
import { hashPassword } from '../utils/passwordUtils';

const ResetPasswordOTP = ({ userId, email, onNavigateToLogin }) => {
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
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

  // Update password validation on password change
  const handlePasswordChange = (text) => {
    setNewPassword(text);
    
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
      passwordsMatch: newPassword.length > 0 && newPassword === text,
    }));
  };

  const handleResetPassword = async () => {
    setErrorMsg('');

    if (!userId || !email) {
      setErrorMsg('Missing account context. Please go back and request a new code.');
      return;
    }

    if (otp.trim().length !== 6) {
      setErrorMsg('Enter the 6-digit code from your email.');
      return;
    }

    // Validate new password
    const passwordValidation = validatePassword(newPassword);
    if (!passwordValidation.isValid) {
      setErrorMsg(passwordValidation.error);
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      // Validate OTP against Firestore
      const otpValidation = await validateOTP(userId, otp.trim());
      if (!otpValidation.valid) {
        setErrorMsg(otpValidation.error || 'Invalid code. Please try again.');
        setLoading(false);
        return;
      }

      // Hash the new password
      const hashedPassword = await hashPassword(newPassword);

      // Update user password in Firestore
      const userDocRef = doc(db, 'users', userId);
      await updateDoc(userDocRef, {
        password: hashedPassword,
        updatedAt: new Date(),
      });

      // Mark OTP as verified/used
      const otpDocRef = doc(db, 'users', userId, 'verification', 'otp');
      await updateDoc(otpDocRef, {
        verified: true,
        verifiedAt: new Date(),
      });

      Alert.alert(
        'Password Reset',
        'Your password has been changed successfully. You can now log in with your new password.',
        [{ text: 'OK', onPress: onNavigateToLogin }]
      );
    } catch (error) {
      console.error('Error resetting password:', error);
      let errorMessage = 'Failed to reset password. Please try again.';

      if (error.message?.includes('permission')) {
        errorMessage = 'Permission denied. Please contact support.';
      } else if (error.message) {
        errorMessage = error.message;
      }

      setErrorMsg(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.container}>
          <View style={styles.card}>
            <View style={styles.iconWrap}>
              <Ionicons name="shield-checkmark-outline" size={56} color="#1a73e8" />
            </View>

            <Text style={styles.title}>Verify and Reset Password</Text>
            <Text style={styles.subtitle}>
              Enter the 6-digit code we sent to:
            </Text>
            <Text style={styles.email}>{email}</Text>

            <View style={styles.instructionBox}>
              <Text style={styles.instructionText}>
                {'1. Check your email inbox\n2. Enter the code below\n3. Create a new password\n4. Confirm it and save'}
              </Text>
            </View>

            <TextInput
              style={styles.input}
              value={otp}
              onChangeText={setOtp}
              placeholder="6-digit code"
              keyboardType="number-pad"
              maxLength={6}
              placeholderTextColor="#999"
            />

            <View style={styles.passwordContainer}>
              <TextInput
                style={styles.passwordInput}
                value={newPassword}
                onChangeText={handlePasswordChange}
                placeholder="New password"
                secureTextEntry={!showPassword}
                placeholderTextColor="#999"
              />
              <TouchableOpacity
                style={styles.eyeIcon}
                onPress={() => setShowPassword(!showPassword)}
              >
                <Text style={styles.eyeIconText}>{showPassword ? 'Hide' : 'Show'}</Text>
              </TouchableOpacity>
            </View>

            {newPassword.length > 0 && (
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

            <View style={styles.passwordContainer}>
              <TextInput
                style={styles.passwordInput}
                value={confirmPassword}
                onChangeText={handleConfirmPasswordChange}
                placeholder="Confirm new password"
                secureTextEntry={!showConfirmPassword}
                placeholderTextColor="#999"
              />
              <TouchableOpacity
                style={styles.eyeIcon}
                onPress={() => setShowConfirmPassword(!showConfirmPassword)}
              >
                <Text style={styles.eyeIconText}>{showConfirmPassword ? 'Hide' : 'Show'}</Text>
              </TouchableOpacity>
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

            {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}

            <TouchableOpacity
              style={[styles.button, loading && styles.buttonDisabled]}
              onPress={handleResetPassword}
              disabled={loading}
            >
              {loading ? (
                <View style={styles.buttonRow}>
                  <ActivityIndicator color="#fff" size="small" />
                  <Text style={[styles.buttonText, { marginLeft: 8 }]}>Resetting...</Text>
                </View>
              ) : (
                <Text style={styles.buttonText}>Reset Password</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity style={styles.backLink} onPress={onNavigateToLogin}>
              <Text style={styles.backLinkText}>Back to Login</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
    backgroundColor: '#f5f5f5',
  },
  container: {
    flex: 1,
    justifyContent: 'center',
  },
  card: {
    backgroundColor: '#fff',
    padding: 24,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  iconWrap: {
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 22,
    fontWeight: 'bold',
    textAlign: 'center',
    color: '#000',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    marginBottom: 6,
  },
  email: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#1a73e8',
    textAlign: 'center',
    marginBottom: 20,
  },
  instructionBox: {
    backgroundColor: '#f0f8ff',
    borderWidth: 1,
    borderColor: '#1a73e8',
    padding: 14,
    marginBottom: 16,
  },
  instructionText: {
    fontSize: 13,
    color: '#333',
    lineHeight: 22,
  },
  input: {
    borderWidth: 1,
    borderColor: '#ccc',
    backgroundColor: '#fafafa',
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 15,
    marginBottom: 12,
  },
  passwordContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#ccc',
    marginBottom: 12,
  },
  passwordInput: {
    flex: 1,
    padding: 12,
    fontSize: 15,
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
  errorText: {
    color: '#d32f2f',
    fontSize: 13,
    marginBottom: 12,
  },
  button: {
    backgroundColor: '#1a73e8',
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  buttonDisabled: {
    backgroundColor: '#7baae8',
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  buttonRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  backLink: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  backLinkText: {
    color: '#666',
    fontSize: 14,
  },
});

export default ResetPasswordOTP;
