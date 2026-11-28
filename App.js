import React, { useState, useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View, Text, ActivityIndicator, Alert, Linking, Platform } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createDrawerNavigator } from '@react-navigation/drawer';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { db } from './config/firebase';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import LoginScreen from './screens/LoginScreen';
import RegistrationScreen from './screens/RegistrationScreen';
import ForgotPasswordScreen from './screens/ForgotPasswordScreen';
import ResetPasswordOTP from './screens/ResetPasswordOTP';
import VerificationScreen from './screens/VerificationScreen';
import VerifiedScreen from './screens/VerifiedScreen';
import PublicBoardScreen from './screens/PublicBoardScreen';
import PostDetailsScreen from './screens/PostDetailsScreen';
import NotificationScreen from './screens/NotificationScreen';
import SitePolicyScreen from './screens/SitePolicyScreen';
import ProfileScreen from './screens/ProfileScreen';
import AddPostModal from './screens/AddPostModal';
import CustomDrawerContent from './components/CustomDrawerContent';
import AdminDashboard from './screens/AdminDashboard';
import AdminManageUsers from './screens/AdminManageUsers';
import AdminManagePosts from './screens/AdminManagePosts';
import AdminManageReports from './screens/AdminManageReports';
import AdminViewUserDetails from './screens/AdminViewUserDetails';
import AdminViewReportDetails from './screens/AdminViewReportDetails';
import UserProfileScreen from './screens/UserProfileScreen';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { validateVerificationToken } from './utils/verificationTokenUtils';

const Drawer = createDrawerNavigator();
const Tab = createBottomTabNavigator();

export const TAB_BAR_HEIGHT = 56;

// Bottom Tab Navigator for main app screens
function MainTabs({ userData, onLogout, onDeactivateAccount }) {
  const [addPostModalVisible, setAddPostModalVisible] = useState(false);
  const isAdmin = userData.role === 1;
  
  const insets = useSafeAreaInsets();
  const tabBarHeight = TAB_BAR_HEIGHT;

  return (
    <>
      <Tab.Navigator
        screenOptions={({ route }) => ({
          tabBarHideOnKeyboard: true,
          headerShown: false,
          tabBarStyle: {
            backgroundColor: '#fff',
            borderTopWidth: 1,
            borderTopColor: '#e0e0e0',
            // keep a small constant bottom padding so safe-area doesn't create
            // a large placeholder that changes when the keyboard opens
            paddingBottom: insets.bottom ? Math.min(insets.bottom, 6) : 6,
            paddingTop: 6,
            height: tabBarHeight,
            elevation: 8,
            shadowOpacity: 0.1,
            shadowOffset: { height: -2, width: 0 },
            shadowRadius: 4,
          },
          tabBarActiveTintColor: '#1a73e8',
          tabBarInactiveTintColor: '#666',
          tabBarLabelStyle: {
            fontSize: 12,
            fontWeight: '500',
          },
          tabBarIcon: ({ focused, color, size }) => {
            let iconName;
            if (route.name === 'HomeTab') {
              iconName = focused ? 'bar-chart' : 'bar-chart-outline';
            } else if (route.name === 'AddPost') {
              iconName = 'add';
            }
            return <Ionicons name={iconName} size={size} color={color} />;
          },
        })}
      >
        <Tab.Screen
          name="HomeTab"
          options={{ tabBarLabel: 'Home' }}
        >
          {(props) => <PublicBoardScreen {...props} userData={userData} />}
        </Tab.Screen>

        <Tab.Screen
          name="AddPost"
          options={{ tabBarLabel: 'Add Post' }}
          listeners={{
            tabPress: (e) => {
              e.preventDefault();
              setAddPostModalVisible(true);
            },
          }}
        >
          {() => <View />}
        </Tab.Screen>

        {isAdmin && (
          <Tab.Screen
            name="DashboardTab"
            options={{ tabBarLabel: 'Dashboard' }}
          >
            {(props) => <AdminDashboard {...props} userData={userData} />}
          </Tab.Screen>
        )}

        <Tab.Screen
          name="ProfileTab"
          options={{ tabBarLabel: 'Profile' }}
        >
          {(props) => (
            <ProfileScreen
              {...props}
              userData={userData}
              onDeactivateAccount={onDeactivateAccount}
            />
          )}
        </Tab.Screen>
      </Tab.Navigator>

      <AddPostModal
        visible={addPostModalVisible}
        onClose={() => setAddPostModalVisible(false)}
        userData={userData}
      />
    </>
  );
}

// Drawer Navigator for authenticated users
function DrawerNavigator({ userData, onLogout, onDeactivateAccount }) {
  return (
    <Drawer.Navigator
      drawerContent={(props) => (
        <CustomDrawerContent {...props} userData={userData} onLogout={onLogout} />
      )}
      screenOptions={{
        headerShown: false,
        drawerStyle: { width: 280 },
      }}
    >
      <Drawer.Screen name="Main">
        {(props) => (
          <MainTabs
            {...props}
            userData={userData}
            onLogout={onLogout}
            onDeactivateAccount={onDeactivateAccount}
          />
        )}
      </Drawer.Screen>

      <Drawer.Screen name="PostDetails">
        {(props) => <PostDetailsScreen {...props} userData={userData} />}
      </Drawer.Screen>

      <Drawer.Screen name="UserProfile">
        {(props) => <UserProfileScreen {...props} />}
      </Drawer.Screen>

      {userData.role === 1 && (
        <>
          <Drawer.Screen name="AdminManageUsers">
            {(props) => <AdminManageUsers {...props} userData={userData} />}
          </Drawer.Screen>
          <Drawer.Screen name="AdminManagePosts">
            {(props) => <AdminManagePosts {...props} userData={userData} />}
          </Drawer.Screen>
          <Drawer.Screen name="AdminManageReports">
            {(props) => <AdminManageReports {...props} userData={userData} />}
          </Drawer.Screen>
          <Drawer.Screen name="AdminViewUserDetails">
            {(props) => <AdminViewUserDetails {...props} userData={userData} />}
          </Drawer.Screen>
          <Drawer.Screen name="AdminViewReportDetails">
            {(props) => <AdminViewReportDetails {...props} userData={userData} />}
          </Drawer.Screen>
        </>
      )}

      <Drawer.Screen name="Notifications">
        {(props) => <NotificationScreen {...props} userData={userData} />}
      </Drawer.Screen>
      <Drawer.Screen name="SitePolicy">
        {(props) => <SitePolicyScreen {...props} userData={userData} />}
      </Drawer.Screen>
    </Drawer.Navigator>
  );
}

// Auth Navigator for unauthenticated users
function AuthNavigator({
  onLoginSuccess,
  onRegistrationSuccess,
  handleEmailVerified,
  verifiedEmail,
  pendingVerificationEmail,
  pendingVerificationUserId,
  deepLinkData,
  onClearDeepLink
}) {
  const [currentScreen, setCurrentScreen] = useState('login');
  const [resetPasswordContext, setResetPasswordContext] = useState(null);

  return (
    <>
      {currentScreen === 'login' ? (
        <LoginScreen
          onNavigateToRegister={() => setCurrentScreen('register')}
          onNavigateToForgotPassword={() => setCurrentScreen('forgotPassword')}
          onLoginSuccess={onLoginSuccess}
        />
      ) : currentScreen === 'forgotPassword' ? (
        <ForgotPasswordScreen
          onNavigateToLogin={() => {
            setResetPasswordContext(null);
            setCurrentScreen('login');
          }}
          onNavigateToResetPassword={(context) => {
            setResetPasswordContext(context);
            setCurrentScreen('resetPassword');
          }}
        />
      ) : currentScreen === 'resetPassword' ? (
        <ResetPasswordOTP
          userId={resetPasswordContext?.userId}
          email={resetPasswordContext?.email}
          onNavigateToLogin={() => {
            setResetPasswordContext(null);
            setCurrentScreen('login');
          }}
        />
      ) : currentScreen === 'register' ? (
        <RegistrationScreen
          onNavigateToLogin={() => setCurrentScreen('login')}
          onRegistrationSuccess={(email, userId) => {
            onRegistrationSuccess(email, userId);
            setCurrentScreen('verification');
          }}
        />
      ) : currentScreen === 'verification' ? (
        <VerificationScreen
          userId={pendingVerificationUserId}
          userEmail={pendingVerificationEmail}
          onVerificationSuccess={(email) => {
            handleEmailVerified(email);
            setCurrentScreen('verified');
          }}
          onNavigateBack={() => setCurrentScreen('register')}
          deepLinkData={deepLinkData}
          onClearDeepLink={onClearDeepLink}
        />
      ) : (
        <VerifiedScreen
          userEmail={verifiedEmail}
          onNavigateToLogin={() => setCurrentScreen('login')}
        />
      )}
    </>
  );
}

export default function App() {
  const [userData, setUserData] = useState(null);
  const [isLoadingSession, setIsLoadingSession] = useState(true);
  const [verifiedEmail, setVerifiedEmail] = useState('');
  const [pendingVerificationEmail, setPendingVerificationEmail] = useState('');
  const [pendingVerificationUserId, setPendingVerificationUserId] = useState('');
  const [deepLinkData, setDeepLinkData] = useState(null);

  useEffect(() => {
    checkSession();
  }, []);

  useEffect(() => {
    const handleDeepLink = ({ url }) => {
      parseDeepLink(url);
    };

    Linking.getInitialURL().then((url) => {
      if (url) parseDeepLink(url);
    });

    const subscription = Linking.addEventListener('url', handleDeepLink);
    return () => subscription?.remove();
  }, []);

  const parseDeepLink = async (url) => {
    if (!url) return;
    try {
      const parsedUrl = new URL(url);
      const path = parsedUrl.hostname || parsedUrl.pathname.replace('//', '');
      const params = {};
      parsedUrl.searchParams.forEach((value, key) => { params[key] = value; });

      if (path === 'verify' && params.token && params.userId) {
        // Email verification via dynamic link
        try {
          const validationResult = await validateVerificationToken(params.userId, params.token);
          
          if (validationResult.valid) {
            // Update user status to verified
            await updateDoc(doc(db, 'users', params.userId), {
              status: 'verified',
              verifiedAt: new Date().toISOString(),
            });
            
            Alert.alert(
              'Email Verified!',
              'Your email has been successfully verified. You can now log in.',
              [{ text: 'OK' }]
            );
            setDeepLinkData({ type: 'email-verified' });
          } else {
            Alert.alert('Verification Failed', validationResult.error || 'Invalid verification token.');
          }
        } catch (error) {
          console.error('Token validation error:', error);
          Alert.alert('Verification Error', 'An error occurred while verifying your email.');
        }
      } else if (path === 'verified') {
        // Email verification confirmed (fallback)
      } else if (path === 'reset-password' && params.oobCode) {
        setDeepLinkData({ type: 'reset-password', oobCode: params.oobCode, email: params.email });
      } else if (path === 'reset-complete') {
        Alert.alert('Success', 'Your password has been reset. Please login with your new password.');
      }
    } catch (error) {
      console.error('Error parsing deep link:', error);
    }
  };

  const checkSession = async () => {
    try {
      const storedUserData = await AsyncStorage.getItem('userData');
      if (storedUserData) {
        const parsedData = JSON.parse(storedUserData);
        const userDocSnap = await getDoc(doc(db, 'users', parsedData.id));
        if (userDocSnap.exists()) {
          const freshData = userDocSnap.data();
          if (freshData.status === 'verified') {
            setUserData({ ...parsedData, status: freshData.status, role: freshData.role });
          } else {
            await AsyncStorage.removeItem('userData');
          }
        } else {
          await AsyncStorage.removeItem('userData');
        }
      }
    } catch (error) {
      console.error('Error loading session:', error);
    } finally {
      setIsLoadingSession(false);
    }
  };

  const handleLoginSuccess = async (userInfo) => {
    try {
      await AsyncStorage.setItem('userData', JSON.stringify(userInfo));
      setUserData(userInfo);
    } catch (error) {
      console.error('Error saving session:', error);
    }
  };

  const handleLogout = async () => {
    const confirmLogout = async () => {
      try {
        await AsyncStorage.removeItem('userData');
        setUserData(null);
      } catch (error) {
        console.error('Error logging out:', error);
        Alert.alert('Error', 'Failed to logout. Please try again.');
      }
    };

    if (Platform.OS === 'web') {
      if (window.confirm('Are you sure you want to logout?')) await confirmLogout();
    } else {
      Alert.alert('Logout', 'Are you sure you want to logout?', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Logout', onPress: confirmLogout, style: 'destructive' },
      ]);
    }
  };

  const handleDeactivateAccount = async () => {
    try {
      // User document deletion is handled in ProfileScreen
      // Here we just reset the app state
      await AsyncStorage.removeItem('userData');
      setUserData(null);
    } catch (error) {
      console.error('Error deactivating account:', error);
      throw error; // Let ProfileScreen handle the error display
    }
  };

  const handleRegistrationSuccess = (email, userId) => {
    setPendingVerificationEmail(email);
    setPendingVerificationUserId(userId);
  };
  const handleEmailVerified = (email) => setVerifiedEmail(email);

  if (isLoadingSession) {
    return (
      // Wrap everything in SafeAreaProvider
      <SafeAreaProvider>
        <View style={[styles.container, styles.centered]}>
          <ActivityIndicator size="large" color="#1a73e8" />
          <Text style={{ marginTop: 12, color: '#666', fontSize: 14 }}>Loading...</Text>
          <StatusBar style="auto" />
        </View>
      </SafeAreaProvider>
    );
  }

  return (
    // SafeAreaProvider ensures insets are available throughout the app
    <SafeAreaProvider>
      <NavigationContainer>
        {userData ? (
          <DrawerNavigator
            userData={userData}
            onLogout={handleLogout}
            onDeactivateAccount={handleDeactivateAccount}
          />
        ) : (
          <AuthNavigator
            onLoginSuccess={handleLoginSuccess}
            onRegistrationSuccess={handleRegistrationSuccess}
            handleEmailVerified={handleEmailVerified}
            verifiedEmail={verifiedEmail}
            pendingVerificationEmail={pendingVerificationEmail}
            pendingVerificationUserId={pendingVerificationUserId}
            deepLinkData={deepLinkData}
            onClearDeepLink={() => setDeepLinkData(null)}
          />
        )}
        <StatusBar style="auto" />
      </NavigationContainer>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  centered: {
    justifyContent: 'center',
    alignItems: 'center',
  },
});
