# LUMINA — Lighting Inventory Management (`v1.0.0`)

Mobile inventory, billing, purchase tracking, and GST reporting app for **LUMINA The Designer Light Store**, built with React Native and Expo (**SDK 58**).

> **Status:** Active (`main`). Full interactive UI, dual themes with Warm Light default on first launch, Google Sign-In via **Supabase Auth**, real-time Postgres sync, fixture photo uploads via Supabase Storage, customer **Catalog PDF** sharing, multi-item **Sales & GST Invoice PDF** billing (GST-inclusive default), **Purchase Tracking**, **FIFO Stock Batches**, **Quarterly GST Reports** (Indian FY quarters, PDF + CSV), and per-product **Stock History** are complete. Requires **Google Sign-In** with Supabase credentials configured.

## Key Features
- **Google Sign-In & Sculptural Login:** Option 02 **Linear Blade Pendant** login screen (`Cormorant Garamond` + bundled `@2x` light/dark PNG art) powered by Supabase Google OAuth (PKCE).
- **Dual Themes & Specular Glass UI:** **Warm Showroom Light** (`#F7F5F0`, default on first launch) and **Minimal Dark** (`#0A0A0A`) with monochrome ink controls, warm amber reserved strictly for low-stock warnings and Kelvin lighting glows, 3-state **Dark / Light / Auto** persistence, native `BlurView` glass surfaces on iOS, and high-readability tinted specular surfaces on Android (avoiding `BlurTargetView` crashes).
- **Navigation, Typography & Motion:** `Plus Jakarta Sans` (subpath-trimmed font bundle), spring-animated **floating bottom dock** across **Overview**, **Catalog**, and **Alerts** (each with quick access to **Settings**), speed-dial **Floating Add Menu** (`Record Purchase`, `Record Sale`, `Add Product`, `Add Category`), portal-hosted popup sheets/modals, sliding pill controls, animated KPI counters, GPU-accelerated progress bars, and scroll-linked Overview header collapse.
- **Lighting-Specific Catalog & Photos:** Tracks **wattage**, **color temperature** (`2700K`–`6500K` with **Kelvin glow strips**), **finish**, **unit cost**, and **previous price** across **List** and **2-column Showroom Grid** views. Capture or pick real **fixture photos** via camera/gallery (`expo-image-picker`), uploaded as binary `Uint8Array` to Supabase Storage (`fixture-photos`).
- **FIFO Stock Batches & Smart Stock Control:**
  - Tracks active cost tiers per product inside **`stock_batches`** (FIFO consumption on sales, batch restoration on voided sales, `manual_add` / FIFO drain reconciliation on stock edits, and accurate stock valuation capped at on-hand quantity).
  - Inline `− / +` steppers plus a **Bulk Stock Update** modal (`+ Add` / `− Remove` / `Set` with presets, reason chips: `Restock`, `Return`, `Damage`, `Display`, `Count Fix`, and notes).
  - Dedicated per-product **Stock History** screen logging opening balance, initial stock, grouped `±1` taps (15s window), bulk adjustments, edits, sales/voids, and purchases/voided purchases — tapping a sale or void entry opens its invoice modal directly.
  - **Add / Edit Product** form features a pinned safe-area bottom **Add Product / Save Changes** action bar and Android keyboard-aware scrolling for stock/price fields.
- **Customer Quotes & Catalog PDF:**
  - **Product Detail Sheet:** Full-card swipe-down-to-dismiss portal sheet showing FIFO batch price breakdown, live quote calculator, quick **Sell** shortcut, **Stock history**, and one-tap **Share Quote** (no cost/stock/markup leakage).
  - **Configurable Quote Markup:** Adjust customer markup (`0–500%`, default `70%`) in Settings with live preview.
  - **Share Catalog PDF:** Generates a warm-ivory, 2-column A4 catalog PDF filtered by category (`expo-print` → `Paths.cache` → `expo-sharing`) with showroom branding and optional marked-up prices.
- **Sales, GST-Inclusive Billing & Tax Invoice PDF:**
  - Multi-item **Record Sale** cart pre-filled at Quote Markup with editable sold rate, flat/`%` bill discount, optional **GST** (OFF by default; **GST-inclusive toggle ON by default** for walk-in billing, supporting `CGST + SGST` or inter-state `IGST`), payment mode (`Cash` / `UPI` / `Card` / `Bank`), payment status (`Paid` / `Pending`), optional customer details + GSTIN, and backorder confirmation.
  - Stores exact FIFO cost snapshots internally for profit (excl. GST) while ensuring customer PDFs never print cost, profit, or markup %.
  - **Sales History** with search (customer, phone, invoice `#`, fixture/SKU), **`‹ Month Year ›` / `All Time`** period switcher, dynamic Revenue/Profit/Pending totals, **Mark Paid / Pending**, **Void Sale** (restores exact `deducted_qty` & FIFO batches), and **Share Invoice PDF** reshare.
- **Purchases & Restock Tracking:**
  - Multi-item **Record Purchase** cart with bill date, supplier bill/challan number, supplier details + GSTIN, flat/`%` discount, GST (ON by default, **GST-exclusive** default, `CGST + SGST` or `IGST`), payment mode/status, and automatic stock + FIFO batch creation (updates `products.previous_price` when unit cost changes).
  - **Purchase History** with search, period switcher, **Mark Paid / Pending**, **Void Purchase**, and detail modal.
- **Quarterly GST Report (Indian FY):**
  - Indian Financial Year quarter stepper (**Q1 Apr–Jun**, **Q2 Jul–Sep**, **Q3 Oct–Dec**, **Q4 Jan–Mar**), optional **Include non-GST sales** toggle, and **Summary / Items / Sales / Purchases** tabs (output GST, input ITC, net payable/credit, sold/purchased item rollup; no HSN required).
  - Exports a branded A4 **GST Report PDF** and shareable **`.csv` files** via `expo-file-system` + `expo-sharing`.
- **Supabase Cloud Sync:** Google OAuth (PKCE), RLS-scoped Realtime sync across 9 tables (`categories`, `products`, `user_settings`, `sales`, `sale_items`, `purchases`, `purchase_items`, `stock_batches`, `stock_movements`), **Live / Syncing / Offline** status pill, and **Retry Sync**.
- **Configurable Categories & Settings:** Add/rename/edit/delete categories with icon picker and Undo toasts, persistent currency (`₹ INR` default with `en-IN` grouping, `$ USD`, `€ EUR`), default min-stock threshold, showroom **Business Profile** (name, phone, address, optional store GSTIN), and CSV text export.

> **PDF Storage Note:** Generated catalog, invoice, and GST report PDFs/CSVs are **not** uploaded to Supabase. They are written to the device's temporary cache (`Paths.cache`) for the OS share sheet and regenerated fresh from saved database records whenever you reshare them.

## Tech Stack
- **Expo:** `~58.1.5` (React Native `0.88.2`, React `19.3.0`)
- **Navigation:** `@react-navigation/native` (`^7.3.11`), `@react-navigation/native-stack` (`^7.18.3`), `@react-navigation/bottom-tabs` (`^7.24.0`)
- **Backend & Auth:** `@supabase/supabase-js` (`^2.121.0`), `expo-auth-session`, `expo-linking`, `expo-web-browser`, `expo-crypto`, `@react-native-async-storage/async-storage` (`2.2.0`)
- **Media & PDF:** `expo-image-picker`, `expo-print`, `expo-file-system`, `expo-sharing`
- **UI & Motion:** `expo-blur` (`~58.0.7`, iOS live blur), `expo-linear-gradient`, `expo-haptics`, `expo-font`, `@expo-google-fonts/plus-jakarta-sans` (4 weights), `@expo-google-fonts/cormorant-garamond` (400 Regular), `@expo/vector-icons`, `react-native-safe-area-context`, `react-native-screens`
- **Testing:** `jest` (`~30.5.2`), `jest-expo` (`~58.0.18`), `@testing-library/react-native` (`^14.1.1`)

## Project Structure
```text
App.js                                    # Root providers, trimmed font loader, auth gate, dock & modal stack
src/
  config/supabase.js                      # Env-driven Supabase client (PKCE + AsyncStorage)
  context/
    AuthContext.js                        # Google OAuth session management
    InventoryContext.js                   # Products, categories, FIFO stock batches, movements & Realtime sync
    SalesContext.js                       # Sales CRUD, FIFO deduction, monthly summary, void restore & Realtime
    PurchasesContext.js                   # Purchases CRUD, batch intake, void reversal & Realtime
    OverlayHostContext.js                 # Portal overlay host & Android hardware back handling
    SettingsContext.js                    # Currency, markup, business profile, GSTIN & cloud sync
    ThemeContext.js                       # Dark / Light / Auto state + AsyncStorage (Light default)
    ToastContext.js                       # Floating toast notifications with Undo actions
  screens/
    LoginScreen.js                        # Option 02 Linear Blade Pendant Google Sign-In
    DashboardScreen.js                    # KPIs, Monthly Sales & Quarter GST cards, Needs Attention & Categories
    InventoryListScreen.js                # Search, category chips, sort, List/Grid, Catalog PDF & Settings
    AlertsScreen.js                       # All / Out / Low stock triage tab & Settings
    AddProductScreen.js                   # Add / Edit fixture with camera/gallery photo & pinned Save bar
    CategoryManagerScreen.js              # Add, edit (with icon picker) & delete categories
    ShareCatalogScreen.js                 # Category selector, price toggle & A4 Catalog PDF export
    RecordSaleScreen.js                   # Multi-item POS cart, discount, GST-inclusive default & backorder confirm
    SalesHistoryScreen.js                 # Search, month switcher, profit summary & bill actions
    RecordPurchaseScreen.js               # Multi-item supplier purchase cart, GST & FIFO batch intake
    PurchaseHistoryScreen.js              # Search, month switcher, supplier totals & bill actions
    GstReportScreen.js                    # Indian FY quarter report (Summary/Items/Sales/Purchases) + PDF/CSV
    StockHistoryScreen.js                 # Per-product ledger, filters & linked invoice shortcut
    SettingsScreen.js                     # Business profile/GSTIN, markup, sync status & CSV export
  components/
    FloatingTabBar.js                     # Sliding pill dock with bottom fade gradient
    FloatingAddMenu.js                    # Speed-dial FAB (Purchase / Sale / Product / Category)
    GlassSurface.js, AmbientBackdrop.js   # iOS live BlurView / Android specular surface & warm ambient glow
    PortalOverlay.js                      # Root-level portal container for bottom sheets & modals
    ProductCard.js, ProductGridCard.js    # Fixture cards with photos & Kelvin glow strips
    ProductDetailSheet.js                 # Swipeable sheet with FIFO batches, quote calc, Sell & Stock history
    SaleDetailModal.js                    # Shared invoice modal (PDF reshare, Paid/Pending, Void)
    PurchaseDetailModal.js                # Shared purchase bill modal (Paid/Pending, Void)
    StockAdjustModal.js                   # Bulk + Add / − Remove / Set with reason chips & notes
    SlidingSegmentedControl.js            # Fast spring sliding segmented tabs
    SlidingChipGroup.js                   # 2D spring sliding chip & icon grid highlight
    AnimatedNumber.js, AnimatedProgressBar.js, SkeletonList.js, EmptyState.js
  utils/
    theme.js                              # Warm Showroom Light & Minimal Dark glass/color tokens
    constants.js                          # Currencies, Kelvin metadata & inventory helpers
    supabaseMappers.js                    # snake_case <-> camelCase DB row mappers
    productPhotos.js                      # Hermes-safe binary photo upload to fixture-photos bucket
    catalogPdf.js                         # A4 customer catalog HTML/PDF generator & share helper
    salesMath.js                          # Pure pricing, discount, GST-inclusive/exclusive & profit math
    invoicePdf.js                         # A4 Tax Invoice / Customer Bill PDF generator
    gstReport.js                          # Indian FY quarter logic, purchase math, rollups & CSV builders
    gstReportPdf.js                       # A4 Quarterly GST Report PDF & CSV file share helpers
    stockBatches.js                       # FIFO batch sorting, consumption, grouping & value capping
    stockMovements.js                     # Reason chips, tones, summaries & sale/purchase search helpers
__tests__/                                # Jest + RNTL unit & screen test suites (30 suites)
```

## Getting Started
```bash
npm install
npx expo start --clear
```
- **Tests:** Run `npm test` (on Windows, `npx jest --maxWorkers=2` avoids worker timeouts). Covers pricing/GST math, FIFO batch sync, DB mappers, PDF/CSV builders, photo uploads, sync status, and screen UI flows across 30 suites.

## Supabase Setup
1. Copy `.env.example` to `.env` (gitignored) and fill in your project keys:
   ```env
   EXPO_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_OR_PUBLISHABLE_KEY
   ```
   Never put the `service_role` secret key in `.env`.
2. In Supabase, enable **Google OAuth** with redirect URL `lumina-inventory://auth/callback`, create the public **`fixture-photos`** storage bucket with per-user policies, and configure RLS-protected schemas (including `GRANT` statements for `authenticated` and Realtime publication membership) for:
   - `categories`, `products` (with `previous_price`), `user_settings` (with `business_gstin`)
   - `sales`, `sale_items`
   - `purchases`, `purchase_items`
   - `stock_batches`, `stock_movements`

## Android Preview APK (EAS Build)
Because Google OAuth uses the custom `lumina-inventory://` scheme and native modules (`expo-blur`, `expo-image-picker`, etc.), build a standalone preview APK to test live sign-in and UI on device:
```bash
eas build --platform android --profile preview
```
App config lives in `app.json` (`name: "LUMINA"`, `scheme: "lumina-inventory"`, `android.package: "com.lumina.inventory"`) and `eas.json` (`development` and `preview` profiles produce internal APKs).
