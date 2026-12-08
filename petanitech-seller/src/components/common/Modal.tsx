import React from 'react';
import {
  Modal as RNModal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { X } from 'lucide-react-native';
import { useTheme } from '@/theme/ThemeContext';
import { typography } from '@/theme/typography';

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  children: React.ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl';
}

const getMaxWidth = (maxWidth?: 'sm' | 'md' | 'lg' | 'xl') => {
  switch (maxWidth) {
    case 'sm':
      return 360;
    case 'md':
      return 420;
    case 'lg':
      return 500;
    case 'xl':
      return 560;
    default:
      return 480;
  }
};

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  description,
  children,
  maxWidth,
}) => {
  const { isDark } = useTheme();

  return (
    <RNModal
      visible={isOpen}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={[
          styles.backdrop,
          {
            backgroundColor: isDark
              ? 'rgba(11, 32, 20, 0.78)'
              : 'rgba(24, 51, 38, 0.55)',
          },
        ]}
      >
        <TouchableOpacity
          activeOpacity={1}
          onPress={onClose}
          style={styles.touchableBackground}
        />

        <View
          style={[
            styles.dialog,
            {
              maxWidth: getMaxWidth(maxWidth),
              backgroundColor: isDark ? 'rgba(22, 58, 38, 0.98)' : '#FFFFFF',
              borderColor: isDark ? 'rgba(209, 245, 232, 0.22)' : '#DDE8E0',
            },
          ]}
        >
          {/* Top Hairline Sheen Line */}
          <View
            pointerEvents="none"
            style={[
              styles.sheenLine,
              {
                backgroundColor: isDark
                  ? 'rgba(255, 255, 255, 0.18)'
                  : 'rgba(255, 255, 255, 0.95)',
              },
            ]}
          />

          {/* Header */}
          <View
            style={[
              styles.header,
              {
                borderBottomColor:
                  title || description
                    ? isDark
                      ? 'rgba(209, 245, 232, 0.14)'
                      : '#EFF4F0'
                    : 'transparent',
              },
            ]}
          >
            <View style={styles.headerText}>
              {title ? (
                <Text
                  style={[
                    styles.title,
                    { color: isDark ? '#FFFFFF' : '#183326' },
                  ]}
                >
                  {title}
                </Text>
              ) : null}
              {description ? (
                <Text
                  style={[
                    styles.description,
                    { color: isDark ? '#D1F5E8' : '#64746A' },
                  ]}
                >
                  {description}
                </Text>
              ) : null}
            </View>
            <TouchableOpacity
              onPress={onClose}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              style={[
                styles.closeButton,
                {
                  backgroundColor: isDark
                    ? 'rgba(255, 255, 255, 0.10)'
                    : '#F2FBF5',
                },
              ]}
              activeOpacity={0.75}
            >
              <X size={18} color={isDark ? '#D1F5E8' : '#64746A'} />
            </TouchableOpacity>
          </View>

          {/* Body */}
          <ScrollView
            style={styles.body}
            contentContainerStyle={styles.bodyContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </RNModal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  touchableBackground: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  dialog: {
    width: '100%',
    maxHeight: '88%',
    borderRadius: 24,
    overflow: 'hidden',
    position: 'relative',
    shadowColor: '#183326',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 18,
    elevation: 8,
    borderWidth: 1.5,
  },
  sheenLine: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 1.5,
    zIndex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 14,
    borderBottomWidth: 1,
    gap: 8,
  },
  headerText: {
    flex: 1,
    gap: 3,
    minWidth: 0,
  },
  title: {
    fontSize: 16.5,
    fontWeight: '800',
    fontFamily: typography.fontFamily.bold,
    letterSpacing: -0.2,
  },
  description: {
    fontSize: 12,
    fontFamily: typography.fontFamily.regular,
    lineHeight: 17,
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  body: {
    flexShrink: 1,
    width: '100%',
  },
  bodyContent: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 22,
  },
});
