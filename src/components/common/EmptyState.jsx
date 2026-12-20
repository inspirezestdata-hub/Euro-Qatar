import { StyleSheet, Text, View } from 'react-native';
import { COLORS, RADIUS } from '../../theme/tokens';

export function EmptyState({ icon: Icon, title, description, action = null, compact = false }) {
  return (
    <View style={[styles.container, compact && styles.compact]}>
      {Icon ? (
        <View style={styles.iconWrap}>
          <Icon size={22} color={COLORS.textMuted} />
        </View>
      ) : null}
      <Text style={styles.title}>{title}</Text>
      {description ? <Text style={styles.description}>{description}</Text> : null}
      {action ? <View style={styles.actionWrap}>{action}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    paddingVertical: 32,
    paddingHorizontal: 20,
  },
  compact: {
    paddingVertical: 22,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  title: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  description: {
    marginTop: 4,
    fontSize: 13,
    lineHeight: 18,
    color: COLORS.textMuted,
    textAlign: 'center',
  },
  actionWrap: {
    marginTop: 14,
  },
});
