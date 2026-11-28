import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Modal,
  ScrollView,
  Alert,
  ActivityIndicator,
  Switch,
} from 'react-native';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../config/firebase';

const EditPostModal = ({ visible, onClose, post, userData }) => {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [customTags, setCustomTags] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (post) {
      setTitle(post.title || '');
      setContent(post.content || '');
      setIsAnonymous(post.isAnonymous || false);
      
      const autoTag = userData.role === 3 ? 'Student' : userData.role === 2 ? 'Faculty' : 'Admin';
      const customTagsOnly = (post.tags || []).filter(tag => tag !== autoTag);
      setCustomTags(customTagsOnly.join(', '));
    }
  }, [post]);

  const handleUpdate = async () => {
    if (!title.trim()) {
      Alert.alert('Required Field', 'Please enter a post title');
      return;
    }

    if (!content.trim()) {
      Alert.alert('Required Field', 'Please enter post content');
      return;
    }

    setLoading(true);

    try {
      const autoTag = userData.role === 3 ? 'Student' : 'Faculty';
      
      const customTagsArray = customTags
        .split(',')
        .map(tag => tag.trim())
        .filter(tag => tag.length > 0);

      const allTags = [autoTag, ...customTagsArray];

      const postRef = doc(db, 'posts', post.id);
      await updateDoc(postRef, {
        title: title.trim(),
        content: content.trim(),
        tags: allTags,
        isAnonymous: isAnonymous,
      });

      Alert.alert('Success', 'Post updated successfully!');
      onClose();
    } catch (error) {
      console.error('Error updating post:', error);
      Alert.alert('Error', 'Failed to update post. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (!post) return null;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Edit Post</Text>
            <TouchableOpacity onPress={onClose}>
              <Text style={styles.closeButton}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalContent}>
            <View style={styles.userInfo}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>
                  {userData.firstName?.[0]}{userData.lastName?.[0]}
                </Text>
              </View>
              <Text style={styles.userName}>
                {isAnonymous ? 'Anonymous' : `${userData.firstName} ${userData.lastName}`}
              </Text>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Title</Text>
              <TextInput
                style={styles.titleInput}
                placeholder="Enter post title"
                value={title}
                onChangeText={setTitle}
                maxLength={200}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Content</Text>
              <TextInput
                style={styles.contentInput}
                placeholder="What's on your mind?"
                value={content}
                onChangeText={setContent}
                multiline
                numberOfLines={6}
                textAlignVertical="top"
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>
                Tags (Auto: {userData.role === 3 ? 'Student' : 'Faculty'})
              </Text>
              <TextInput
                style={styles.input}
                placeholder="Add custom tags (comma-separated)"
                value={customTags}
                onChangeText={setCustomTags}
              />
              <Text style={styles.hint}>
                Example: Enrollment, Academic, Campus Life
              </Text>
            </View>

            {userData.role === 3 && (
              <View style={styles.anonymousSection}>
                <View>
                  <Text style={styles.label}>Post Anonymously</Text>
                  <Text style={styles.hint}>
                    Your identity will be hidden from other users
                  </Text>
                </View>
                <Switch
                  value={isAnonymous}
                  onValueChange={setIsAnonymous}
                  trackColor={{ false: '#ccc', true: '#1a73e8' }}
                  thumbColor="#fff"
                />
              </View>
            )}
          </ScrollView>

          <View style={styles.modalFooter}>
            <TouchableOpacity
              style={[styles.updateButton, loading && styles.updateButtonDisabled]}
              onPress={handleUpdate}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.updateButtonText}>Update Post</Text>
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
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    backgroundColor: '#fff',
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#000',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#000',
  },
  closeButton: {
    fontSize: 24,
    color: '#666',
  },
  modalContent: {
    padding: 20,
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#1a73e8',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  avatarText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  userName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#000',
  },
  inputGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 8,
    color: '#000',
  },
  titleInput: {
    borderWidth: 1,
    borderColor: '#000',
    padding: 12,
    fontSize: 16,
  },
  contentInput: {
    borderWidth: 1,
    borderColor: '#000',
    padding: 12,
    fontSize: 14,
    minHeight: 120,
  },
  input: {
    borderWidth: 1,
    borderColor: '#000',
    padding: 12,
    fontSize: 14,
  },
  hint: {
    fontSize: 12,
    color: '#666',
    marginTop: 5,
  },
  anonymousSection: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalFooter: {
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: '#000',
  },
  updateButton: {
    backgroundColor: '#1a73e8',
    padding: 15,
    alignItems: 'center',
  },
  updateButtonDisabled: {
    backgroundColor: '#999',
  },
  updateButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});

export default EditPostModal;
