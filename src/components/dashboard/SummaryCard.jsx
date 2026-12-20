import { Pressable, StyleSheet, Text, View } from 'react-native';
import { COLORS, RADIUS } from '../../theme/tokens';

const TONE_MAP = {
  default: { bg: COLORS.surfaceMuted, border: COLORS.border, icon: COLORS.textSecondary },
  amber: { bg: COLORS.amberBg, border: COLORS.amberBorder, icon: COLORS.amberText },
  blue: { bg: COLORS.blueBg, border: COLORS.blueBorder, icon: COLORS.blueText },
  indigo: { bg: COLORS.indigoBg, border: COLORS.indigoBorder, icon: COLORS.indigoText },
  emerald: { bg: COLORS.emeraldBg, border: COLORS.emeraldBorder, icon: COLORS.emeraldText },
};

export function SummaryCard({
  title,
  value,
  subtitle,
  icon: Icon,
  onPress,
  accentTone = 'default',
  style,
}) {
  const tone = TONE_MAP[accentTone] || TONE_MAP.default;

  const content = (
    <View style={styles.inner}>
      <View style={styles.textCol}>
        <Text style={styles.title} numberOfLines={2}>
          {title}
        </Text>
        <Text style={styles.value}>{value}</Text>
        {subtitle ? (
          <Text style={styles.subtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {Icon ? (
        <View style={[styles.iconBox, { backgroundColor: tone.bg, borderColor: tone.border }]}>
          <Icon size={18} color={tone.icon} />
        </View>
      ) : null}
    </View>
  );

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [styles.card, pressed && styles.pressed, style]}
        accessibilityRole="button"
        accessibilityLabel={`${title}: ${value}`}
      >
        {content}
      </Pressable>
    );
  }

  return <View style={[styles.card, style]}>{content}</View>;
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
  },
  pressed: {
    backgroundColor: COLORS.surfaceMuted,
  },
  inner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  textCol: {
    flex: 1,
  },
  title: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    color: COLORS.textMuted,
  },
  value: {
    marginTop: 6,
    fontSize: 24,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  subtitle: {
    marginTop: 4,
    fontSize: 11,
    color: COLORS.textMuted,
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
