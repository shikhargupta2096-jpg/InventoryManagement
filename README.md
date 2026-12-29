# LUMINA — Lighting Inventory Management (`v0.3.0-alpha`)

Mobile inventory, billing, and showroom management app for **LUMINA The Designer Light Store**, built with React Native and Expo (**SDK 58**).

> **Status:** Active Alpha. Full interactive UI, dual themes, Google Sign-In via **Supabase Auth**, real-time Postgres sync, fixture photo uploads via Supabase Storage, customer **Catalog PDF** sharing, multi-item **Sales & GST Invoice PDF** billing, and per-product **Stock History** are complete. Falls back cleanly to in-memory **Demo Mode** when Supabase credentials are not configured.

## Key Features
- **Dual Themes with Persistence:** **Minimal Dark** (`#0A0A0A`) and **Warm Showroom Light** (`#F7F5F0`) with monochrome ink controls, warm amber reserved strictly for low-stock warnings and Kelvin lighting glows, and a 3-state **Dark / Light / Auto** toggle persisted via AsyncStorage.
- **Typography & Motion:** `Plus Jakarta Sans`, spring-animated **floating bottom dock** with gradient fade, fast sliding pill controls across tabs/segments/chips, animated KPI counters, GPU-accelerated progress bars, and scroll-linked Overview header collapse.
- **Lighting-Specific Catalog & Photos:** Tracks **wattage**, **color temperature** (`2700K`–`6500K` with **Kelvin glow strips**), and **finish** across **List** and **2-column Showroom Grid** views. Capture or pick real **fixture photos** via camera/gallery (`expo-image-picker`), uploaded as binary `Uint8Array` to Supabase Storage (`fixture-photos`).
- **Smart Stock Control & History:**
  - Inline `− / +` steppers plus a **Bulk Stock Update** modal (`+ Add` / `− Remove` / `Set` with presets, optional reason chips: `Restock`, `Return`, `Damage`, `Display`, `Count Fix`, and notes).
  - Dedicated per-product **Stock History** screen (opened from `ProductDetailSheet`) logging opening balance, initial stock, rapid `±1` taps (grouped within 15 seconds), bulk adjustments, edits, sales deductions, and voided-sale restorations.
  - Tapping a sale or void entry inside Stock History opens that invoice's detail modal directly for instant viewing or PDF resharing.
- **Customer Quotes & Catalog PDF:**
  - **Product Detail Sheet:** Full-card swipe-down-to-dismiss sheet with read-only metrics, live quote calculator, quick **Sell** shortcut, **Stock history**, and one-tap **Share Quote** (shares Name, SKU, marked-up price, and specs only — no cost/stock/markup leakage).
  - **Configurable Quote Markup:** Adjust customer markup (`0–500%`, default `70%`) in Settings with live preview.
  - **Share Catalog PDF:** Generates a warm-ivory, 2-column A4 catalog PDF filtered by category (`expo-print` → `Paths.cache` → `expo-sharing`) with showroom branding and optional marked-up prices.
- **Sales, GST Billing & Tax Invoice PDF:**
  - Multi-item **Record Sale** cart pre-filled at Quote Markup with editable sold rate per line, flat/`%` bill discount, optional **GST** (OFF by default; `CGST + SGST` or inter-state `IGST`), payment mode (`Cash` / `UPI` / `Card` / `Bank`), payment status (`Paid` / `Pending`), optional customer details + GSTIN, and backorder confirmation.
  - Tracks **cost price snapshot** internally for accurate profit (excl. GST) while ensuring customer PDFs never print cost, profit, or markup %.
  - **Sales History** with search (customer, phone, invoice `#`, fixture/SKU), **`‹ Month Year ›` / `All Time`** period switcher, dynamic Revenue/Profit/Pending totals, **Mark Paid / Pending**, **Void Sale** (restores exact `deducted_qty`), and **Share Invoice PDF** reshare.
- **Supabase Cloud Sync & Demo Mode:** Google OAuth (PKCE), RLS-scoped Realtime sync for `products`, `categories`, `user_settings`, `sales`, `sale_items`, and `stock_movements`, plus **Live / Syncing / Offline** status and **Retry Sync**.
- **Configurable Categories & Settings:** Add/rename/edit/delete categories with icon picker and Undo toasts, persistent currency (`₹ INR` default with `en-IN` grouping, `$ USD`, `€ EUR`), default min-stock threshold, showroom **Business Profile** (name, phone, address, optional store GSTIN), CSV export, and Demo reset.

> **PDF Storage Note:** Generated catalog and invoice PDFs are **not** uploaded to Supabase. They are written to the device's temporary cache (`Paths.cache`) for Android's share sheet and regenerated fresh from saved database records whenever you reshare them.

## Tech Stack
- **Expo:** `~58.1.5` (React Native `0.88.2`, React `19.3.0`)
- **Navigation:** `@react-navigation/native` (`^7.3.11`), `@react-navigation/native-stack` (`^7.18.3`), `@react-navigation/bottom-tabs` (`^7.24.0`)
- **Backend & Auth:** `@supabase/supabase-js` (`^2.121.0`), `expo-auth-session`, `expo-web-browser`, `expo-crypto`, `@react-native-async-storage/async-storage` (`2.2.0`)
- **Media & PDF:** `expo-image-picker`, `expo-print`, `expo-file-system`, `expo-sharing`
- **UI & Motion:** `expo-linear-gradient`, `expo-haptics`, `expo-font`, `@expo-google-fonts/plus-jakarta-sans`, `@expo/vector-icons`, `react-native-safe-area-context`, `react-native-screens`
- **Testing:** `jest` (`~30.5.2`), `jest-expo` (`~58.0.18`), `@testing-library/react-native` (`^14.1.1`)

## Project Structure
```text
App.js                                    # Root providers, auth gate, floating dock & modal stack
src/
  config/supabase.js                      # Env-driven Supabase client (PKCE + AsyncStorage)
  context/
    AuthContext.js                        # Google OAuth session & Demo Mode control
    InventoryContext.js                   # Products, categories, stock movements & Realtime sync
    SalesContext.js                       # Sales CRUD, monthly summary, void restore & Realtime
    SettingsContext.js                    # Currency, markup, business profile, GSTIN & cloud sync
    ThemeContext.js                       # Dark / Light / Auto state + AsyncStorage
    ToastContext.js                       # Floating toast notifications with Undo actions
  screens/
    LoginScreen.js                        # Google Sign-In + continue in Demo Mode
    DashboardScreen.js                    # KPIs, Monthly Sales card, Needs Attention & By Category
    InventoryListScreen.js                # Search, category chips, sort, List/Grid & Catalog PDF entry
    AlertsScreen.js                       # All / Out / Low stock triage tab
    AddProductScreen.js                   # Add / Edit fixture form with camera/gallery photo picker
    CategoryManagerScreen.js              # Add, edit (with icon picker) & delete categories
    ShareCatalogScreen.js                 # Category selector, price toggle & A4 Catalog PDF export
    RecordSaleScreen.js                   # Multi-item POS cart, discount, GST, backorder confirm
    SalesHistoryScreen.js                 # Search, month switcher, profit summary & bill actions
    StockHistoryScreen.js                 # Per-product ledger, filters & linked invoice shortcut
    SettingsScreen.js                     # Business profile/GSTIN, markup, sync status & CSV export
  components/
    FloatingTabBar.js                     # Sliding pill dock with bottom fade gradient
    FloatingAddMenu.js                    # Speed-dial FAB (Record Sale / Add Product / Add Category)
    ProductCard.js, ProductGridCard.js    # Fixture cards with photos & Kelvin glow strips
    ProductDetailSheet.js                 # Swipeable sheet with quote calc, Sell & Stock history link
    SaleDetailModal.js                    # Shared invoice modal (PDF reshare, Paid/Pending, Void)
    StockAdjustModal.js                   # Bulk + Add / − Remove / Set with reason chips & notes
    SlidingSegmentedControl.js            # Fast spring sliding segmented tabs
    SlidingChipGroup.js                   # 2D spring sliding chip & icon grid highlight
    AnimatedNumber.js, AnimatedProgressBar.js, SkeletonList.js, EmptyState.js
  utils/
    theme.js                              # Minimal Dark & Warm Showroom Light design tokens
    constants.js                          # Currencies, Kelvin metadata, helpers & demo seed data
    supabaseMappers.js                    # snake_case <-> camelCase DB row mappers
    productPhotos.js                      # Hermes-safe binary photo upload to fixture-photos bucket
    catalogPdf.js                         # A4 customer catalog HTML/PDF generator & share helper
    salesMath.js                          # Pure pricing, discount, GST & profit calculations
    invoicePdf.js                         # A4 Tax Invoice / Customer Bill PDF generator
    stockMovements.js                     # Reason chips, tones, summary & sales search helpers
__tests__/                                # Jest + RNTL unit & screen test suites (23 suites)
```

## Getting Started
```bash
npm install
npx expo start --clear
```
- **Local Demo Mode** works out of the box with sample lighting fixtures, opening stock balances, and local billing (no `.env` needed).
- **Tests:** Run `npm test` (23 suites covering math, mappers, PDF builders, photos, sync status, and UI flows).

## Supabase Setup (Optional)
1. Copy `.env.example` to `.env` (gitignored) and fill in your project keys:
   ```env
   EXPO_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_OR_PUBLISHABLE_KEY
   ```
   Never put the `service_role` secret key in `.env`.
2. In Supabase, enable **Google OAuth** with redirect URL `lumina-inventory://auth/callback`, create the public **`fixture-photos`** storage bucket with per-user policies, and run the SQL schemas (including `GRANT` statements for `authenticated` and RLS policies) for:
   - `products`, `categories`, `user_settings` (with `business_gstin`)
   - `sales`, `sale_items`
   - `stock_movements` (with idempotent `Opening balance` seed)

## Android Preview APK (EAS Build)
Because Google OAuth uses the custom `lumina-inventory://` scheme (not supported reliably inside Expo Go on newer Android Chrome builds), test live cloud sign-in with a standalone APK:
```bash
eas build --platform android --profile preview
```
App config lives in `app.json` (`name: "LUMINA"`, `scheme: "lumina-inventory"`, `android.package: "com.lumina.inventory"`) and `eas.json` (`preview` profile builds an internal APK).
