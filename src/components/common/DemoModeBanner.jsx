import { FlaskConical } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useOptionalAuth } from '../../context/AuthContext';
import { COLORS, RADIUS } from '../../theme/tokens';

export function DemoModeBanner() {
  const auth = useOptionalAuth();

  if (!auth?.isDemoMode) return null;

  return (
    <View style={styles.banner}>
      <View style={styles.left}>
        <FlaskConical size={15} color={COLORS.amberText} />
        <Text style={styles.text} numberOfLines={2}>
          Demo Mode · Sample data only (not synced to Firebase)
        </Text>
      </View>
      <Pressable
        onPress={auth.logout}
        style={styles.exitBtn}
        accessibilityRole="button"
        accessibilityLabel="Exit Demo"
      >
        <Text style={styles.exitText}>Exit</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: COLORS.amberBg,
    borderWidth: 1,
    borderColor: COLORS.amberBorder,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  left: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  text: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.amberText,
  },
  exitBtn: {
    borderWidth: 1,
    borderColor: COLORS.amberBorder,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  exitText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.amberText,
  },
});
