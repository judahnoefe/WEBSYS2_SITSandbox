import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
  Platform,
} from 'react-native';
import {
  collection,
  query,
  orderBy,
  onSnapshot,
  deleteDoc,
  doc,
  getDoc,
} from 'firebase/firestore';
import { db } from '../config/firebase';
import { Ionicons } from '@expo/vector-icons';
import {
  markNotificationAsRead,
  markAllNotificationsAsRead,
  getNotificationMessage,
  getNotificationIcon,
} from '../utils/notificationUtils';

const POST_NAVIGABLE_TYPES = [
  'post_comment',
  'comment_reply',
  'post_upvoted',
  'post_downvoted',
  'admin_post_hidden',
  'admin_post_unhidden',
  'admin_post_deleted',
  'admin_comment_deleted',
  'new_faculty_post',
  'new_admin_post',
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

const NotificationScreen = ({ navigation, userData }) => {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    if (!userData?.id) return;

    const notificationsRef = collection(db, 'users', userData.id, 'notifications');
    const q = query(notificationsRef, orderBy('createdAt', 'desc'));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
        setNotifications(list);
        setUnreadCount(list.filter((n) => !n.read).length);
        setLoading(false);
      },
      (error) => {
        console.error('Error loading notifications:', error);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [userData]);

  const handleNotificationPress = async (notification) => {
    if (!notification.read) {
      await markNotificationAsRead(userData.id, notification.id);
    }

    if (POST_NAVIGABLE_TYPES.includes(notification.type) && notification.postId) {
      navigation.navigate('PostDetails', { postId: notification.postId });
      return;
    }

    if (notification.type === 'new_report' && userData.role === 1) {
      if (notification.reportedItemId || notification.reportedUserId) {
        navigation.navigate('AdminViewReportDetails', {
          reportedItemId: notification.reportedItemId || null,
          reportedUserId: notification.reportedUserId || null,
          reportType: notification.reportType || 'post',
          postId: notification.postId || null,
        });
      } else if (notification.reportId) {
        try {
          const reportSnap = await getDoc(doc(db, 'reports', notification.reportId));
          if (reportSnap.exists()) {
            const data = reportSnap.data();
            navigation.navigate('AdminViewReportDetails', {
              reportedItemId: data.reportedItemId || null,
              reportedUserId: data.reportedUserId || null,
              reportType: data.reportType || 'post',
              postId: data.postId || null,
            });
          } else {
            navigation.navigate('AdminManageReports');
          }
        } catch {
          navigation.navigate('AdminManageReports');
        }
      } else {
        navigation.navigate('AdminManageReports');
      }
    }
  };

  const handleDelete = async (notificationId) => {
    try {
      const ref = doc(db, 'users', userData.id, 'notifications', notificationId);
      await deleteDoc(ref);
    } catch (err) {
      console.error('Error deleting notification:', err);
      showAlert('Error', 'Failed to delete notification.');
    }
  };

  const handleMarkAllRead = async () => {
    const unreadIds = notifications.filter((n) => !n.read).map((n) => n.id);
    if (!unreadIds.length) return;
    try {
      await markAllNotificationsAsRead(userData.id, unreadIds);
    } catch (err) {
      console.error('Error marking all read:', err);
      showAlert('Error', 'Failed to mark all as read.');
    }
  };

  const handleClearAll = () => {
    showAlert(
      'Clear All Notifications',
      'This will permanently delete all your notifications. Continue?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear All',
          style: 'destructive',
          onPress: async () => {
            try {
              const promises = notifications.map((n) =>
                deleteDoc(doc(db, 'users', userData.id, 'notifications', n.id))
              );
              await Promise.all(promises);
            } catch {
              showAlert('Error', 'Failed to clear notifications.');
            }
          },
        },
      ]
    );
  };

  const formatDate = (ts) => {
    if (!ts) return '';
    const d = ts.toDate ? ts.toDate() : new Date(ts);
    const now = new Date();
    const diffMs = now - d;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return d.toLocaleDateString();
  };

  const getIconColor = (type) => {
    if (type?.startsWith('admin_')) return '#f44336';
    if (type === 'post_upvoted') return '#4CAF50';
    if (type === 'post_downvoted') return '#f44336';
    if (type === 'new_report') return '#ff9800';
    if (type === 'new_faculty_post' || type === 'new_admin_post') return '#9c27b0';
    return '#1a73e8';
  };

  const displayed = filter === 'unread'
    ? notifications.filter((n) => !n.read)
    : notifications;

  const handleBack = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate('Main', { screen: 'HomeTab' });
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={handleBack} style={styles.backButton}>
          <Text style={styles.backIcon}>←</Text>
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.logo}>Notifications</Text>
          {unreadCount > 0 && (
            <View style={styles.unreadBadge}>
              <Text style={styles.unreadBadgeText}>{unreadCount}</Text>
            </View>
          )}
        </View>
        <View style={styles.headerRight} />
      </View>

      <View style={styles.filterRow}>
        <View style={styles.filterTabs}>
          {['all', 'unread'].map((f) => (
            <TouchableOpacity
              key={f}
              style={[styles.filterTab, filter === f && styles.filterTabActive]}
              onPress={() => setFilter(f)}
            >
              <Text style={[styles.filterTabText, filter === f && styles.filterTabTextActive]}>
                {f === 'all' ? 'All' : `Unread (${unreadCount})`}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
        <View style={styles.actionBtns}>
          {unreadCount > 0 && (
            <TouchableOpacity onPress={handleMarkAllRead} style={styles.markReadBtn}>
              <Text style={styles.markReadText}>Mark all read</Text>
            </TouchableOpacity>
          )}
          {notifications.length > 0 && (
            <TouchableOpacity onPress={handleClearAll} style={styles.clearBtn}>
              <Text style={styles.clearBtnText}>Clear all</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#1a73e8" />
        </View>
      ) : displayed.length === 0 ? (
        <View style={styles.centerContainer}>
          <Ionicons name="notifications-off-outline" size={52} color="#ccc" />
          <Text style={styles.emptyTitle}>
            {filter === 'unread' ? 'No unread notifications' : 'No notifications yet'}
          </Text>
          <Text style={styles.emptySubtext}>
            {filter === 'unread'
              ? "You're all caught up!"
              : "You'll be notified about comments, replies, votes, and admin actions."}
          </Text>
        </View>
      ) : (
        <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
          {displayed.map((notification) => (
            <TouchableOpacity
              key={notification.id}
              style={[styles.card, !notification.read && styles.unreadCard]}
              onPress={() => handleNotificationPress(notification)}
              activeOpacity={0.75}
            >
              <View
                style={[
                  styles.iconContainer,
                  { backgroundColor: getIconColor(notification.type) + '18' },
                ]}
              >
                <Ionicons
                  name={getNotificationIcon(notification.type)}
                  size={20}
                  color={getIconColor(notification.type)}
                />
              </View>

              <View style={styles.cardContent}>
                <Text style={[styles.cardMessage, !notification.read && styles.cardMessageBold]}>
                  {getNotificationMessage(notification)}
                </Text>
                {(notification.commentPreview || notification.replyPreview) && (
                  <Text style={styles.cardPreview} numberOfLines={2}>
                    "{notification.commentPreview || notification.replyPreview}"
                  </Text>
                )}
                <Text style={styles.cardTime}>{formatDate(notification.createdAt)}</Text>
              </View>

              {!notification.read && <View style={styles.dotUnread} />}

              <TouchableOpacity
                style={styles.deleteBtn}
                onPress={() => handleDelete(notification.id)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons name="close-circle" size={20} color="#ccc" />
              </TouchableOpacity>
            </TouchableOpacity>
          ))}
          <View style={{ height: 80 }} />
        </ScrollView>
      )}
    </View>
  );
};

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
  backButton: { 
    padding: 5 
  },
  backIcon: { 
    fontSize: 24, 
    color: '#333' 
  },
  headerCenter: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    gap: 8 
  },
  logo: { 
    fontSize: 20, 
    fontWeight: 'bold', 
    color: '#000' 
  },
  unreadBadge: {
    backgroundColor: '#1a73e8',
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 5,
  },
  unreadBadgeText: { 
    color: '#fff', 
    fontSize: 11, 
    fontWeight: 'bold' 
  },
  headerRight: { 
    width: 34 
  },
  filterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
    paddingHorizontal: 15,
    paddingVertical: 8,
  },
  filterTabs: { 
    flexDirection: 'row' 
  },
  filterTab: {
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    backgroundColor: '#f5f5f5',
  },
  filterTabActive: { 
    backgroundColor: '#1a73e8', 
    borderColor: '#1a73e8' 
  },
  filterTabText: { 
    fontSize: 13, 
    color: '#666' 
  },
  filterTabTextActive: { 
    color: '#fff', 
    fontWeight: '600' 
  },
  actionBtns: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    gap: 12 
  },
  markReadBtn: { 
    paddingVertical: 4 
  },
  markReadText: { 
    color: '#1a73e8', 
    fontSize: 12, 
    fontWeight: '600' 
  },
  clearBtn: { 
    paddingVertical: 4 
  },
  clearBtnText: { 
    fontSize: 12, 
    color: '#d32f2f' 
  },
  centerContainer: { 
    flex: 1, 
    justifyContent: 'center', 
    alignItems: 'center', 
    padding: 30 
  },
  emptyTitle: { 
    fontSize: 16, 
    fontWeight: 'bold', 
    color: '#333', 
    marginTop: 14, 
    textAlign: 'center' 
  },
  emptySubtext: { 
    fontSize: 13, 
    color: '#666', 
    textAlign: 'center', 
    marginTop: 6, 
    lineHeight: 18 
  },
  list: { 
    flex: 1, 
    paddingHorizontal: 10, 
    paddingTop: 10 
  },
  card: {
    backgroundColor: '#fff',
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  unreadCard: { 
    borderLeftWidth: 3, 
    borderLeftColor: '#1a73e8', 
    backgroundColor: '#f0f8ff' 
  },
  iconContainer: {
    width: 40, 
    height: 40, 
    borderRadius: 20,
    justifyContent: 'center', 
    alignItems: 'center',
    marginRight: 12, 
    flexShrink: 0,
  },
  cardContent: { 
    flex: 1, 
    marginRight: 8 },
  cardMessage: { 
    fontSize: 14, 
    color: '#333', 
    lineHeight: 18, 
    marginBottom: 4 
  },
  cardMessageBold: { 
    fontWeight: '600', 
    color: '#000' 
  },
  cardPreview: { 
    fontSize: 12, 
    color: '#666', 
    fontStyle: 'italic', 
    marginBottom: 4, 
    lineHeight: 16 
  },
  cardTime: { 
    fontSize: 11, 
    color: '#999' 
  },
  dotUnread: {
    width: 8, 
    height: 8, 
    borderRadius: 4,
    backgroundColor: '#1a73e8', 
    marginTop: 6, 
    marginRight: 6, 
    flexShrink: 0,
  },
  deleteBtn: { 
    padding: 2, 
    flexShrink: 0 
  },
});

export default NotificationScreen;
