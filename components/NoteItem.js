import React, { useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform, Animated } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const NoteItem = ({ note, onPress }) => {
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const noteType = note.type || 'text';

  const handlePressIn = () => {
    Animated.spring(scaleAnim, {
      toValue: 0.96,
      useNativeDriver: true,
      speed: 20,
      bounciness: 10,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      useNativeDriver: true,
      speed: 20,
      bounciness: 10,
    }).start();
  };

  // Format date nicely
  const formatDate = (isoString) => {
    if (!isoString) return '';
    const date = new Date(isoString);
    if (isNaN(date.getTime())) return '';
    
    const now = new Date();
    const isToday = date.getDate() === now.getDate() && 
                    date.getMonth() === now.getMonth() && 
                    date.getFullYear() === now.getFullYear();
    
    if (isToday) {
      return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    }
    return date.toLocaleDateString('en-US', { 
      month: 'short', 
      day: 'numeric',
    });
  };

  const getIconName = () => {
    switch (note.type) {
      case 'audio': return 'mic';
      case 'video': return 'videocam';
      default: return 'document-text';
    }
  };

  const getIconColor = () => {
    switch (note.type) {
      case 'audio': return '#FF9500'; // Orange
      case 'video': return '#5856D6'; // Purple
      default: return '#8E8E93'; // Gray
    }
  };

  const getPreviewText = () => {
    switch (note.type) {
      case 'audio': return 'Audio Note';
      case 'video': return 'Video Note';
      default: return note.content;
    }
  };

  return (
    <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
      <TouchableOpacity 
        style={styles.container} 
        onPress={() => onPress(note)}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        activeOpacity={1}
      >
        <View style={styles.contentContainer}>
          <View style={styles.headerRow}>
            <Text style={styles.title} numberOfLines={1}>{note.title}</Text>
            <Text style={styles.date}>{formatDate(note.updatedAt)}</Text>
          </View>
          
          <Text style={[styles.body, noteType !== 'text' && styles.mediaText]} numberOfLines={2}>
            {getPreviewText()}
          </Text>

          <View style={styles.footer}>
            <View style={[styles.typeTag, { backgroundColor: getIconColor() + '15' }]}>
              <Ionicons name={getIconName()} size={12} color={getIconColor()} style={styles.icon} />
              <Text style={[styles.typeText, { color: getIconColor() }]}>
                {noteType.charAt(0).toUpperCase() + noteType.slice(1)}
              </Text>
            </View>
          </View>
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    marginBottom: 16,
    padding: 20,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.06,
        shadowRadius: 16,
      },
      android: {
        elevation: 3,
      },
      web: {
        boxShadow: '0px 4px 20px rgba(0, 0, 0, 0.05)',
      }
    }),
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.03)',
  },
  contentContainer: {
    flex: 1,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  title: {
    fontSize: 19,
    fontWeight: '700',
    color: '#1C1C1E',
    letterSpacing: -0.4,
    flex: 1,
    marginRight: 10,
  },
  date: {
    fontSize: 13,
    color: '#AEAEB2',
    fontWeight: '500',
  },
  body: {
    fontSize: 15,
    color: '#636366',
    marginBottom: 16,
    lineHeight: 22,
  },
  mediaText: {
    fontStyle: 'italic',
    color: '#8E8E93',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
  },
  typeTag: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
  },
  icon: {
    marginRight: 6,
  },
  typeText: {
    fontSize: 12,
    fontWeight: '600',
  },
});

export default NoteItem;
