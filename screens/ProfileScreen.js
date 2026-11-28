import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  TextInput,
  Modal,
  RefreshControl,
  Platform,
} from 'react-native';
import {
  collection,
  query,
  where,
  getDocs,
  orderBy,
  doc,
  updateDoc,
  onSnapshot,
  getDoc,
  deleteDoc,
} from 'firebase/firestore';
import { db } from '../config/firebase';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { comparePassword } from '../utils/passwordUtils';

const showAlert = (title, message) => {
  if (Platform.OS === 'web') {
    window.alert(`${title}\n\n${message}`);
  } else {
    Alert.alert(title, message);
  }
};

const ProfileScreen = ({ navigation, userData, onDeactivateAccount }) => {
  const [userPosts, setUserPosts] = useState([]);
  const [loadingPosts, setLoadingPosts] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [stats, setStats] = useState({ totalPosts: 0, totalUpvotes: 0, totalComments: 0 });

  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editFirstName, setEditFirstName] = useState(userData.firstName || '');
  const [editLastName, setEditLastName] = useState(userData.lastName || '');
  const [saving, setSaving] = useState(false);
  const [deactivating, setDeactivating] = useState(false);
  const [reauthModalVisible, setReauthModalVisible] = useState(false);
  const [reauthPassword, setReauthPassword] = useState('');
  const [reauthLoading, setReauthLoading] = useState(false);

  const [liveUserData, setLiveUserData] = useState(userData);

  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!userData?.id) return;
    const notifRef = collection(db, 'users', userData.id, 'notifications');
    const unsubscribe = onSnapshot(notifRef, (snap) => {
      const unread = snap.docs.filter((d) => !d.data().read).length;
      setUnreadCount(unread);
    });
    return () => unsubscribe();
  }, [userData]);

  const getRoleText = (role) => {
    switch (role) {
      case 1: return 'Administrator';
      case 2: return 'Educator / Professor';
      case 3: return 'Student';
      default: return 'User';
    }
  };

  const getRoleBadgeColor = (role) => {
    switch (role) {
      case 1: return '#ffd700';
      case 2: return '#4CAF50';
      case 3: return '#1a73e8';
      default: return '#999';
    }
  };

  const formatDateShort = (ts) => {
    if (!ts) return '';
    const d = ts.toDate ? ts.toDate() : new Date(ts);
    const now = new Date();
    const diffDays = Math.floor((now - d) / 86400000);
    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays}d ago`;
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  const loadUserPosts = useCallback(async () => {
    try {
      const q = query(
        collection(db, 'posts'),
        where('authorId', '==', liveUserData.id),
        orderBy('createdAt', 'desc')
      );
      const snap = await getDocs(q);
      const posts = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      setUserPosts(posts);
      const totalUpvotes = posts.reduce((s, p) => s + (p.upvoteCount || 0), 0);
      const totalComments = posts.reduce((s, p) => s + (p.commentCount || 0), 0);
      setStats({ totalPosts: posts.length, totalUpvotes, totalComments });
    } catch (err) {
      console.error('Error loading user posts:', err);
    } finally {
      setLoadingPosts(false);
      setRefreshing(false);
    }
  }, [liveUserData.id]);

  useEffect(() => { loadUserPosts(); }, [loadUserPosts]);

  const onRefresh = () => { setRefreshing(true); loadUserPosts(); };

  const handleSaveName = async () => {
    const fn = editFirstName.trim();
    const ln = editLastName.trim();
    if (!fn || !ln) {
      showAlert('Validation', 'First and last name cannot be empty.');
      return;
    }
    setSaving(true);
    try {
      const userRef = doc(db, 'users', liveUserData.id);
      const updatedData = { ...liveUserData, firstName: fn, lastName: ln };
      await updateDoc(userRef, { firstName: fn, lastName: ln });
      setLiveUserData(updatedData);
      await AsyncStorage.setItem('userData', JSON.stringify(updatedData));
      setEditModalVisible(false); // Close modal on success
      showAlert('Success', 'Display name updated successfully.');
    } catch (err) {
      console.error('Error updating name:', err);
      showAlert('Error', 'Failed to update display name. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const netVotes = (p) => (p.upvoteCount || 0) - (p.downvoteCount || 0);

  const handleReauthenticate = async () => {
    if (!reauthPassword.trim()) {
      showAlert('Validation', 'Please enter your password.');
      return;
    }

    setReauthLoading(true);
    try {
      // Verify password against stored hash in Firestore
      const userDoc = await getDoc(doc(db, 'users', liveUserData.id));
      if (!userDoc.exists()) {
        throw new Error('User not found.');
      }
      
      const storedHash = userDoc.data().password;
      const isPasswordValid = await comparePassword(reauthPassword, storedHash);
      
      if (!isPasswordValid) {
        showAlert('Invalid Password', 'The password you entered is incorrect. Please try again.');
        setReauthLoading(false);
        return;
      }

      // Password is valid, proceed with account deactivation
      setReauthModalVisible(false);
      setReauthPassword('');
      
      setDeactivating(true);
      try {
        // Delete the user document from Firestore
        await deleteDoc(doc(db, 'users', liveUserData.id));
        
        // Clear local storage
        await AsyncStorage.removeItem('userData');
        
        // Call the parent handler to reset app state
        await onDeactivateAccount();
        
        showAlert('Account Deactivated', 'Your account and all your data have been permanently deleted.');
      } finally {
        setDeactivating(false);
      }
    } catch (error) {
      console.error('Deactivation error:', error);
      showAlert('Error', error.message || 'An error occurred. Please try again.');
    } finally {
      setReauthLoading(false);
    }
  };

  const confirmDeactivateAccount = () => {
    if (deactivating || !onDeactivateAccount) return;

    const message = 'This will permanently deactivate your account and delete your user data. This action cannot be undone.';
    if (Platform.OS === 'web') {
      if (window.confirm(message)) {
        setReauthModalVisible(true);
      }
      return;
    }

    Alert.alert('Deactivate Account', message, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Deactivate', style: 'destructive', onPress: () => setReauthModalVisible(true) },
    ]);
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.openDrawer()} style={styles.menuButton}>
          <Text style={styles.menuIcon}>☰</Text>
        </TouchableOpacity>
        <Text style={styles.logo}>Profile</Text>
        <TouchableOpacity
          style={styles.notifButton}
          onPress={() => navigation.navigate('Notifications')}
        >
          <Ionicons name="notifications-outline" size={24} color="#333" />
          {unreadCount > 0 && (
            <View style={styles.notifBadge}>
              <Text style={styles.notifBadgeText}>
                {unreadCount > 99 ? '99+' : unreadCount}
              </Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.content}
        contentContainerStyle={styles.contentContainer}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#1a73e8']} />}
      >
        <View style={styles.profileHeader}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {liveUserData.firstName?.[0]?.toUpperCase()}
              {liveUserData.lastName?.[0]?.toUpperCase()}
            </Text>
          </View>
          <Text style={styles.userName}>{liveUserData.firstName} {liveUserData.lastName}</Text>
          <Text style={styles.userEmail}>{liveUserData.email}</Text>
          <View style={[styles.roleBadge, { backgroundColor: getRoleBadgeColor(liveUserData.role) }]}>
            <Text style={styles.roleBadgeText}>{getRoleText(liveUserData.role)}</Text>
          </View>
          {liveUserData.role !== 1 && (
            <TouchableOpacity
              style={styles.editNameButton}
              onPress={() => {
                setEditFirstName(liveUserData.firstName || '');
                setEditLastName(liveUserData.lastName || '');
                setEditModalVisible(true);
              }}
            >
              <Ionicons name="pencil-outline" size={14} color="#1a73e8" />
              <Text style={styles.editNameText}>Edit Display Name</Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.statsSection}>
          <View style={styles.statBox}>
            <Text style={styles.statValue}>{stats.totalPosts}</Text>
            <Text style={styles.statLabel}>Posts</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statBox}>
            <Text style={styles.statValue}>{stats.totalUpvotes}</Text>
            <Text style={styles.statLabel}>Upvotes</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statBox}>
            <Text style={styles.statValue}>{stats.totalComments}</Text>
            <Text style={styles.statLabel}>Comments</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Account Information</Text>
          <View style={styles.infoCard}>
            <InfoRow label="Email" value={liveUserData.email} />
            <InfoRow label="Program" value={liveUserData.program || '—'} />
            <InfoRow label="Role" value={getRoleText(liveUserData.role)} />
            <InfoRow
              label="Status"
              value={liveUserData.status === 'verified' ? '✓ Verified' : liveUserData.status}
              valueStyle={liveUserData.status === 'verified' ? styles.verifiedText : styles.unverifiedText}
              last
            />
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>My Posts ({stats.totalPosts})</Text>
          {loadingPosts ? (
            <ActivityIndicator color="#1a73e8" style={{ marginVertical: 20 }} />
          ) : userPosts.length === 0 ? (
            <View style={styles.emptyPosts}>
              <Ionicons name="create-outline" size={40} color="#ccc" />
              <Text style={styles.emptyPostsText}>You haven't posted anything yet.</Text>
            </View>
          ) : (
            userPosts.map((post) => (
              <TouchableOpacity
                key={post.id}
                style={styles.postCard}
                onPress={() => navigation.navigate('PostDetails', { postId: post.id })}
              >
                <View style={styles.postCardHeader}>
                  <Text style={styles.postTitle} numberOfLines={2}>
                    {post.isAnonymous ? '[Anonymous] ' : ''}{post.title}
                  </Text>
                  {post.isHidden && (
                    <View style={styles.hiddenBadge}>
                      <Text style={styles.hiddenBadgeText}>Hidden</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.postContent} numberOfLines={2}>{post.content}</Text>
                {post.tags?.length > 0 && (
                  <View style={styles.tagsRow}>
                    {post.tags.map((tag, i) => (
                      <View key={i} style={styles.tag}>
                        <Text style={styles.tagText}>#{tag}</Text>
                      </View>
                    ))}
                  </View>
                )}
                <View style={styles.postMeta}>
                  <Text style={styles.postMetaText}>
                    <Ionicons name="arrow-up-outline" size={12} /> {netVotes(post) >= 0 ? '+' : ''}{netVotes(post)}
                    {'  '}
                    <Ionicons name="chatbubble-outline" size={12} /> {post.commentCount || 0}
                  </Text>
                  <Text style={styles.postMetaText}>{formatDateShort(post.createdAt)}</Text>
                </View>
              </TouchableOpacity>
            ))
          )}
        </View>

        <View style={styles.section}>
          <TouchableOpacity
            style={[styles.deactivateBtn, deactivating && styles.deactivateBtnDisabled]}
            onPress={confirmDeactivateAccount}
            disabled={deactivating}
          >
            {deactivating ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <>
                <Ionicons name="warning-outline" size={16} color="#fff" />
                <Text style={styles.deactivateBtnText}>Deactivate Account</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        <View style={{ height: 80 }} />
      </ScrollView>

      <Modal
        visible={reauthModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => !reauthLoading && setReauthModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Confirm Your Password</Text>
              <TouchableOpacity onPress={() => !reauthLoading && setReauthModalVisible(false)} disabled={reauthLoading}>
                <Text style={[styles.modalClose, reauthLoading && { opacity: 0.5 }]}>✕</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.modalNote}>
              For security, please enter your password to deactivate your account.
            </Text>
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Password</Text>
              <TextInput
                style={styles.input}
                value={reauthPassword}
                onChangeText={setReauthPassword}
                secureTextEntry
                placeholder="Enter your password"
                editable={!reauthLoading}
              />
            </View>
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setReauthModalVisible(false)}
                disabled={reauthLoading}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.deactivateConfirmBtn, reauthLoading && styles.deactivateConfirmBtnDisabled]}
                onPress={handleReauthenticate}
                disabled={reauthLoading}
              >
                {reauthLoading ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={styles.deactivateConfirmBtnText}>Deactivate</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={editModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setEditModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Edit Display Name</Text>
              <TouchableOpacity onPress={() => setEditModalVisible(false)}>
                <Text style={styles.modalClose}>✕</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.modalNote}>
              Your display name is shown on posts and comments. Note: this does not change your login email.
            </Text>
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>First Name</Text>
              <TextInput
                style={styles.input}
                value={editFirstName}
                onChangeText={setEditFirstName}
                maxLength={50}
                autoCapitalize="words"
              />
            </View>
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Last Name</Text>
              <TextInput
                style={styles.input}
                value={editLastName}
                onChangeText={setEditLastName}
                maxLength={50}
                autoCapitalize="words"
              />
            </View>
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setEditModalVisible(false)} disabled={saving}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.saveBtn, saving && styles.saveBtnDisabled]}
                onPress={handleSaveName}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={styles.saveBtnText}>Save</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const InfoRow = ({ label, value, valueStyle, last }) => (
  <View style={[styles.infoRow, last && { borderBottomWidth: 0 }]}>
    <Text style={styles.infoLabel}>{label}</Text>
    <Text style={[styles.infoValue, valueStyle]} numberOfLines={2}>{value}</Text>
  </View>
);

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: '#f5f5f5' 
  },
  header: {
    backgroundColor: '#fff', 
    borderBottomWidth: 1, 
    borderBottomColor: '#e0e0e0',
    paddingTop: 40, 
    flexDirection: 'row', 
    justifyContent: 'space-between',
    alignItems: 'center', 
    paddingHorizontal: 15, 
    paddingBottom: 12,
  },
  menuButton: { 
    padding: 5 
  },
  menuIcon: { 
    fontSize: 24, 
    color: '#333' 
  },
  logo: { 
    fontSize: 20, 
    fontWeight: 'bold', 
    color: '#000' 
  },
  notifButton: { 
    padding: 5, 
    position: 'relative' 
  },
  notifBadge: {
    position: 'absolute', 
    top: 0, 
    right: 0,
    backgroundColor: '#f44336', 
    borderRadius: 9, 
    minWidth: 18, 
    height: 18,
    justifyContent: 'center', 
    alignItems: 'center', 
    paddingHorizontal: 3,
  },
  notifBadgeText: { 
    color: '#fff', 
    fontSize: 10, 
    fontWeight: 'bold' 
  },
  content: { 
    flex: 1 
  },
  contentContainer: {
    paddingBottom: 100
  },
  profileHeader: {
    alignItems: 'center', 
    paddingVertical: 30, 
    paddingHorizontal: 20,
    backgroundColor: '#fff', 
    borderBottomWidth: 1, 
    borderBottomColor: '#e0e0e0',
  },
  avatar: { 
    width: 100, 
    height: 100, 
    borderRadius: 50, 
    backgroundColor: '#1a73e8', 
    justifyContent: 'center', 
    alignItems: 'center', 
    marginBottom: 15 
  },
  avatarText: { 
    color: '#fff', 
    fontSize: 40, 
    fontWeight: 'bold' 
  },
  userName: { 
    fontSize: 24, 
    fontWeight: 'bold', 
    color: '#000', 
    marginBottom: 4 
  },
  userEmail: { 
    fontSize: 14, 
    color: '#666', 
    marginBottom: 12 
  },
  roleBadge: { 
    paddingHorizontal: 14, 
    paddingVertical: 4, 
    borderRadius: 12, 
    marginBottom: 12 
  },
  roleBadgeText: { 
    fontSize: 12, 
    fontWeight: 'bold', 
    color: '#000' 
  },
  editNameButton: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    gap: 6, 
    paddingVertical: 6, 
    paddingHorizontal: 14, 
    borderWidth: 1, 
    borderColor: '#1a73e8' 
  },
  editNameText: { 
    fontSize: 13, 
    color: '#1a73e8' 
  },
  statsSection: { 
    flexDirection: 'row', 
    backgroundColor: '#fff', 
    borderBottomWidth: 1, 
    borderBottomColor: '#e0e0e0', 
    paddingVertical: 16 
  },
  statBox: { 
    flex: 1, 
    alignItems: 'center' 
  },
  statValue: { 
    fontSize: 24, 
    fontWeight: 'bold', 
    color: '#000' 
  },
  statLabel: { 
    fontSize: 12, 
    color: '#666', 
    marginTop: 4 
  },
  statDivider: { 
    width: 1, 
    backgroundColor: '#e0e0e0' 
  },
  section: { 
    padding: 15 
  },
  sectionTitle: { 
    fontSize: 18, 
    fontWeight: 'bold', 
    marginBottom: 12, 
    color: '#000' 
  },
  infoCard: { 
    backgroundColor: '#fff', 
    borderWidth: 1, 
    borderColor: '#000', 
    paddingHorizontal: 15 
  },
  infoRow: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center', 
    paddingVertical: 12, 
    borderBottomWidth: 1, 
    borderBottomColor: '#e0e0e0' 
  },
  infoLabel: { 
    fontSize: 14, 
    color: '#666', 
    fontWeight: '500' 
  },
  infoValue: { 
    fontSize: 14, 
    color: '#000', 
    flex: 1, 
    textAlign: 'right' 
  },
  verifiedText: { 
    color: '#4CAF50', 
    fontWeight: 'bold' 
  },
  unverifiedText: { 
    color: '#ff9800' 
  },
  emptyPosts: { 
    alignItems: 'center', 
    padding: 30 
  },
  emptyPostsText: { 
    color: '#666', 
    marginTop: 10, 
    fontSize: 14 
  },
  postCard: { 
    backgroundColor: '#fff', 
    borderWidth: 1, 
    borderColor: '#000', 
    padding: 14, 
    marginBottom: 10 
  },
  postCardHeader: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'flex-start', 
    marginBottom: 6 
  },
  postTitle: { 
    fontSize: 15, 
    fontWeight: 'bold', 
    color: '#000', 
    flex: 1, 
    marginRight: 8 
  },
  hiddenBadge: { 
    backgroundColor: '#f44336', 
    paddingHorizontal: 8, 
    paddingVertical: 2 
  },
  hiddenBadgeText: { 
    color: '#fff', 
    fontSize: 10, 
    fontWeight: 'bold' 
  },
  postContent: { 
    fontSize: 13, 
    color: '#555', 
    lineHeight: 18, 
    marginBottom: 8 
  },
  tagsRow: { 
    flexDirection: 'row', 
    flexWrap: 'wrap', 
    marginBottom: 8 
  },
  tag: { 
    backgroundColor: '#e3f2fd', 
    paddingHorizontal: 8, 
    paddingVertical: 3, 
    marginRight: 5, 
    marginBottom: 3 
  },
  tagText: { 
    fontSize: 11, 
    color: '#1a73e8' 
  },
  postMeta: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    borderTopWidth: 1, 
    borderTopColor: '#e0e0e0', 
    paddingTop: 8 
  },
  postMetaText: { 
    fontSize: 12, 
    color: '#666' 
  },
  modalOverlay: { 
    flex: 1, 
    backgroundColor: 'rgba(0,0,0,0.5)', 
    justifyContent: 'center', 
    padding: 20 
  },
  modalContainer: { 
    backgroundColor: '#fff', 
    borderWidth: 1, 
    borderColor: '#000', 
    padding: 20 
  },
  modalHeader: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center', 
    marginBottom: 12 
  },
  modalTitle: { 
    fontSize: 18, 
    fontWeight: 'bold', 
    color: '#000' 
  },
  modalClose: { 
    fontSize: 22, 
    color: '#666' 
  },
  modalNote: { 
    fontSize: 13, 
    color: '#666', 
    marginBottom: 16, 
    lineHeight: 18 
  },
  inputGroup: { 
    marginBottom: 14 
  },
  inputLabel: { 
    fontSize: 14, 
    fontWeight: 'bold', 
    color: '#000', 
    marginBottom: 6 
  },
  input: { 
    borderWidth: 1, 
    borderColor: '#000', 
    padding: 10, 
    fontSize: 14 
  },
  modalActions: { 
    flexDirection: 'row', 
    gap: 10, 
    marginTop: 6 
  },
  cancelBtn: { 
    flex: 1, 
    padding: 14, 
    borderWidth: 1, 
    borderColor: '#000', 
    alignItems: 'center' 
  },
  cancelBtnText: { 
    fontSize: 15, 
    fontWeight: 'bold', 
    color: '#000' 
  },
  saveBtn: { 
    flex: 1, 
    padding: 14, 
    backgroundColor: '#1a73e8', 
    alignItems: 'center' 
  },
  saveBtnDisabled: { 
    backgroundColor: '#999' 
  },
  saveBtnText: { 
    fontSize: 15, 
    fontWeight: 'bold', 
    color: '#fff' 
  },
  deactivateBtn: {
    backgroundColor: '#c62828',
    paddingVertical: 14,
    borderRadius: 8,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  deactivateBtnDisabled: {
    backgroundColor: '#999',
  },
  deactivateBtnText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: 'bold',
  },
  deactivateConfirmBtn: {
    flex: 1,
    padding: 14,
    backgroundColor: '#c62828',
    alignItems: 'center',
  },
  deactivateConfirmBtnDisabled: {
    backgroundColor: '#999',
  },
  deactivateConfirmBtnText: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#fff',
  },
});

export default ProfileScreen;
