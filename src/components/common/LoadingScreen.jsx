import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../../theme/tokens';

export function LoadingScreen({ label = 'Loading...', fullScreen = false }) {
  return (
    <View style={[styles.container, fullScreen && styles.fullScreen]} accessibilityRole="progressbar">
      <ActivityIndicator size="large" color={COLORS.primary} />
      {label ? <Text style={styles.label}>{label}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    paddingHorizontal: 20,
    gap: 12,
  },
  fullScreen: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.textMuted,
    textAlign: 'center',
  },
});
