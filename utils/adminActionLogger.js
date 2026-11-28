import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../config/firebase';

export async function logAdminAction({
  adminId,
  adminName,
  action,
  targetType,
  targetId,
  targetMeta = {},
  reason = '',
}) {
  try {
    await addDoc(collection(db, 'adminLogs'), {
      adminId,
      adminName,
      action,
      targetType,
      targetId,
      targetMeta,
      reason,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('[adminActionLogger] failed to log action:', err);
  }
}

export const LOG_ACTIONS = {
  HIDE_POST: 'hide_post',
  UNHIDE_POST: 'unhide_post',
  DELETE_POST: 'delete_post',
  DELETE_COMMENT: 'delete_comment',
  APPROVE_POST: 'approve_post',
  REJECT_POST: 'reject_post',
  BAN_USER: 'ban_user',
  UNBAN_USER: 'unban_user',
  SUSPEND_USER: 'suspend_user',
  UNSUSPEND_USER: 'unsuspend_user',
  VERIFY_USER: 'verify_user',
  RESOLVE_REPORT: 'resolve_report',
  DISMISS_REPORT: 'dismiss_report',
  REVIEW_REPORT: 'mark_report_under_review',
};
