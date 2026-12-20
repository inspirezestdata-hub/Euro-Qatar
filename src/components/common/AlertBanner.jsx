import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { COLORS, RADIUS } from '../../theme/tokens';

const VARIANT_CONFIG = {
  error: {
    bg: COLORS.redBg,
    border: COLORS.redBorder,
    text: COLORS.redText,
    Icon: AlertCircle,
  },
  warning: {
    bg: COLORS.amberBg,
    border: COLORS.amberBorder,
    text: COLORS.amberText,
    Icon: AlertTriangle,
  },
  success: {
    bg: COLORS.emeraldBg,
    border: COLORS.emeraldBorder,
    text: COLORS.emeraldText,
    Icon: CheckCircle2,
  },
  info: {
    bg: COLORS.surfaceMuted,
    border: COLORS.border,
    text: COLORS.textPrimary,
    Icon: Info,
  },
};

export function AlertBanner({ variant = 'info', title, message, onDismiss, style }) {
  const cfg = VARIANT_CONFIG[variant] || VARIANT_CONFIG.info;
  const { Icon } = cfg;

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: cfg.bg, borderColor: cfg.border },
        style,
      ]}
      accessibilityRole={variant === 'error' ? 'alert' : 'text'}
    >
      <Icon size={18} color={cfg.text} style={styles.icon} />
      <View style={styles.content}>
        {title ? <Text style={[styles.title, { color: cfg.text }]}>{title}</Text> : null}
        {message ? <Text style={[styles.message, { color: cfg.text }]}>{message}</Text> : null}
      </View>
      {onDismiss ? (
        <Pressable
          onPress={onDismiss}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Dismiss alert"
          style={styles.dismissBtn}
        >
          <X size={16} color={cfg.text} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
  },
  icon: {
    marginTop: 2,
  },
  content: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 18,
  },
  message: {
    fontSize: 13,
    lineHeight: 18,
  },
  dismissBtn: {
    padding: 4,
  },
});
