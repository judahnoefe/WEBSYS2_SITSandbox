import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet
} from 'react-native';

const VerifiedScreen = ({ userEmail, onNavigateToLogin }) => {
  return (
    <View style={styles.container}>
      <View style={styles.contentBox}>
        <Text style={styles.checkmark}>✓</Text>
        
        <Text style={styles.title}>Email Verified!</Text>
        <Text style={styles.subtitle}>
          Your email has been successfully verified.
        </Text>

        {userEmail && (
          <View style={styles.emailContainer}>
            <Text style={styles.emailLabel}>Verified Email:</Text>
            <Text style={styles.emailText}>{userEmail}</Text>
          </View>
        )}

        <Text style={styles.message}>
          You can now access all features of SIT Sandbox!
        </Text>

        <TouchableOpacity 
          style={styles.loginButton}
          onPress={onNavigateToLogin}
        >
          <Text style={styles.loginButtonText}>Continue to Login</Text>
        </TouchableOpacity>

        <Text style={styles.infoText}>
          You can now use your verified email to log in to your account.
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
  },
  contentBox: {
    padding: 20,
  },
  checkmark: {
    fontSize: 60,
    textAlign: 'center',
    marginBottom: 20,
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
  emailContainer: {
    borderWidth: 1,
    borderColor: '#000',
    padding: 15,
    marginBottom: 20,
  },
  emailLabel: {
    fontSize: 12,
    marginBottom: 5,
  },
  emailText: {
    fontSize: 16,
  },
  message: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 20,
  },
  loginButton: {
    borderWidth: 1,
    borderColor: '#000',
    padding: 15,
    alignItems: 'center',
    marginBottom: 20,
  },
  loginButtonText: {},
  infoText: {
    fontSize: 12,
    textAlign: 'center',
  },
});

export default VerifiedScreen;
