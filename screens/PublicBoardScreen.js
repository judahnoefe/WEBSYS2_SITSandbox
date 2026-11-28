import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Image,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  Text,
  TouchableOpacity,
  Alert,
  TextInput,
  Platform,
} from 'react-native';
import {
  collection,
  query,
  orderBy,
  onSnapshot,
  doc,
  writeBatch,
  increment,
  setDoc,
  deleteDoc,
  getDocs,
  where,
} from 'firebase/firestore';
import { db } from '../config/firebase';
import PostCard from '../components/PostCard';
import { createVoteNotification } from '../utils/notificationUtils';
import { Ionicons } from '@expo/vector-icons';

const SORT_OPTIONS = [
  { key: 'newest', label: 'Newest First' },
  { key: 'oldest', label: 'Oldest First' },
  { key: 'top_voted', label: 'Top Voted' },
  { key: 'most_commented', label: 'Most Commented' },
];

const TAG_FILTERS = ['All', 'Student', 'Faculty'];

const PublicBoardScreen = ({ navigation, userData }) => {
  const [allPosts, setAllPosts] = useState([]);
  const [filteredPosts, setFilteredPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [userVotes, setUserVotes] = useState({});

  const [searchText, setSearchText] = useState('');
  const [showFilterPanel, setShowFilterPanel] = useState(false);
  const [sortBy, setSortBy] = useState('newest');
  const [tagFilter, setTagFilter] = useState('All');

  const [unreadCount, setUnreadCount] = useState(0);

  const voteUnsubscribers = useRef([]);

  useEffect(() => {
    if (!userData?.id) return;
    const notifRef = collection(db, 'users', userData.id, 'notifications');
    const unsubscribe = onSnapshot(notifRef, (snap) => {
      const unread = snap.docs.filter((d) => !d.data().read).length;
      setUnreadCount(unread);
    });
    return () => unsubscribe();
  }, [userData]);

  useEffect(() => {
    const postsRef = collection(db, 'posts');
    const isAdmin = userData?.role === 1;
    const q = isAdmin
      ? query(postsRef, orderBy('createdAt', 'desc'))
      : query(
          postsRef,
          where('isHidden', '==', false),
          where('approvalStatus', '==', 'approved'),
          orderBy('createdAt', 'desc')
        );

    const unsubscribe = onSnapshot(
      q,
      async (snapshot) => {
        const postsData = snapshot.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .filter((p) => !p.isHidden || p.approvalStatus === 'approved');
        setAllPosts(postsData);
        setLoading(false);

        voteUnsubscribers.current.forEach((u) => u());
        voteUnsubscribers.current = [];
        loadUserVotes(postsData.map((p) => p.id));
      },
      (error) => {
        console.error('Error loading posts:', error);
        setLoading(false);
      }
    );

    navigation.setOptions({ headerShown: false });

    return () => {
      unsubscribe();
      voteUnsubscribers.current.forEach((u) => u());
      voteUnsubscribers.current = [];
    };
  }, [userData]);

  useEffect(() => {
    let result = [...allPosts];

    if (tagFilter !== 'All') {
      result = result.filter((p) =>
        p.tags && p.tags.some((t) => t.toLowerCase() === tagFilter.toLowerCase())
      );
    }

    const q = searchText.trim().toLowerCase();
    if (q) {
      result = result.filter(
        (p) =>
          p.title?.toLowerCase().includes(q) ||
          p.content?.toLowerCase().includes(q) ||
          p.authorName?.toLowerCase().includes(q) ||
          p.tags?.some((t) => t.toLowerCase().includes(q))
      );
    }

    switch (sortBy) {
      case 'oldest':
        result.sort((a, b) => {
          const da = a.createdAt?.toDate?.() || new Date(a.createdAt);
          const db_ = b.createdAt?.toDate?.() || new Date(b.createdAt);
          return da - db_;
        });
        break;
      case 'top_voted':
        result.sort(
          (a, b) =>
            ((b.upvoteCount || 0) - (b.downvoteCount || 0)) -
            ((a.upvoteCount || 0) - (a.downvoteCount || 0))
        );
        break;
      case 'most_commented':
        result.sort((a, b) => (b.commentCount || 0) - (a.commentCount || 0));
        break;
      case 'newest':
      default:
        result.sort((a, b) => {
          const da = a.createdAt?.toDate?.() || new Date(a.createdAt);
          const db_ = b.createdAt?.toDate?.() || new Date(b.createdAt);
          return db_ - da;
        });
        break;
    }

    setFilteredPosts(result);
  }, [allPosts, searchText, sortBy, tagFilter]);

  const loadUserVotes = (postIds) => {
    postIds.forEach((postId) => {
      try {
        const votesRef = collection(db, 'posts', postId, 'votes');
        const unsubscribe = onSnapshot(votesRef, (snap) => {
          const userVoteDoc = snap.docs.find((d) => d.id === userData.id);
          if (userVoteDoc) {
            setUserVotes((prev) => ({ ...prev, [postId]: userVoteDoc.data().type }));
          } else {
            setUserVotes((prev) => {
              const updated = { ...prev };
              delete updated[postId];
              return updated;
            });
          }
        });
        voteUnsubscribers.current.push(unsubscribe);
      } catch (err) {
        console.error(`Error loading votes for post ${postId}:`, err);
      }
    });
  };

  const handleVote = async (postId, voteType) => {
    try {
      const voteRef = doc(db, 'posts', postId, 'votes', userData.id);
      const postRef = doc(db, 'posts', postId);
      const currentVote = userVotes[postId];
      const batch = writeBatch(db);

      if (currentVote === voteType) {
        batch.delete(voteRef);
        batch.update(postRef, {
          [voteType === 'upvote' ? 'upvoteCount' : 'downvoteCount']: increment(-1),
        });
        setUserVotes((prev) => { const u = { ...prev }; delete u[postId]; return u; });
      } else {
        batch.set(voteRef, { type: voteType });
        if (currentVote) {
          batch.update(postRef, {
            upvoteCount: increment(voteType === 'upvote' ? 1 : -1),
            downvoteCount: increment(voteType === 'downvote' ? 1 : -1),
          });
        } else {
          batch.update(postRef, {
            [voteType === 'upvote' ? 'upvoteCount' : 'downvoteCount']: increment(1),
          });
        }
        setUserVotes((prev) => ({ ...prev, [postId]: voteType }));
      }

      await batch.commit();

      const post = allPosts.find((p) => p.id === postId);
      if (post?.authorId && post.authorId !== userData.id && currentVote !== voteType) {
        await createVoteNotification(post.authorId, userData.id, postId, post.title, voteType);
      }
    } catch (err) {
      console.error('Error voting:', err);
      if (Platform.OS === 'web') {
        window.alert('Error\n\nFailed to register vote.');
      } else {
        Alert.alert('Error', 'Failed to register vote.');
      }
    }
  };

  const activeFiltersCount = (sortBy !== 'newest' ? 1 : 0) + (tagFilter !== 'All' ? 1 : 0);

  const clearFilters = () => {
    setSortBy('newest');
    setTagFilter('All');
    setSearchText('');
  };

  if (loading) {
    return (
      <View style={[styles.container, styles.centered]}>
        <ActivityIndicator size="large" color="#1a73e8" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.openDrawer()} style={styles.menuButton}>
          <Text style={styles.menuIcon}>☰</Text>
        </TouchableOpacity>
        <View style={styles.logoContainer}>
          <Image
            style={styles.logoImg}
            source={require('../assets/logo.png')}
            resizeMethod="auto"
          />
          <Text style={styles.logo}>SIT Sandbox</Text>
        </View>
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

      <View style={styles.searchRow}>
        <View style={styles.searchInputWrapper}>
          <Ionicons name="search-outline" size={16} color="#999" style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search posts, tags, authors..."
            value={searchText}
            onChangeText={setSearchText}
            returnKeyType="search"
          />
          {searchText.length > 0 && (
            <TouchableOpacity onPress={() => setSearchText('')} style={styles.clearSearch}>
              <Ionicons name="close-circle" size={16} color="#999" />
            </TouchableOpacity>
          )}
        </View>
        <TouchableOpacity
          style={[styles.filterBtn, activeFiltersCount > 0 && styles.filterBtnActive]}
          onPress={() => setShowFilterPanel((v) => !v)}
        >
          <Ionicons name="options-outline" size={18} color={activeFiltersCount > 0 ? '#fff' : '#333'} />
          {activeFiltersCount > 0 && (
            <View style={styles.filterBadge}>
              <Text style={styles.filterBadgeText}>{activeFiltersCount}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {showFilterPanel && (
        <View style={styles.filterPanel}>
          <Text style={styles.filterGroupLabel}>Sort By</Text>
          <View style={styles.filterChipRow}>
            {SORT_OPTIONS.map((opt) => (
              <TouchableOpacity
                key={opt.key}
                style={[styles.chip, sortBy === opt.key && styles.chipActive]}
                onPress={() => setSortBy(opt.key)}
              >
                <Text style={[styles.chipText, sortBy === opt.key && styles.chipTextActive]}>
                  {opt.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={styles.filterGroupLabel}>Filter By Role</Text>
          <View style={styles.filterChipRow}>
            {TAG_FILTERS.map((t) => (
              <TouchableOpacity
                key={t}
                style={[styles.chip, tagFilter === t && styles.chipActive]}
                onPress={() => setTagFilter(t)}
              >
                <Text style={[styles.chipText, tagFilter === t && styles.chipTextActive]}>{t}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <View style={styles.filterActions}>
            {activeFiltersCount > 0 && (
              <TouchableOpacity onPress={clearFilters} style={styles.clearFiltersBtn}>
                <Text style={styles.clearFiltersBtnText}>Clear filters</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity onPress={() => setShowFilterPanel(false)} style={styles.closeFilterBtn}>
              <Text style={styles.closeFilterBtnText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {(searchText.trim() || activeFiltersCount > 0) && (
        <View style={styles.resultSummary}>
          <Text style={styles.resultSummaryText}>
            {filteredPosts.length} result{filteredPosts.length !== 1 ? 's' : ''}
            {searchText.trim() ? ` for "${searchText.trim()}"` : ''}
          </Text>
        </View>
      )}

      <FlatList
        data={filteredPosts}
        renderItem={({ item }) => (
          <PostCard
            post={item}
            currentUserId={userData.id}
            onPress={() => navigation.navigate('PostDetails', { postId: item.id })}
            onUpvote={() => handleVote(item.id, 'upvote')}
            onDownvote={() => handleVote(item.id, 'downvote')}
            userVote={userVotes[item.id]}
            userData={userData}
            onAuthorPress={(userId) => navigation.navigate('UserProfile', { userId })}
            onAuthorPressAdmin={(userId) => navigation.navigate('AdminViewUserDetails', { userId })}
          />
        )}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="document-text-outline" size={48} color="#ccc" />
            <Text style={styles.emptyText}>No posts found</Text>
            <Text style={styles.emptySubtext}>
              {searchText.trim() || activeFiltersCount > 0
                ? 'Try adjusting your search or filters.'
                : 'Be the first to post!'}
            </Text>
          </View>
        }
      />
      <View style={styles.bottomPlaceholder} />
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
    paddingBottom: 12,
  },
  menuButton: { 
    padding: 5 
  },
  menuIcon: { 
    fontSize: 24, 
    color: '#333' 
  },
  logoContainer: { 
    flex: 1, 
    flexDirection: 'row', 
    alignItems: 'center', 
    justifyContent: 'center' 
  },
  logo: { 
    fontSize: 20, 
    fontWeight: 'bold', 
    color: '#000' 
  },
  logoImg: { 
    height: 30, 
    width: 30, 
    marginEnd: 10 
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
  bottomPlaceholder: { 
    height: 10
  },
  searchRow: {
    flexDirection: 'row', 
    backgroundColor: '#fff', 
    padding: 10,
    borderBottomWidth: 1, 
    borderBottomColor: '#e0e0e0', 
    alignItems: 'center', 
    gap: 8,
  },
  searchInputWrapper: {
    flex: 1, 
    flexDirection: 'row', 
    alignItems: 'center',
    borderWidth: 1, 
    borderColor: '#000', 
    backgroundColor: '#fff', 
    paddingHorizontal: 8,
  },
  searchIcon: { 
    marginRight: 6 
  },
  searchInput: { 
    flex: 1, 
    fontSize: 14, 
    paddingVertical: 8 
  },
  clearSearch: { 
    padding: 4 
  },
  filterBtn: { 
    width: 42, 
    height: 42, 
    borderWidth: 1, 
    borderColor: '#000', 
    justifyContent: 'center', 
    alignItems: 'center', 
    backgroundColor: '#fff' 
  },
  filterBtnActive: { 
    backgroundColor: '#1a73e8', 
    borderColor: '#1a73e8' 
  },
  filterBadge: { 
    position: 'absolute', 
    top: 2, 
    right: 2, 
    width: 14, 
    height: 14, 
    borderRadius: 7, 
    backgroundColor: '#ff9800', 
    justifyContent: 'center', 
    alignItems: 'center' 
  },
  filterBadgeText: { 
    color: '#fff', 
    fontSize: 9, 
    fontWeight: 'bold' 
  },
  filterPanel: { 
    backgroundColor: '#fff', 
    borderBottomWidth: 1, 
    borderBottomColor: '#e0e0e0', 
    padding: 15, 
    zIndex: 20, 
    elevation: 5 
  },
  filterGroupLabel: { 
    fontSize: 12, 
    fontWeight: 'bold', 
    color: '#666', 
    marginBottom: 8, 
    textTransform: 'uppercase' 
  },
  filterChipRow: { 
    flexDirection: 'row', 
    flexWrap: 'wrap', 
    gap: 8, 
    marginBottom: 14 
  },
  chip: { 
    paddingHorizontal: 14, 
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
    fontSize: 13, 
    color: '#333' 
  },
  chipTextActive: { 
    color: '#fff', 
    fontWeight: '600' 
  },
  filterActions: { 
    flexDirection: 'row', 
    justifyContent: 'flex-end', 
    gap: 10 
  },
  clearFiltersBtn: { 
    paddingVertical: 6, 
    paddingHorizontal: 12, 
    borderWidth: 1, 
    borderColor: '#d32f2f' 
  },
  clearFiltersBtnText: { 
    color: '#d32f2f', 
    fontSize: 13 
  },
  closeFilterBtn: { 
    paddingVertical: 6, 
    paddingHorizontal: 12, 
    borderWidth: 1, 
    borderColor: '#000', 
    backgroundColor: '#000' 
  },
  closeFilterBtnText: { 
    color: '#fff', 
    fontSize: 13, 
    fontWeight: '600' 
  },
  resultSummary: { 
    backgroundColor: '#fff', 
    paddingHorizontal: 15, 
    paddingVertical: 6, 
    borderBottomWidth: 1, 
    borderBottomColor: '#e0e0e0' 
  },
  resultSummaryText: { 
    fontSize: 12, 
    color: '#666' 
  },
  listContent: { 
    paddingTop: 10,
    paddingBottom: 100
  },
  emptyContainer: { 
    padding: 40, 
    alignItems: 'center' 
  },
  emptyText: { 
    fontSize: 18, 
    fontWeight: 'bold', 
    marginTop: 12, 
    color: '#000' 
  },
  emptySubtext: { 
    fontSize: 14, 
    color: '#666', 
    marginTop: 6, 
    textAlign: 'center' 
  },
});

export default PublicBoardScreen;
