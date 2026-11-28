import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { collection, query, where, getDocs, getCountFromServer } from 'firebase/firestore';
import { db } from '../config/firebase';
import { Ionicons } from '@expo/vector-icons';

const AdminDashboard = ({ navigation, userData }) => {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    totalUsers: 0,
    verifiedUsers: 0,
    bannedUsers: 0,
    suspendedUsers: 0,
    totalPosts: 0,
    approvedPosts: 0,
    pendingPosts: 0,
    hiddenPosts: 0,
    totalReports: 0,
    pendingReports: 0,
    resolvedReports: 0,
    dismissedReports: 0,
  });

  useEffect(() => {
    navigation.setOptions({
      headerShown: false,
    });
    loadStatistics();

    // Reload statistics when screen comes into focus
    const unsubscribe = navigation.addListener('focus', () => {
      loadStatistics();
    });

    return unsubscribe;
  }, [navigation]);

  const loadStatistics = async () => {
    setLoading(true);
    try {
      // User statistics
      const usersRef = collection(db, 'users');
      const totalUsersSnap = await getCountFromServer(usersRef);
      const verifiedUsersSnap = await getCountFromServer(query(usersRef, where('status', '==', 'verified')));
      const bannedUsersSnap = await getCountFromServer(query(usersRef, where('status', '==', 'banned')));
      const suspendedUsersSnap = await getCountFromServer(query(usersRef, where('status', '==', 'suspended')));

      // Post statistics
      const postsRef = collection(db, 'posts');
      const totalPostsSnap = await getCountFromServer(postsRef);
      const approvedPostsSnap = await getCountFromServer(query(postsRef, where('approvalStatus', '==', 'approved')));
      const pendingPostsSnap = await getCountFromServer(query(postsRef, where('approvalStatus', '==', 'pending')));
      const hiddenPostsSnap = await getCountFromServer(query(postsRef, where('isHidden', '==', true)));

      // Report statistics - now grouped by content
      const reportsRef = collection(db, 'reports');
      const allReportsSnap = await getDocs(reportsRef);
      
      const allReports = allReportsSnap.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));

      // Group reports by content (same logic as AdminManageReports)
      const grouped = allReports.reduce((acc, report) => {
        let key;
        if (report.reportType === 'user') {
          key = `user_${report.reportedUserId}`;
        } else {
          key = `${report.reportType}_${report.reportedItemId}`;
        }

        if (!acc[key]) {
          acc[key] = {
            pendingCount: 0,
            resolvedCount: 0,
            dismissedCount: 0,
          };
        }

        if (report.status === 'pending') {
          acc[key].pendingCount++;
        } else if (report.status === 'resolved') {
          acc[key].resolvedCount++;
        } else if (report.status === 'dismissed') {
          acc[key].dismissedCount++;
        }

        return acc;
      }, {});

      const groupedArray = Object.values(grouped);
      const totalReports = groupedArray.length;
      const pendingReports = groupedArray.filter(g => g.pendingCount > 0).length;
      const resolvedReports = groupedArray.filter(g => g.resolvedCount > 0 && g.pendingCount === 0).length;
      const dismissedReports = groupedArray.filter(g => g.dismissedCount > 0 && g.pendingCount === 0 && g.resolvedCount === 0).length;

      setStats({
        totalUsers: totalUsersSnap.data().count,
        verifiedUsers: verifiedUsersSnap.data().count,
        bannedUsers: bannedUsersSnap.data().count,
        suspendedUsers: suspendedUsersSnap.data().count,
        totalPosts: totalPostsSnap.data().count,
        approvedPosts: approvedPostsSnap.data().count,
        pendingPosts: pendingPostsSnap.data().count,
        hiddenPosts: hiddenPostsSnap.data().count,
        totalReports: totalReports,
        pendingReports: pendingReports,
        resolvedReports: resolvedReports,
        dismissedReports: dismissedReports,
      });
      
    } catch (error) {
      console.error('Error loading statistics:', error);
    } finally {
      setLoading(false);
    }
  };

  const StatCard = ({ title, value, color = '#1a73e8' }) => (
    <View style={[styles.statCard, { borderLeftColor: color, borderLeftWidth: 4 }]}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statTitle}>{title}</Text>
    </View>
  );

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.openDrawer()} style={styles.menuButton}>
          <Text style={styles.menuIcon}>☰</Text>
        </TouchableOpacity>
        
        <Text style={styles.logo}>Admin Dashboard</Text>
        <View style={styles.placeholder} />
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color="#1a73e8" />
        </View>
      ) : (
        <ScrollView 
          style={styles.content}
          contentContainerStyle={styles.scrollContent}
        >
          {/* Quick Actions */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Quick Actions</Text>
            <View style={styles.actionButtons}>
              <TouchableOpacity 
                style={styles.actionButton}
                onPress={() => navigation.navigate('AdminManagePosts')}
              >
                <Ionicons name='create-outline' size={50} color='#333' style={styles.actionButtonIcon} />
                <Text style={styles.actionButtonText}>Manage Posts</Text>
              </TouchableOpacity>

              <TouchableOpacity 
                style={styles.actionButton}
                onPress={() => navigation.navigate('AdminManageReports')}
              >
                <Ionicons name='flag-outline' size={50} color='#333' style={styles.actionButtonIcon} />
                <Text style={styles.actionButtonText}>Manage Reports</Text>
                {stats.pendingReports > 0 && (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{stats.pendingReports}</Text>
                  </View>
                )}
              </TouchableOpacity>

              <TouchableOpacity 
                style={styles.actionButton}
                onPress={() => navigation.navigate('AdminManageUsers')}
              >
                <Ionicons name='people-outline' size={50} color='#333' style={styles.actionButtonIcon} />
                <Text style={styles.actionButtonText}>Manage Users</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* User Statistics */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>User Statistics</Text>
            <View style={styles.statsGrid}>
              <StatCard title="Total Users" value={stats.totalUsers} color="#1a73e8" />
              <StatCard title="Verified Users" value={stats.verifiedUsers} color="#4CAF50" />
              <StatCard title="Banned Users" value={stats.bannedUsers} color="#f44336" />
              <StatCard title="Suspended Users" value={stats.suspendedUsers} color="#ff9800" />
            </View>
          </View>

          {/* Post Statistics */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Post Statistics</Text>
            <View style={styles.statsGrid}>
              <StatCard title="Total Posts" value={stats.totalPosts} color="#1a73e8" />
              <StatCard title="Approved Posts" value={stats.approvedPosts} color="#4CAF50" />
              <StatCard title="Pending Posts" value={stats.pendingPosts} color="#ff9800" />
              <StatCard title="Hidden Posts" value={stats.hiddenPosts} color="#f44336" />
            </View>
          </View>

          {/* Report Statistics */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Report Statistics</Text>
            <View style={styles.statsGrid}>
              <StatCard title="Total Reports" value={stats.totalReports} color="#1a73e8" />
              <StatCard title="Pending Reports" value={stats.pendingReports} color="#ff9800" />
              <StatCard title="Resolved Reports" value={stats.resolvedReports} color="#4CAF50" />
              <StatCard title="Dismissed Reports" value={stats.dismissedReports} color="#9e9e9e" />
            </View>
          </View>

          <View style={styles.bottomSpacer} />
        </ScrollView>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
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
    padding: 5,
  },
  menuIcon: {
    fontSize: 24,
    color: '#333',
  },
  logo: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#000',
  },
  placeholder: {
    width: 34,
  },
  refreshButton: {
    padding: 5,
  },
  refreshIcon: {
    fontSize: 24,
    color: '#333',
  },
  content: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 100,
  },
  section: {
    padding: 15,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 15,
    color: '#000',
  },
  actionButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  actionButton: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: '#fff',
    padding: 15,
    borderWidth: 1,
    borderColor: '#000',
    alignItems: 'center',
    position: 'relative',
    overflow: 'visible',
  },
  actionButtonIcon: {
    marginBottom: 8,
  },
  actionButtonText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#000',
  },
  badge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: '#f44336',
    borderRadius: 12,
    minWidth: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 6,
    zIndex: 10,
    elevation: 5,
    borderWidth: 2,
    borderColor: '#fff',
  },
  badgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  statCard: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: '#fff',
    padding: 15,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  statValue: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#000',
    marginBottom: 5,
  },
  statTitle: {
    fontSize: 12,
    color: '#666',
  },
  bottomSpacer: {
    height: 10,
  },
});

export default AdminDashboard;
