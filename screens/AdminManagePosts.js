import React, { useState, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ActivityIndicator,
  Alert, FlatList, TextInput, RefreshControl, Platform,
} from 'react-native';
import {
  collection, getDocs, query, limit, startAfter, orderBy, doc, updateDoc, deleteDoc, getDoc,
} from 'firebase/firestore';
import { db } from '../config/firebase';
import {
  createAdminPostHiddenNotification,
  createAdminPostUnhiddenNotification,
  createAdminPostDeletedNotification,
} from '../utils/notificationUtils';
import { logAdminAction, LOG_ACTIONS } from '../utils/adminActionLogger';

const PAGE_SIZE = 10;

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

const AdminManagePosts = ({ navigation, userData }) => {
  const [posts, setPosts] = useState([]);
  const [allPosts, setAllPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastDoc, setLastDoc] = useState(null);
  const [hasMore, setHasMore] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [currentPage, setCurrentPageVal] = useState(1);

  useEffect(() => { loadPosts(true); }, []);

  useEffect(() => {
    let filtered = allPosts;
    if (statusFilter !== 'all') {
      filtered = filtered.filter((p) => {
        if (statusFilter === 'hidden') return p.isHidden;
        if (statusFilter === 'pending') return !p.isHidden && p.approvalStatus === 'pending';
        if (statusFilter === 'approved') return !p.isHidden && p.approvalStatus === 'approved';
        return true;
      });
    }
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      filtered = filtered.filter(
        (p) =>
          p.title?.toLowerCase().includes(q) ||
          p.content?.toLowerCase().includes(q) ||
          p.authorName?.toLowerCase().includes(q) ||
          p.tags?.some((t) => t.toLowerCase().includes(q))
      );
    }
    setPosts(filtered);
  }, [searchQuery, statusFilter, allPosts]);

  const loadPosts = async (reset = false) => {
    if (reset) setLoading(true);
    try {
      const postsRef = collection(db, 'posts');
      const constraints = [orderBy('createdAt', 'desc'), limit(PAGE_SIZE)];
      if (!reset && lastDoc) constraints.push(startAfter(lastDoc));

      const snap = await getDocs(query(postsRef, ...constraints));
      const data = snap.docs.map((d) => ({ id: d.id, ...d.data() }));

      if (reset) {
        setAllPosts(data);
        setCurrentPageVal(1);
      } else {
        setAllPosts((prev) => [...prev, ...data]);
      }

      setLastDoc(snap.docs[snap.docs.length - 1]);
      setHasMore(snap.docs.length === PAGE_SIZE);
    } catch (err) {
      console.error('Error loading posts:', err);
      showAlert('Error', 'Failed to load posts.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleRefresh = () => { setRefreshing(true); setSearchQuery(''); loadPosts(true); };
  const loadMore = () => {
    if (hasMore && !loading && searchQuery.trim() === '') {
      setCurrentPageVal((p) => p + 1);
      loadPosts();
    }
  };

  const getAdminMeta = () => ({
    adminId: userData?.id || '',
    adminName: userData ? `${userData.firstName} ${userData.lastName}` : 'Admin',
  });

  const handleApprovePost = (postId) => {
    showAlert('Approve Post', 'Mark this post as approved and visible?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Approve',
        onPress: async () => {
          try {
            await updateDoc(doc(db, 'posts', postId), { approvalStatus: 'approved', isHidden: false });
            const { adminId, adminName } = getAdminMeta();
            await logAdminAction({ adminId, adminName, action: LOG_ACTIONS.APPROVE_POST, targetType: 'post', targetId: postId });
            showAlert('Success', 'Post approved.');
            loadPosts(true);
          } catch (err) {
            console.error(err);
            showAlert('Error', 'Failed to approve post.');
          }
        },
      },
    ]);
  };

  const handleRejectPost = (postId) => {
    showAlert('Reject Post', 'Reject and hide this pending post? The author will be notified.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Reject', style: 'destructive',
        onPress: async () => {
          try {
            const postRef = doc(db, 'posts', postId);
            const postSnap = await getDoc(postRef);
            const postData = postSnap.data();
            await updateDoc(postRef, { approvalStatus: 'rejected', isHidden: true, hiddenAt: new Date() });
            const { adminId, adminName } = getAdminMeta();
            if (postData?.authorId) {
              await createAdminPostHiddenNotification(postData.authorId, postId, postData.title, adminId);
            }
            await logAdminAction({ adminId, adminName, action: LOG_ACTIONS.REJECT_POST, targetType: 'post', targetId: postId, targetMeta: { postTitle: postData?.title, authorId: postData?.authorId } });
            showAlert('Done', 'Post rejected and hidden.');
            loadPosts(true);
          } catch (err) {
            console.error(err);
            showAlert('Error', 'Failed to reject post.');
          }
        },
      },
    ]);
  };

  const handleHidePost = (postId, isCurrentlyHidden) => {
    showAlert(
      isCurrentlyHidden ? 'Unhide Post' : 'Hide Post',
      `Are you sure you want to ${isCurrentlyHidden ? 'unhide' : 'hide'} this post?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: isCurrentlyHidden ? 'Unhide' : 'Hide',
          onPress: async () => {
            try {
              const postRef = doc(db, 'posts', postId);
              const postSnap = await getDoc(postRef);
              const postData = postSnap.data();
              await updateDoc(postRef, { isHidden: !isCurrentlyHidden, hiddenAt: !isCurrentlyHidden ? new Date() : null });
              const { adminId, adminName } = getAdminMeta();
              if (postData?.authorId) {
                if (!isCurrentlyHidden) {
                  await createAdminPostHiddenNotification(postData.authorId, postId, postData.title, adminId);
                } else {
                  await createAdminPostUnhiddenNotification(postData.authorId, postId, postData.title, adminId);
                }
              }
              await logAdminAction({ adminId, adminName, action: isCurrentlyHidden ? LOG_ACTIONS.UNHIDE_POST : LOG_ACTIONS.HIDE_POST, targetType: 'post', targetId: postId, targetMeta: { postTitle: postData?.title } });
              showAlert('Success', `Post ${isCurrentlyHidden ? 'unhidden' : 'hidden'} successfully`);
              loadPosts(true);
            } catch (err) {
              console.error(err);
              showAlert('Error', 'Failed to update post');
            }
          },
        },
      ]
    );
  };

  const handleDeletePost = (postId) => {
    showAlert('Delete Post', 'Permanently delete this post? This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: async () => {
          try {
            const postRef = doc(db, 'posts', postId);
            const postSnap = await getDoc(postRef);
            const postData = postSnap.data();
            await deleteDoc(postRef);
            const { adminId, adminName } = getAdminMeta();
            if (postData?.authorId && postData.authorId !== adminId) {
              await createAdminPostDeletedNotification(postData.authorId, postData.title, adminId);
            }
            await logAdminAction({ adminId, adminName, action: LOG_ACTIONS.DELETE_POST, targetType: 'post', targetId: postId, targetMeta: { postTitle: postData?.title } });
            showAlert('Success', 'Post deleted.');
            loadPosts(true);
          } catch (err) {
            console.error(err);
            showAlert('Error', 'Failed to delete post');
          }
        },
      },
    ]);
  };

  const formatDate = (ts) => {
    if (!ts) return 'N/A';
    const d = ts.toDate ? ts.toDate() : new Date(ts);
    return d.toLocaleDateString();
  };

  const getStatusLabel = (post) => {
    if (post.isHidden) return post.approvalStatus === 'rejected' ? 'Rejected' : 'Hidden';
    return post.approvalStatus === 'approved' ? 'Approved' : 'Pending';
  };

  const getStatusColor = (post) => {
    if (post.isHidden) return '#f44336';
    if (post.approvalStatus === 'pending') return '#ff9800';
    return '#4CAF50';
  };

  const pendingCount = allPosts.filter((p) => !p.isHidden && p.approvalStatus === 'pending').length;

  const handleBack = () => {
    if (navigation.canGoBack()) navigation.goBack();
    else navigation.navigate('Main', { screen: 'DashboardTab' });
  };

  const renderPost = ({ item }) => (
    <View style={styles.postCard}>
      <TouchableOpacity
        style={styles.postMain}
        onPress={() => navigation.navigate('PostDetails', { postId: item.id, source: 'AdminManagePosts' })}
      >
        <Text style={styles.postTitle} numberOfLines={2}>{item.title}</Text>
        <Text style={styles.postAuthor}>{item.isAnonymous ? 'Anonymous' : item.authorName || 'Unknown'}</Text>
        <View style={styles.postMeta}>
          <View style={[styles.statusBadge, { backgroundColor: getStatusColor(item) }]}>
            <Text style={styles.statusBadgeText}>{getStatusLabel(item)}</Text>
          </View>
          <Text style={styles.postDate}>{formatDate(item.createdAt)}</Text>
        </View>
      </TouchableOpacity>

      <View style={styles.postActions}>
        {!item.isHidden && item.approvalStatus === 'pending' && (
          <>
            <TouchableOpacity style={[styles.actionButton, styles.approveButton]} onPress={() => handleApprovePost(item.id)}>
              <Text style={styles.actionButtonText}>Approve</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.actionButton, styles.rejectButton]} onPress={() => handleRejectPost(item.id)}>
              <Text style={styles.actionButtonText}>Reject</Text>
            </TouchableOpacity>
          </>
        )}
        <TouchableOpacity
          style={[styles.actionButton, item.isHidden ? styles.unhideButton : styles.hideButton]}
          onPress={() => handleHidePost(item.id, item.isHidden)}
        >
          <Text style={styles.actionButtonText}>{item.isHidden ? 'Unhide' : 'Hide'}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.actionButton, styles.deleteButton]} onPress={() => handleDeletePost(item.id)}>
          <Text style={styles.actionButtonText}>Delete</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={handleBack} style={styles.backButton}>
          <Text style={styles.backIcon}>←</Text>
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.logo}>Manage Posts</Text>
          {pendingCount > 0 && (
            <View style={styles.pendingBadge}>
              <Text style={styles.pendingBadgeText}>{pendingCount} pending</Text>
            </View>
          )}
        </View>
        <View style={styles.placeholder} />
      </View>

      <View style={styles.searchContainer}>
        <TextInput
          style={styles.searchInput}
          placeholder="Search by title, author, tags..."
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>

      <View style={styles.chipRow}>
        {[
          { key: 'all', label: 'All' },
          { key: 'pending', label: `Pending${pendingCount > 0 ? ` (${pendingCount})` : ''}` },
          { key: 'approved', label: 'Approved' },
          { key: 'hidden', label: 'Hidden' },
        ].map((opt) => (
          <TouchableOpacity
            key={opt.key}
            style={[styles.chip, statusFilter === opt.key && styles.chipActive]}
            onPress={() => setStatusFilter(opt.key)}
          >
            <Text style={[styles.chipText, statusFilter === opt.key && styles.chipTextActive]}>
              {opt.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#1a73e8" />
        </View>
      ) : (
        <FlatList
          data={posts}
          renderItem={renderPost}
          keyExtractor={(item) => item.id}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>
                {searchQuery || statusFilter !== 'all' ? 'No posts match your filter' : 'No posts available'}
              </Text>
            </View>
          }
          onEndReached={loadMore}
          onEndReachedThreshold={0.5}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} colors={['#1a73e8']} tintColor="#1a73e8" />}
          contentContainerStyle={styles.listContent}
        />
      )}

      {/* <View style={styles.countContainer}>
        <Text style={styles.countText}>{posts.length} post{posts.length !== 1 ? 's' : ''}</Text>
        {hasMore && !searchQuery && statusFilter === 'all' && (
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
  searchContainer: { 
    backgroundColor: '#fff', 
    padding: 10, 
    borderBottomWidth: 1, 
    borderBottomColor: '#e0e0e0' 
  },
  searchInput: { 
    borderWidth: 1, 
    borderColor: '#000', 
    padding: 10, 
    fontSize: 14, 
    backgroundColor: '#fff' 
  },
  chipRow: { 
    flexDirection: 'row', 
    flexWrap: 'wrap', 
    gap: 8, 
    padding: 10, 
    backgroundColor: '#fff', 
    borderBottomWidth: 1, 
    borderBottomColor: '#e0e0e0' 
  },
  chip: { 
    paddingHorizontal: 12, 
    paddingVertical: 6, 
    borderWidth: 1, 
    borderColor: '#e0e0e0', 
    backgroundColor: '#f5f5f5' 
  },
  chipActive: { 
    backgroundColor: '#1a73e8', 
    borderColor: '#1a73e8' 
  },
  chipText: { 
    fontSize: 12, 
    color: '#666' 
  },
  chipTextActive: { 
    color: '#fff', 
    fontWeight: '600' 
  },
  loadingContainer: { 
    flex: 1, 
    justifyContent: 'center', 
    alignItems: 'center' 
  },
  listContent: { 
    flexGrow: 1, 
    paddingBottom: 10 
  },
  postCard: { 
    backgroundColor: '#fff', 
    marginHorizontal: 10, 
    marginVertical: 5, 
    padding: 15, 
    borderWidth: 1, 
    borderColor: '#e0e0e0', 
    flexDirection: 'row', 
    gap: 10 
  },
  postMain: { 
    flex: 1 
  },
  postTitle: { 
    fontSize: 15, 
    fontWeight: 'bold', 
    color: '#000', 
    marginBottom: 4 
  },
  postAuthor: { 
    fontSize: 13, 
    color: '#666', 
    marginBottom: 6 
  },
  postMeta: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    gap: 10 
  },
  statusBadge: { 
    paddingHorizontal: 8, 
    paddingVertical: 3, 
    borderRadius: 3 
  },
  statusBadgeText: { 
    color: '#fff', 
    fontSize: 11, 
    fontWeight: 'bold' 
  },
  postDate: { 
    fontSize: 12, 
    color: '#666' 
  },
  postActions: { 
    justifyContent: 'center', 
    gap: 6, 
    minWidth: 80 
  },
  actionButton: { 
    paddingHorizontal: 10, 
    paddingVertical: 6, 
    alignItems: 'center', 
    borderWidth: 1 
  },
  approveButton: { 
    backgroundColor: '#4CAF50', 
    borderColor: '#4CAF50' 
  },
  rejectButton: { 
    backgroundColor: '#9e9e9e', 
    borderColor: '#9e9e9e' 
  },
  hideButton: { 
    backgroundColor: '#ff9800', 
    borderColor: '#ff9800' 
  },
  unhideButton: { 
    backgroundColor: '#4CAF50', 
    borderColor: '#4CAF50' 
  },
  deleteButton: { 
    backgroundColor: '#f44336', 
    borderColor: '#f44336' 
  },
  actionButtonText: { 
    color: '#fff', 
    fontSize: 12, 
    fontWeight: 'bold' 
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

export default AdminManagePosts;
