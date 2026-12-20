import {
  ChevronRight,
  FileText,
  LogOut,
  MessageSquareText,
  Route,
  Settings,
  ShieldCheck,
  Users,
} from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { DemoModeBanner } from '../components/common/DemoModeBanner';
import { ROUTES } from '../constants/navigation';
import { useAuth } from '../context/AuthContext';
import { COLORS, RADIUS } from '../theme/tokens';

const MENU_ITEMS = [
  {
    route: ROUTES.INBOX,
    title: 'WhatsApp Inbox',
    subtitle: 'Inspect incoming messages and parsing status',
    icon: MessageSquareText,
  },
  {
    route: ROUTES.EMPLOYEES,
    title: 'Employees',
    subtitle: 'Reusable employee directory, shops & pickup locations',
    icon: Users,
  },
  {
    route: ROUTES.ASSIGNMENTS,
    title: 'Driver Assignments',
    subtitle: 'Group bookings by time & area and assign drivers',
    icon: Route,
  },
  {
    route: ROUTES.REPORTS,
    title: 'PDF Reports',
    subtitle: 'Generate and share daily, weekly & driver PDFs',
    icon: FileText,
  },
  {
    route: ROUTES.SETTINGS,
    title: 'Settings',
    subtitle: 'Manager account, timezone & Firebase Android config',
    icon: Settings,
  },
];

export function MoreScreen({ navigation }) {
  const { managerProfile, user, logout, isDemoMode } = useAuth();
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await logout();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <DemoModeBanner />
      <View style={styles.profileCard}>
        <View style={styles.profileIcon}>
          <ShieldCheck size={22} color={COLORS.onPrimary} />
        </View>
        <View style={styles.profileInfo}>
          <Text style={styles.profileName}>
            {managerProfile?.name || user?.displayName || 'Portal Manager'}
          </Text>
          <Text style={styles.profileEmail}>
            {managerProfile?.email || user?.email || 'Authenticated Manager'}
          </Text>
        </View>
        <View style={styles.roleBadge}>
          <Text style={styles.roleText}>{isDemoMode ? 'Demo' : 'Manager'}</Text>
        </View>
      </View>

      <View style={styles.menuCard}>
        {MENU_ITEMS.map((item, idx) => {
          const Icon = item.icon;
          return (
            <Pressable
              key={item.route}
              onPress={() => navigation.navigate(item.route)}
              style={({ pressed }) => [
                styles.menuRow,
                idx > 0 && styles.menuDivider,
                pressed && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel={item.title}
            >
              <View style={styles.menuIconWrap}>
                <Icon size={18} color={COLORS.textPrimary} />
              </View>
              <View style={styles.menuTextCol}>
                <Text style={styles.menuTitle}>{item.title}</Text>
                <Text style={styles.menuSubtitle}>{item.subtitle}</Text>
              </View>
              <ChevronRight size={18} color={COLORS.textMuted} />
            </Pressable>
          );
        })}
      </View>

      <Pressable
        onPress={handleSignOut}
        disabled={signingOut}
        style={[styles.signOutBtn, signingOut && styles.disabled]}
        accessibilityRole="button"
        accessibilityLabel="Sign out"
      >
        <LogOut size={18} color={COLORS.redText} />
        <Text style={styles.signOutText}>
          {signingOut ? 'Signing out...' : 'Sign out'}
        </Text>
      </Pressable>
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
    gap: 16,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: 14,
  },
  profileIcon: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileInfo: {
    flex: 1,
  },
  profileName: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  profileEmail: {
    marginTop: 2,
    fontSize: 12,
    color: COLORS.textMuted,
  },
  roleBadge: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  roleText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  menuCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    overflow: 'hidden',
  },
  menuRow: {
    minHeight: 62,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  menuDivider: {
    borderTopWidth: 1,
    borderTopColor: COLORS.surfaceMuted,
  },
  pressed: {
    backgroundColor: COLORS.surfaceMuted,
  },
  menuIconWrap: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuTextCol: {
    flex: 1,
  },
  menuTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  menuSubtitle: {
    marginTop: 2,
    fontSize: 12,
    color: COLORS.textMuted,
  },
  signOutBtn: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.redBorder,
    backgroundColor: COLORS.redBg,
  },
  signOutText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.redText,
  },
  disabled: {
    opacity: 0.6,
  },
});
