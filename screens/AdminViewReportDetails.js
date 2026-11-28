import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
  Platform,
  BackHandler,
} from 'react-native';
import { collection, query, where, getDocs, doc, updateDoc, getDoc } from 'firebase/firestore';
import { db } from '../config/firebase';
import { Ionicons } from '@expo/vector-icons';
import { logAdminAction, LOG_ACTIONS } from '../utils/adminActionLogger';

const showAlert = (title, message) => {
  if (Platform.OS === 'web') window.alert(`${title}\n\n${message}`);
  else Alert.alert(title, message);
};

const AdminViewReportDetails = ({ navigation, route, userData: adminData }) => {
  const { reportedItemId, reportedUserId, reportType, postId, source } = route.params;

  const [reports, setReports] = useState([]);
  const [reportedContent, setReportedContent] = useState(null);
  const [reportedUser, setReportedUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);

  useEffect(() => { loadData(); }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      await Promise.all([loadReports(), loadReportedContent(), loadReportedUser()]);
    } finally {
      setLoading(false);
    }
  };

  const loadReports = async () => {
    try {
      let q;
      if (reportType === 'user') {
        q = query(collection(db, 'reports'), where('reportType', '==', 'user'), where('reportedUserId', '==', reportedUserId));
      } else {
        q = query(collection(db, 'reports'), where('reportType', '==', reportType), where('reportedItemId', '==', reportedItemId));
      }
      const snap = await getDocs(q);
      const data = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      data.sort((a, b) => {
        const da = a.createdAt?.toDate?.() || new Date(a.createdAt);
        const db_ = b.createdAt?.toDate?.() || new Date(b.createdAt);
        return db_ - da;
      });
      setReports(data);
    } catch (err) { console.error('Error loading reports:', err); }
  };

  const loadReportedContent = async () => {
    try {
      if (reportType === 'post' && reportedItemId) {
        const snap = await getDoc(doc(db, 'posts', reportedItemId));
        if (snap.exists()) setReportedContent({ id: snap.id, ...snap.data() });
      } else if (reportType === 'comment' && postId && reportedItemId) {
        const snap = await getDoc(doc(db, 'posts', postId, 'comments', reportedItemId));
        if (snap.exists()) setReportedContent({ id: snap.id, ...snap.data() });
      }
    } catch (err) { console.error('Error loading reported content:', err); }
  };

  const loadReportedUser = async () => {
    if (!reportedUserId) return;
    try {
      const snap = await getDoc(doc(db, 'users', reportedUserId));
      if (snap.exists()) setReportedUser({ id: snap.id, ...snap.data() });
    } catch (err) { console.error('Error loading reported user:', err); }
  };

  const adminMeta = () => ({
    adminId: adminData?.id || '',
    adminName: adminData ? `${adminData.firstName} ${adminData.lastName}` : 'Admin',
  });

  const updateAllReports = async (status, action) => {
    setUpdating(true);
    try {
      const pendingReports = reports.filter((r) => r.status === 'pending');
      const { adminId, adminName } = adminMeta();
      for (const report of pendingReports) {
        await updateDoc(doc(db, 'reports', report.id), { status, reviewedAt: new Date(), reviewedBy: adminId });
      }
      await logAdminAction({ adminId, adminName, action, targetType: 'report', targetId: reportedItemId || reportedUserId || '', targetMeta: { reportType, reportCount: pendingReports.length } });
      showAlert('Updated', `${pendingReports.length} report(s) marked as ${status}.`);
      loadReports();
    } catch (err) {
      console.error('Error updating reports:', err);
      showAlert('Error', 'Failed to update reports.');
    } finally {
      setUpdating(false);
    }
  };

  const handleMarkUnderReview = () => updateAllReports('under-review', LOG_ACTIONS.REVIEW_REPORT);
  const handleResolve = () => updateAllReports('resolved', LOG_ACTIONS.RESOLVE_REPORT);
  const handleDismiss = () => updateAllReports('dismissed', LOG_ACTIONS.DISMISS_REPORT);

  const handleGoToPost = () => {
    const pid = reportType === 'post' ? reportedItemId : postId;
    if (pid) navigation.navigate('PostDetails', { postId: pid, source: 'AdminManageReports' });
  };

  const handleGoToUser = () => {
    if (reportedUserId) navigation.navigate('AdminViewUserDetails', { userId: reportedUserId, source: 'AdminManageReports' });
  };

  const handleBack = () => {
    if (source === 'AdminManageReports') {
      navigation.navigate('AdminManageReports');
    } else if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate('Main', { screen: 'DashboardTab' });
    }
  };

  useEffect(() => {
    const onBackPress = () => {
      handleBack();
      return true; // Prevents default behavior
    };
    BackHandler.addEventListener('hardwareBackPress', onBackPress);
    // return () => subscription.remove();
  }, []);

  const formatDate = (ts) => {
    if (!ts) return 'N/A';
    const d = ts.toDate ? ts.toDate() : new Date(ts);
    return d.toLocaleDateString() + ' ' + d.toLocaleTimeString();
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'pending': return '#ff9800';
      case 'under-review': return '#2196F3';
      case 'resolved': return '#4CAF50';
      case 'dismissed': return '#9e9e9e';
      default: return '#000';
    }
  };

  const pendingCount = reports.filter((r) => r.status === 'pending').length;

  if (loading) {
    return <View style={[styles.container, styles.centered]}><ActivityIndicator size="large" color="#1a73e8" /></View>;
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={handleBack} style={styles.backButton}>
          <Text style={styles.backIcon}>←</Text>
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.logo}>Report Details</Text>
          {pendingCount > 0 && <View style={styles.pendingBadge}><Text style={styles.pendingBadgeText}>{pendingCount} pending</Text></View>}
        </View>
        <View style={styles.placeholder} />
      </View>

      <ScrollView style={styles.content}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            Reported {reportType === 'user' ? 'User' : reportType === 'post' ? 'Post' : 'Comment'}
          </Text>

          {reportType === 'user' && reportedUser ? (
            <View style={styles.contentCard}>
              <Text style={styles.contentText}>{reportedUser.firstName} {reportedUser.lastName} ({reportedUser.email})</Text>
              <Text style={styles.metaText}>Status: {reportedUser.status}</Text>
              <TouchableOpacity style={styles.viewContentBtn} onPress={handleGoToUser}>
                <Text style={styles.viewContentBtnText}>View User Profile →</Text>
              </TouchableOpacity>
            </View>
          ) : reportedContent ? (
            <View style={styles.contentCard}>
              {reportedContent.title && <Text style={styles.contentTitle} numberOfLines={2}>{reportedContent.title}</Text>}
              <Text style={styles.contentText} numberOfLines={4}>{reportedContent.content}</Text>
              <Text style={styles.metaText}>
                By: {reportedContent.authorName || 'Anonymous'}{' '}
                {reportedContent.isHidden ? '(Currently hidden)' : '(Visible)'}
              </Text>
              <TouchableOpacity style={styles.viewContentBtn} onPress={handleGoToPost}>
                <Text style={styles.viewContentBtnText}>
                  {reportType === 'comment' ? 'View Post with Comment →' : 'View Post →'}
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.contentCard}>
              <Text style={styles.metaText}>Content not found or has been deleted.</Text>
            </View>
          )}
        </View>

        {reportedContent ? (
          <>
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Moderation Actions</Text>
              <View style={styles.actionsGrid}>
                <TouchableOpacity style={[styles.actionButton, styles.reviewButton, updating && styles.actionButtonDisabled]} onPress={handleMarkUnderReview} disabled={updating || pendingCount === 0}>
                  <Ionicons name="eye-outline" size={18} color="#fff" />
                  <Text style={styles.actionButtonText}>Under Review</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.actionButton, styles.resolveButton, updating && styles.actionButtonDisabled]} onPress={handleResolve} disabled={updating || pendingCount === 0}>
                  <Ionicons name="checkmark-circle-outline" size={18} color="#fff" />
                  <Text style={styles.actionButtonText}>Resolve All</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.actionButton, styles.dismissButton, updating && styles.actionButtonDisabled]} onPress={handleDismiss} disabled={updating || pendingCount === 0}>
                  <Ionicons name="close-circle-outline" size={18} color="#fff" />
                  <Text style={styles.actionButtonText}>Dismiss All</Text>
                </TouchableOpacity>
              </View>
              {pendingCount === 0 && <Text style={styles.noActionNote}>All reports for this item have been actioned.</Text>}

              <Text style={styles.subSectionTitle}>Take Action On Content</Text>
              <View style={styles.actionsGrid}>
                {(reportType === 'post' || reportType === 'comment') && (
                  <TouchableOpacity style={[styles.actionButton, styles.hideContentButton]} onPress={handleGoToPost}>
                    <Ionicons name="create-outline" size={18} color="#fff" />
                    <Text style={styles.actionButtonText}>Manage Post</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity style={[styles.actionButton, styles.viewUserButton]} onPress={handleGoToUser}>
                  <Ionicons name="person-outline" size={18} color="#fff" />
                  <Text style={styles.actionButtonText}>Manage User</Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>All Reports ({reports.length})</Text>
              {reports.map((report, i) => (
                <View key={report.id} style={[styles.reportItem, i === reports.length - 1 && { borderBottomWidth: 0 }]}>
                  <View style={styles.reportItemHeader}>
                    <View style={[styles.statusDot, { backgroundColor: getStatusColor(report.status) }]} />
                    <Text style={styles.reportItemReason}>{report.reason}</Text>
                    <View style={[styles.statusBadge, { backgroundColor: getStatusColor(report.status) }]}>
                      <Text style={styles.statusBadgeText}>{report.status}</Text>
                    </View>
                  </View>
                  {report.customReason ? <Text style={styles.reportItemDetail}>"{report.customReason}"</Text> : null}
                  <Text style={styles.reportItemMeta}>By: {report.reporterName || 'Unknown'} · {formatDate(report.createdAt)}</Text>
                  {report.reviewedAt && <Text style={styles.reportItemMeta}>Reviewed: {formatDate(report.reviewedAt)}</Text>}
                </View>
              ))}
            </View>

            <View style={{ height: 40 }} />
          </>
        ) : (<></>)}
      </ScrollView>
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
  headerCenter: {
    alignItems: 'center'
  },
  logo: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#000'
  },
  pendingBadge: {
    backgroundColor: '#ff9800',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    marginTop: 2
  },
  pendingBadgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold'
  },
  placeholder: {
    width: 34
  },
  content: {
    flex: 1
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
  subSectionTitle: {
    fontSize: 15,
    fontWeight: 'bold',
    marginTop: 16,
    marginBottom: 10,
    color: '#333'
  },
  contentCard: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e0e0e0',
    padding: 15
  },
  contentTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#000',
    marginBottom: 6
  },
  contentText: {
    fontSize: 14,
    color: '#333',
    lineHeight: 20,
    marginBottom: 8
  },
  metaText: {
    fontSize: 12,
    color: '#666',
    marginBottom: 8
  },
  viewContentBtn: {
    alignSelf: 'flex-start',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#1a73e8'
  },
  viewContentBtnText: {
    fontSize: 13,
    color: '#1a73e8',
    fontWeight: '600'
  },
  actionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1
  },
  actionButtonDisabled: {
    opacity: 0.5
  },
  actionButtonText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: 'bold'
  },
  reviewButton: {
    backgroundColor: '#2196F3',
    borderColor: '#2196F3'
  },
  resolveButton: {
    backgroundColor: '#4CAF50',
    borderColor: '#4CAF50'
  },
  dismissButton: {
    backgroundColor: '#9e9e9e',
    borderColor: '#9e9e9e'
  },
  hideContentButton: {
    backgroundColor: '#ff9800',
    borderColor: '#ff9800'
  },
  viewUserButton: {
    backgroundColor: '#1a73e8',
    borderColor: '#1a73e8'
  },
  noActionNote: {
    fontSize: 13,
    color: '#666',
    fontStyle: 'italic',
    marginTop: 8
  },
  reportItem: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0'
  },
  reportItemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    flexShrink: 0
  },
  reportItemReason: {
    fontSize: 14,
    fontWeight: '600',
    color: '#000',
    flex: 1
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 3
  },
  statusBadgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold'
  },
  reportItemDetail: {
    fontSize: 13,
    color: '#555',
    fontStyle: 'italic',
    marginBottom: 4,
    marginLeft: 16
  },
  reportItemMeta: {
    fontSize: 12,
    color: '#999',
    marginLeft: 16
  },
});

export default AdminViewReportDetails;
