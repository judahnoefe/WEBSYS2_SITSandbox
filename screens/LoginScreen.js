import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  ScrollView,
  Platform,
} from 'react-native';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../config/firebase';
import { validateEmail } from '../utils/validation';
import { comparePassword } from '../utils/passwordUtils';
import { Ionicons } from '@expo/vector-icons';

const LoginScreen = ({ onNavigateToRegister, onLoginSuccess, onNavigateToForgotPassword }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');

  const clearErrors = () => {
    setEmailError('');
    setPasswordError('');
  };

  const handleLogin = async () => {
    clearErrors();
    let hasError = false;

    if (!validateEmail(email.trim())) {
      setEmailError('Email must end with @s.ubaguio.edu or @e.ubaguio.edu');
      hasError = true;
    }

    if (!password) {
      setPasswordError('Please enter your password');
      hasError = true;
    }

    if (hasError) return;

    setLoading(true);
    try {
      const emailLower = email.trim().toLowerCase();

      // Query Firestore for user by email
      const usersQuery = query(
        collection(db, 'users'),
        where('email', '==', emailLower)
      );
      const usersSnap = await getDocs(usersQuery);

      if (usersSnap.empty) {
        setPasswordError('Invalid email or password. Please check your credentials and try again.');
        setLoading(false);
        return;
      }

      const userDoc = usersSnap.docs[0];
      const userData = userDoc.data();
      const userId = userDoc.id;

      // Compare password
      const passwordMatch = await comparePassword(password, userData.password);
      if (!passwordMatch) {
        setPasswordError('Incorrect email or password');
        Alert.alert('Login Failed', 'Invalid email or password. Please check your credentials and try again.');
        setLoading(false);
        return;
      }

      // Check account status
      if (userData.status === 'unverified') {
        Alert.alert(
          'Email Not Verified',
          'Please verify your email before logging in. Check your inbox for the verification code.',
        );
        setLoading(false);
        return;
      }

      if (userData.status === 'banned') {
        Alert.alert(
          'Account Banned',
          `Your account has been permanently banned.\n\nReason: ${userData.banReason || 'Violation of site policy'}\n\nContact administration to appeal.`,
        );
        setLoading(false);
        return;
      }

      if (userData.status === 'suspended') {
        const until = userData.suspendedUntil
          ? ` until ${new Date(userData.suspendedUntil?.toDate ? userData.suspendedUntil.toDate() : userData.suspendedUntil).toLocaleDateString()}`
          : '';
        Alert.alert(
          'Account Suspended',
          `Your account has been temporarily suspended${until}. Contact administration for more information.`,
        );
        setLoading(false);
        return;
      }

      if (userData.status !== 'verified') {
        Alert.alert('Login Failed', 'Your account status is invalid. Please contact the administrator.');
        setLoading(false);
        return;
      }

      const userInfo = {
        id: userId,
        firstName: userData.firstName,
        lastName: userData.lastName,
        email: userData.email,
        program: userData.program,
        role: userData.role,
        status: userData.status,
        createdAt: userData.createdAt,
      };

      if (onLoginSuccess) onLoginSuccess(userInfo);
      setEmail('');
      setPassword('');
    } catch (error) {
      console.error('Login error:', error);
      let errorMessage = 'An error occurred during login. Please try again.';

      if (error.message?.includes('permission')) {
        errorMessage = 'Permission denied. Please contact support.';
      } else if (error.message?.includes('network')) {
        errorMessage = 'No internet connection. Please check your network and try again.';
      } else if (error.message) {
        errorMessage = error.message;
      }

      Alert.alert('Login Failed', errorMessage);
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
        <View style={styles.loginBox}>
          <View style={styles.logoSection}>
            <Text style={styles.logoText}>SIT Sandbox</Text>
            <Text style={styles.tagline}>School of Information Technology</Text>
          </View>

          <Text style={styles.title}>Welcome Back</Text>
          <Text style={styles.subtitle}>Log in to your account</Text>

          {/* Email Field */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Email Address</Text>
            <View style={[styles.inputWrapper, emailError && styles.inputWrapperError]}>
              <Ionicons name="mail-outline" size={18} color={emailError ? '#d32f2f' : '#999'} style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                placeholder="idnumber@s.ubaguio.edu"
                value={email}
                onChangeText={(v) => { setEmail(v); if (emailError) setEmailError(''); }}
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                editable={!loading}
                returnKeyType="next"
              />
            </View>
            {emailError ? <Text style={styles.fieldError}>{emailError}</Text> : null}
          </View>

          {/* Password Field */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Password</Text>
            <View style={[styles.inputWrapper, passwordError && styles.inputWrapperError]}>
              <Ionicons name="lock-closed-outline" size={18} color={passwordError ? '#d32f2f' : '#999'} style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                placeholder="Enter your password"
                value={password}
                onChangeText={(v) => { setPassword(v); if (passwordError) setPasswordError(''); }}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                editable={!loading}
                returnKeyType="done"
                onSubmitEditing={handleLogin}
              />
              <TouchableOpacity
                style={styles.eyeButton}
                onPress={() => setShowPassword(!showPassword)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={18} color="#666" />
              </TouchableOpacity>
            </View>
            {passwordError ? <Text style={styles.fieldError}>{passwordError}</Text> : null}
          </View>

          {/* Forgot Password */}
          <TouchableOpacity
            style={styles.forgotPasswordLink}
            onPress={onNavigateToForgotPassword}
            disabled={loading}
          >
            <Text style={styles.forgotPasswordText}>Forgot Password?</Text>
          </TouchableOpacity>

          {/* Login Button */}
          <TouchableOpacity
            style={[styles.loginButton, loading && styles.loginButtonDisabled]}
            onPress={handleLogin}
            disabled={loading}
          >
            {loading ? (
              <View style={styles.loadingRow}>
                <ActivityIndicator color="#fff" size="small" />
                <Text style={[styles.loginButtonText, { marginLeft: 8 }]}>Signing in...</Text>
              </View>
            ) : (
              <Text style={styles.loginButtonText}>Log In</Text>
            )}
          </TouchableOpacity>

          <View style={styles.divider}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>or</Text>
            <View style={styles.dividerLine} />
          </View>

          <TouchableOpacity
            style={styles.registerLink}
            onPress={onNavigateToRegister}
            disabled={loading}
          >
            <Text style={styles.registerLinkText}>
              Don't have an account?{' '}
              <Text style={styles.registerLinkBold}>Register here</Text>
            </Text>
          </TouchableOpacity>

          <Text style={styles.footerNote}>
            Only @s.ubaguio.edu and @e.ubaguio.edu email addresses are allowed.
          </Text>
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
  loginBox: {
    backgroundColor: '#fff',
    padding: 24,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  logoSection: {
    alignItems: 'center',
    marginBottom: 24,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  logoText: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#1a73e8',
    letterSpacing: 0.5,
  },
  tagline: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
  },
  title: {
    alignSelf: 'center',
    fontSize: 22,
    fontWeight: 'bold',
    color: '#000',
    marginBottom: 4,
  },
  subtitle: {
    alignSelf: 'center',
    fontSize: 14,
    color: '#666',
    marginBottom: 24,
  },
  inputGroup: {
    marginBottom: 16,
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
  inputIcon: {
    marginRight: 8,
  },
  input: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 15,
    color: '#000',
  },
  eyeButton: {
    padding: 6,
  },
  fieldError: {
    fontSize: 12,
    color: '#d32f2f',
    marginTop: 4,
    marginLeft: 2,
  },
  forgotPasswordLink: {
    alignSelf: 'flex-end',
    marginBottom: 20,
  },
  forgotPasswordText: {
    color: '#1a73e8',
    fontSize: 13,
    fontWeight: '500',
  },
  loginButton: {
    backgroundColor: '#1a73e8',
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
    elevation: 2,
    shadowOpacity: 0.15,
    shadowOffset: { height: 2, width: 0 },
    shadowRadius: 4,
  },
  loginButtonDisabled: {
    backgroundColor: '#7baae8',
  },
  loginButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#e0e0e0',
  },
  dividerText: {
    marginHorizontal: 12,
    color: '#999',
    fontSize: 13,
  },
  registerLink: {
    alignItems: 'center',
    paddingVertical: 4,
    marginBottom: 16,
  },
  registerLinkText: {
    color: '#333',
    fontSize: 14,
  },
  registerLinkBold: {
    color: '#1a73e8',
    fontWeight: 'bold',
  },
  footerNote: {
    fontSize: 11,
    color: '#999',
    textAlign: 'center',
    lineHeight: 16,
  },
});

export default LoginScreen;
