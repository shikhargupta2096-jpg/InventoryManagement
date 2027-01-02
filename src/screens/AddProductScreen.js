import React, {
  useState,
  useLayoutEffect,
  useMemo,
  useRef,
  useEffect,
  useCallback,
} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Image,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurTargetView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import GlassSurface from '../components/GlassSurface';
import AmbientBackdrop from '../components/AmbientBackdrop';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { COLOR_TEMPS, FINISH_PRESETS } from '../utils/constants';
import { useInventory } from '../context/InventoryContext';
import { useToast } from '../context/ToastContext';
import {
  pickProductPhoto,
  removeProductPhoto,
  uploadProductPhoto,
} from '../utils/productPhotos';
import SlidingChipGroup from '../components/SlidingChipGroup';

export default function AddProductScreen({ navigation, route }) {
  const { theme } = useTheme();
  const { user } = useAuth();
  const { currency, defaultMinStock } = useSettings();
  const insets = useSafeAreaInsets();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const scrollViewRef = useRef(null);
  const scrollBlurRef = useRef(null);
  const maxRootHeightRef = useRef(0);
  const currentRootHeightRef = useRef(0);
  const keyboardVisibleRef = useRef(false);
  const bottomFieldFocusedRef = useRef(false);
  const kbMeasureTimerRef = useRef(null);
  const scrollTimerRef = useRef(null);
  const [androidKbOffset, setAndroidKbOffset] = useState(0);
  const [keyboardVisible, setKeyboardVisible] = useState(false);

  const editingProduct = route?.params?.product || null;
  const isEditing = Boolean(editingProduct);
  const {
    products,
    categories,
    addProduct,
    updateProduct,
    deleteProduct,
    restoreProduct,
  } = useInventory();
  const { showToast } = useToast();

  const [name, setName] = useState(editingProduct?.name || '');
  const [sku, setSku] = useState(editingProduct?.sku || '');
  const [category, setCategory] = useState(
    editingProduct?.category || categories[0]?.key || 'Fixture'
  );
  const [wattage, setWattage] = useState(editingProduct?.wattage || '');
  const [colorTemp, setColorTemp] = useState(editingProduct?.colorTemp || '');
  const [finish, setFinish] = useState(editingProduct?.finish || '');
  const [stock, setStock] = useState(
    editingProduct ? String(editingProduct.stock ?? 0) : ''
  );
  const [minStock, setMinStock] = useState(
    editingProduct
      ? String(editingProduct.minStock ?? defaultMinStock)
      : String(defaultMinStock)
  );
  const [price, setPrice] = useState(
    editingProduct ? String(editingProduct.price ?? '') : ''
  );
  const [imageUrl, setImageUrl] = useState(editingProduct?.imageUrl || '');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const scheduleScrollToBottom = useCallback((delay = 100) => {
    if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
    scrollTimerRef.current = setTimeout(() => {
      scrollViewRef.current?.scrollToEnd({ animated: true });
    }, delay);
  }, []);

  const handleRootLayout = useCallback((event) => {
    const h = event?.nativeEvent?.layout?.height || 0;
    if (h <= 0) return;
    currentRootHeightRef.current = h;
    if (!keyboardVisibleRef.current && h > maxRootHeightRef.current) {
      maxRootHeightRef.current = h;
    }
  }, []);

  useEffect(() => {
    const showEvent =
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent =
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, (e) => {
      keyboardVisibleRef.current = true;
      setKeyboardVisible(true);

      if (Platform.OS === 'android') {
        const rawHeight = e?.endCoordinates?.height || 0;
        if (kbMeasureTimerRef.current) clearTimeout(kbMeasureTimerRef.current);
        kbMeasureTimerRef.current = setTimeout(() => {
          const alreadyResized = Math.max(
            0,
            maxRootHeightRef.current - currentRootHeightRef.current
          );
          const needed = Math.max(0, rawHeight - alreadyResized);
          setAndroidKbOffset(needed);
          if (bottomFieldFocusedRef.current) {
            scheduleScrollToBottom(80);
          }
        }, 40);
      } else if (bottomFieldFocusedRef.current) {
        scheduleScrollToBottom(80);
      }
    });

    const hideSub = Keyboard.addListener(hideEvent, () => {
      keyboardVisibleRef.current = false;
      setKeyboardVisible(false);
      if (kbMeasureTimerRef.current) clearTimeout(kbMeasureTimerRef.current);
      setAndroidKbOffset(0);
    });

    return () => {
      showSub?.remove?.();
      hideSub?.remove?.();
      if (kbMeasureTimerRef.current) clearTimeout(kbMeasureTimerRef.current);
      if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
    };
  }, [scheduleScrollToBottom]);

  const handleBottomFieldFocus = useCallback(() => {
    bottomFieldFocusedRef.current = true;
    scheduleScrollToBottom(120);
  }, [scheduleScrollToBottom]);

  const handleUpperFieldFocus = useCallback(() => {
    bottomFieldFocusedRef.current = false;
  }, []);

  const handlePickPhoto = async (source) => {
    Haptics.selectionAsync().catch(() => {});
    try {
      const picked = await pickProductPhoto(source);
      if (!picked.canceled && picked.uri) {
        setImageUrl(picked.uri);
      }
    } catch (err) {
      Alert.alert(
        'Photo unavailable',
        err?.message || 'Could not open camera or photo library.'
      );
    }
  };

  useLayoutEffect(() => {
    navigation.setOptions({
      title: isEditing ? 'Edit Product' : 'New Product',
      headerLeft: () => (
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          style={styles.headerBtn}
        >
          <Ionicons name="close" size={22} color={theme.colors.textSecondary} />
        </TouchableOpacity>
      ),
    });
  }, [navigation, isEditing, styles.headerBtn, theme.colors.textSecondary]);

  const handleSave = async () => {
    const trimmedName = name.trim();
    const trimmedSku = sku.trim().toUpperCase();

    if (!trimmedName || !trimmedSku || stock.trim() === '') {
      Alert.alert(
        'Missing fields',
        'Please fill in Product Name, SKU, and Stock quantity.'
      );
      return;
    }

    const parsedStock = parseInt(stock, 10);
    const parsedMinStock =
      minStock.trim() === '' ? defaultMinStock : parseInt(minStock, 10);
    const parsedPrice = price.trim() === '' ? 0 : parseFloat(price);

    if (Number.isNaN(parsedStock) || parsedStock < 0) {
      Alert.alert('Invalid stock', 'Stock quantity must be 0 or greater.');
      return;
    }
    if (Number.isNaN(parsedMinStock) || parsedMinStock < 0) {
      Alert.alert('Invalid alert level', 'Min stock alert must be 0 or greater.');
      return;
    }
    if (Number.isNaN(parsedPrice) || parsedPrice < 0) {
      Alert.alert('Invalid price', 'Price must be 0 or greater.');
      return;
    }

    const duplicate = products.find(
      (p) =>
        p.sku?.toUpperCase() === trimmedSku &&
        p.id !== editingProduct?.id
    );
    if (duplicate) {
      Alert.alert(
        'Duplicate SKU',
        `"${trimmedSku}" is already assigned to ${duplicate.name}.`
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const previousImageUrl = editingProduct?.imageUrl || '';
      const activeUserId = user?.id || null;
      let finalImageUrl = imageUrl.trim() || null;

      if (finalImageUrl && finalImageUrl !== previousImageUrl) {
        finalImageUrl = await uploadProductPhoto({
          uri: finalImageUrl,
          sku: trimmedSku,
          userId: activeUserId,
        });
      }

      const payload = {
        name: trimmedName,
        sku: trimmedSku,
        category,
        wattage,
        colorTemp,
        finish,
        stock: parsedStock,
        minStock: parsedMinStock,
        price: parsedPrice,
        imageUrl: finalImageUrl || undefined,
      };

      if (isEditing) {
        await updateProduct(editingProduct.id, payload);
        if (previousImageUrl && previousImageUrl !== finalImageUrl) {
          removeProductPhoto(previousImageUrl, activeUserId);
        }
        showToast({
          message: `Updated ${trimmedName}`,
          tone: 'success',
          duration: 2800,
        });
      } else {
        await addProduct(payload);
        showToast({
          message: `Added ${trimmedName}`,
          tone: 'success',
          duration: 2800,
        });
      }

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => {}
      );
      navigation.goBack();
    } catch (err) {
      console.error('Failed saving product:', err);
      Alert.alert(
        'Save failed',
        err?.message || 'Could not save product. Please try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!editingProduct) return;
    try {
      const removed = await deleteProduct(editingProduct.id);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(
        () => {}
      );
      navigation.goBack();
      if (removed) {
        showToast({
          message: `Deleted ${removed.name}`,
          tone: 'danger',
          actionLabel: 'Undo',
          duration: 5000,
          onAction: () => restoreProduct(removed),
        });
      }
    } catch (err) {
      console.error('Failed deleting product:', err);
      Alert.alert('Delete failed', 'Please try again.');
    }
  };

  return (
    <View
      style={[
        styles.flex,
        Platform.OS === 'android' && androidKbOffset > 0
          ? { paddingBottom: androidKbOffset }
          : null,
      ]}
      onLayout={handleRootLayout}
    >
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}
      >
        <BlurTargetView ref={scrollBlurRef} style={styles.flex}>
          <AmbientBackdrop />
          <ScrollView
            ref={scrollViewRef}
            style={styles.container}
            contentContainerStyle={styles.content}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
        <Text style={styles.sectionLabel}>PHOTO</Text>
        <View style={styles.card}>
          <View style={styles.photoRow}>
            <View style={styles.photoPreview}>
              {imageUrl ? (
                <Image
                  source={{ uri: imageUrl }}
                  style={StyleSheet.absoluteFill}
                  resizeMode="cover"
                  accessibilityLabel="Selected product photo"
                />
              ) : (
                <Ionicons
                  name="image-outline"
                  size={24}
                  color={theme.colors.textTertiary}
                />
              )}
            </View>
            <View style={styles.photoActions}>
              <Text style={styles.photoHint}>
                Shown in Catalog, Detail Sheet, and PDF brochures.
              </Text>
              <View style={styles.photoBtnRow}>
                <TouchableOpacity
                  style={styles.photoBtn}
                  activeOpacity={0.75}
                  onPress={() => handlePickPhoto('camera')}
                  accessibilityRole="button"
                  accessibilityLabel="Take product photo"
                >
                  <Ionicons
                    name="camera-outline"
                    size={15}
                    color={theme.colors.text}
                  />
                  <Text style={styles.photoBtnText}>Camera</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.photoBtn}
                  activeOpacity={0.75}
                  onPress={() => handlePickPhoto('library')}
                  accessibilityRole="button"
                  accessibilityLabel="Choose product photo from gallery"
                >
                  <Ionicons
                    name="images-outline"
                    size={15}
                    color={theme.colors.text}
                  />
                  <Text style={styles.photoBtnText}>Gallery</Text>
                </TouchableOpacity>
                {imageUrl ? (
                  <TouchableOpacity
                    style={[styles.photoBtn, styles.photoRemoveBtn]}
                    activeOpacity={0.75}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      setImageUrl('');
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="Remove product photo"
                  >
                    <Ionicons
                      name="trash-outline"
                      size={14}
                      color={theme.colors.danger}
                    />
                  </TouchableOpacity>
                ) : null}
              </View>
            </View>
          </View>
        </View>

        <Text style={styles.sectionLabel}>DETAILS</Text>
        <View style={styles.card}>
          <View style={styles.field}>
            <Text style={styles.label}>Product Name *</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Halo Linear Chandelier"
              placeholderTextColor={theme.colors.textTertiary}
              value={name}
              onChangeText={setName}
              onFocus={handleUpperFieldFocus}
            />
          </View>

          <View style={styles.divider} />

          <View style={styles.field}>
            <Text style={styles.label}>SKU *</Text>
            <TextInput
              style={[styles.input, theme.tabular]}
              placeholder="e.g. CHN-HL-3000"
              placeholderTextColor={theme.colors.textTertiary}
              autoCapitalize="characters"
              autoCorrect={false}
              value={sku}
              onChangeText={setSku}
              onFocus={handleUpperFieldFocus}
            />
          </View>

          <View style={styles.divider} />

          <View style={styles.field}>
            <View style={styles.categoryHeaderRow}>
              <Text style={styles.label}>Category</Text>
              <TouchableOpacity
                onPress={() => navigation.navigate('CategoryManager')}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Text style={styles.manageLink}>Manage</Text>
              </TouchableOpacity>
            </View>
            <SlidingChipGroup
              items={categories}
              selectedKey={category}
              onSelect={setCategory}
              gap={6}
              pillRadius={theme.borderRadius.s}
              itemStyle={styles.optionChip}
              renderItem={(cat, active) => (
                <>
                  <Ionicons
                    name={cat.icon}
                    size={13}
                    color={
                      active
                        ? theme.colors.primary
                        : theme.colors.textSecondary
                    }
                  />
                  <Text
                    style={[
                      styles.optionChipText,
                      active && styles.optionChipTextActive,
                    ]}
                  >
                    {cat.label}
                  </Text>
                </>
              )}
            />
          </View>
        </View>

        <Text style={styles.sectionLabel}>LIGHTING SPECS</Text>
        <View style={styles.card}>
          <View style={styles.field}>
            <Text style={styles.label}>Wattage</Text>
            <TextInput
              style={[styles.input, theme.tabular]}
              placeholder="e.g. 12W"
              placeholderTextColor={theme.colors.textTertiary}
              value={wattage}
              onChangeText={setWattage}
              onFocus={handleUpperFieldFocus}
            />
          </View>

          <View style={styles.divider} />

          <View style={styles.field}>
            <Text style={styles.label}>Color Temperature</Text>
            <SlidingChipGroup
              items={COLOR_TEMPS}
              selectedKey={colorTemp}
              onSelect={setColorTemp}
              allowDeselect
              gap={6}
              pillRadius={theme.borderRadius.s}
              itemStyle={styles.optionChip}
              renderItem={(temp, active) => (
                <>
                  <View
                    style={[styles.tempDot, { backgroundColor: temp.color }]}
                  />
                  <Text
                    style={[
                      styles.optionChipText,
                      active && styles.optionChipTextActive,
                    ]}
                  >
                    {temp.label}
                  </Text>
                </>
              )}
            />
          </View>

          <View style={styles.divider} />

          <View style={styles.field}>
            <Text style={styles.label}>Finish</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Brushed Brass"
              placeholderTextColor={theme.colors.textTertiary}
              value={finish}
              onChangeText={setFinish}
              onFocus={handleUpperFieldFocus}
            />
            <View style={{ marginTop: 8 }}>
              <SlidingChipGroup
                items={FINISH_PRESETS.map((preset) => ({
                  key: preset,
                  label: preset,
                }))}
                selectedKey={
                  FINISH_PRESETS.find(
                    (p) => p.toLowerCase() === finish.trim().toLowerCase()
                  ) || ''
                }
                onSelect={setFinish}
                allowDeselect
                gap={6}
                pillRadius={theme.borderRadius.pill}
                itemStyle={styles.presetChip}
                renderItem={(preset, active) => (
                  <Text
                    style={[
                      styles.presetChipText,
                      active && styles.optionChipTextActive,
                    ]}
                  >
                    {preset.label}
                  </Text>
                )}
              />
            </View>
          </View>
        </View>

        <Text style={styles.sectionLabel}>INVENTORY & PRICING</Text>
        <View style={styles.card}>
          <View style={styles.row}>
            <View style={[styles.field, styles.half]}>
              <Text style={styles.label}>Stock Qty *</Text>
              <TextInput
                style={[styles.input, theme.tabular]}
                placeholder="0"
                placeholderTextColor={theme.colors.textTertiary}
                keyboardType="number-pad"
                value={stock}
                onChangeText={setStock}
                onFocus={handleBottomFieldFocus}
                onBlur={() => {
                  bottomFieldFocusedRef.current = false;
                }}
              />
            </View>
            <View style={styles.verticalDivider} />
            <View style={[styles.field, styles.half]}>
              <Text style={styles.label}>Min Alert</Text>
              <TextInput
                style={[styles.input, theme.tabular]}
                placeholder="5"
                placeholderTextColor={theme.colors.textTertiary}
                keyboardType="number-pad"
                value={minStock}
                onChangeText={setMinStock}
                onFocus={handleBottomFieldFocus}
                onBlur={() => {
                  bottomFieldFocusedRef.current = false;
                }}
              />
            </View>
          </View>

          <View style={styles.divider} />

          <View style={styles.field}>
            <Text style={styles.label}>Unit Price ({currency})</Text>
            <TextInput
              style={[styles.input, theme.tabular]}
              placeholder="0.00"
              placeholderTextColor={theme.colors.textTertiary}
              keyboardType="decimal-pad"
              value={price}
              onChangeText={setPrice}
              onFocus={handleBottomFieldFocus}
              onBlur={() => {
                bottomFieldFocusedRef.current = false;
              }}
            />
          </View>
        </View>

        {isEditing ? (
          <TouchableOpacity
            style={styles.deleteButton}
            onPress={handleDelete}
            activeOpacity={0.75}
          >
            <Ionicons
              name="trash-outline"
              size={16}
              color={theme.colors.danger}
            />
            <Text style={styles.deleteButtonText}>Delete Product</Text>
          </TouchableOpacity>
        ) : null}
        </ScrollView>
        </BlurTargetView>

        {/* Pinned frosted primary save bar — always visible without scrolling */}
        <GlassSurface
          blurTarget={scrollBlurRef}
          intensity={44}
          tintColor={theme.colors.footerGlass}
          style={[
            styles.footerBar,
            {
              paddingBottom: keyboardVisible
                ? 10
                : Math.max(insets.bottom, 14),
            },
          ]}
        >
          <TouchableOpacity
            style={[styles.saveButton, isSubmitting && styles.saveButtonDisabled]}
            onPress={handleSave}
            disabled={isSubmitting}
            activeOpacity={0.8}
          >
            <Text style={styles.saveButtonText}>
              {isSubmitting
                ? 'Saving...'
                : isEditing
                ? 'Save Changes'
                : 'Add Product'}
            </Text>
          </TouchableOpacity>
        </GlassSurface>
      </KeyboardAvoidingView>
    </View>
  );
}

const createStyles = (theme) =>
  StyleSheet.create({
    flex: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    headerBtn: {
      padding: 4,
    },
    container: {
      flex: 1,
    },
    content: {
      paddingHorizontal: theme.spacing.m,
      paddingTop: theme.spacing.m,
      paddingBottom: 24,
    },
    sectionLabel: {
      color: theme.colors.textTertiary,
      fontSize: 11,
      fontWeight: '600',
      letterSpacing: 0.9,
      marginBottom: 8,
      marginLeft: 4,
      marginTop: 8,
    },
    card: {
      backgroundColor: theme.colors.glassCard,
      borderRadius: theme.borderRadius.l,
      borderWidth: 1,
      borderColor: theme.colors.glassBorder,
      borderTopColor: theme.colors.glassTopBorder,
      marginBottom: theme.spacing.m,
      overflow: 'hidden',
    },
    field: {
      paddingHorizontal: theme.spacing.m,
      paddingVertical: 12,
    },
    half: {
      flex: 1,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    divider: {
      height: 1,
      backgroundColor: theme.colors.border,
      marginLeft: theme.spacing.m,
    },
    verticalDivider: {
      width: 1,
      alignSelf: 'stretch',
      backgroundColor: theme.colors.border,
    },
    label: {
      color: theme.colors.textTertiary,
      fontSize: 11,
      fontWeight: '500',
      marginBottom: 6,
    },
    categoryHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    manageLink: {
      color: theme.colors.link,
      fontSize: 11,
      fontWeight: '600',
      marginBottom: 6,
    },
    input: {
      color: theme.colors.text,
      fontSize: 15,
      paddingVertical: 2,
    },
    optionChip: {
      gap: 5,
      paddingHorizontal: 10,
      paddingVertical: 6,
    },
    optionChipText: {
      color: theme.colors.textSecondary,
      fontSize: 12,
      fontWeight: '500',
    },
    optionChipTextActive: {
      color: theme.colors.primary,
      fontWeight: '600',
    },
    tempDot: {
      width: 7,
      height: 7,
      borderRadius: 3.5,
      borderWidth: 0.5,
      borderColor: theme.colors.tempDotBorder,
    },
    presetChip: {
      paddingHorizontal: 9,
      paddingVertical: 5,
    },
    presetChipText: {
      color: theme.colors.textTertiary,
      fontSize: 11,
      fontWeight: '500',
    },
    footerBar: {
      borderTopWidth: 1,
      borderTopColor: theme.colors.glassBorder,
      paddingHorizontal: theme.spacing.m,
      paddingTop: 12,
    },
    saveButton: {
      backgroundColor: theme.colors.primary,
      borderRadius: theme.borderRadius.m,
      paddingVertical: 14,
      alignItems: 'center',
    },
    saveButtonDisabled: {
      opacity: 0.6,
    },
    saveButtonText: {
      color: theme.colors.textInverse,
      fontSize: 15,
      fontWeight: '700',
      letterSpacing: -0.2,
    },
    deleteButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      borderRadius: theme.borderRadius.m,
      borderWidth: 1,
      borderColor: theme.colors.dangerBorder,
      backgroundColor: theme.colors.dangerMuted,
      paddingVertical: 13,
      marginTop: 12,
    },
    deleteButtonText: {
      color: theme.colors.danger,
      fontSize: 14,
      fontWeight: '600',
    },
    photoRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      paddingHorizontal: theme.spacing.m,
      paddingVertical: 14,
    },
    photoPreview: {
      width: 72,
      height: 72,
      borderRadius: theme.borderRadius.m,
      backgroundColor: theme.colors.surfaceElevated,
      borderWidth: 1,
      borderColor: theme.colors.border,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    photoActions: {
      flex: 1,
      gap: 10,
    },
    photoHint: {
      color: theme.colors.textTertiary,
      fontSize: 11.5,
      lineHeight: 16,
    },
    photoBtnRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
      flexWrap: 'wrap',
    },
    photoBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 10,
      paddingVertical: 7,
      borderRadius: theme.borderRadius.s,
      backgroundColor: theme.colors.surfaceElevated,
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    photoBtnText: {
      color: theme.colors.text,
      fontSize: 12,
      fontWeight: '600',
    },
    photoRemoveBtn: {
      borderColor: theme.colors.dangerBorder,
      backgroundColor: theme.colors.dangerMuted,
      paddingHorizontal: 9,
    },
  });
