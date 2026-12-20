import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import {
  CalendarDays,
  CarFront,
  ClipboardList,
  LayoutDashboard,
  Menu,
} from 'lucide-react-native';
import { LoadingScreen } from '../components/common/LoadingScreen';
import { ROUTES } from '../constants/navigation';
import { useAuth } from '../context/AuthContext';
import { AssignmentsScreen } from '../screens/AssignmentsScreen';
import { BookingsScreen } from '../screens/BookingsScreen';
import { DashboardScreen } from '../screens/DashboardScreen';
import { DriversScreen } from '../screens/DriversScreen';
import { EmployeesScreen } from '../screens/EmployeesScreen';
import { InboxScreen } from '../screens/InboxScreen';
import { LoginScreen } from '../screens/LoginScreen';
import { MoreScreen } from '../screens/MoreScreen';
import { ReportsScreen } from '../screens/ReportsScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import { WeeklyScheduleScreen } from '../screens/WeeklyScheduleScreen';
import { COLORS } from '../theme/tokens';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={{
        headerStyle: {
          backgroundColor: COLORS.surface,
        },
        headerShadowVisible: true,
        headerTitleStyle: {
          fontSize: 17,
          fontWeight: '700',
          color: COLORS.textPrimary,
        },
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: COLORS.textMuted,
        tabBarStyle: {
          backgroundColor: COLORS.surface,
          borderTopColor: COLORS.border,
          height: 62,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
      }}
    >
      <Tab.Screen
        name={ROUTES.DASHBOARD}
        component={DashboardScreen}
        options={{
          title: 'Dashboard',
          tabBarIcon: ({ color, size }) => <LayoutDashboard size={size} color={color} />,
        }}
      />
      <Tab.Screen
        name={ROUTES.BOOKINGS}
        component={BookingsScreen}
        options={{
          title: 'Bookings',
          headerShown: false,
          tabBarIcon: ({ color, size }) => <ClipboardList size={size} color={color} />,
        }}
      />
      <Tab.Screen
        name={ROUTES.WEEKLY_SCHEDULE}
        component={WeeklyScheduleScreen}
        options={{
          title: 'Schedule',
          tabBarIcon: ({ color, size }) => <CalendarDays size={size} color={color} />,
        }}
      />
      <Tab.Screen
        name={ROUTES.DRIVERS}
        component={DriversScreen}
        options={{
          title: 'Drivers',
          tabBarIcon: ({ color, size }) => <CarFront size={size} color={color} />,
        }}
      />
      <Tab.Screen
        name={ROUTES.MORE}
        component={MoreScreen}
        options={{
          title: 'More',
          tabBarIcon: ({ color, size }) => <Menu size={size} color={color} />,
        }}
      />
    </Tab.Navigator>
  );
}

export function AppNavigator() {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return <LoadingScreen fullScreen label="Verifying manager session..." />;
  }

  return (
    <NavigationContainer>
      <Stack.Navigator
        screenOptions={{
          headerStyle: { backgroundColor: COLORS.surface },
          headerTintColor: COLORS.textPrimary,
          headerTitleStyle: { fontWeight: '700', fontSize: 17 },
        }}
      >
        {!isAuthenticated ? (
          <Stack.Screen
            name={ROUTES.LOGIN}
            component={LoginScreen}
            options={{ headerShown: false }}
          />
        ) : (
          <>
            <Stack.Screen
              name={ROUTES.MAIN_TABS}
              component={MainTabs}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name={ROUTES.INBOX}
              component={InboxScreen}
              options={{ title: 'WhatsApp Inbox' }}
            />
            <Stack.Screen
              name={ROUTES.EMPLOYEES}
              component={EmployeesScreen}
              options={{ title: 'Employees' }}
            />
            <Stack.Screen
              name={ROUTES.ASSIGNMENTS}
              component={AssignmentsScreen}
              options={{ title: 'Driver Assignments' }}
            />
            <Stack.Screen
              name={ROUTES.REPORTS}
              component={ReportsScreen}
              options={{ title: 'PDF Reports' }}
            />
            <Stack.Screen
              name={ROUTES.SETTINGS}
              component={SettingsScreen}
              options={{ title: 'Settings' }}
            />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
