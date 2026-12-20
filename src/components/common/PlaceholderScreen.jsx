import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { COLORS, RADIUS } from '../../theme/tokens';

export function PlaceholderScreen({
  title,
  description,
  phase,
  icon: Icon,
  plannedCapabilities = [],
}) {
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.headerRow}>
        {Icon ? (
          <View style={styles.iconBox}>
            <Icon size={20} color={COLORS.textPrimary} />
          </View>
        ) : null}
        <View style={styles.headerText}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.description}>{description}</Text>
        </View>
      </View>

      {phase ? (
        <View style={styles.phaseBadge}>
          <Text style={styles.phaseText}>Scheduled: {phase}</Text>
        </View>
      ) : null}

      <View style={styles.card}>
        <Text style={styles.cardHeading}>Module Ready in Mobile App Shell</Text>
        <Text style={styles.cardBody}>
          This screen is wired into the Android Manager App navigation. Live Firestore workflows
          will be implemented here in {phase || 'the upcoming phase'}.
        </Text>

        {plannedCapabilities.map((item) => (
          <View key={item} style={styles.listItem}>
            <View style={styles.dot} />
            <Text style={styles.listText}>{item}</Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  content: {
    padding: 16,
    gap: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: {
    flex: 1,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  description: {
    marginTop: 2,
    fontSize: 13,
    lineHeight: 18,
    color: COLORS.textSecondary,
  },
  phaseBadge: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  phaseText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    gap: 10,
  },
  cardHeading: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    color: COLORS.textMuted,
  },
  cardBody: {
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.textSecondary,
  },
  listItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    padding: 10,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.primary,
    marginTop: 6,
  },
  listText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    color: COLORS.textPrimary,
  },
});
