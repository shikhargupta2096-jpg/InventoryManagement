# Lighting Inventory Management (`v0.2.0-alpha`)

Mobile inventory management application for a lighting business, built with React Native and Expo (**SDK 58**).

> **Status:** Active Alpha. Full interactive UI, dual themes, configurable categories, live Demo Mode CRUD, quote sharing, and CSV export are complete. Connects to Cloud Firestore when `EXPO_PUBLIC_FIREBASE_*` environment variables are provided, and falls back instantaneously to in-memory Demo Mode otherwise.

## Key Features
- **Dual Themes with Persistence:** **Minimal Dark** (`#0A0A0A`) and **Warm Showroom Light** (`#F7F5F0`) with monochrome ink primary controls, warm amber reserved strictly for low-stock warnings and Kelvin lighting glows, and a 3-state **Dark / Light / Auto** toggle saved via AsyncStorage.
- **Typography & Motion:** `Plus Jakarta Sans` font, spring-animated **floating bottom dock** with soft gradient fade, fast **sliding pill transitions** across every tab/segmented control/chip selector, animated numeric counters, GPU-accelerated progress bars, and scroll-linked Overview header collapse.
- **Lighting-Specific Catalog:** Tracks **wattage**, **color temperature** (`2700K`–`6500K` with subtle **Kelvin glow strips** on cards), and **finish** across both **List** and **2-column Showroom Grid** views.
- **Smart Inventory Workflows:**
  - **Quick & Bulk Stock Adjustments:** Inline `− / +` steppers plus a tap-on-number **Bulk Stock Modal** (`+ Add` / `− Remove` / `Set` with presets and live preview).
  - **Product Detail & Share Quote Sheet:** Swipe-to-dismiss bottom sheet with read-only metrics (`Unit price`, `In stock`, `Stock value`), live quote calculator, and one-tap **Share Quote** (WhatsApp / SMS / Mail).
  - **Floating `+` Speed-Dial Menu:** Instant frame-0 menu with **Add Product** and **Add Category**.
  - **Configurable Categories:** Add, rename (auto-updates linked products), pick icons, and delete categories with **Undo** toasts.
  - **Floating Undo Toasts:** Restores deleted products/categories and reverts stock-to-zero or bulk updates.
- **Settings & Export:** Persistent currency (`₹ INR` default with `en-IN` grouping, `$ USD`, `€ EUR`), default min-stock alert threshold, sync status, **CSV export** via native Share, and **Reset Demo Data**.

## Tech Stack
- **Expo:** `~58.1.5` (React Native `0.88.2`, React `19.3.0`)
- **Navigation:** `@react-navigation/native` (`^7.3.11`), `@react-navigation/native-stack` (`^7.18.3`), `@react-navigation/bottom-tabs` (`^7.24.0`)
- **UI & Motion:** `expo-linear-gradient`, `expo-haptics`, `expo-font`, `@expo-google-fonts/plus-jakarta-sans`, `@expo/vector-icons`, `react-native-safe-area-context`, `react-native-screens`
- **Persistence & Backend:** `@react-native-async-storage/async-storage` (`2.2.0`), Firebase Cloud Firestore (`firebase@^12.16.0`)

## Project Structure
```text
App.js                                    # Root providers, floating dock & modal stack
src/
  config/firebase.js                      # Env-driven Firebase initialization & Demo detection
  context/
    InventoryContext.js                   # Live Firestore onSnapshot + in-memory Demo CRUD
    ThemeContext.js                       # Dark / Light / Auto state + AsyncStorage
    SettingsContext.js                    # Currency & default min-stock alert + AsyncStorage
    ToastContext.js                       # Floating toast notifications with Undo actions
  screens/
    DashboardScreen.js                    # Overview KPIs, Needs Attention & interactive By Category
    InventoryListScreen.js                # Search, dynamic filter chips, sort & List/Grid toggle
    AlertsScreen.js                       # Dedicated All / Out / Low alert triage tab
    AddProductScreen.js                   # Add / Edit product form with lighting specs
    CategoryManagerScreen.js              # Add, edit (with icon picker) & delete categories
    SettingsScreen.js                     # Appearance, currency, default threshold, CSV export & sync
  components/
    FloatingTabBar.js                     # Sliding pill dock with bottom fade gradient
    FloatingAddMenu.js                    # Frame-0 speed-dial FAB (Add Product / Add Category)
    ProductCard.js                        # Decluttered list row with Kelvin glow & reorder bar
    ProductGridCard.js                    # 2-column showroom grid card
    ProductDetailSheet.js                 # Swipeable detail sheet with Quote calculator & Share
    StockAdjustModal.js                   # Bulk + Add / − Remove / Set modal
    SlidingSegmentedControl.js            # Fast spring sliding segmented tabs
    SlidingChipGroup.js                   # 2D spring sliding chip & icon grid highlight
    AnimatedNumber.js                     # Cubic ease-out counter
    AnimatedProgressBar.js                # Native-driver sliding progress bar
    StatusPill.js, SkeletonList.js, EmptyState.js
  utils/
    theme.js                              # Minimal Dark & Warm Showroom Light design tokens
    constants.js                          # Currencies, Kelvin metadata, helpers & demo seed data
```

## Getting Started
```bash
npm install
npx expo start --clear
```
Scan the QR code with **Expo Go** (SDK 58 compatible) on iOS or Android.

If your phone and PC aren't on the same local Wi-Fi network (or a firewall/VPN blocks port `8081`), run:
```bash
npx expo start --tunnel --clear
```

## Firebase Setup (Optional)
The app runs immediately in **Local Demo Mode** with sample lighting fixtures. To enable real-time **Cloud Firestore** sync across devices, set these environment variables (for example in a local `.env` file) and restart Metro with `--clear`:
```env
EXPO_PUBLIC_FIREBASE_API_KEY=your_api_key
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
EXPO_PUBLIC_FIREBASE_PROJECT_ID=your_project_id
EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=your_project.appspot.com
EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
EXPO_PUBLIC_FIREBASE_APP_ID=your_app_id
```
The app syncs the `products` and `categories` collections via real-time `onSnapshot` listeners.
