import React from 'react';
import {
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { usePreferences } from '@/context/PreferencesContext';
import { useLanguage } from '@/context/LanguageContext';
import { GoogleSignInButton } from './GoogleSignInButton';

interface GoogleLoginPromptModalProps {
  visible: boolean;
  reason?: string | null;
  errorMessage?: string | null;
  loading?: boolean;
  asOverlay?: boolean;
  onSignIn: () => void;
  onDismiss: () => void;
}

export function GoogleLoginPromptModal({
  visible,
  reason,
  errorMessage,
  loading = false,
  asOverlay = false,
  onSignIn,
  onDismiss,
}: GoogleLoginPromptModalProps) {
  const { palette } = usePreferences();
  const { isTelugu } = useLanguage();

  if (!visible) return null;

  const defaultReason = isTelugu
    ? 'వార్తలను సేవ్ చేయడానికి, వ్యాఖ్యానించడానికి మరియు మీ చరిత్రను చూడటానికి Google తో సైన్ ఇన్ చేయండి.'
    : 'Sign in with Google to save stories, post comments, and sync your reading history.';

  const content = (
    <View style={styles.backdrop}>
      <View
        style={[
          styles.card,
          { backgroundColor: palette.surface, borderColor: palette.border },
        ]}>
        <View style={styles.headerRow}>
          <View style={styles.iconBadge}>
            <Ionicons
              name="person-circle-outline"
              size={26}
              color={palette.isDark ? '#3B82F6' : '#2563EB'}
            />
          </View>
          <TouchableOpacity
            onPress={onDismiss}
            disabled={loading}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityLabel="Close sign in prompt">
            <Ionicons name="close" size={22} color={palette.textMuted} />
          </TouchableOpacity>
        </View>

        <Text style={[styles.title, { color: palette.textPrimary }]}>
          {isTelugu ? 'సైన్ ఇన్ అవసరం' : 'Sign in to Continue'}
        </Text>

        <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
          {reason || defaultReason}
        </Text>

        {errorMessage ? (
          <View style={styles.errorBox}>
            <Ionicons name="alert-circle" size={17} color="#EF4444" />
            <Text style={styles.errorText}>{errorMessage}</Text>
          </View>
        ) : null}

        <GoogleSignInButton
          onPress={onSignIn}
          loading={loading}
          label={isTelugu ? 'Google తో సైన్ ఇన్ చేయండి' : 'Sign in with Google'}
          style={styles.googleBtn}
        />

        <TouchableOpacity
          style={styles.cancelBtn}
          onPress={onDismiss}
          disabled={loading}
          activeOpacity={0.7}>
          <Text style={[styles.cancelText, { color: palette.textMuted }]}>
            {isTelugu ? 'గెస్ట్‌గా చదవడం కొనసాగించండి' : 'Continue Reading as Guest'}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  if (asOverlay) {
    return <View style={styles.inlineOverlay}>{content}</View>;
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => {
        if (!loading) onDismiss();
      }}>
      {content}
    </Modal>
  );
}

const styles = StyleSheet.create({
  inlineOverlay: {
    ...StyleSheet.absoluteFill,
    zIndex: 999,
    elevation: 30,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    borderRadius: 20,
    borderWidth: 1,
    padding: 22,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  iconBadge: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(37, 99, 235, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 19,
    fontWeight: '800',
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 18,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.3)',
    borderRadius: 12,
    padding: 10,
    marginBottom: 14,
  },
  errorText: {
    flex: 1,
    color: '#EF4444',
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  googleBtn: {
    marginBottom: 12,
  },
  cancelBtn: {
    alignItems: 'center',
    paddingVertical: 10,
  },
  cancelText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
});
