# Lighting Inventory Management — Alpha Version (`v0.1.0-alpha`)

Mobile inventory management application for a lighting business, built with React Native and Expo (SDK 54).

> **Status:** Early Alpha prototype. Core navigation, dark Amber/Gold theme, and screen scaffolding are in place. Firebase uses placeholder credentials and falls back to mock/demo data until configured.

## Tech Stack
- **Expo:** `~54.0.36` (React Native `0.81.5`, React `19.1.0`)
- **Navigation:** `@react-navigation/native` + `@react-navigation/native-stack`
- **Backend (planned / scaffolded):** Firebase Cloud Firestore (`firebase@^12.16.0`)
- **Icons:** `@expo/vector-icons`

## Current Screens
- **Dashboard (`src/screens/DashboardScreen.js`):** Overview cards (Total Items, Total Value, Low Stock Alerts) with placeholder stats and quick actions.
- **Product Catalog (`src/screens/InventoryListScreen.js`):** Searchable list (name/SKU), category badge, low-stock amber highlight, mock fallback when Firebase is unconfigured.
- **Add Product (`src/screens/AddProductScreen.js`):** Form for Name, SKU, Category, Initial Stock, Min Stock Alert, and Price.

## Getting Started
```bash
npm install
npx expo start --clear
```
Scan the QR code with **Expo Go** (SDK 54 compatible) on iOS or Android.

## Firebase Setup
Replace the placeholder values in `src/config/firebase.js` with your Firebase project credentials to enable Cloud Firestore sync.
