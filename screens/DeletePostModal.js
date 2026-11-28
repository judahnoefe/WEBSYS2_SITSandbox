import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
  Alert,
  ActivityIndicator,
  Platform,
} from 'react-native';
import {
  doc,
  deleteDoc,
  collection,
  getDocs,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../config/firebase';

const showAlert = (title, message) => {
  if (Platform.OS === 'web') {
    window.alert(`${title}\n\n${message}`);
  } else {
    Alert.alert(title, message);
  }
};

const DeletePostModal = ({ visible, onClose, post, onDeleteSuccess, onDeleteStart }) => {
  const [loading, setLoading] = useState(false);

  const handleDelete = async () => {
    setLoading(true);
    try {
      if (onDeleteStart) onDeleteStart();
      await deletePostWithSubcollections(post.id);
      onClose();
      onDeleteSuccess();
      showAlert('Success', 'Post deleted successfully');
    } catch (error) {
      console.error('Error deleting post:', error);
      showAlert('Error', 'Failed to delete post. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const deletePostWithSubcollections = async (postId) => {
    const batch = writeBatch(db);

    const votesSnap = await getDocs(collection(db, 'posts', postId, 'votes'));
    votesSnap.forEach((d) => batch.delete(d.ref));

    const commentsSnap = await getDocs(collection(db, 'posts', postId, 'comments'));
    for (const commentDoc of commentsSnap.docs) {
      const repliesSnap = await getDocs(
        collection(db, 'posts', postId, 'comments', commentDoc.id, 'replies')
      );
      repliesSnap.forEach((d) => batch.delete(d.ref));
      batch.delete(commentDoc.ref);
    }

    await batch.commit();

    await deleteDoc(doc(db, 'posts', postId));
  };

  if (!post) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContainer}>
          <Text style={styles.modalTitle}>Delete Post?</Text>
          <Text style={styles.warningText}>
            Are you sure you want to delete this post? This action cannot be undone.
          </Text>

          <View style={styles.postPreview}>
            <Text style={styles.previewTitle} numberOfLines={2}>{post.title}</Text>
            <Text style={styles.previewContent} numberOfLines={3}>{post.content}</Text>
          </View>

          <View style={styles.buttonContainer}>
            <TouchableOpacity style={styles.cancelButton} onPress={onClose} disabled={loading}>
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.deleteButton, loading && styles.deleteButtonDisabled]}
              onPress={handleDelete}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.deleteButtonText}>Delete</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: { 
    flex: 1, 
    backgroundColor: 'rgba(0,0,0,0.5)', 
    justifyContent: 'center', 
    alignItems: 'center', 
    padding: 20 
  },
  modalContainer: { 
    backgroundColor: '#fff', 
    padding: 20, 
    width: '100%', 
    maxWidth: 400, 
    borderWidth: 1, 
    borderColor: '#000' 
  },
  modalTitle: { 
    fontSize: 20, 
    fontWeight: 'bold', 
    marginBottom: 15, 
    textAlign: 'center', 
    color: '#000' 
  },
  warningText: { 
    fontSize: 14, 
    color: '#666', 
    textAlign: 'center', 
    marginBottom: 20 
  },
  postPreview: { 
    backgroundColor: '#f5f5f5', 
    padding: 15, 
    marginBottom: 20, 
    borderWidth: 1, 
    borderColor: '#e0e0e0' 
  },
  previewTitle: { 
    fontSize: 16, 
    fontWeight: 'bold', 
    marginBottom: 8, 
    color: '#000' 
  },
  previewContent: { 
    fontSize: 14, 
    color: '#666' 
  },
  buttonContainer: { 
    flexDirection: 'row', 
    gap: 10 
  },
  cancelButton: { 
    flex: 1, 
    padding: 15, 
    borderWidth: 1, 
    borderColor: '#000', 
    alignItems: 'center', 
    backgroundColor: '#fff' 
  },
  cancelButtonText: { 
    fontSize: 16, 
    fontWeight: 'bold', 
    color: '#000' 
  },
  deleteButton: { 
    flex: 1, 
    padding: 15, 
    backgroundColor: '#d32f2f', 
    alignItems: 'center' 
  },
  deleteButtonDisabled: { 
    backgroundColor: '#999' 
  },
  deleteButtonText: { 
    fontSize: 16, 
    fontWeight: 'bold', 
    color: '#fff' 
  },
});

export default DeletePostModal;
