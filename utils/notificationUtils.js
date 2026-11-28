import {
  collection,
  addDoc,
  doc,
  updateDoc,
  serverTimestamp,
  writeBatch,
  getDocs,
  query,
  where,
} from 'firebase/firestore';
import { db } from '../config/firebase';

async function _createNotification(userId, payload) {
  if (!userId) return false;
  try {
    const notifRef = collection(db, 'users', userId, 'notifications');
    await addDoc(notifRef, {
      ...payload,
      read: false,
      createdAt: serverTimestamp(),
    });
    return true;
  } catch (err) {
    console.warn(
      `[notificationUtils] failed to create notification userId=${userId} type=${payload?.type || 'unknown'}`,
      err
    );
    return false;
  }
}

export async function markNotificationAsRead(userId, notificationId) {
  try {
    const ref = doc(db, 'users', userId, 'notifications', notificationId);
    await updateDoc(ref, { read: true });
  } catch (err) {
    console.warn('[notificationUtils] markNotificationAsRead error:', err);
  }
}

export async function markAllNotificationsAsRead(userId, notificationIds) {
  if (!notificationIds?.length) return;
  try {
    const batch = writeBatch(db);
    notificationIds.forEach((id) => {
      const ref = doc(db, 'users', userId, 'notifications', id);
      batch.update(ref, { read: true });
    });
    await batch.commit();
  } catch (err) {
    console.warn('[notificationUtils] markAllNotificationsAsRead error:', err);
  }
}

export async function createPostCommentNotification(
  postAuthorId, postId, postTitle, commenterName, commenterId, commentPreview
) {
  if (postAuthorId === commenterId) return;
  await _createNotification(postAuthorId, {
    type: 'post_comment',
    fromUserId: commenterId,
    fromUserName: commenterName,
    postId,
    postTitle,
    commentPreview: commentPreview?.slice(0, 100) || '',
  });
}

export async function createCommentReplyNotification(
  commentAuthorId, postId, postTitle, commentId, replierName, replierId, replyPreview
) {
  if (commentAuthorId === replierId) return;
  await _createNotification(commentAuthorId, {
    type: 'comment_reply',
    fromUserId: replierId,
    fromUserName: replierName,
    postId,
    postTitle,
    commentId,
    replyPreview: replyPreview?.slice(0, 100) || '',
  });
}

export async function createVoteNotification(postAuthorId, voterId, postId, postTitle, voteType) {
  if (postAuthorId === voterId) return;
  const type = voteType === 'upvote' ? 'post_upvoted' : 'post_downvoted';
  await _createNotification(postAuthorId, { type, postId, postTitle });
}

export async function createAdminPostHiddenNotification(targetUserId, postId, postTitle, adminId) {
  await _createNotification(targetUserId, {
    type: 'admin_post_hidden', postId, postTitle, byAdminId: adminId,
  });
}

export async function createAdminPostUnhiddenNotification(targetUserId, postId, postTitle, adminId) {
  await _createNotification(targetUserId, {
    type: 'admin_post_unhidden', postId, postTitle, byAdminId: adminId,
  });
}

export async function createAdminPostDeletedNotification(targetUserId, postTitle, adminId) {
  await _createNotification(targetUserId, {
    type: 'admin_post_deleted', postTitle, byAdminId: adminId,
  });
}

export async function createAdminCommentDeletedNotification(
  targetUserId, postId, postTitle, commentPreview, adminId
) {
  await _createNotification(targetUserId, {
    type: 'admin_comment_deleted',
    postId,
    postTitle,
    commentPreview: commentPreview?.slice(0, 100) || '',
    byAdminId: adminId,
  });
}

export async function createAdminUserSuspendedNotification(targetUserId, suspendedUntil, adminId) {
  await _createNotification(targetUserId, {
    type: 'admin_user_suspended',
    suspendedUntil: suspendedUntil ? suspendedUntil.toISOString() : null,
    byAdminId: adminId,
  });
}

export async function createAdminUserBannedNotification(targetUserId, adminId) {
  await _createNotification(targetUserId, { type: 'admin_user_banned', byAdminId: adminId });
}

export async function createAdminUserUnbannedNotification(targetUserId, adminId) {
  await _createNotification(targetUserId, { type: 'admin_user_unbanned', byAdminId: adminId });
}

export async function broadcastFacultyPostNotification(recipientIds, postId, postTitle, authorName) {
  const promises = recipientIds.map((uid) =>
    _createNotification(uid, {
      type: 'new_faculty_post', fromUserName: authorName, postId, postTitle,
    })
  );
  await Promise.allSettled(promises);
}

export async function broadcastAdminPostNotification(recipientIds, postId, postTitle, authorName) {
  const promises = recipientIds.map((uid) =>
    _createNotification(uid, {
      type: 'new_admin_post', fromUserName: authorName, postId, postTitle,
    })
  );
  await Promise.allSettled(promises);
}

export async function notifyAdminsOfNewReport(
  adminIds,
  reportId,
  reportType,
  reportedUserName,
  reportedItemId,
  reportedUserId,
  postId
) {
  let recipientIds = adminIds;
  if (!recipientIds?.length) recipientIds = await fetchAdminIds();
  if (!recipientIds?.length) {
    console.warn('[notificationUtils] notifyAdminsOfNewReport: no admin recipients found');
    return 0;
  }

  const promises = recipientIds.map((uid) =>
    _createNotification(uid, {
      type: 'new_report',
      reportId,
      reportType,
      fromUserName: reportedUserName,
      // Extra fields for deep navigation
      reportedItemId: reportedItemId || null,
      reportedUserId: reportedUserId || null,
      postId: postId || null,
    })
  );

  const results = await Promise.all(promises);
  return results.filter(Boolean).length;
}

export async function fetchAdminIds() {
  try {
    const q = query(collection(db, 'users'), where('role', '==', 1));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data()?.uid || d.id).filter(Boolean);
  } catch (err) {
    console.warn('[notificationUtils] fetchAdminIds error:', err);
    return [];
  }
}

export function getNotificationMessage(notification) {
  switch (notification.type) {
    case 'post_comment':
      return `${notification.fromUserName} commented on your post "${notification.postTitle || 'a post'}"`;
    case 'comment_reply':
      return `${notification.fromUserName} replied to your comment on "${notification.postTitle || 'a post'}"`;
    case 'post_upvoted':
      return `Your post "${notification.postTitle || 'a post'}" received an upvote`;
    case 'post_downvoted':
      return `Your post "${notification.postTitle || 'a post'}" received a downvote`;
    case 'admin_post_hidden':
      return `An admin hid your post "${notification.postTitle || 'a post'}"`;
    case 'admin_post_unhidden':
      return `An admin made your post "${notification.postTitle || 'a post'}" visible again`;
    case 'admin_post_deleted':
      return `An admin deleted your post "${notification.postTitle || 'a post'}"`;
    case 'admin_comment_deleted':
      return `An admin deleted your comment on "${notification.postTitle || 'a post'}"`;
    case 'admin_user_suspended': {
      const until = notification.suspendedUntil
        ? ` until ${new Date(notification.suspendedUntil).toLocaleDateString()}`
        : '';
      return `Your account has been suspended${until}. Please review the site policy.`;
    }
    case 'admin_user_banned':
      return 'Your account has been permanently banned. Please contact the administrator.';
    case 'admin_user_unbanned':
      return 'Your account ban has been lifted. You can now access the platform again.';
    case 'new_faculty_post':
      return `${notification.fromUserName} (Faculty) posted: "${notification.postTitle || 'a post'}"`;
    case 'new_admin_post':
      return `${notification.fromUserName} (Admin) posted: "${notification.postTitle || 'a post'}"`;
    case 'new_report':
      return `A ${notification.reportType || 'content'} by ${notification.fromUserName || 'a user'} has been reported`;
    default:
      return 'You have a new notification';
  }
}

export function getNotificationIcon(type) {
  switch (type) {
    case 'post_comment': return 'chatbubble-outline';
    case 'comment_reply': return 'return-down-forward-outline';
    case 'post_upvoted': return 'arrow-up-circle-outline';
    case 'post_downvoted': return 'arrow-down-circle-outline';
    case 'admin_post_hidden': return 'eye-off-outline';
    case 'admin_post_unhidden': return 'eye-outline';
    case 'admin_post_deleted':
    case 'admin_comment_deleted': return 'trash-outline';
    case 'admin_user_suspended': return 'pause-circle-outline';
    case 'admin_user_banned': return 'ban-outline';
    case 'admin_user_unbanned': return 'checkmark-circle-outline';
    case 'new_faculty_post':
    case 'new_admin_post': return 'megaphone-outline';
    case 'new_report': return 'flag-outline';
    default: return 'notifications-outline';
  }
}
