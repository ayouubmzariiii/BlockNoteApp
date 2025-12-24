import React, { useState, useEffect, useRef } from 'react';
import { 
  StyleSheet, 
  Text, 
  View, 
  FlatList, 
  TouchableOpacity, 
  Modal, 
  TextInput, 
  SafeAreaView, 
  StatusBar,
  Alert,
  Platform,
  KeyboardAvoidingView,
  Animated,
  Dimensions,
  Easing
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import 'react-native-get-random-values';
import { v4 as uuidv4 } from 'uuid';
import { Ionicons } from '@expo/vector-icons';
import { Audio, Video, ResizeMode } from 'expo-av';
import { CameraView, useCameraPermissions, useMicrophonePermissions } from 'expo-camera';
import NoteItem from './components/NoteItem';

const STORAGE_KEY = '@block_notes';
const { height: SCREEN_HEIGHT } = Dimensions.get('window');

export default function App() {
  const [notes, setNotes] = useState([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [currentNote, setCurrentNote] = useState(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [noteType, setNoteType] = useState('text'); // 'text', 'audio', 'video'
  const [mediaUri, setMediaUri] = useState(null);

  // Animation Values
  const modalAnim = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  // Audio Recording State
  const [recording, setRecording] = useState(null);
  const [isRecordingAudio, setIsRecordingAudio] = useState(false);
  const [sound, setSound] = useState(null);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);

  // Video Recording State
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [microphonePermission, requestMicrophonePermission] = useMicrophonePermissions();
  const [isRecordingVideo, setIsRecordingVideo] = useState(false);
  const cameraRef = useRef(null);

  useEffect(() => {
    loadNotes();
  }, []);

  // Cleanup sound on unmount
  useEffect(() => {
    return () => {
      if (sound) {
        sound.unloadAsync();
      }
    };
  }, [sound]);

  const loadNotes = async () => {
    try {
      let storedNotes;
      if (Platform.OS === 'web') {
        storedNotes = localStorage.getItem(STORAGE_KEY);
      } else {
        storedNotes = await AsyncStorage.getItem(STORAGE_KEY);
      }
      
      if (storedNotes) {
        setNotes(JSON.parse(storedNotes));
      }
    } catch (e) {
      console.error('Failed to load notes.', e);
    }
  };

  const saveNotes = async (newNotes) => {
    try {
      const jsonValue = JSON.stringify(newNotes);
      if (Platform.OS === 'web') {
        localStorage.setItem(STORAGE_KEY, jsonValue);
      } else {
        await AsyncStorage.setItem(STORAGE_KEY, jsonValue);
      }
      setNotes(newNotes);
    } catch (e) {
      console.error('Failed to save notes.', e);
    }
  };

  const openModal = () => {
    setModalVisible(true);
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.spring(modalAnim, {
        toValue: 1,
        damping: 20,
        mass: 1,
        stiffness: 100,
        useNativeDriver: true,
      })
    ]).start();
  };

  const closeModal = () => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.timing(modalAnim, {
        toValue: 0,
        duration: 250,
        easing: Easing.in(Easing.ease),
        useNativeDriver: true,
      })
    ]).start(() => {
      setModalVisible(false);
      // Cleanup
      if (recording) stopRecording();
      if (sound) {
        sound.unloadAsync();
        setSound(null);
      }
      setIsPlayingAudio(false);
      setIsRecordingVideo(false);
    });
  };

  const handleAddNote = () => {
    setCurrentNote(null);
    setTitle('');
    setContent('');
    setNoteType('text');
    setMediaUri(null);
    openModal();
  };

  const handleEditNote = (note) => {
    setCurrentNote(note);
    setTitle(note.title);
    setContent(note.content || '');
    setNoteType(note.type || 'text');
    setMediaUri(note.mediaUri || null);
    openModal();
  };

  const handleDeleteNote = () => {
    if (!currentNote) return;
    
    if (Platform.OS === 'web') {
      if (window.confirm("Are you sure you want to delete this note?")) {
        const newNotes = notes.filter(note => note.id !== currentNote.id);
        saveNotes(newNotes);
        closeModal();
      }
    } else {
      Alert.alert(
        "Delete Note",
        "Are you sure you want to delete this note?",
        [
          { text: "Cancel", style: "cancel" },
          { 
            text: "Delete", 
            style: "destructive", 
            onPress: () => {
              const newNotes = notes.filter(note => note.id !== currentNote.id);
              saveNotes(newNotes);
              closeModal();
            }
          }
        ]
      );
    }
  };

  const handleSaveNote = () => {
    if (!title.trim() && !content.trim() && !mediaUri) {
      closeModal();
      return;
    }

    const timestamp = new Date().toISOString();
    let newNotes;

    const noteData = {
      title: title || 'Untitled',
      content,
      type: noteType,
      mediaUri,
      updatedAt: timestamp,
    };

    if (currentNote) {
      newNotes = notes.map(note => 
        note.id === currentNote.id 
          ? { ...note, ...noteData } 
          : note
      );
    } else {
      const newNote = {
        id: uuidv4(),
        ...noteData,
        createdAt: timestamp,
      };
      newNotes = [newNote, ...notes];
    }

    saveNotes(newNotes);
    closeModal();
  };

  // --- AUDIO LOGIC ---
  async function startRecording() {
    try {
      if (!microphonePermission?.granted) {
        const { granted } = await requestMicrophonePermission();
        if (!granted) {
          Alert.alert("Permission needed", "Microphone permission is required to record audio.");
          return;
        }
      }

      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });

      const { recording } = await Audio.Recording.createAsync( 
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );
      setRecording(recording);
      setIsRecordingAudio(true);
    } catch (err) {
      console.error('Failed to start recording', err);
    }
  }

  async function stopRecording() {
    setRecording(undefined);
    setIsRecordingAudio(false);
    if (!recording) return;

    await recording.stopAndUnloadAsync();
    const uri = recording.getURI();
    
    if (Platform.OS === 'web') {
      try {
        const response = await fetch(uri);
        const blob = await response.blob();
        const base64Audio = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result);
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
        setMediaUri(base64Audio);
      } catch (error) {
        console.error('Error converting audio to base64:', error);
        setMediaUri(uri);
      }
    } else {
      setMediaUri(uri);
    }
  }

  async function playAudio() {
    try {
      if (sound) {
        await sound.unloadAsync();
      }

      if (Platform.OS === 'web') {
        const webAudio = new window.Audio(mediaUri);
        webAudio.onended = () => setIsPlayingAudio(false);
        webAudio.play();
        setIsPlayingAudio(true);
        setSound({ 
          unloadAsync: async () => { 
            webAudio.pause(); 
            webAudio.src = ''; 
          },
          playAsync: async () => webAudio.play()
        });
      } else {
        const { sound: newSound } = await Audio.Sound.createAsync(
          { uri: mediaUri }
        );
        setSound(newSound);
        setIsPlayingAudio(true);
        await newSound.playAsync();
        newSound.setOnPlaybackStatusUpdate((status) => {
          if (status.didJustFinish) {
            setIsPlayingAudio(false);
          }
        });
      }
    } catch (error) {
      console.error(error);
    }
  }

  // --- VIDEO LOGIC ---
  async function startVideoRecording() {
    if (!cameraPermission?.granted) {
      const { granted } = await requestCameraPermission();
      if (!granted) {
        Alert.alert("Permission needed", "Camera permission is required to record video.");
        return;
      }
    }
    if (!microphonePermission?.granted) {
      await requestMicrophonePermission();
    }

    if (cameraRef.current) {
      try {
        setIsRecordingVideo(true);
        const video = await cameraRef.current.recordAsync();
        setMediaUri(video.uri);
        setIsRecordingVideo(false);
      } catch (e) {
        console.error(e);
        setIsRecordingVideo(false);
      }
    }
  }

  function stopVideoRecording() {
    if (cameraRef.current && isRecordingVideo) {
      cameraRef.current.stopRecording();
    }
  }

  const renderContentEditor = () => {
    if (noteType === 'text') {
      return (
        <TextInput
          style={styles.inputBody}
          placeholder="Start typing..."
          placeholderTextColor="#9CA3AF"
          value={content}
          onChangeText={setContent}
          multiline
          textAlignVertical="top"
          autoFocus={!currentNote}
        />
      );
    }

    if (noteType === 'audio') {
      return (
        <View style={styles.mediaContainer}>
          {!mediaUri && !isRecordingAudio && (
            <TouchableOpacity style={styles.recordButton} onPress={startRecording}>
              <Ionicons name="mic" size={40} color="#fff" />
            </TouchableOpacity>
          )}

          {isRecordingAudio && (
            <View style={styles.recordingContainer}>
              <View style={styles.recordingIndicator}>
                 <View style={styles.recordingDot} />
                 <Text style={styles.recordingText}>Recording...</Text>
              </View>
              <TouchableOpacity style={styles.stopButton} onPress={stopRecording}>
                <Ionicons name="stop" size={28} color="#fff" />
              </TouchableOpacity>
            </View>
          )}

          {mediaUri && (
            <View style={styles.playbackContainer}>
              <TouchableOpacity onPress={playAudio} style={styles.playButton}>
                <Ionicons name={isPlayingAudio ? "pause-circle" : "play-circle"} size={80} color="#1a1a1a" />
              </TouchableOpacity>
              <Text style={styles.mediaUriText}>Audio Note Recorded</Text>
              <TouchableOpacity onPress={() => setMediaUri(null)} style={styles.retakeButton}>
                <Text style={styles.retakeText}>Retake</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      );
    }

    if (noteType === 'video') {
      return (
        <View style={styles.mediaContainer}>
          {!mediaUri && (
            <View style={styles.cameraContainer}>
              {Platform.OS === 'web' ? (
                <View style={styles.webCameraPlaceholder}>
                   <Ionicons name="videocam-off-outline" size={48} color="#ccc" />
                   <Text style={styles.webPlaceholderText}>Video recording requires a mobile device.</Text>
                </View>
              ) : (
                <CameraView 
                  style={styles.camera} 
                  mode="video"
                  ref={cameraRef}
                >
                  <View style={styles.cameraControls}>
                    {isRecordingVideo ? (
                      <TouchableOpacity style={styles.videoStopButton} onPress={stopVideoRecording}>
                        <View style={styles.videoStopIcon} />
                      </TouchableOpacity>
                    ) : (
                      <TouchableOpacity style={styles.videoRecordButton} onPress={startVideoRecording}>
                         <View style={styles.videoRecordIcon} />
                      </TouchableOpacity>
                    )}
                  </View>
                </CameraView>
              )}
            </View>
          )}

          {mediaUri && (
            <View style={styles.videoPreviewContainer}>
              <Video
                style={styles.video}
                source={{ uri: mediaUri }}
                useNativeControls
                resizeMode={ResizeMode.CONTAIN}
                isLooping
              />
              <TouchableOpacity onPress={() => setMediaUri(null)} style={styles.retakeButtonOverlay}>
                <Text style={styles.retakeTextOverlay}>Retake Video</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      );
    }
  };

  const modalTranslateY = modalAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [SCREEN_HEIGHT, 0]
  });

  const modalScale = modalAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.9, 1]
  });

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#F8F9FA" />
      <View style={styles.header}>
        <View>
          <Text style={styles.headerDate}>{new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }).toUpperCase()}</Text>
          <Text style={styles.headerTitle}>Notes</Text>
        </View>
        <View style={styles.headerCountBadge}>
          <Text style={styles.headerCountText}>{notes.length}</Text>
        </View>
      </View>
      
      <FlatList
        data={notes}
        keyExtractor={item => item.id}
        renderItem={({ item }) => (
          <NoteItem 
            note={item} 
            onPress={handleEditNote} 
          />
        )}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconContainer}>
               <Ionicons name="create-outline" size={48} color="#ccc" />
            </View>
            <Text style={styles.emptyText}>No notes yet</Text>
            <Text style={styles.emptySubtext}>Tap + to add your first note</Text>
          </View>
        }
      />

      <TouchableOpacity style={styles.fab} onPress={handleAddNote} activeOpacity={0.85}>
        <Ionicons name="add" size={36} color="#fff" />
      </TouchableOpacity>

      <Modal
        transparent
        visible={modalVisible}
        onRequestClose={closeModal}
        animationType="none" // We use custom animation
      >
        <View style={styles.modalOverlay}>
          <Animated.View style={[styles.modalBackdrop, { opacity: fadeAnim }]}>
            <TouchableOpacity style={styles.backdropTouchable} onPress={closeModal} />
          </Animated.View>

          <Animated.View 
            style={[
              styles.modalAnimatedContent, 
              { 
                transform: [
                  { translateY: modalTranslateY },
                  { scale: modalScale }
                ] 
              }
            ]}
          >
            <KeyboardAvoidingView 
              behavior={Platform.OS === "ios" ? "padding" : "height"}
              style={styles.modalContainer}
            >
              <View style={styles.modalHeader}>
                <TouchableOpacity onPress={closeModal} style={styles.modalCloseButton}>
                  <Ionicons name="chevron-down" size={28} color="#1a1a1a" />
                </TouchableOpacity>
                
                <View style={styles.modalActions}>
                  {currentNote && (
                    <TouchableOpacity onPress={handleDeleteNote} style={styles.iconButton}>
                      <Ionicons name="trash-outline" size={24} color="#FF3B30" />
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity onPress={handleSaveNote} style={styles.saveButton}>
                    <Text style={styles.saveButtonText}>Save</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {!currentNote && (
                <View style={styles.typeSelectorContainer}>
                  <View style={styles.typeSelector}>
                    {['text', 'audio', 'video'].map((type) => (
                      <TouchableOpacity 
                        key={type} 
                        style={[styles.typeButton, noteType === type && styles.typeButtonActive]}
                        onPress={() => setNoteType(type)}
                      >
                        <Ionicons 
                          name={type === 'text' ? 'text' : type === 'audio' ? 'mic' : 'videocam'} 
                          size={16} 
                          color={noteType === type ? '#fff' : '#666'} 
                          style={{marginRight: 6}}
                        />
                        <Text style={[styles.typeText, noteType === type && styles.typeTextActive]}>
                          {type.charAt(0).toUpperCase() + type.slice(1)}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              )}
              
              <View style={styles.modalContent}>
                <Text style={styles.modalDate}>
                  {currentNote && currentNote.updatedAt 
                    ? new Date(currentNote.updatedAt).toLocaleString('en-US', { 
                        weekday: 'short', 
                        month: 'short', 
                        day: 'numeric', 
                        hour: '2-digit', 
                        minute: '2-digit' 
                      })
                    : new Date().toLocaleDateString('en-US', {
                        weekday: 'short', 
                        month: 'short', 
                        day: 'numeric'
                      }) + ' (New)'
                  }
                </Text>
                <TextInput
                  style={styles.inputTitle}
                  placeholder="Title"
                  placeholderTextColor="#9CA3AF"
                  value={title}
                  onChangeText={setTitle}
                  maxLength={100}
                />
                {renderContentEditor()}
              </View>
            </KeyboardAvoidingView>
          </Animated.View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F2F2F7', // iOS System Gray 6
  },
  header: {
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    backgroundColor: '#F2F2F7',
  },
  headerDate: {
    fontSize: 13,
    fontWeight: '600',
    color: '#8E8E93',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  headerTitle: {
    fontSize: 34,
    fontWeight: '800',
    color: '#000',
    letterSpacing: -0.5,
  },
  headerCountBadge: {
    backgroundColor: '#E5E5EA',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  headerCountText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1C1C1E',
  },
  listContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 100,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 120,
  },
  emptyIconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#E5E5EA',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  emptyText: {
    color: '#1C1C1E',
    fontSize: 20,
    fontWeight: '700',
  },
  emptySubtext: {
    color: '#8E8E93',
    fontSize: 16,
    marginTop: 8,
  },
  fab: {
    position: 'absolute',
    bottom: 32,
    right: 24,
    width: 64,
    height: 64,
    backgroundColor: '#1C1C1E', // Almost black
    borderRadius: 32,
    justifyContent: 'center',
    alignItems: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.3,
        shadowRadius: 12,
      },
      android: {
        elevation: 8,
      },
      web: {
        boxShadow: '0px 8px 24px rgba(0, 0, 0, 0.25)',
      }
    }),
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
  },
  backdropTouchable: {
    flex: 1,
  },
  modalAnimatedContent: {
    height: '92%',
    backgroundColor: '#fff',
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -4 },
        shadowOpacity: 0.1,
        shadowRadius: 12,
      },
      android: {
        elevation: 20,
      },
      web: {
        boxShadow: '0px -4px 20px rgba(0, 0, 0, 0.1)',
      }
    }),
  },
  modalContainer: {
    flex: 1,
    backgroundColor: '#fff',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#fff',
  },
  modalCloseButton: {
    padding: 8,
    backgroundColor: '#F2F2F7',
    borderRadius: 20,
  },
  modalActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconButton: {
    padding: 8,
    marginRight: 12,
  },
  saveButton: {
    backgroundColor: '#1C1C1E',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 24,
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },
  typeSelectorContainer: {
    paddingHorizontal: 24,
    paddingBottom: 16,
  },
  typeSelector: {
    flexDirection: 'row',
    backgroundColor: '#F2F2F7',
    borderRadius: 16,
    padding: 4,
  },
  typeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 12,
  },
  typeButtonActive: {
    backgroundColor: '#1C1C1E',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  typeText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#666',
  },
  typeTextActive: {
    color: '#fff',
  },
  modalContent: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 8,
  },
  inputTitle: {
    fontSize: 32,
    fontWeight: '800',
    color: '#1C1C1E',
    marginBottom: 20,
    letterSpacing: -0.5,
  },
  inputBody: {
    fontSize: 18,
    color: '#3A3A3C',
    flex: 1,
    lineHeight: 28,
  },
  mediaContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  recordButton: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: '#FF3B30',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#FF3B30',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 10,
  },
  recordingContainer: {
    alignItems: 'center',
  },
  recordingIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 32,
    backgroundColor: 'rgba(255, 59, 48, 0.1)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  recordingDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#FF3B30',
    marginRight: 8,
  },
  recordingText: {
    fontSize: 16,
    color: '#FF3B30',
    fontWeight: '600',
  },
  stopButton: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#1C1C1E',
    justifyContent: 'center',
    alignItems: 'center',
  },
  playbackContainer: {
    alignItems: 'center',
    width: '100%',
  },
  playButton: {
    marginBottom: 16,
  },
  mediaUriText: {
    color: '#8E8E93',
    marginBottom: 32,
    fontSize: 15,
  },
  retakeButton: {
    paddingVertical: 10,
    paddingHorizontal: 20,
    backgroundColor: '#F2F2F7',
    borderRadius: 20,
  },
  retakeText: {
    color: '#FF3B30',
    fontSize: 15,
    fontWeight: '600',
  },
  cameraContainer: {
    width: '100%',
    height: 460,
    borderRadius: 24,
    overflow: 'hidden',
    backgroundColor: '#000',
  },
  webCameraPlaceholder: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F2F2F7',
  },
  webPlaceholderText: {
    marginTop: 16,
    color: '#8E8E93',
    textAlign: 'center',
    width: '80%',
  },
  camera: {
    flex: 1,
  },
  cameraControls: {
    flex: 1,
    backgroundColor: 'transparent',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'flex-end',
    marginBottom: 40,
  },
  videoRecordButton: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 6,
    borderColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  videoRecordIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#FF3B30',
  },
  videoStopButton: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 6,
    borderColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  videoStopIcon: {
    width: 36,
    height: 36,
    borderRadius: 6,
    backgroundColor: '#FF3B30',
  },
  videoPreviewContainer: {
    width: '100%',
    height: 460,
    borderRadius: 24,
    overflow: 'hidden',
    position: 'relative',
  },
  video: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  retakeButtonOverlay: {
    position: 'absolute',
    bottom: 24,
    alignSelf: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 20,
  },
  retakeTextOverlay: {
    color: '#fff',
    fontWeight: '600',
  },
});
