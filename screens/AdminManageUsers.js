import React, { useState, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ActivityIndicator,
  Alert, FlatList, TextInput, RefreshControl, Platform,
} from 'react-native';
import { collection, getDocs, query, limit, startAfter, orderBy } from 'firebase/firestore';
import { db } from '../config/firebase';

const PAGE_SIZE = 10;

const showAlert = (title, message) => {
  if (Platform.OS === 'web') window.alert(`${title}\n\n${message}`);
  else Alert.alert(title, message);
};

const AdminManageUsers = ({ navigation, userData }) => {
  const [users, setUsers] = useState([]);
  const [allUsers, setAllUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastDoc, setLastDoc] = useState(null);
  const [hasMore, setHasMore] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => { loadUsers(true); }, []);

  useEffect(() => {
    if (searchQuery.trim() === '') {
      setUsers(allUsers);
    } else {
      const filtered = allUsers.filter((user) =>
        `${user.firstName} ${user.lastName}`.toLowerCase().includes(searchQuery.toLowerCase()) ||
        user.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (user.program || '').toLowerCase().includes(searchQuery.toLowerCase())
      );
      setUsers(filtered);
    }
  }, [searchQuery, allUsers]);

  const loadUsers = async (reset = false) => {
    if (reset) setLoading(true);
    try {
      const usersRef = collection(db, 'users');
      const constraints = [orderBy('createdAt', 'desc'), limit(PAGE_SIZE)];
      if (!reset && lastDoc) constraints.push(startAfter(lastDoc));

      const snap = await getDocs(query(usersRef, ...constraints));
      const usersData = snap.docs.map((d) => ({ id: d.id, ...d.data() }));

      if (reset) {
        setAllUsers(usersData);
        setUsers(usersData);
      } else {
        setAllUsers((prev) => [...prev, ...usersData]);
        setUsers((prev) => [...prev, ...usersData]);
      }

      setLastDoc(snap.docs[snap.docs.length - 1]);
      setHasMore(snap.docs.length === PAGE_SIZE);
    } catch (err) {
      console.error('Error loading users:', err);
      showAlert('Error', 'Failed to load users. Please ensure you have admin permissions.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleRefresh = () => { setRefreshing(true); setSearchQuery(''); loadUsers(true); };
  const loadMore = () => {
    if (hasMore && !loading && searchQuery.trim() === '') loadUsers();
  };

  const getStatusLabel = (status) => {
    switch (status) {
      case 'unverified': return 'Unverified';
      case 'verified': return 'Verified';
      case 'banned': return 'Banned';
      case 'suspended': return 'Suspended';
      default: return 'Unknown';
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'verified': return '#4CAF50';
      case 'banned': return '#f44336';
      case 'suspended': return '#ff9800';
      default: return '#666';
    }
  };

  const getRoleLabel = (role) => {
    switch (role) {
      case 1: return 'Admin';
      case 2: return 'Faculty';
      case 3: return 'Student';
      default: return 'Unknown';
    }
  };

  const handleBack = () => {
    if (navigation.canGoBack()) navigation.goBack();
    else navigation.navigate('Main', { screen: 'DashboardTab' });
  };

  const renderHeader = () => (
    <View style={styles.headerRow}>
      <Text style={[styles.headerCell, styles.userCell]}>User</Text>
      <Text style={[styles.headerCell, styles.statusCell]}>Status</Text>
      <Text style={[styles.headerCell, styles.roleCell]}>Role</Text>
    </View>
  );

  const renderUser = ({ item }) => (
    <TouchableOpacity
      style={styles.userCard}
      onPress={() => navigation.navigate('AdminViewUserDetails', { userId: item.id, source: 'AdminManageUsers' })}
    >
      <View style={styles.userRow}>
        <View style={styles.userInfoContainer}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{item.firstName?.[0]}{item.lastName?.[0]}</Text>
          </View>
          <View style={styles.userTextInfo}>
            <Text style={styles.userName}>{`${item.firstName || ''} ${item.lastName || ''}`.trim() || 'No Name'}</Text>
            <Text style={styles.userEmail} numberOfLines={1}>{item.email}</Text>
          </View>
        </View>
        <View style={styles.statusContainer}>
          <View style={[styles.statusBadge, { backgroundColor: getStatusColor(item.status) }]}>
            <Text style={styles.statusBadgeText}>{getStatusLabel(item.status)}</Text>
          </View>
        </View>
        <View style={styles.roleContainer}>
          <Text style={styles.userRole}>{getRoleLabel(item.role)}</Text>
        </View>
      </View>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={handleBack} style={styles.backButton}>
          <Text style={styles.backIcon}>←</Text>
        </TouchableOpacity>
        <Text style={styles.logo}>Manage Users</Text>
        <View style={styles.placeholder} />
      </View>

      <View style={styles.searchContainer}>
        <TextInput
          style={styles.searchInput}
          placeholder="Search by name, email, or program..."
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>

      <FlatList
        data={users}
        renderItem={renderUser}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={
          !loading && (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>
                {searchQuery ? 'No users found matching your search' : 'No users available'}
              </Text>
            </View>
          )
        }
        onEndReached={loadMore}
        onEndReachedThreshold={0.5}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} colors={['#1a73e8']} tintColor="#1a73e8" />}
        contentContainerStyle={styles.listContent}
      />

      {/* <View style={styles.countContainer}>
        <Text style={styles.countText}>{users.length} user{users.length !== 1 ? 's' : ''}</Text>
        {hasMore && searchQuery.trim() === '' && (
          <TouchableOpacity style={[styles.loadMoreButton, loading && styles.loadMoreButtonDisabled]} onPress={loadMore} disabled={loading}>
            {loading ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.loadMoreButtonText}>Load More</Text>}
          </TouchableOpacity>
        )}
      </View> */}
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
  searchContainer: { 
    backgroundColor: '#fff', 
    padding: 10, 
    borderBottomWidth: 1, 
    borderBottomColor: '#e0e0e0' 
  },
  searchInput: { 
    borderWidth: 1, 
    borderColor: '#ddd', 
    borderRadius: 4, 
    padding: 10, 
    fontSize: 14, 
    backgroundColor: '#fff' 
  },
  headerRow: { 
    flexDirection: 'row', 
    backgroundColor: '#f5f5f5', 
    paddingVertical: 12, 
    paddingHorizontal: 15, 
    borderBottomWidth: 1, 
    borderBottomColor: '#e0e0e0', 
    alignItems: 'center' 
  },
  headerCell: { 
    fontWeight: '600', 
    fontSize: 13, 
    color: '#333' 
  },
  userCell: { 
    flex: 2 
  },
  statusCell: { 
    flex: 1, 
    textAlign: 'center' 
  },
  roleCell: { 
    flex: 1, 
    textAlign: 'center' 
  },
  listContent: { 
    flexGrow: 1 
  },
  userCard: { 
    backgroundColor: '#fff', 
    borderBottomWidth: 1, 
    borderBottomColor: '#e0e0e0', 
    paddingVertical: 12, 
    paddingHorizontal: 15 
  },
  userRow: { 
    flexDirection: 'row', 
    alignItems: 'center' 
  },
  userInfoContainer: { 
    flex: 2, 
    flexDirection: 'row', 
    alignItems: 'center' 
  },
  avatar: { 
    width: 44, 
    height: 44, 
    borderRadius: 22, 
    backgroundColor: '#1a73e8', 
    justifyContent: 'center', 
    alignItems: 'center', 
    marginRight: 12 
  },
  avatarText: { 
    fontSize: 16, 
    fontWeight: 'bold', 
    color: '#fff' 
  },
  userTextInfo: { 
    flex: 1 
  },
  userName: { 
    fontSize: 15, 
    fontWeight: '600', 
    color: '#000', 
    marginBottom: 2 
  },
  userEmail: { 
    fontSize: 12, 
    color: '#666' 
  },
  statusContainer: { 
    flex: 1, 
    alignItems: 'center' 
  },
  statusBadge: { 
    paddingHorizontal: 10, 
    paddingVertical: 4, 
    borderRadius: 4 
  },
  statusBadgeText: { 
    color: '#fff', 
    fontSize: 11, 
    fontWeight: '600' 
  },
  roleContainer: { 
    flex: 1, 
    alignItems: 'center' 
  },
  userRole: { 
    fontSize: 13, 
    color: '#333' 
  },
  emptyContainer: { 
    padding: 40, 
    alignItems: 'center' 
  },
  emptyText: { 
    fontSize: 16, 
    color: '#666', 
    textAlign: 'center' 
  },
  countContainer: { 
    backgroundColor: '#fff', 
    borderTopWidth: 1, 
    borderTopColor: '#e0e0e0', 
    padding: 15, 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center' 
  },
  countText: { 
    fontSize: 14, 
    color: '#666' 
  },
  loadMoreButton: { 
    backgroundColor: '#1a73e8', 
    paddingHorizontal: 20, 
    paddingVertical: 10, 
    borderRadius: 5, 
    minWidth: 100, 
    alignItems: 'center' 
  },
  loadMoreButtonDisabled: { 
    opacity: 0.6 
  },
  loadMoreButtonText: { 
    color: '#fff', 
    fontSize: 14, 
    fontWeight: 'bold' 
  },
});

export default AdminManageUsers;
