import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import ReportModal from '../screens/ReportModal';

const PostCard = ({ post, currentUserId, onPress, onUpvote, onDownvote, userVote, userData, onAuthorPress, onAuthorPressAdmin, setSearchText }) => {
  const [reportModalVisible, setReportModalVisible] = useState(false);

  const formatDate = (timestamp) => {
    if (!timestamp) return '';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
    });
  };

  const netVotes = (post.upvoteCount || 0) - (post.downvoteCount || 0);
  const isOwnPost = post.authorId === currentUserId;
  const isAdmin = userData.role === 1;

  return (
    <>
      <TouchableOpacity style={styles.card} onPress={onPress}>
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.authorInfo}
            onPress={(e) => {
              e.stopPropagation();
              if (isAdmin) {
                onAuthorPressAdmin(post.authorId);
              } else {
                if (onAuthorPress && !post.isAnonymous) {
                  onAuthorPress(post.authorId);
                }
              }
            }}
            disabled={post.isAnonymous}
            activeOpacity={post.isAnonymous ? 1 : 0.7}
          >
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {post.isAnonymous ? 'A' : post.authorName?.[0]?.toUpperCase() || 'U'}
              </Text>
            </View>
            <View>
              <Text style={[styles.authorName, !post.isAnonymous && styles.clickableAuthor]}>
                {post.isAnonymous ? 'Anonymous' : post.authorName || 'Anonymous'}
              </Text>
              <Text style={styles.timestamp}>{formatDate(post.createdAt)}</Text>
            </View>
          </TouchableOpacity>
          {!isOwnPost && (
            <TouchableOpacity
              style={styles.reportButton}
              onPress={(e) => {
                e.stopPropagation();
                setReportModalVisible(true);
              }}
            >
              <Ionicons name="flag-outline" size={20} color="red" />
            </TouchableOpacity>
          )}
        </View>

        <Text style={styles.title}>{post.title}</Text>
        <Text style={styles.content} numberOfLines={3}>{post.content}</Text>

        {post.tags && post.tags.length > 0 && (
          <View style={styles.tagsContainer}>
            {post.tags.map((tag, index) => (
              <TouchableOpacity
                key={index}
                style={styles.tag}
                onTagPress={(tag) => { setSearchText(tag); }}
              >
                <Text style={styles.tagText}>#{tag}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        <View style={styles.footer}>
          <View style={styles.voteContainer}>
            <TouchableOpacity
              disabled={isOwnPost}
              style={styles.voteButton}
              onPress={(e) => { e.stopPropagation(); onUpvote(); }}
            >
              <Text style={[styles.voteIcon, userVote === 'upvote' && styles.upvoteActiveText]}>▲</Text>
            </TouchableOpacity>

            <Text style={[
              styles.voteCount,
              netVotes > 0 && styles.positiveVotes,
              netVotes < 0 && styles.negativeVotes,
            ]}>
              {netVotes}
            </Text>

            <TouchableOpacity
              disabled={isOwnPost}
              style={styles.voteButton}
              onPress={(e) => { e.stopPropagation(); onDownvote(); }}
            >
              <Text style={[styles.voteIcon, userVote === 'downvote' && styles.downvoteActiveText]}>▼</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.statsContainer}>
            <Text style={styles.statText}>
              <Ionicons name="chatbubble-outline" /> {post.commentCount || 0}
            </Text>
          </View>
        </View>
      </TouchableOpacity>

      <ReportModal
        visible={reportModalVisible}
        onClose={() => setReportModalVisible(false)}
        reportType="post"
        reportedItemId={post.id}
        reportedUserId={post.authorId}
        reportedUserName={post.isAnonymous ? 'Anonymous' : post.authorName}
        userData={userData}
      />
    </>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#fff',
    marginHorizontal: 10,
    marginVertical: 5,
    padding: 15,
    borderWidth: 1,
    borderColor: '#000'
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10
  },
  authorInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#1a73e8',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10
  },
  avatarText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#fff'
  },
  authorName: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#000'
  }, clickableAuthor: {
    color: '#1a73e8',
    textDecorationLine: 'underline',
  }, timestamp: {
    fontSize: 12,
    color: '#666',
    marginTop: 2
  },
  reportButton: {
    padding: 5
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#000',
    marginBottom: 8
  },
  content: {
    fontSize: 14,
    color: '#333',
    lineHeight: 20,
    marginBottom: 10
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 10
  },
  tag: {
    backgroundColor: '#e3f2fd',
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginRight: 6,
    marginBottom: 4
  },
  tagText: {
    fontSize: 12,
    color: '#1a73e8'
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#000'
  },
  voteContainer: {
    flexDirection: 'row',
    alignItems: 'center'
  },
  voteButton: {
    padding: 8
  },
  voteIcon: {
    fontSize: 16,
    color: '#666'
  },
  upvoteActiveText: {
    color: 'green'
  },
  downvoteActiveText: {
    color: 'red'
  },
  voteCount: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#000',
    marginHorizontal: 8,
    minWidth: 30,
    textAlign: 'center'
  },
  positiveVotes: {
    color: 'green'
  },
  negativeVotes: {
    color: 'red'
  },
  statsContainer: {
    flexDirection: 'row',
    alignItems: 'center'
  },
  statText: {
    fontSize: 12,
    color: '#666'
  },
});

export default PostCard;
