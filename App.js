import React, { useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import {
  NavigationContainer,
  DarkTheme,
  DefaultTheme,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { BlurTargetView } from 'expo-blur';
import { useFonts } from 'expo-font';
import { PlusJakartaSans_400Regular } from '@expo-google-fonts/plus-jakarta-sans/400Regular';
import { PlusJakartaSans_500Medium } from '@expo-google-fonts/plus-jakarta-sans/500Medium';
import { PlusJakartaSans_600SemiBold } from '@expo-google-fonts/plus-jakarta-sans/600SemiBold';
import { PlusJakartaSans_700Bold } from '@expo-google-fonts/plus-jakarta-sans/700Bold';
import { CormorantGaramond_400Regular } from '@expo-google-fonts/cormorant-garamond/400Regular';

import { ThemeProvider, useTheme } from './src/context/ThemeContext';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { SettingsProvider } from './src/context/SettingsContext';
import { InventoryProvider, useInventory } from './src/context/InventoryContext';
import { SalesProvider } from './src/context/SalesContext';
import { PurchasesProvider } from './src/context/PurchasesContext';
import { ToastProvider } from './src/context/ToastContext';
import {
  OverlayHostOutlet,
  OverlayHostProvider,
  useOverlayBlurTarget,
} from './src/context/OverlayHostContext';
import FloatingTabBar from './src/components/FloatingTabBar';
import FloatingAddMenu from './src/components/FloatingAddMenu';
import DashboardScreen from './src/screens/DashboardScreen';
import InventoryListScreen from './src/screens/InventoryListScreen';
import AlertsScreen from './src/screens/AlertsScreen';
import AddProductScreen from './src/screens/AddProductScreen';
import CategoryManagerScreen from './src/screens/CategoryManagerScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import ShareCatalogScreen from './src/screens/ShareCatalogScreen';
import RecordSaleScreen from './src/screens/RecordSaleScreen';
import SalesHistoryScreen from './src/screens/SalesHistoryScreen';
import RecordPurchaseScreen from './src/screens/RecordPurchaseScreen';
import PurchaseHistoryScreen from './src/screens/PurchaseHistoryScreen';
import GstReportScreen from './src/screens/GstReportScreen';
import StockHistoryScreen from './src/screens/StockHistoryScreen';
import LoginScreen from './src/screens/LoginScreen';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

function MainTabs({ navigation }) {
  const { stats } = useInventory();
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const closeMenuRef = useRef(null);
  const tabBlurTargetRef = useRef(null);

  return (
    <View style={{ flex: 1 }}>
      <BlurTargetView ref={tabBlurTargetRef} style={{ flex: 1 }}>
        <Tab.Navigator
          tabBar={(props) => (
            <FloatingTabBar
              {...props}
              blurTarget={tabBlurTargetRef}
              dimmed={addMenuOpen}
              onDismissMenu={() => closeMenuRef.current?.()}
            />
          )}
          screenOptions={{
            headerShown: false,
            animation: 'shift',
          }}
        >
          <Tab.Screen name="Dashboard" component={DashboardScreen} />
          <Tab.Screen name="Catalog" component={InventoryListScreen} />
          <Tab.Screen
            name="Alerts"
            component={AlertsScreen}
            options={{
              tabBarBadge: stats.alertCount > 0 ? stats.alertCount : undefined,
            }}
          />
        </Tab.Navigator>
      </BlurTargetView>

      <FloatingAddMenu
        blurTarget={tabBlurTargetRef}
        closeRef={closeMenuRef}
        onOpenChange={setAddMenuOpen}
        onRecordPurchase={() => navigation.navigate('RecordPurchase')}
        onRecordSale={() => navigation.navigate('RecordSale')}
        onAddProduct={() => navigation.navigate('ProductForm')}
        onAddCategory={() => navigation.navigate('CategoryManager')}
      />
    </View>
  );
}

function AppShell() {
  const { theme, isDark } = useTheme();
  const { user, authLoading } = useAuth();
  const rootBlurTargetRef = useOverlayBlurTarget();

  const navTheme = useMemo(() => {
    const base = isDark ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        background: theme.colors.background,
        card: theme.colors.navCard,
        text: theme.colors.text,
        primary: theme.colors.primary,
        border: theme.colors.border,
      },
      fonts: {
        regular: { fontFamily: theme.fonts.regular, fontWeight: '400' },
        medium: { fontFamily: theme.fonts.medium, fontWeight: '500' },
        bold: { fontFamily: theme.fonts.semibold, fontWeight: '600' },
        heavy: { fontFamily: theme.fonts.bold, fontWeight: '700' },
      },
    };
  }, [theme, isDark]);

  if (authLoading) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
        <StatusBar style={isDark ? 'light' : 'dark'} />
      </View>
    );
  }

  if (!user) {
    return (
      <>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <LoginScreen />
      </>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <BlurTargetView ref={rootBlurTargetRef} style={{ flex: 1 }}>
        <NavigationContainer theme={navTheme}>
          <StatusBar style={isDark ? 'light' : 'dark'} />
          <Stack.Navigator
            screenOptions={{
              headerStyle: { backgroundColor: theme.colors.navCard },
              headerTintColor: theme.colors.text,
              headerTitleStyle: {
                fontFamily: theme.fonts.semibold,
                fontSize: 16,
              },
              headerShadowVisible: false,
              contentStyle: { backgroundColor: theme.colors.background },
            }}
          >
            <Stack.Screen
              name="MainTabs"
              component={MainTabs}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="ProductForm"
              component={AddProductScreen}
              options={{
                presentation: 'modal',
                title: 'New Product',
              }}
            />
            <Stack.Screen
              name="CategoryManager"
              component={CategoryManagerScreen}
              options={{
                presentation: 'modal',
                title: 'Categories',
              }}
            />
            <Stack.Screen
              name="Settings"
              component={SettingsScreen}
              options={{
                presentation: 'modal',
                title: 'Settings',
              }}
            />
            <Stack.Screen
              name="ShareCatalog"
              component={ShareCatalogScreen}
              options={{
                presentation: 'modal',
                title: 'Share Catalog PDF',
              }}
            />
            <Stack.Screen
              name="RecordSale"
              component={RecordSaleScreen}
              options={{
                presentation: 'modal',
                title: 'Record Sale',
              }}
            />
            <Stack.Screen
              name="SalesHistory"
              component={SalesHistoryScreen}
              options={{
                presentation: 'modal',
                title: 'Sales History',
              }}
            />
            <Stack.Screen
              name="StockHistory"
              component={StockHistoryScreen}
              options={{
                presentation: 'modal',
                title: 'Stock History',
              }}
            />
            <Stack.Screen
              name="RecordPurchase"
              component={RecordPurchaseScreen}
              options={{
                presentation: 'modal',
                title: 'Record Purchase',
              }}
            />
            <Stack.Screen
              name="PurchaseHistory"
              component={PurchaseHistoryScreen}
              options={{
                presentation: 'modal',
                title: 'Purchase History',
              }}
            />
            <Stack.Screen
              name="GstReport"
              component={GstReportScreen}
              options={{
                presentation: 'modal',
                title: 'Quarterly GST Report',
              }}
            />
          </Stack.Navigator>
        </NavigationContainer>
      </BlurTargetView>
      <OverlayHostOutlet />
    </View>
  );
}

export default function App() {
  const [fontsLoaded] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    CormorantGaramond_400Regular,
  });

  if (!fontsLoaded) {
    return <View style={{ flex: 1, backgroundColor: '#F7F5F0' }} />;
  }

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AuthProvider>
          <SettingsProvider>
            <InventoryProvider>
              <SalesProvider>
                <PurchasesProvider>
                  <OverlayHostProvider>
                    <ToastProvider>
                      <AppShell />
                    </ToastProvider>
                  </OverlayHostProvider>
                </PurchasesProvider>
              </SalesProvider>
            </InventoryProvider>
          </SettingsProvider>
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
