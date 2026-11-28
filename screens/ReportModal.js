import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
  TextInput,
  Alert,
  ActivityIndicator,
  ScrollView,
  Platform,
} from 'react-native';
import {
  collection,
  addDoc,
  serverTimestamp,
  getDocs,
  query,
  where,
} from 'firebase/firestore';
import { db } from '../config/firebase';
import { notifyAdminsOfNewReport, fetchAdminIds } from '../utils/notificationUtils';

const REPORT_REASONS = {
  post: [
    'Harassment or bullying',
    'Hate speech or discrimination',
    'Misinformation or false content',
    'Spam or off-topic',
    'Inappropriate or offensive content',
    'Privacy violation / doxxing',
    'Other',
  ],
  comment: [
    'Harassment or bullying',
    'Hate speech or discrimination',
    'Spam or repetitive content',
    'Inappropriate language',
    'Off-topic or irrelevant',
    'Other',
  ],
  user: [
    'Harassment or repeated abuse',
    'Impersonation',
    'Spamming the platform',
    'Sharing inappropriate content',
    'Suspected fake / duplicate account',
    'Other',
  ],
};

const TYPE_LABELS = { post: 'Post', comment: 'Comment', user: 'User' };

const showAlert = (title, message, onPress) => {
  if (Platform.OS === 'web') {
    window.alert(`${title}\n\n${message}`);
    if (onPress) onPress();
  } else {
    Alert.alert(title, message, onPress ? [{ text: 'OK', onPress }] : undefined);
  }
};

const ReportModal = ({
  visible,
  onClose,
  reportType,
  reportedItemId,
  reportedUserId,
  reportedUserName,
  postId,
  userData,
}) => {
  const [selectedReasons, setSelectedReasons] = useState([]);
  const [customReason, setCustomReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const reasons = REPORT_REASONS[reportType] || REPORT_REASONS.post;

  const reset = () => {
    setSelectedReasons([]);
    setCustomReason('');
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const toggleReason = (reason) => {
    setSelectedReasons((prev) =>
      prev.includes(reason) ? prev.filter((r) => r !== reason) : [...prev, reason]
    );
  };

  const hasOther = selectedReasons.includes('Other');

  const handleSubmit = async () => {
    if (selectedReasons.length === 0) {
      showAlert('Select a Reason', 'Please select at least one reason for your report.');
      return;
    }

    if (hasOther && !customReason.trim()) {
      showAlert('Details Required', 'Please describe the issue in the text field.');
      return;
    }

    if (reportedUserId === userData.id) {
      showAlert('Cannot Report', 'You cannot report yourself.');
      return;
    }

    setSubmitting(true);
    try {
      let existingQuery;
      if (reportType === 'user') {
        existingQuery = query(
          collection(db, 'reports'),
          where('reporterUserId', '==', userData.id),
          where('reportType', '==', 'user'),
          where('reportedUserId', '==', reportedUserId)
        );
      } else {
        existingQuery = query(
          collection(db, 'reports'),
          where('reporterUserId', '==', userData.id),
          where('reportType', '==', reportType),
          where('reportedItemId', '==', reportedItemId)
        );
      }

      const existingSnap = await getDocs(existingQuery);
      if (!existingSnap.empty) {
        showAlert(
          'Already Reported',
          'You have already submitted a report for this content. Our moderation team is reviewing it.'
        );
        setSubmitting(false);
        return;
      }

      const reportPayload = {
        reporterUserId: userData.id,
        reporterName: `${userData.firstName} ${userData.lastName}`,
        reportType,
        reportedItemId: reportedItemId || null,
        reportedUserId: reportedUserId || null,
        reportedUserName: reportedUserName || '',
        postId: postId || null,
        reasons: selectedReasons,
        reason: selectedReasons.join(', '),
        customReason: hasOther ? customReason.trim() : '',
        status: 'pending',
        createdAt: serverTimestamp(),
      };

      const reportRef = await addDoc(collection(db, 'reports'), reportPayload);

      const adminIds = await fetchAdminIds();
      await notifyAdminsOfNewReport(
        adminIds,
        reportRef.id,
        reportType,
        reportedUserName || 'a user',
        reportedItemId,
        reportedUserId,
        postId
      );

      showAlert(
        'Report Submitted',
        'Thank you for your report. Our moderation team will review it within 24–48 hours.',
        handleClose
      );
    } catch (err) {
      console.error('Error submitting report:', err);
      showAlert('Error', 'Failed to submit report. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={handleClose}
    >
      <View style={styles.overlay}>
        <View style={styles.container}>
          <View style={styles.header}>
            <Text style={styles.title}>
              Report {TYPE_LABELS[reportType] || 'Content'}
            </Text>
            <TouchableOpacity onPress={handleClose} style={styles.closeBtn}>
              <Text style={styles.closeBtnText}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.body} keyboardShouldPersistTaps="handled">
            <Text style={styles.subtitle}>
              Why are you reporting this {(reportType || 'content').toLowerCase()}?
              {'\n'}
              <Text style={styles.subtitleHint}>You may select multiple reasons.</Text>
            </Text>

            {reasons.map((reason) => {
              const selected = selectedReasons.includes(reason);
              return (
                <TouchableOpacity
                  key={reason}
                  style={[styles.reasonOption, selected && styles.reasonOptionSelected]}
                  onPress={() => toggleReason(reason)}
                >
                  <View style={[styles.checkbox, selected && styles.checkboxSelected]}>
                    {selected && <Text style={styles.checkmark}>✓</Text>}
                  </View>
                  <Text style={[styles.reasonText, selected && styles.reasonTextSelected]}>
                    {reason}
                  </Text>
                </TouchableOpacity>
              );
            })}

            {hasOther && (
              <View style={styles.customReasonContainer}>
                <Text style={styles.customReasonLabel}>Please describe the issue:</Text>
                <TextInput
                  style={styles.customReasonInput}
                  placeholder="Provide additional details..."
                  value={customReason}
                  onChangeText={setCustomReason}
                  multiline
                  maxLength={300}
                  textAlignVertical="top"
                />
                <Text style={styles.charCount}>{customReason.length}/300</Text>
              </View>
            )}

            <View style={styles.disclaimer}>
              <Text style={styles.disclaimerText}>
                Reports are reviewed by administrators within 24–48 hours. Filing false reports
                is a violation of the site policy and may result in action against your account.
              </Text>
            </View>
          </ScrollView>

          <View style={styles.footer}>
            <TouchableOpacity style={styles.cancelButton} onPress={handleClose} disabled={submitting}>
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.submitButton,
                (selectedReasons.length === 0 || submitting) && styles.submitButtonDisabled,
              ]}
              onPress={handleSubmit}
              disabled={selectedReasons.length === 0 || submitting}
            >
              {submitting ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={styles.submitButtonText}>Submit Report</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: { 
    flex: 1, 
    height: 90,
    backgroundColor: 'rgba(0,0,0,0.1)', 
    justifyContent: 'flex-end' 
  },
  container: { 
    backgroundColor: '#fff', 
    maxHeight: '95%', 
    borderTopWidth: 1, 
    borderTopColor: '#000' 
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  title: { 
    fontSize: 18, 
    fontWeight: 'bold', 
    color: '#000' 
  },
  closeBtn: { 
    padding: 4 
  },
  closeBtnText: { 
    fontSize: 22, 
    color: '#666' 
  },
  body: { 
    padding: 20 
  },
  subtitle: { 
    fontSize: 14, 
    color: '#666', 
    marginBottom: 16, 
    lineHeight: 20 
  },
  subtitleHint: { 
    fontSize: 12, 
    color: '#999', 
    fontStyle: 'italic' 
  },
  reasonOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    marginBottom: 8,
    gap: 12,
  },
  reasonOptionSelected: { 
    borderColor: '#1a73e8', 
    backgroundColor: '#e8f0fe' 
  },
  checkbox: {
    width: 20,
    height: 20,
    borderWidth: 2,
    borderColor: '#ccc',
    borderRadius: 3,
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
  },
  checkboxSelected: { 
    borderColor: '#1a73e8', 
    backgroundColor: '#1a73e8' 
  },
  checkmark: { 
    color: '#fff', 
    fontSize: 13, 
    fontWeight: 'bold' 
  },
  reasonText: { 
    fontSize: 14, 
    color: '#333', flex: 1 
  },
  reasonTextSelected: { 
    color: '#1a73e8', 
    fontWeight: '600' 
  },
  customReasonContainer: { 
    marginTop: 4, 
    marginBottom: 16 
  },
  customReasonLabel: { 
    fontSize: 14, 
    fontWeight: 'bold', 
    color: '#000', 
    marginBottom: 8 
  },
  customReasonInput: {
    borderWidth: 1,
    borderColor: '#000',
    padding: 10,
    fontSize: 14,
    minHeight: 80,
    marginBottom: 4,
  },
  charCount: { 
    fontSize: 11, 
    color: '#999', 
    textAlign: 'right' 
  },
  disclaimer: {
    backgroundColor: '#f5f5f5',
    borderWidth: 1,
    borderColor: '#e0e0e0',
    padding: 12,
    marginTop: 8,
    marginBottom: 20,
  },
  disclaimerText: { 
    fontSize: 12, 
    color: '#666', 
    lineHeight: 18 
  },
  footer: {
    flexDirection: 'row',
    gap: 10,
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  cancelButton: { 
    flex: 1, 
    padding: 15, 
    borderWidth: 1, 
    borderColor: '#000', 
    alignItems: 'center' 
  },
  cancelButtonText: { 
    fontSize: 16, 
    fontWeight: 'bold', 
    color: '#000' 
  },
  submitButton: { 
    flex: 1, 
    padding: 15, 
    backgroundColor: '#d32f2f', 
    alignItems: 'center' 
  },
  submitButtonDisabled: { 
    backgroundColor: '#ccc' 
  },
  submitButtonText: { 
    fontSize: 16, 
    fontWeight: 'bold', 
    color: '#fff' 
  },
});

export default ReportModal;
