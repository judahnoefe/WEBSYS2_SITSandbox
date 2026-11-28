import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  AppState,
  TextInput,
  Platform,
} from 'react-native';
import { doc, updateDoc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../config/firebase';
import { sendOTPEmail } from '../services/mailsender';
import { createOTPDocument, validateOTP, generateOTP } from '../utils/otpUtils';
import { Ionicons } from '@expo/vector-icons';

const POLL_INTERVAL_MS = 4000; // Poll every 4 seconds
const RESEND_COOLDOWN_S = 60;  // 60-second cooldown between resends

const VerificationScreen = ({ userId, userEmail, onVerificationSuccess, onNavigateBack }) => {
  const [checking, setChecking] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [checkCount, setCheckCount] = useState(0);
  const [code, setCode] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const appStateRef = useRef(AppState.currentState);
  const pollingRef = useRef(null);
  const cooldownRef = useRef(null);

  // Debug: log props on mount
  useEffect(() => {
    console.log('VerificationScreen props:', { userId, userEmail });
    if (!userId || !userEmail) {
      console.warn('Missing userId or userEmail in VerificationScreen props');
      setErrorMsg('Session error: Missing user information. Please try registering again.');
    }
  }, [userId, userEmail]);

  // Core verification check - check Firestore user status
  const checkVerification = async (silent = true) => {
    try {
      if (!userId) {
        if (!silent) {
          setErrorMsg('Session error: No user ID. Please register again.');
        }
        return false;
      }

      // Check Firestore user status
      const userDocSnap = await getDoc(doc(db, 'users', userId));
      if (userDocSnap.exists() && userDocSnap.data().status === 'verified') {
        // User is verified
        onVerificationSuccess(userEmail);
        return true;
      }

      if (!silent) {
        setCheckCount((c) => c + 1);
        setErrorMsg('Your email has not been verified yet. Please enter the 6-digit code sent to your email.');
      }
      return false;
    } catch (error) {
      console.error('Verification check error:', error);
      if (!silent) {
        setErrorMsg(error.message || 'An error occurred while checking verification.');
      }
      return false;
    }
  };

  const handleVerifyOTP = async () => {
    setChecking(true);
    setErrorMsg('');
    try {
      if (!userId || !userEmail) {
        console.error('Missing userId or userEmail:', { userId, userEmail });
        setErrorMsg('Session error: User information missing. Please go back and register again.');
        setChecking(false);
        return;
      }

      const result = await validateOTP(userId, code);
      if (result.valid) {
        // Mark OTP as verified FIRST (required for user status update rule)
        await setDoc(doc(db, 'users', userId, 'verification', 'otp'), { verified: true, verifiedAt: new Date() }, { merge: true });

        // Then update user status to verified
        await updateDoc(doc(db, 'users', userId), {
          status: 'verified',
          verifiedAt: new Date(),
        });

        onVerificationSuccess(userEmail);
      } else {
        setErrorMsg(result.error || 'Invalid code');
      }
    } catch (error) {
      console.error('OTP verify error', error);
      setErrorMsg(error.message || 'An error occurred');
    } finally {
      setChecking(false);
    }
  };

  // Start polling loop
  const startPolling = () => {
    stopPolling();
    pollingRef.current = setInterval(() => {
      checkVerification(true);
    }, POLL_INTERVAL_MS);
  };

  const stopPolling = () => {
    if (pollingRef.current) {
      clearInterval(pollingRef.current);
      pollingRef.current = null;
    }
  };

  // AppState listener - check immediately when app comes back to foreground. This handles the case where the user clicks the link and returns to the app
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (
        appStateRef.current.match(/inactive|background/) &&
        nextState === 'active'
      ) {
        // App just came to foreground - user may have just clicked verification link
        checkVerification(true);
      }
      appStateRef.current = nextState;
    });

    return () => subscription?.remove();
  }, []);

  // No deep-link handling here; OTP flow handles verification

  // Start polling on mount, stop on unmount
  useEffect(() => {
    // Do an immediate check on mount
    checkVerification(true);
    startPolling();
    return () => {
      stopPolling();
      if (cooldownRef.current) clearInterval(cooldownRef.current);
    };
  }, []);

  // Resend cooldown timer
  const startCooldown = () => {
    setResendCooldown(RESEND_COOLDOWN_S);
    if (cooldownRef.current) clearInterval(cooldownRef.current);
    cooldownRef.current = setInterval(() => {
      setResendCooldown((prev) => {
        if (prev <= 1) {
          clearInterval(cooldownRef.current);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const handleManualCheck = async () => {
    setChecking(true);
    stopPolling();
    try {
      await checkVerification(false);
    } finally {
      setChecking(false);
      startPolling();
    }
  };

  const handleResendEmail = async () => {
    if (resendCooldown > 0) return;
    setResending(true);
    try {
      if (!userId || !userEmail) {
        setErrorMsg('Session error: Cannot resend without user information.');
        return;
      }

      // Generate new OTP and send
      const otp = generateOTP();
      await createOTPDocument(userId, userEmail, otp);
      const result = await sendOTPEmail(userEmail, otp, 10);

      if (result.success) {
        startCooldown();
        Alert.alert(
          'Email Sent',
          `A new verification code has been sent to ${userEmail}.\n\nCheck your inbox and spam folder.`,
        );
      } else {
        setErrorMsg(result.error || 'Failed to send verification code. Please try again.');
      }
    } catch (error) {
      console.error('Error resending email:', error);
      setErrorMsg(error.message || 'An error occurred while resending the email.');
    } finally {
      setResending(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.verificationBox}>
        <View style={styles.iconContainer}>
          <Ionicons name="mail-unread-outline" size={64} color="#1a73e8" />
        </View>

        <Text style={styles.title}>Verify Your Email</Text>
        <Text style={styles.subtitle}>We've sent a verification code to:</Text>
        <Text style={styles.emailText}>{userEmail}</Text>

        <View style={styles.instructionBox}>
          <Text style={styles.instructionText}>
            {'Enter the 6-digit verification code from your email below. The code expires in 10 minutes.'}
          </Text>
        </View>

        {/* OTP input and verify button */}
        <TextInput
          style={styles.codeInput}
          value={code}
          onChangeText={setCode}
          keyboardType="number-pad"
          maxLength={6}
          placeholder="Enter 6-digit code"
          placeholderTextColor="#999"
        />

        {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}

        <TouchableOpacity
          style={[styles.verifyButton, checking && styles.buttonDisabled]}
          onPress={handleVerifyOTP}
          disabled={checking}
        >
          {checking ? (
            <View style={styles.buttonRow}>
              <ActivityIndicator color="#fff" size="small" />
              <Text style={[styles.verifyButtonText, { marginLeft: 8 }]}>Verifying...</Text>
            </View>
          ) : (
            <Text style={styles.verifyButtonText}>Verify Code</Text>
          )}
        </TouchableOpacity>

        {/* Manual check button */}
        <TouchableOpacity
          style={[styles.checkButton, checking && styles.buttonDisabled]}
          onPress={handleManualCheck}
          disabled={checking}
        >
          {checking ? (
            <View style={styles.buttonRow}>
              <ActivityIndicator color="#1a73e8" size="small" />
              <Text style={[styles.checkButtonText, { marginLeft: 8 }]}>Checking...</Text>
            </View>
          ) : (
            <View style={styles.buttonRow}>
              <Ionicons name="refresh-outline" size={18} color="#1a73e8" style={{ marginRight: 6 }} />
              <Text style={styles.checkButtonText}>I've Verified — Check Now</Text>
            </View>
          )}
        </TouchableOpacity>

        {/* Resend button with cooldown */}
        <TouchableOpacity
          style={[styles.resendButton, (resending || resendCooldown > 0) && styles.buttonDisabled]}
          onPress={handleResendEmail}
          disabled={resending || resendCooldown > 0}
        >
          {resending ? (
            <View style={styles.buttonRow}>
              <ActivityIndicator color="#666" size="small" />
              <Text style={[styles.resendButtonText, { marginLeft: 8 }]}>Sending...</Text>
            </View>
          ) : (
            <Text style={styles.resendButtonText}>
              {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend Verification Email'}
            </Text>
          )}
        </TouchableOpacity>

        {checkCount >= 2 && (
          <View style={styles.helpBox}>
            <Text style={styles.helpTitle}>Still not working?</Text>
            <Text style={styles.helpText}>
              {'• Check your spam/junk folder\n• Verify you entered the code correctly\n• Try resending the email to get a new code\n• The code expires in 10 minutes'}
            </Text>
          </View>
        )}

        <TouchableOpacity style={styles.backLink} onPress={onNavigateBack}>
          <Text style={styles.backLinkText}>← Back to Registration</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
    backgroundColor: '#f5f5f5',
  },
  verificationBox: {
    backgroundColor: '#fff',
    padding: 24,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  iconContainer: {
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
  emailText: {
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
    marginBottom: 20,
  },
  instructionText: {
    fontSize: 13,
    color: '#333',
    lineHeight: 22,
  },
  checkButton: {
    borderWidth: 2,
    borderColor: '#1a73e8',
    padding: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  buttonRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  checkButtonText: {
    color: '#1a73e8',
    fontSize: 15,
    fontWeight: 'bold',
  },
  resendButton: {
    borderWidth: 1,
    borderColor: '#ccc',
    padding: 14,
    alignItems: 'center',
    marginBottom: 16,
  },
  resendButtonText: {
    color: '#333',
    fontSize: 14,
  },
  codeInput: {
    borderWidth: 1,
    borderColor: '#ccc',
    padding: 12,
    fontSize: 18,
    textAlign: 'center',
    marginBottom: 10,
  },
  verifyButton: {
    backgroundColor: '#1a73e8',
    padding: 14,
    alignItems: 'center',
    marginBottom: 12,
  },
  verifyButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: 'bold',
  },
  errorText: {
    color: '#b00020',
    marginBottom: 8,
    textAlign: 'center',
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  helpBox: {
    backgroundColor: '#fff8e1',
    borderWidth: 1,
    borderColor: '#ffc107',
    padding: 12,
    marginBottom: 16,
  },
  helpTitle: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 6,
  },
  helpText: {
    fontSize: 12,
    color: '#555',
    lineHeight: 20,
  },
  backLink: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  backLinkText: {
    color: '#666',
    fontSize: 13,
  },
});

export default VerificationScreen;
