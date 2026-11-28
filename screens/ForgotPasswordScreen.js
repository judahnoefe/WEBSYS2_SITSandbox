import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Platform,
  KeyboardAvoidingView,
  ScrollView,
} from 'react-native';
import { db } from '../config/firebase';
import { validateEmail } from '../utils/validation';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { generateOTP, createOTPDocument } from '../utils/otpUtils';
import { sendOTPEmail } from '../services/mailsender';
import { Ionicons } from '@expo/vector-icons';

const showAlert = (title, message, onPress) => {
  if (Platform.OS === 'web') {
    window.alert(`${title}\n\n${message}`);
    if (onPress) onPress();
  } else {
    Alert.alert(title, message, onPress ? [{ text: 'OK', onPress }] : undefined);
  }
};

// Map errors to friendly messages
const classifyResetError = (errorLike) => {
  const message = (errorLike?.message || errorLike?.error || '').toLowerCase();

  if (message.includes('no user') || message.includes('not found') || message.includes('no account')) {
    return {
      field: 'No account found with this email. Please check the spelling or register first.',
      alert: null,
    };
  }
  if (message.includes('banned')) {
    return {
      field: 'This account has been banned and cannot reset its password. Contact support for assistance.',
      alert: null,
    };
  }
  if (message.includes('network')) {
    return {
      field: null,
      alert: { title: 'Connection Error', message: 'No internet connection. Please check your network and try again.' },
    };
  }
  return {
    field: null,
    alert: { title: 'Reset Failed', message: 'Something went wrong. Please try again or contact support.' },
  };
};

const ForgotPasswordScreen = ({ onNavigateToLogin, onNavigateToResetPassword }) => {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [emailError, setEmailError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const handleSendResetEmail = async () => {
    setEmailError('');
    setSuccessMessage('');

    // Validate email format inline
    if (!email.trim()) {
      setEmailError('Please enter your email address.');
      return;
    }

    if (!validateEmail(email.trim())) {
      setEmailError('Email must end with @s.ubaguio.edu or @e.ubaguio.edu');
      return;
    }

    setLoading(true);
    try {
      const emailLower = email.trim().toLowerCase();

      // Check if email is registered in Firestore
      const usersQuery = query(
        collection(db, 'users'),
        where('email', '==', emailLower)
      );
      const usersSnap = await getDocs(usersQuery);

      if (usersSnap.empty) {
        setEmailError('No account found with this email. Please check the spelling or register first.');
        setLoading(false);
        return;
      }

      // Check if user account is banned
      const userData = usersSnap.docs[0].data();
      if (userData.status === 'banned') {
        setEmailError('This account has been banned and cannot reset its password. Contact support for assistance.');
        setLoading(false);
        return;
      }

      const userId = usersSnap.docs[0].id;

      // Generate OTP
      const otpCode = generateOTP();

      // Store OTP in Firestore
      await createOTPDocument(userId, emailLower, otpCode);

      // Send OTP email
      const emailResult = await sendOTPEmail(emailLower, otpCode, 10);

      if (!emailResult.success) {
        console.warn('OTP email send failed:', emailResult.error);
        Alert.alert(
          'Warning',
          'We could not send the verification code. You can request a new code on the next screen.',
          [{ text: 'Continue' }]
        );
      }

      // Navigate to reset password screen
      if (typeof onNavigateToResetPassword === 'function') {
        onNavigateToResetPassword({ userId, email: emailLower });
        return;
      }

      // Fallback: show success message
      setSuccessMessage(emailLower);
      setEmail('');
    } catch (error) {
      console.error('Error sending reset email:', error);
      const mapped = classifyResetError(error);
      if (mapped.field) {
        setEmailError(mapped.field);
      } else if (mapped.alert) {
        showAlert(mapped.alert.title, mapped.alert.message);
      }
    } finally {
      setLoading(false);
    }
  };

  // Show success state clearly
  if (successMessage) {
    return (
      <View style={styles.containerCentered}>
        <View style={styles.successBox}>
          <View style={styles.successIconContainer}>
            <Ionicons name="checkmark-circle" size={60} color="#4CAF50" />
          </View>
          <Text style={styles.successTitle}>Code Sent!</Text>
          <Text style={styles.successSubtitle}>
            A verification code has been sent to:
          </Text>
          <Text style={styles.successEmail}>{successMessage}</Text>
          <View style={styles.instructionBox}>
            <Text style={styles.instructionText}>
              {'1. Open your email inbox\n2. Look for the email from SIT Sandbox\n3. Enter the 6-digit code on the next screen\n4. Verify it is your account\n5. Choose a new password'}
            </Text>
          </View>
          <Text style={styles.spamNote}>
            Don't see it? Check your spam/junk folder. The code expires in 10 minutes.
          </Text>
          <TouchableOpacity style={styles.primaryButton} onPress={onNavigateToLogin}>
            <Text style={styles.primaryButtonText}>Back to Login</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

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
        <View style={styles.contentBox}>
          <View style={styles.iconHeader}>
            <Ionicons name="lock-open-outline" size={48} color="#1a73e8" />
          </View>
          <Text style={styles.title}>Forgot Password?</Text>
          <Text style={styles.subtitle}>
            Enter your registered school email and we'll send you a 6-digit verification code.
          </Text>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Email Address</Text>
            <View style={[styles.inputWrapper, emailError && styles.inputWrapperError]}>
              <Ionicons
                name="mail-outline"
                size={18}
                color={emailError ? '#d32f2f' : '#999'}
                style={styles.inputIcon}
              />
              <TextInput
                style={styles.input}
                placeholder="idnumber@s.ubaguio.edu"
                value={email}
                onChangeText={(v) => { setEmail(v); if (emailError) setEmailError(''); }}
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                editable={!loading}
                returnKeyType="done"
                onSubmitEditing={handleSendResetEmail}
              />
            </View>
            {/* Inline error message */}
            {emailError ? (
              <View style={styles.errorRow}>
                <Ionicons name="alert-circle-outline" size={14} color="#d32f2f" style={{ marginRight: 4 }} />
                <Text style={styles.fieldError}>{emailError}</Text>
              </View>
            ) : null}
          </View>

          <TouchableOpacity
            style={[styles.primaryButton, loading && styles.buttonDisabled]}
            onPress={handleSendResetEmail}
            disabled={loading}
          >
            {loading ? (
              <View style={styles.loadingRow}>
                <ActivityIndicator color="#fff" size="small" />
                <Text style={[styles.primaryButtonText, { marginLeft: 8 }]}>Sending...</Text>
              </View>
            ) : (
              <Text style={styles.primaryButtonText}>Send Verification Code</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity style={styles.backLink} onPress={onNavigateToLogin} disabled={loading}>
            <Ionicons name="arrow-back" size={16} color="#666" style={{ marginRight: 4 }} />
            <Text style={styles.backLinkText}>Back to Login</Text>
          </TouchableOpacity>

          <View style={styles.helpContainer}>
            <Text style={styles.helpTitle}>How it works:</Text>
            <Text style={styles.helpText}>
              {'• Only registered @s.ubaguio.edu / @e.ubaguio.edu accounts can receive a verification code\n• Check your spam/junk folder if you don\'t see the email\n• Enter the code on the next screen to verify it is your account\n• Then you can choose a new password\n• The code expires in 10 minutes'}
            </Text>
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
  containerCentered: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
    backgroundColor: '#f5f5f5',
  },
  contentBox: {
    backgroundColor: '#fff',
    padding: 24,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  iconHeader: {
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#000',
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
  },
  inputGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#333',
    marginBottom: 6,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#ccc',
    backgroundColor: '#fafafa',
    paddingHorizontal: 10,
  },
  inputWrapperError: {
    borderColor: '#d32f2f',
    backgroundColor: '#fff8f8',
  },
  inputIcon: { marginRight: 8 },
  input: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 15,
    color: '#000',
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
  },
  fieldError: {
    flex: 1,
    fontSize: 12,
    color: '#d32f2f',
    lineHeight: 16,
  },
  primaryButton: {
    backgroundColor: '#1a73e8',
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  buttonDisabled: {
    backgroundColor: '#7baae8',
  },
  primaryButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  backLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
    paddingVertical: 6,
  },
  backLinkText: {
    color: '#666',
    fontSize: 14,
  },
  helpContainer: {
    backgroundColor: '#f9f9f9',
    padding: 14,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  helpTitle: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 6,
  },
  helpText: {
    fontSize: 12,
    color: '#666',
    lineHeight: 20,
  },
  successBox: {
    backgroundColor: '#fff',
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  successIconContainer: {
    marginBottom: 16,
  },
  successTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#000',
    marginBottom: 8,
  },
  successSubtitle: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    marginBottom: 8,
  },
  successEmail: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1a73e8',
    marginBottom: 20,
    textAlign: 'center',
  },
  instructionBox: {
    backgroundColor: '#f0f8ff',
    borderWidth: 1,
    borderColor: '#1a73e8',
    padding: 14,
    width: '100%',
    marginBottom: 16,
  },
  instructionText: {
    fontSize: 13,
    color: '#333',
    lineHeight: 22,
  },
  spamNote: {
    fontSize: 12,
    color: '#888',
    textAlign: 'center',
    marginBottom: 24,
    fontStyle: 'italic',
  },
});

export default ForgotPasswordScreen;