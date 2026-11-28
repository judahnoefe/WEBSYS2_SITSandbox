import React, { useState, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView,
  ActivityIndicator, Alert, Modal, TextInput, Platform,
} from 'react-native';
import { doc, getDoc, updateDoc, collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../config/firebase';
import {
  createAdminUserBannedNotification,
  createAdminUserUnbannedNotification,
  createAdminUserSuspendedNotification,
} from '../utils/notificationUtils';
import { logAdminAction, LOG_ACTIONS } from '../utils/adminActionLogger';

const SUSPEND_OPTIONS = [
  { label: '1 day', days: 1 },
  { label: '3 days', days: 3 },
  { label: '7 days', days: 7 },
  { label: '14 days', days: 14 },
  { label: '30 days', days: 30 },
];

const showAlert = (title, message, buttons) => {
  if (Platform.OS === 'web') {
    if (buttons && buttons.length > 1) {
      const confirmed = window.confirm(`${title}\n\n${message}`);
      if (confirmed) {
        const confirmBtn = buttons.find((b) => b.style !== 'cancel');
        if (confirmBtn?.onPress) confirmBtn.onPress();
      }
    } else {
      window.alert(`${title}\n\n${message}`);
      if (buttons?.[0]?.onPress) buttons[0].onPress();
    }
  } else {
    Alert.alert(title, message, buttons);
  }
};

const AdminViewUserDetails = ({ navigation, route, userData: adminData }) => {
  const { userId, source } = route.params; // Fix #14: read source
  const [user, setUser] = useState(null);
  const [userPosts, setUserPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [suspendModalVisible, setSuspendModalVisible] = useState(false);
  const [selectedDays, setSelectedDays] = useState(7);
  const [banReasonModalVisible, setBanReasonModalVisible] = useState(false);
  const [banReason, setBanReason] = useState('');

  useEffect(() => { loadUserDetails(); loadUserPosts(); }, [userId]);

  const loadUserDetails = async () => {
    setLoading(true);
    try {
      const userDoc = await getDoc(doc(db, 'users', userId));
      if (userDoc.exists()) {
        setUser({ id: userDoc.id, ...userDoc.data() });
      } else {
        showAlert('Error', 'User not found');
        handleBack();
      }
    } catch (err) {
      console.error('Error loading user details:', err);
      showAlert('Error', 'Failed to load user details');
    } finally {
      setLoading(false);
    }
  };

  const loadUserPosts = async () => {
    try {
      const q = query(collection(db, 'posts'), where('authorId', '==', userId));
      const snap = await getDocs(q);
      setUserPosts(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    } catch (err) {
      console.error('Error loading user posts:', err);
    }
  };

  const adminMeta = () => ({
    adminId: adminData?.id || '',
    adminName: adminData ? `${adminData.firstName} ${adminData.lastName}` : 'Admin',
  });

  const handleBack = () => {
    if (source === 'AdminManageUsers') {
      navigation.navigate('AdminManageUsers');
    } else if (source === 'AdminManageReports') {
      navigation.navigate('AdminManageReports');
    } else if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate('Main', { screen: 'DashboardTab' });
    }
  };

  const handleVerifyUser = () => {
    showAlert('Verify User', 'Are you sure you want to verify this user?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Verify',
        onPress: async () => {
          try {
            await updateDoc(doc(db, 'users', userId), { status: 'verified', verifiedAt: new Date() });
            const { adminId, adminName } = adminMeta();
            await logAdminAction({ adminId, adminName, action: LOG_ACTIONS.VERIFY_USER, targetType: 'user', targetId: userId, targetMeta: { userEmail: user?.email } });
            showAlert('Success', 'User verified successfully');
            loadUserDetails();
          } catch (err) {
            console.error(err);
            showAlert('Error', 'Failed to verify user');
          }
        },
      },
    ]);
  };

  const handleSuspendUser = async () => {
    try {
      const suspendedUntil = new Date();
      suspendedUntil.setDate(suspendedUntil.getDate() + selectedDays);
      await updateDoc(doc(db, 'users', userId), { status: 'suspended', suspendedAt: new Date(), suspendedUntil });
      const { adminId, adminName } = adminMeta();
      await createAdminUserSuspendedNotification(userId, suspendedUntil, adminId);
      await logAdminAction({ adminId, adminName, action: LOG_ACTIONS.SUSPEND_USER, targetType: 'user', targetId: userId, targetMeta: { userEmail: user?.email, suspendedUntil: suspendedUntil.toISOString(), days: selectedDays } });
      setSuspendModalVisible(false);
      showAlert('Success', `User suspended for ${selectedDays} day${selectedDays === 1 ? '' : 's'}.`);
      loadUserDetails();
    } catch (err) {
      console.error(err);
      showAlert('Error', 'Failed to suspend user');
    }
  };

  const handleBanUser = async () => {
    if (!banReason.trim()) { showAlert('Reason Required', 'Please provide a reason for the ban.'); return; }
    try {
      await updateDoc(doc(db, 'users', userId), { status: 'banned', bannedAt: new Date(), banReason: banReason.trim() });
      const { adminId, adminName } = adminMeta();
      await createAdminUserBannedNotification(userId, adminId);
      await logAdminAction({ adminId, adminName, action: LOG_ACTIONS.BAN_USER, targetType: 'user', targetId: userId, targetMeta: { userEmail: user?.email, reason: banReason.trim() }, reason: banReason.trim() });
      setBanReasonModalVisible(false);
      setBanReason('');
      showAlert('User Banned', 'The user has been permanently banned and notified.');
      loadUserDetails();
    } catch (err) {
      console.error(err);
      showAlert('Error', 'Failed to ban user');
    }
  };

  const handleUnbanUser = () => {
    showAlert('Unban User', 'Are you sure you want to unban this user?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Unban',
        onPress: async () => {
          try {
            await updateDoc(doc(db, 'users', userId), { status: 'verified', bannedAt: null, banReason: null });
            const { adminId, adminName } = adminMeta();
            await createAdminUserUnbannedNotification(userId, adminId);
            await logAdminAction({ adminId, adminName, action: LOG_ACTIONS.UNBAN_USER, targetType: 'user', targetId: userId, targetMeta: { userEmail: user?.email } });
            showAlert('Success', 'User unbanned successfully');
            loadUserDetails();
          } catch (err) {
            console.error(err);
            showAlert('Error', 'Failed to unban user');
          }
        },
      },
    ]);
  };

  const handleUnsuspendUser = () => {
    showAlert('Lift Suspension', 'Remove the suspension from this user?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Lift Suspension',
        onPress: async () => {
          try {
            await updateDoc(doc(db, 'users', userId), { status: 'verified', suspendedAt: null, suspendedUntil: null });
            const { adminId, adminName } = adminMeta();
            await logAdminAction({ adminId, adminName, action: LOG_ACTIONS.UNSUSPEND_USER, targetType: 'user', targetId: userId, targetMeta: { userEmail: user?.email } });
            showAlert('Success', 'Suspension lifted.');
            loadUserDetails();
          } catch (err) {
            console.error(err);
            showAlert('Error', 'Failed to lift suspension');
          }
        },
      },
    ]);
  };

  const getRoleLabel = (role) => { switch (role) { case 1: return 'Admin'; case 2: return 'Faculty'; case 3: return 'Student'; default: return 'Unknown'; } };
  const getStatusLabel = (s) => { switch (s) { case 'unverified': return 'Unverified'; case 'verified': return 'Verified'; case 'banned': return 'Banned'; case 'suspended': return 'Suspended'; default: return 'Unknown'; } };
  const getStatusColor = (s) => { switch (s) { case 'verified': return '#4CAF50'; case 'banned': return '#f44336'; case 'suspended': return '#ff9800'; default: return '#9e9e9e'; } };
  const formatDate = (ts) => { if (!ts) return 'N/A'; const d = ts.toDate ? ts.toDate() : new Date(ts); return d.toLocaleDateString() + ' ' + d.toLocaleTimeString(); };

  if (loading || !user) {
    return <View style={[styles.container, styles.centered]}><ActivityIndicator size="large" color="#1a73e8" /></View>;
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={handleBack} style={styles.backButton}>
          <Text style={styles.backIcon}>←</Text>
        </TouchableOpacity>
        <Text style={styles.logo}>User Details</Text>
        <View style={styles.placeholder} />
      </View>

      <ScrollView style={styles.content}>
        <View style={styles.profileSection}>
          <View style={styles.avatar}><Text style={styles.avatarText}>{user.firstName?.[0]}{user.lastName?.[0]}</Text></View>
          <Text style={styles.userName}>{user.firstName} {user.lastName}</Text>
          <Text style={styles.userEmail}>{user.email}</Text>
          <View style={[styles.statusBadge, { backgroundColor: getStatusColor(user.status) }]}>
            <Text style={styles.statusBadgeText}>{getStatusLabel(user.status)}</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Account Information</Text>
          <View style={styles.infoCard}>
            {[
              ['User ID', user.id], ['Email', user.email], ['Program', user.program || '—'],
              ['Role', getRoleLabel(user.role)], ['Status', getStatusLabel(user.status)],
              ['Joined', formatDate(user.createdAt)],
              ...(user.verifiedAt ? [['Verified At', formatDate(user.verifiedAt)]] : []),
              ...(user.bannedAt ? [['Banned At', formatDate(user.bannedAt)]] : []),
              ...(user.banReason ? [['Ban Reason', user.banReason]] : []),
              ...(user.suspendedUntil ? [['Suspended Until', formatDate(user.suspendedUntil)]] : []),
            ].map(([label, value], i, arr) => (
              <View key={label} style={[styles.infoRow, i === arr.length - 1 && { borderBottomWidth: 0 }]}>
                <Text style={styles.infoLabel}>{label}</Text>
                <Text style={styles.infoValue} numberOfLines={2}>{value}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Activity</Text>
          <View style={styles.statsCard}>
            <View style={styles.statItem}><Text style={styles.statValue}>{userPosts.length}</Text><Text style={styles.statLabel}>Posts</Text></View>
            <View style={styles.statItem}><Text style={styles.statValue}>{userPosts.reduce((s, p) => s + (p.upvoteCount || 0), 0)}</Text><Text style={styles.statLabel}>Upvotes</Text></View>
            <View style={styles.statItem}><Text style={styles.statValue}>{userPosts.reduce((s, p) => s + (p.commentCount || 0), 0)}</Text><Text style={styles.statLabel}>Comments</Text></View>
          </View>
        </View>

        {user.id !== adminData?.id && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Admin Actions</Text>
            <View style={styles.actionsContainer}>
              {user.status == 'unverified' && <TouchableOpacity style={[styles.actionButton, styles.verifyButton]} onPress={handleVerifyUser}><Text style={styles.actionButtonText}>Verify User</Text></TouchableOpacity>}
              {user.status === 'banned' && <TouchableOpacity style={[styles.actionButton, styles.unbanButton]} onPress={handleUnbanUser}><Text style={styles.actionButtonText}>Unban User</Text></TouchableOpacity>}
              {user.status === 'suspended' && <TouchableOpacity style={[styles.actionButton, styles.unbanButton]} onPress={handleUnsuspendUser}><Text style={styles.actionButtonText}>Lift Suspension</Text></TouchableOpacity>}
              {user.status !== 'banned' && (
                <>
                  <TouchableOpacity style={[styles.actionButton, styles.suspendButton]} onPress={() => setSuspendModalVisible(true)}><Text style={styles.actionButtonText}>Suspend User</Text></TouchableOpacity>
                  <TouchableOpacity style={[styles.actionButton, styles.banButton]} onPress={() => setBanReasonModalVisible(true)}><Text style={styles.actionButtonText}>Ban User</Text></TouchableOpacity>
                </>
              )}
            </View>
          </View>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>

      <Modal visible={suspendModalVisible} transparent animationType="fade" onRequestClose={() => setSuspendModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <Text style={styles.modalTitle}>Suspend User</Text>
            <Text style={styles.modalSubtitle}>Choose suspension duration for {user.firstName} {user.lastName}.</Text>
            {SUSPEND_OPTIONS.map((opt) => (
              <TouchableOpacity key={opt.days} style={[styles.durationOption, selectedDays === opt.days && styles.durationOptionActive]} onPress={() => setSelectedDays(opt.days)}>
                <Text style={[styles.durationText, selectedDays === opt.days && styles.durationTextActive]}>{opt.label}</Text>
              </TouchableOpacity>
            ))}
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.modalCancelBtn} onPress={() => setSuspendModalVisible(false)}><Text style={styles.modalCancelText}>Cancel</Text></TouchableOpacity>
              <TouchableOpacity style={[styles.modalConfirmBtn, { backgroundColor: '#ff9800' }]} onPress={handleSuspendUser}><Text style={styles.modalConfirmText}>Suspend</Text></TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={banReasonModalVisible} transparent animationType="fade" onRequestClose={() => setBanReasonModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <Text style={styles.modalTitle}>Ban User</Text>
            <Text style={styles.modalSubtitle}>This will permanently ban {user.firstName} {user.lastName}. Provide a reason:</Text>
            <TextInput style={styles.reasonInput} placeholder="Reason for ban (required)..." value={banReason} onChangeText={setBanReason} multiline maxLength={300} />
            <Text style={styles.charCount}>{banReason.length}/300</Text>
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.modalCancelBtn} onPress={() => { setBanReasonModalVisible(false); setBanReason(''); }}><Text style={styles.modalCancelText}>Cancel</Text></TouchableOpacity>
              <TouchableOpacity style={[styles.modalConfirmBtn, { backgroundColor: '#f44336' }]} onPress={handleBanUser}><Text style={styles.modalConfirmText}>Ban User</Text></TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: '#f5f5f5' 
  },
  centered: { 
    justifyContent: 'center', 
    alignItems: 'center' 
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
    paddingBottom: 12 
  },
  backButton: { 
    padding: 5 
  },
  backIcon: { 
    fontSize: 24, 
    color: '#333' 
  },
  logo: { 
    fontSize: 20, 
    fontWeight: 'bold', 
    color: '#000' 
  },
  placeholder: { 
    width: 34 
  },
  content: { 
    flex: 1 
  },
  profileSection: { 
    backgroundColor: '#fff', 
    padding: 20, 
    alignItems: 'center', 
    borderBottomWidth: 1, 
    borderBottomColor: '#e0e0e0' 
  },
  avatar: { 
    width: 80, 
    height: 80, 
    borderRadius: 40, 
    backgroundColor: '#1a73e8', 
    justifyContent: 'center', 
    alignItems: 'center', 
    marginBottom: 15 
  },
  avatarText: { 
    fontSize: 32, 
    fontWeight: 'bold', 
    color: '#fff' 
  },
  userName: { 
    fontSize: 22, 
    fontWeight: 'bold', 
    color: '#000', 
    marginBottom: 5 
  },
  userEmail: { 
    fontSize: 14, 
    color: '#666', 
    marginBottom: 10 
  },
  statusBadge: { 
    paddingHorizontal: 15, 
    paddingVertical: 5, 
    borderRadius: 15 
  },
  statusBadgeText: { 
    color: '#fff', 
    fontSize: 12, 
    fontWeight: 'bold' 
  },
  section: { 
    padding: 15 
  },
  sectionTitle: { 
    fontSize: 18, 
    fontWeight: 'bold', 
    marginBottom: 15, 
    color: '#000' 
  },
  infoCard: { 
    backgroundColor: '#fff', 
    paddingHorizontal: 15, 
    borderWidth: 1, 
    borderColor: '#e0e0e0' 
  },
  infoRow: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center', 
    paddingVertical: 10, 
    borderBottomWidth: 1, 
    borderBottomColor: '#f0f0f0' 
  },
  infoLabel: { 
    fontSize: 14, 
    color: '#666', 
    fontWeight: '500', 
    flex: 1 
  },
  infoValue: { 
    fontSize: 14, 
    color: '#000', 
    flex: 1, 
    textAlign: 'right' 
  },
  statsCard: { 
    backgroundColor: '#fff', 
    padding: 15, 
    borderWidth: 1, 
    borderColor: '#e0e0e0', 
    flexDirection: 'row', 
    justifyContent: 'space-around' 
  },
  statItem: { 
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
    marginTop: 5 
  },
  actionsContainer: { 
    gap: 10 
  },
  actionButton: { 
    padding: 15, 
    alignItems: 'center', 
    borderWidth: 1 
  },
  verifyButton: { 
    backgroundColor: '#4CAF50', 
    borderColor: '#4CAF50' 
  },
  suspendButton: { 
    backgroundColor: '#ff9800', 
    borderColor: '#ff9800' 
  },
  banButton: { 
    backgroundColor: '#f44336', 
    borderColor: '#f44336' 
  },
  unbanButton: { 
    backgroundColor: '#4CAF50', 
    borderColor: '#4CAF50' 
  },
  actionButtonText: { 
    color: '#fff', 
    fontSize: 16, 
    fontWeight: 'bold' 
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
  modalTitle: { 
    fontSize: 18, 
    fontWeight: 'bold', 
    color: '#000', 
    marginBottom: 8 
  },
  modalSubtitle: { 
    fontSize: 14, 
    color: '#666', 
    marginBottom: 16, 
    lineHeight: 20 
  },
  durationOption: { 
    padding: 14, 
    borderWidth: 1, 
    borderColor: '#e0e0e0', 
    marginBottom: 8, 
    alignItems: 'center' 
  },
  durationOptionActive: { 
    backgroundColor: '#ff9800', 
    borderColor: '#ff9800' 
  },
  durationText: { 
    fontSize: 15, 
    color: '#333' 
  },
  durationTextActive: { 
    color: '#fff', 
    fontWeight: 'bold' 
  },
  reasonInput: { 
    borderWidth: 1, 
    borderColor: '#000', 
    padding: 10, 
    fontSize: 14, 
    minHeight: 80, 
    textAlignVertical: 'top', 
    marginBottom: 4 
  },
  charCount: { 
    fontSize: 11, 
    color: '#999', 
    textAlign: 'right', 
    marginBottom: 12 
  },
  modalActions: { 
    flexDirection: 'row', 
    gap: 10, 
    marginTop: 8 
  },
  modalCancelBtn: { 
    flex: 1, 
    padding: 14, 
    borderWidth: 1, 
    borderColor: '#000', 
    alignItems: 'center' 
  },
  modalCancelText: { 
    fontSize: 15, 
    fontWeight: 'bold', 
    color: '#000' 
  },
  modalConfirmBtn: { 
    flex: 1, 
    padding: 14, 
    alignItems: 'center' 
  },
  modalConfirmText: { 
    fontSize: 15, 
    fontWeight: 'bold', 
    color: '#fff' 
  },
});

export default AdminViewUserDetails;
