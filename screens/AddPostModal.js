import React, { useState, useRef, useEffect } from 'react';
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
  Animated,
  Platform,
  KeyboardAvoidingView,
  Dimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { collection, addDoc, serverTimestamp, getDocs, query, where } from 'firebase/firestore';
import { db } from '../config/firebase';
import {
  broadcastFacultyPostNotification,
  broadcastAdminPostNotification,
} from '../utils/notificationUtils';

const TITLE_MAX = 200;
const CONTENT_MAX = 2000;

const showAlert = (title, message) => {
  if (Platform.OS === 'web') {
    window.alert(`${title}\n\n${message}`);
  } else {
    Alert.alert(title, message);
  }
};

const AddPostModal = ({ visible, onClose, userData }) => {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [customTags, setCustomTags] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [loading, setLoading] = useState(false);

  const overlayOpacity = useRef(new Animated.Value(0)).current;
  const windowHeight = Dimensions.get('window').height;
  const slideAnim = useRef(new Animated.Value(windowHeight)).current;

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.timing(overlayOpacity, {
          toValue: 1,
          duration: 250,
          useNativeDriver: true,
        }),
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(overlayOpacity, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.timing(slideAnim, {
          toValue: windowHeight,
          duration: 250,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible]);

  const handlePost = async () => {
    if (!title.trim()) {
      showAlert('Required Field', 'Please enter a post title');
      return;
    }
    if (!content.trim()) {
      showAlert('Required Field', 'Please enter post content');
      return;
    }

    setLoading(true);
    try {
      const autoTag = userData.role === 3 ? 'Student' : userData.role === 2 ? 'Faculty' : 'Admin';
      const customTagsArray = customTags.split(',').map((t) => t.trim()).filter((t) => t.length > 0);
      const allTags = [autoTag, ...customTagsArray];

      const docRef = await addDoc(collection(db, 'posts'), {
        authorId: userData.id,
        authorName: `${userData.firstName} ${userData.lastName}`,
        title: title.trim(),
        content: content.trim(),
        tags: allTags,
        upvoteCount: 0,
        downvoteCount: 0,
        commentCount: 0,
        isAnonymous,
        approvalStatus: userData.role === 3 ? 'pending' : 'approved',
        createdAt: serverTimestamp(),
        isHidden: false,
      });

      const usersSnap = await getDocs(
        query(collection(db, 'users'), where('status', '==', 'verified'))
      );
      const recipientIds = usersSnap.docs.map((d) => d.id).filter((id) => id !== userData.id);
      const postTitle = title.trim();
      const authorName = isAnonymous ? 'Anonymous' : `${userData.firstName} ${userData.lastName}`;

      if (userData.role === 2) {
        await broadcastFacultyPostNotification(recipientIds, docRef.id, postTitle, authorName);
      } else if (userData.role === 1) {
        await broadcastAdminPostNotification(recipientIds, docRef.id, postTitle, authorName);
      }

      showAlert('Success', 'Post created successfully!');
      resetForm();
      onClose();
    } catch (err) {
      console.error('Error creating post:', err);
      showAlert('Error', 'Failed to create post. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setTitle('');
    setContent('');
    setCustomTags('');
    setIsAnonymous(false);
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visible}
      animationType="none"
      transparent
      onRequestClose={handleClose}
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : (insets.bottom || 0)}
      >
        <View style={[styles.modalRoot, { flex: 1 }]} pointerEvents="box-none">
          <Animated.View style={[styles.overlay, { opacity: overlayOpacity }]} pointerEvents="none" />

          <Animated.View
            style={[styles.modalContainer, { transform: [{ translateY: slideAnim }], paddingBottom: insets.bottom || 16 }]}
          >
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Create Post</Text>
              <TouchableOpacity onPress={handleClose}>
                <Text style={styles.closeButton}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalContent} keyboardShouldPersistTaps="handled">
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
                <View style={styles.labelRow}>
                  <Text style={styles.label}>Title</Text>
                  <Text style={styles.charCount}>{title.length}/{TITLE_MAX}</Text>
                </View>
                <TextInput
                  style={styles.titleInput}
                  placeholder="Enter post title"
                  value={title}
                  onChangeText={setTitle}
                  maxLength={TITLE_MAX}
                />
              </View>

              <View style={styles.inputGroup}>
                <View style={styles.labelRow}>
                  <Text style={styles.label}>Content</Text>
                  <Text style={styles.charCount}>{content.length}/{CONTENT_MAX}</Text>
                </View>
                <TextInput
                  style={styles.contentInput}
                  placeholder="What's on your mind?"
                  value={content}
                  onChangeText={setContent}
                  multiline
                  numberOfLines={6}
                  textAlignVertical="top"
                  maxLength={CONTENT_MAX}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>
                  Tags (Auto: {userData.role === 3 ? 'Student' : userData.role === 2 ? 'Faculty' : 'Admin'})
                </Text>
                <TextInput
                  style={styles.input}
                  placeholder="Add custom tags (comma-separated)"
                  value={customTags}
                  onChangeText={setCustomTags}
                />
                <Text style={styles.hint}>Example: Enrollment, Academic, Campus Life</Text>
              </View>

              {userData.role === 3 && (
                <View style={styles.anonymousSection}>
                  <View>
                    <Text style={styles.label}>Post Anonymously</Text>
                    <Text style={styles.hint}>Your identity will be hidden from other users</Text>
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
                style={[styles.postButton, loading && styles.postButtonDisabled]}
                onPress={handlePost}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.postButtonText}>Post</Text>
                )}
              </TouchableOpacity>
            </View>
          </Animated.View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    padding: 20,
  },
  modalRoot: {
    // flex: 1,
    justifyContent: 'flex-end',
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  modalContainer: {
    backgroundColor: '#fff',
    maxHeight: '95%',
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
    color: '#000'
  },
  closeButton: {
    fontSize: 24,
    color: '#666'
  },
  modalContent: {
    padding: 20
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#1a73e8',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10
  },
  avatarText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold'
  },
  userName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#000'
  },
  inputGroup: {
    marginBottom: 20
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8
  },
  label: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#000'
  },
  charCount: {
    fontSize: 11,
    color: '#999'
  },
  titleInput: {
    borderWidth: 1,
    borderColor: '#000',
    padding: 12,
    fontSize: 16
  },
  contentInput: {
    borderWidth: 1,
    borderColor: '#000',
    padding: 12,
    fontSize: 14,
    minHeight: 120
  },
  input: {
    borderWidth: 1,
    borderColor: '#000',
    padding: 12,
    fontSize: 14
  },
  hint: {
    fontSize: 12,
    color: '#666',
    marginTop: 5
  },
  anonymousSection: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20
  },
  modalFooter: {
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: '#000'
  },
  postButton: {
    backgroundColor: '#1a73e8',
    padding: 15,
    alignItems: 'center'
  },
  postButtonDisabled: {
    backgroundColor: '#999'
  },
  postButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold'
  },
});

export default AddPostModal;
