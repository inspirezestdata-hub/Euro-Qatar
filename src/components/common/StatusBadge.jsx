import { StyleSheet, Text, View } from 'react-native';
import { BOOKING_STATUS, BOOKING_STATUS_LABELS } from '../../constants/collections';
import { COLORS, RADIUS } from '../../theme/tokens';

const STATUS_STYLES = {
  [BOOKING_STATUS.PENDING_REVIEW]: {
    bg: COLORS.amberBg,
    border: COLORS.amberBorder,
    text: COLORS.amberText,
  },
  [BOOKING_STATUS.CONFIRMED]: {
    bg: COLORS.blueBg,
    border: COLORS.blueBorder,
    text: COLORS.blueText,
  },
  [BOOKING_STATUS.ASSIGNED]: {
    bg: COLORS.indigoBg,
    border: COLORS.indigoBorder,
    text: COLORS.indigoText,
  },
  [BOOKING_STATUS.COMPLETED]: {
    bg: COLORS.emeraldBg,
    border: COLORS.emeraldBorder,
    text: COLORS.emeraldText,
  },
  [BOOKING_STATUS.CANCELLED]: {
    bg: COLORS.surfaceMuted,
    border: COLORS.border,
    text: COLORS.textMuted,
  },
};

const PARSING_LABELS = {
  parsed: 'Parsed',
  verified: 'Verified',
  manual: 'Manual Entry',
  needs_review: 'Needs Review',
  incomplete: 'Incomplete',
  failed: 'Failed',
  duplicate: 'Duplicate',
  received: 'Received',
};

const PARSING_STYLES = {
  parsed: { bg: COLORS.emeraldBg, border: COLORS.emeraldBorder, text: COLORS.emeraldText },
  verified: { bg: COLORS.emeraldBg, border: COLORS.emeraldBorder, text: COLORS.emeraldText },
  manual: { bg: COLORS.surfaceMuted, border: COLORS.border, text: COLORS.textSecondary },
  needs_review: { bg: COLORS.amberBg, border: COLORS.amberBorder, text: COLORS.amberText },
  incomplete: { bg: COLORS.amberBg, border: COLORS.amberBorder, text: COLORS.amberText },
  failed: { bg: COLORS.redBg, border: COLORS.redBorder, text: COLORS.redText },
  duplicate: { bg: COLORS.surfaceMuted, border: COLORS.border, text: COLORS.textMuted },
  received: { bg: COLORS.blueBg, border: COLORS.blueBorder, text: COLORS.blueText },
};

export function BookingStatusBadge({ status }) {
  const label = BOOKING_STATUS_LABELS[status] || status || 'Unknown';
  const palette = STATUS_STYLES[status] || {
    bg: COLORS.surfaceMuted,
    border: COLORS.border,
    text: COLORS.textSecondary,
  };

  return (
    <View style={[styles.badge, { backgroundColor: palette.bg, borderColor: palette.border }]}>
      <Text style={[styles.label, { color: palette.text }]}>{label}</Text>
    </View>
  );
}

export function ParsingStatusBadge({ status }) {
  if (!status) return null;
  const label = PARSING_LABELS[status] || status;
  const palette = PARSING_STYLES[status] || {
    bg: COLORS.surfaceMuted,
    border: COLORS.border,
    text: COLORS.textSecondary,
  };

  return (
    <View style={[styles.badge, { backgroundColor: palette.bg, borderColor: palette.border }]}>
      <Text style={[styles.smallLabel, { color: palette.text }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 8,
    paddingVertical: 3,
    alignSelf: 'flex-start',
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
  },
  smallLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
});
