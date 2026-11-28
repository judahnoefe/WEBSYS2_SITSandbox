import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import {
  doc,
  getDoc,
  updateDoc,
  onSnapshot,
  writeBatch,
  increment,
  setDoc,
  deleteDoc,
  collection,
  addDoc,
  query,
  orderBy,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../config/firebase';
import { Ionicons } from '@expo/vector-icons';
import EditPostModal from './EditPostModal';
import DeletePostModal from './DeletePostModal';
import ReportModal from './ReportModal';
import {
  createPostCommentNotification,
  createCommentReplyNotification,
  createVoteNotification,
  createAdminCommentDeletedNotification,
} from '../utils/notificationUtils';
import { logAdminAction, LOG_ACTIONS } from '../utils/adminActionLogger';

const COMMENT_MAX = 500;
const REPLY_MAX = 500;

const showConfirm = (title, message, onConfirm) => {
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n\n${message}`)) onConfirm();
  } else {
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: onConfirm },
    ]);
  }
};

const showAlert = (title, message) => {
  if (Platform.OS === 'web') {
    window.alert(`${title}\n\n${message}`);
  } else {
    Alert.alert(title, message);
  }
};

const PostDetailsScreen = ({ navigation, route, userData }) => {
  const { postId, source } = route.params; // source param for back navigation
  const [post, setPost] = useState(null);
  const [loading, setLoading] = useState(true);
  const [userVote, setUserVote] = useState(null);
  const [postUnavailable, setPostUnavailable] = useState(true);

  const [editPostModalVisible, setEditPostModalVisible] = useState(false);
  const [deletePostModalVisible, setDeletePostModalVisible] = useState(false);
  const [reportPostModalVisible, setReportPostModalVisible] = useState(false);
  const [reportCommentModalVisible, setReportCommentModalVisible] = useState(false);
  const [reportedCommentId, setReportedCommentId] = useState(null);
  const [reportedCommentAuthorId, setReportedCommentAuthorId] = useState(null);
  const [reportReplyModalVisible, setReportReplyModalVisible] = useState(false);
  const [reportedReplyId, setReportedReplyId] = useState(null);
  const [reportedReplyAuthorId, setReportedReplyAuthorId] = useState(null);
  const [reportedReplyCommentId, setReportedReplyCommentId] = useState(null);

  const [comments, setComments] = useState([]);
  const [commentText, setCommentText] = useState('');
  const [commentAnonymous, setCommentAnonymous] = useState(false);
  const [submittingComment, setSubmittingComment] = useState(false);
  const [replies, setReplies] = useState({});
  const [expandedReplies, setExpandedReplies] = useState({});

  const [replyingTo, setReplyingTo] = useState(null);
  const [editingComment, setEditingComment] = useState(null);
  const [editingReply, setEditingReply] = useState(null);

  const replyListenersRef = useRef({});
  const isDeletingPostRef = useRef(false);

  useEffect(() => {
    const postRef = doc(db, 'posts', postId);
    const unsubPost = onSnapshot(
      postRef,
      (snap) => {
        if (snap.exists()) {
          setPostUnavailable(false);
          setPost({ id: snap.id, ...snap.data() });
        }
        setLoading(false);
      },
      (err) => {
        console.error('Error loading post:', err);
        showAlert('Error', 'Failed to load post');
        setLoading(false);
      }
    );

    loadUserVote();
    const unsubComments = loadComments();

    return () => {
      unsubPost();
      unsubComments();
    };
  }, [postId]);

  useEffect(() => {
    Object.values(replyListenersRef.current).forEach((u) => u());
    replyListenersRef.current = {};

    comments.forEach((comment) => {
      const repliesRef = collection(db, 'posts', postId, 'comments', comment.id, 'replies');
      const q = query(repliesRef, orderBy('createdAt', 'desc'));
      const unsub = onSnapshot(q, (snap) => {
        const data = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        setReplies((prev) => ({ ...prev, [comment.id]: data }));
      });
      replyListenersRef.current[comment.id] = unsub;
    });

    return () => {
      Object.values(replyListenersRef.current).forEach((u) => u());
    };
  }, [comments]);

  const loadComments = () => {
    const commentsRef = collection(db, 'posts', postId, 'comments');
    const q = query(commentsRef, orderBy('createdAt', 'desc'));
    return onSnapshot(q, (snap) => {
      setComments(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
  };

  const loadUserVote = async () => {
    try {
      const voteDoc = await getDoc(doc(db, 'posts', postId, 'votes', userData.id));
      if (voteDoc.exists()) setUserVote(voteDoc.data().type);
    } catch (err) {
      console.error('Error loading vote:', err);
    }
  };

  const handleBack = () => {
    if (source === 'AdminManagePosts') {
      navigation.navigate('AdminManagePosts');
    } else if (source === 'AdminManageUsers') {
      navigation.navigate('AdminManageUsers');
    } else if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate('Main', { screen: 'HomeTab' });
    }
  };

  const handleViewUserProfile = (userId, userName) => {
    if (userId && userId !== 'anonymous') {
      navigation.navigate('UserProfile', { userId });
    }
  };

  const handleVote = async (voteType) => {
    try {
      const voteRef = doc(db, 'posts', postId, 'votes', userData.id);
      const postRef = doc(db, 'posts', postId);
      const batch = writeBatch(db);

      if (userVote === voteType) {
        batch.delete(voteRef);
        if (voteType === 'upvote') batch.update(postRef, { upvoteCount: increment(-1) });
        else batch.update(postRef, { downvoteCount: increment(-1) });
        setUserVote(null);
      } else {
        batch.set(voteRef, { type: voteType });
        if (userVote) {
          batch.update(postRef, {
            upvoteCount: increment(voteType === 'upvote' ? 1 : -1),
            downvoteCount: increment(voteType === 'downvote' ? 1 : -1),
          });
        } else {
          batch.update(postRef, {
            [voteType === 'upvote' ? 'upvoteCount' : 'downvoteCount']: increment(1),
          });
        }
        setUserVote(voteType);
      }

      await batch.commit();
    } catch (error) {
      console.error('Error voting:', error);
      showAlert('Error', 'Failed to register vote');
    }
  };

  const handleAddComment = async (content) => {
    const trimmed = content.trim();
    if (!trimmed) { showAlert('Error', 'Please enter a comment'); return; }

    setSubmittingComment(true);
    try {
      const commentsRef = collection(db, 'posts', postId, 'comments');
      const postRef = doc(db, 'posts', postId);

      const isAnonComment = post?.isAnonymous && post?.authorId === userData.id && commentAnonymous;
      const authorName = isAnonComment ? 'Anonymous' : `${userData.firstName} ${userData.lastName}`;

      await addDoc(commentsRef, {
        authorId: userData.id,
        authorName,
        isAnonymous: isAnonComment,
        content: trimmed,
        createdAt: serverTimestamp(),
      });

      const batch = writeBatch(db);
      batch.update(postRef, { commentCount: increment(1) });
      await batch.commit();

      if (post?.authorId && post.authorId !== userData.id && !isAnonComment) {
        await createPostCommentNotification(
          post.authorId, postId, post.title,
          authorName, userData.id, trimmed
        );
      }

      setCommentText('');
      setCommentAnonymous(false);
    } catch (err) {
      console.error('Error adding comment:', err);
      showAlert('Error', 'Failed to post comment');
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleAddReply = async (commentId, content) => {
    const trimmed = content.trim();
    if (!trimmed) return;

    setSubmittingComment(true);
    try {
      const repliesRef = collection(db, 'posts', postId, 'comments', commentId, 'replies');
      await addDoc(repliesRef, {
        authorId: userData.id,
        authorName: `${userData.firstName} ${userData.lastName}`,
        content: trimmed,
        createdAt: serverTimestamp(),
      });

      const comment = comments.find((c) => c.id === commentId);
      if (comment?.authorId && comment.authorId !== userData.id) {
        await createCommentReplyNotification(
          comment.authorId, postId, post?.title || '',
          commentId, `${userData.firstName} ${userData.lastName}`,
          userData.id, trimmed
        );
      }

      setCommentText('');
      setReplyingTo(null);
      setExpandedReplies((prev) => ({ ...prev, [commentId]: true }));
    } catch (err) {
      console.error('Error adding reply:', err);
      showAlert('Error', 'Failed to post reply');
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleSubmitComposer = async () => {
    if (replyingTo) {
      await handleAddReply(replyingTo.commentId, commentText);
      return;
    }

    await handleAddComment(commentText);
  };

  const handleDeleteComment = (commentId, commentAuthorId, commentContent) => {
    showConfirm(
      'Delete Comment',
      'Are you sure you want to delete this comment?',
      async () => {
        try {
          const commentRef = doc(db, 'posts', postId, 'comments', commentId);
          const postRef = doc(db, 'posts', postId);
          const batch = writeBatch(db);
          batch.delete(commentRef);
          batch.update(postRef, { commentCount: increment(-1) });
          await batch.commit();

          const isAdmin = userData.role === 1;
          if (isAdmin && commentAuthorId && commentAuthorId !== userData.id) {
            await createAdminCommentDeletedNotification(
              commentAuthorId, postId, post?.title || '',
              commentContent, userData.id
            );
            await logAdminAction({
              adminId: userData.id,
              adminName: `${userData.firstName} ${userData.lastName}`,
              action: LOG_ACTIONS.DELETE_COMMENT,
              targetType: 'comment',
              targetId: commentId,
              targetMeta: { postId, postTitle: post?.title, authorId: commentAuthorId },
            });
          }
        } catch (err) {
          console.error('Error deleting comment:', err);
          showAlert('Error', 'Failed to delete comment');
        }
      }
    );
  };

  const handleUpdateComment = async () => {
    if (!editingComment || !editingComment.text.trim()) return;
    try {
      const commentRef = doc(db, 'posts', postId, 'comments', editingComment.id);
      await updateDoc(commentRef, { content: editingComment.text.trim() });
      setEditingComment(null);
    } catch (err) {
      console.error('Error updating comment:', err);
      showAlert('Error', 'Failed to update comment');
    }
  };

  const handleUpdateReply = async () => {
    if (!editingReply || !editingReply.text.trim()) return;
    try {
      const replyRef = doc(db, 'posts', postId, 'comments', editingReply.commentId, 'replies', editingReply.replyId);
      await updateDoc(replyRef, { content: editingReply.text.trim() });
      setEditingReply(null);
    } catch (err) {
      console.error('Error updating reply:', err);
      showAlert('Error', 'Failed to update reply');
    }
  };

  const handleDeleteReply = (commentId, replyId) => {
    showConfirm(
      'Delete Reply',
      'Are you sure you want to delete this reply?',
      async () => {
        try {
          await deleteDoc(doc(db, 'posts', postId, 'comments', commentId, 'replies', replyId));
        } catch (err) {
          console.error('Error deleting reply:', err);
          showAlert('Error', 'Failed to delete reply');
        }
      }
    );
  };

  const handleReportComment = (commentId, authorId) => {
    setReportedCommentId(commentId);
    setReportedCommentAuthorId(authorId);
    setReportCommentModalVisible(true);
  };

  const handleReportReply = (commentId, replyId, authorId) => {
    setReportedReplyCommentId(commentId);
    setReportedReplyId(replyId);
    setReportedReplyAuthorId(authorId);
    setReportReplyModalVisible(true);
  };

  const formatTimestamp = (ts) => {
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
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const handleDeleteSuccess = () => {
    if (source === 'AdminManagePosts') {
      navigation.navigate('AdminManagePosts');
    } else {
      navigation.navigate('Main', { screen: 'HomeTab' });
    }
  };

  if (loading || !post) {
    return (
      <View style={[styles.container, styles.centered]}>
        <ActivityIndicator size="large" color="#1a73e8" />
      </View>
    );
  }

  const isOwnPost = post.authorId === userData.id;
  const isAdmin = userData.role === 1;
  const displayName = post.isAnonymous ? 'Anonymous' : post.authorName;
  const netVotes = (post.upvoteCount || 0) - (post.downvoteCount || 0);
  const canCommentAnonymously = post.isAnonymous && isOwnPost;

  if (postUnavailable) {
    return (
      <View style={styles.centered}>
        <Ionicons name="document-text-outline" size={50} color="#ccc" />
        <Text>This post is unavailable or has been deleted.</Text>
        <TouchableOpacity onPress={handleBack}><Text>Go Back</Text></TouchableOpacity>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={0}
    >
      <View style={styles.header}>
        <TouchableOpacity onPress={handleBack} style={styles.backButton}>
          <Text style={styles.backIcon}>←</Text>
        </TouchableOpacity>
        <Text style={styles.logo}>Post Details</Text>
        <View style={styles.placeholder} />
      </View>

      <ScrollView style={styles.content}>
        <View style={styles.postContainer}>
          <View style={styles.postHeader}>
            <View>
              <TouchableOpacity
                style={styles.userInfoRow}
                onPress={() => handleViewUserProfile(post.authorId, post.authorName)}
                disabled={post.isAnonymous}
                activeOpacity={post.isAnonymous ? 1 : 0.7}
              >
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>
                    {post.isAnonymous ? '?' : post.authorName?.[0] || 'U'}
                  </Text>
                </View>
                <View style={styles.authorDetails}>
                  <Text style={[styles.authorName, !post.isAnonymous && styles.clickableAuthor]}>
                    {displayName}
                  </Text>
                  <Text style={styles.timestamp}>{formatTimestamp(post.createdAt)}</Text>
                </View>
              </TouchableOpacity>
            </View>
            {!isOwnPost && !isAdmin && (
              <TouchableOpacity
                style={styles.inlineReportBtn}
                onPress={() => setReportPostModalVisible(true)}
              >
                <Ionicons name="flag-outline" size={18} color="red" />
              </TouchableOpacity>
            )}
          </View>

          {post.tags?.length > 0 && (
            <View style={styles.tagsContainer}>
              {post.tags.map((tag, i) => (
                <View key={i} style={styles.tag}>
                  <Text style={styles.tagText}>#{tag}</Text>
                </View>
              ))}
            </View>
          )}

          <Text style={styles.title}>{post.title}</Text>
          <Text style={styles.contentText}>{post.content}</Text>
          {post.isHidden && (
            <View style={styles.hiddenBanner}>
              <Ionicons name="eye-off-outline" size={14} color="#fff" />
              <Text style={styles.hiddenBannerText}> This post is currently hidden from public view.</Text>
            </View>
          )}

          <View style={styles.voteSection}>
            <View style={styles.voteContainer}>
              <TouchableOpacity
                disabled={isOwnPost}
                style={styles.voteButton}
                onPress={() => handleVote('upvote')}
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
                onPress={() => handleVote('downvote')}
              >
                <Text style={[styles.voteIcon, userVote === 'downvote' && styles.downvoteActiveText]}>▼</Text>
              </TouchableOpacity>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Ionicons name="chatbubble-outline" size={14} color="#666" />
              <Text style={styles.commentText}> {post.commentCount || 0} comments</Text>
            </View>
          </View>

          {(isOwnPost) && (
            <View style={styles.actionsContainer}>
              <TouchableOpacity style={styles.actionButton} onPress={() => setEditPostModalVisible(true)}>
                <Text style={styles.actionButtonText}>Edit Post</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.actionButton, styles.deleteButton]}
                onPress={() => setDeletePostModalVisible(true)}
              >
                <Text style={[styles.actionButtonText, styles.deleteButtonText]}>Delete Post</Text>
              </TouchableOpacity>
            </View>
          )}

          {(isAdmin) && (
            <View style={styles.actionsContainer}>
              <TouchableOpacity
                style={[styles.actionButton, styles.deleteButton]}
                onPress={() => setDeletePostModalVisible(true)}
              >
                <Text style={[styles.actionButtonText, styles.deleteButtonText]}>Delete Post</Text>
              </TouchableOpacity>
            </View>
          )}

          <View style={styles.commentsSection}>
            <Text style={styles.commentsTitle}>Comments ({comments.length})</Text>

            {comments.length === 0 ? (
              <Text style={styles.noCommentsText}>No comments yet. Be the first to comment!</Text>
            ) : (
              comments.map((comment) => (
                <View key={comment.id} style={styles.commentItem}>
                  <View style={styles.commentHeader}>
                    <TouchableOpacity
                      style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}
                      onPress={() => handleViewUserProfile(comment.authorId, comment.authorName)}
                      disabled={comment.isAnonymous}
                      activeOpacity={comment.isAnonymous ? 1 : 0.7}
                    >
                      <View style={styles.commentAvatar}>
                        <Text style={styles.commentAvatarText}>
                          {comment.isAnonymous ? '?' : comment.authorName?.[0]?.toUpperCase() || 'U'}
                        </Text>
                      </View>
                      <View style={styles.commentHeaderInfo}>
                        <Text style={[styles.commentAuthor, !comment.isAnonymous && styles.clickableAuthor]}>
                          {comment.isAnonymous ? 'Anonymous' : comment.authorName}
                        </Text>
                        <Text style={styles.commentTime}>{formatTimestamp(comment.createdAt)}</Text>
                      </View>
                    </TouchableOpacity>
                    <View style={styles.commentActions}>
                      {comment.authorId === userData.id && (
                        <TouchableOpacity
                          onPress={() => setEditingComment({ id: comment.id, text: comment.content })}
                          style={styles.commentActionBtn}
                        >
                          <Ionicons name="pencil-outline" size={16} color="#1a73e8" />
                        </TouchableOpacity>
                      )}
                      {(comment.authorId === userData.id || isAdmin) && (
                        <TouchableOpacity
                          onPress={() => handleDeleteComment(comment.id, comment.authorId, comment.content)}
                          style={styles.deleteCommentButton}
                        >
                          <Text style={styles.deleteCommentText}>×</Text>
                        </TouchableOpacity>
                      )}
                      {comment.authorId !== userData.id && !isAdmin && (
                        <TouchableOpacity
                          onPress={() => handleReportComment(comment.id, comment.authorId)}
                          style={styles.reportCommentButton}
                        >
                          <Ionicons name="flag-outline" size={16} color="red" />
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>

                  {editingComment?.id === comment.id ? (
                    <View style={styles.editContainer}>
                      <TextInput
                        style={styles.editInput}
                        value={editingComment.text}
                        onChangeText={(t) => setEditingComment((p) => ({ ...p, text: t }))}
                        multiline
                        maxLength={COMMENT_MAX}
                        autoFocus
                      />
                      <Text style={styles.charCount}>{editingComment.text.length}/{COMMENT_MAX}</Text>
                      <View style={styles.editActions}>
                        <TouchableOpacity onPress={handleUpdateComment} style={styles.saveButton}>
                          <Text style={styles.saveButtonText}>Save</Text>
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => setEditingComment(null)} style={styles.cancelButton}>
                          <Text style={styles.cancelButtonText}>Cancel</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ) : (
                    <Text style={styles.commentContent}>{comment.content}</Text>
                  )}

                  <TouchableOpacity
                    style={styles.replyToggleButton}
                    onPress={() => {
                      if (replyingTo?.commentId === comment.id) {
                        setReplyingTo(null);
                      } else {
                        setReplyingTo({ commentId: comment.id, authorName: comment.authorName });
                      }
                    }}
                  >
                    <Ionicons name="chatbubble-outline" size={13} color="#1a73e8" />
                    <Text style={styles.replyToggleText}>Reply</Text>
                  </TouchableOpacity>

                  {replies[comment.id]?.length > 0 && (
                    <View style={styles.repliesSection}>
                      <TouchableOpacity
                        style={styles.toggleRepliesButton}
                        onPress={() =>
                          setExpandedReplies((p) => ({ ...p, [comment.id]: !p[comment.id] }))
                        }
                      >
                        <Ionicons
                          name={expandedReplies[comment.id] ? 'chevron-up-outline' : 'chevron-down-outline'}
                          size={14}
                          color="#1a73e8"
                        />
                        <Text style={styles.toggleRepliesText}>
                          {expandedReplies[comment.id]
                            ? 'Hide replies'
                            : `View ${replies[comment.id].length} ${replies[comment.id].length === 1 ? 'reply' : 'replies'}`}
                        </Text>
                      </TouchableOpacity>

                      {expandedReplies[comment.id] &&
                        replies[comment.id].map((reply) => (
                          <View key={reply.id} style={styles.replyItem}>
                            <View style={styles.replyHeader}>
                              <TouchableOpacity
                                style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}
                                onPress={() => handleViewUserProfile(reply.authorId, reply.authorName)}
                                activeOpacity={0.7}
                              >
                                <View style={styles.replyAvatar}>
                                  <Text style={styles.replyAvatarText}>
                                    {reply.authorName?.[0]?.toUpperCase() || 'U'}
                                  </Text>
                                </View>
                                <View style={styles.replyHeaderInfo}>
                                  <Text style={[styles.replyAuthor, styles.clickableAuthor]}>
                                    {reply.authorName}
                                  </Text>
                                  <Text style={styles.replyTime}>{formatTimestamp(reply.createdAt)}</Text>
                                </View>
                              </TouchableOpacity>
                              <View style={styles.commentActions}>
                                {reply.authorId === userData.id && (
                                  <TouchableOpacity
                                    onPress={() =>
                                      setEditingReply({
                                        commentId: comment.id,
                                        replyId: reply.id,
                                        text: reply.content,
                                      })
                                    }
                                    style={styles.commentActionBtn}
                                  >
                                    <Ionicons name="pencil-outline" size={14} color="#1a73e8" />
                                  </TouchableOpacity>
                                )}
                                {(reply.authorId === userData.id || isAdmin) && (
                                  <TouchableOpacity
                                    onPress={() => handleDeleteReply(comment.id, reply.id)}
                                    style={styles.deleteCommentButton}
                                  >
                                    <Text style={[styles.deleteCommentText, { fontSize: 20 }]}>×</Text>
                                  </TouchableOpacity>
                                )}
                                {reply.authorId !== userData.id && !isAdmin && (
                                  <TouchableOpacity
                                    onPress={() => handleReportReply(comment.id, reply.id, reply.authorId)}
                                    style={styles.reportCommentButton}
                                  >
                                    <Ionicons name="flag-outline" size={14} color="red" />
                                  </TouchableOpacity>
                                )}
                              </View>
                            </View>

                            {editingReply?.replyId === reply.id ? (
                              <View style={[styles.editContainer, { marginLeft: 32 }]}>
                                <TextInput
                                  style={styles.editInput}
                                  value={editingReply.text}
                                  onChangeText={(t) => setEditingReply((p) => ({ ...p, text: t }))}
                                  multiline
                                  maxLength={REPLY_MAX}
                                  autoFocus
                                />
                                <Text style={styles.charCount}>
                                  {editingReply.text.length}/{REPLY_MAX}
                                </Text>
                                <View style={styles.editActions}>
                                  <TouchableOpacity onPress={handleUpdateReply} style={styles.saveButton}>
                                    <Text style={styles.saveButtonText}>Save</Text>
                                  </TouchableOpacity>
                                  <TouchableOpacity onPress={() => setEditingReply(null)} style={styles.cancelButton}>
                                    <Text style={styles.cancelButtonText}>Cancel</Text>
                                  </TouchableOpacity>
                                </View>
                              </View>
                            ) : (
                              <Text style={styles.replyContent}>{reply.content}</Text>
                            )}
                          </View>
                        ))}
                    </View>
                  )}
                </View>
              ))
            )}
          </View>

        </View>
      </ScrollView>

      <View style={styles.commentInputContainer}>
        {replyingTo && (
          <View style={styles.replyingBanner}>
            <Text style={styles.replyingBannerText}>
              Replying to {replyingTo.authorName}
            </Text>
            <TouchableOpacity onPress={() => setReplyingTo(null)}>
              <Text style={styles.replyingBannerClose}>×</Text>
            </TouchableOpacity>
          </View>
        )}
        <View style={styles.commentInputWrapper}>
          {canCommentAnonymously && (
            <TouchableOpacity
              style={styles.anonToggle}
              onPress={() => setCommentAnonymous((v) => !v)}
            >
              <Ionicons
                name={commentAnonymous ? 'person-remove-outline' : 'person-outline'}
                size={16}
                color={commentAnonymous ? '#1a73e8' : '#999'}
              />
              <Text style={[styles.anonToggleText, commentAnonymous && styles.anonToggleTextActive]}>
                {commentAnonymous ? 'Anon' : 'Public'}
              </Text>
            </TouchableOpacity>
          )}
          <View style={styles.commentInputBox}>
            <TextInput
              style={styles.commentInput}
              placeholder={replyingTo ? `Reply to ${replyingTo.authorName}...` : 'Write a comment...'}
              value={commentText}
              onChangeText={setCommentText}
              multiline
              maxLength={COMMENT_MAX}
            />
            <Text style={styles.charCountInBox}>{commentText.length}/{COMMENT_MAX}</Text>
          </View>
          <TouchableOpacity
            style={[
              styles.sendButton,
              (!commentText.trim() || submittingComment) && styles.sendButtonDisabled,
            ]}
            onPress={handleSubmitComposer}
            disabled={!commentText.trim() || submittingComment}
          >
            <Text style={styles.sendButtonText}>{submittingComment ? '...' : '→'}</Text>
          </TouchableOpacity>
        </View>
      </View>

      <EditPostModal
        visible={editPostModalVisible}
        onClose={() => setEditPostModalVisible(false)}
        post={post}
        userData={userData}
      />
      <DeletePostModal
        visible={deletePostModalVisible}
        onClose={() => setDeletePostModalVisible(false)}
        post={post}
        onDeleteStart={() => {
          isDeletingPostRef.current = true;
        }}
        onDeleteSuccess={handleDeleteSuccess}
      />
      <ReportModal
        visible={reportPostModalVisible}
        onClose={() => setReportPostModalVisible(false)}
        reportType="post"
        reportedItemId={post.id}
        reportedUserId={post.authorId}
        reportedUserName={displayName}
        userData={userData}
      />
      <ReportModal
        visible={reportCommentModalVisible}
        onClose={() => {
          setReportCommentModalVisible(false);
          setReportedCommentId(null);
          setReportedCommentAuthorId(null);
        }}
        reportType="comment"
        reportedItemId={reportedCommentId}
        reportedUserId={reportedCommentAuthorId}
        postId={postId}
        userData={userData}
      />
      <ReportModal
        visible={reportReplyModalVisible}
        onClose={() => {
          setReportReplyModalVisible(false);
          setReportedReplyId(null);
          setReportedReplyAuthorId(null);
          setReportedReplyCommentId(null);
        }}
        reportType="comment"
        reportedItemId={reportedReplyId}
        reportedUserId={reportedReplyAuthorId}
        postId={postId}
        userData={userData}
      />
    </KeyboardAvoidingView>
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
  postContainer: {
    backgroundColor: '#fff',
    margin: 10,
    padding: 15,
    borderWidth: 1,
    borderColor: '#000'
  },
  postHeader: {
    marginBottom: 15
  },
  userInfoRow: {
    flexDirection: 'row',
    alignItems: 'center'
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#1a73e8',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  avatarText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff'
  },
  authorDetails: {
    flex: 1
  },
  authorName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#000'
  },
  clickableAuthor: {
    color: '#1a73e8',
    textDecorationLine: 'underline',
  },
  timestamp: {
    fontSize: 12,
    color: '#666',
    marginTop: 2
  },
  inlineReportBtn: {
    padding: 5
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 15
  },
  tag: {
    backgroundColor: '#e3f2fd',
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginRight: 5,
    marginBottom: 5
  },
  tagText: {
    fontSize: 12,
    color: '#1a73e8'
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 15,
    color: '#000'
  },
  contentText: {
    fontSize: 16,
    lineHeight: 24,
    color: '#333',
    marginBottom: 20
  },
  hiddenBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f44336',
    padding: 8,
    marginBottom: 12
  },
  hiddenBannerText: {
    color: '#fff',
    fontSize: 12
  },
  voteSection: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 15,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#000',
    marginBottom: 15,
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
    fontSize: 18,
    fontWeight: 'bold',
    marginHorizontal: 15,
    minWidth: 40,
    textAlign: 'center',
    color: '#000'
  },
  positiveVotes: {
    color: 'green'
  },
  negativeVotes: {
    color: 'red'
  },
  commentText: {
    fontSize: 14,
    color: '#666'
  },
  actionsContainer: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 20
  },
  actionButton: {
    flex: 1,
    padding: 12,
    borderWidth: 1,
    borderColor: '#000',
    alignItems: 'center',
    backgroundColor: '#fff'
  },
  actionButtonText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#000'
  },
  deleteButton: {
    borderColor: '#d32f2f'
  },
  deleteButtonText: {
    color: '#d32f2f'
  },
  commentsSection: {
    marginTop: 10
  },
  commentsTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 15,
    color: '#000'
  },
  noCommentsText: {
    textAlign: 'center',
    color: '#666',
    padding: 20,
    fontStyle: 'italic'
  },
  commentItem: {
    marginBottom: 15,
    paddingBottom: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0'
  },
  commentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8
  },
  commentAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#1a73e8',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10
  },
  commentAvatarText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#fff'
  },
  commentHeaderInfo: {
    flex: 1
  },
  commentAuthor: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#000'
  },
  commentTime: {
    fontSize: 11,
    color: '#666',
    marginTop: 2
  },
  commentContent: {
    fontSize: 14,
    color: '#333',
    lineHeight: 20,
    marginLeft: 42
  },
  commentActions: {
    flexDirection: 'row',
    alignItems: 'center'
  },
  commentActionBtn: {
    padding: 5,
    marginRight: 4
  },
  deleteCommentButton: {
    padding: 5
  },
  deleteCommentText: {
    fontSize: 24,
    color: '#d32f2f',
    fontWeight: 'bold'
  },
  reportCommentButton: {
    padding: 5
  },
  editContainer: {
    marginLeft: 42,
    marginTop: 4
  },
  editInput: {
    borderWidth: 1,
    borderColor: '#1a73e8',
    padding: 8,
    fontSize: 14,
    minHeight: 60,
    marginBottom: 4
  },
  charCount: {
    fontSize: 11,
    color: '#999',
    textAlign: 'right',
    marginBottom: 6
  },
  editActions: {
    flexDirection: 'row',
    gap: 8
  },
  saveButton: {
    backgroundColor: '#1a73e8',
    paddingHorizontal: 16,
    paddingVertical: 8
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: 'bold'
  },
  cancelButton: {
    borderWidth: 1,
    borderColor: '#999',
    paddingHorizontal: 16,
    paddingVertical: 8
  },
  cancelButtonText: {
    color: '#666',
    fontSize: 13
  },
  replyToggleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 42,
    marginTop: 6,
    gap: 4
  },
  replyToggleText: {
    fontSize: 12,
    color: '#1a73e8',
    fontWeight: '500'
  },
  replyInputContainer: {
    marginLeft: 42,
    marginTop: 8
  },
  replyInput: {
    borderWidth: 1,
    borderColor: '#000',
    padding: 8,
    fontSize: 13,
    minHeight: 60,
    marginBottom: 4
  },
  replyInputActions: {
    flexDirection: 'row',
    gap: 8
  },
  replySubmitButton: {
    backgroundColor: '#1a73e8',
    paddingHorizontal: 16,
    paddingVertical: 8
  },
  replySubmitText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: 'bold'
  },
  replyCancelButton: {
    borderWidth: 1,
    borderColor: '#999',
    paddingHorizontal: 16,
    paddingVertical: 8
  },
  replyCancelText: {
    color: '#666',
    fontSize: 13
  },
  repliesSection: {
    marginTop: 8,
    marginLeft: 20
  },
  toggleRepliesButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4
  },
  toggleRepliesText: {
    fontSize: 12,
    color: '#1a73e8',
    fontWeight: '500'
  },
  replyItem: {
    marginTop: 10,
    paddingLeft: 10,
    borderLeftWidth: 2,
    borderLeftColor: '#e0e0e0'
  },
  replyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4
  },
  replyAvatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#5c6bc0',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8
  },
  replyAvatarText: {
    fontSize: 11,
    fontWeight: 'bold',
    color: '#fff'
  },
  replyHeaderInfo: {
    flex: 1
  },
  replyAuthor: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#000'
  },
  replyTime: {
    fontSize: 10,
    color: '#666'
  },
  replyContent: {
    fontSize: 13,
    color: '#333',
    lineHeight: 18,
    marginLeft: 32
  },
  commentInputContainer: {
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
    padding: 10,
  },
  replyingBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#e3f2fd',
    borderWidth: 1,
    borderColor: '#1a73e8',
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginBottom: 8,
  },
  replyingBannerText: {
    fontSize: 12,
    color: '#1a73e8',
    fontWeight: '600',
  },
  replyingBannerClose: {
    fontSize: 18,
    color: '#1a73e8',
    fontWeight: 'bold',
    paddingLeft: 8,
  },
  commentInputWrapper: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 8,
  },
  commentInputBox: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#000',
    paddingHorizontal: 10,
    paddingTop: 8,
    paddingBottom: 4,
    minHeight: 60,
    justifyContent: 'flex-start',
  },
  commentInput: {
    fontSize: 14,
    minHeight: 40,
    maxHeight: 80,
    textAlignVertical: 'top',
    paddingHorizontal: 0,
    paddingVertical: 0,
    flex: 1,
  },
  charCountInBox: {
    fontSize: 10,
    color: '#999',
    textAlign: 'right',
    marginTop: 2,
  },
  sendButton: {
    backgroundColor: '#1a73e8',
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#000',
    alignSelf: 'flex-end',
  },
  sendButtonDisabled: {
    backgroundColor: '#ccc'
  },
  sendButtonText: {
    fontSize: 22,
    color: '#fff',
    fontWeight: 'bold'
  },
  anonToggle: {
    flexDirection: 'column',
    alignItems: 'center',
    paddingBottom: 10,
    gap: 2
  },
  anonToggleText: {
    fontSize: 9,
    color: '#999'
  },
  anonToggleTextActive: {
    color: '#1a73e8',
    fontWeight: 'bold'
  },
});

export default PostDetailsScreen;
