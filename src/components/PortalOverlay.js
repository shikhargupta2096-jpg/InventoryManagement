import React, { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { useOverlayHost } from '../context/OverlayHostContext';

let nextPortalId = 1;

/**
 * Renders popup content above the root BlurTargetView (in-tree, no Modal Dialog),
 * enabling true hardware live blur behind sheets and modals on Android 12+ and iOS.
 * Falls back cleanly to inline absolute rendering if no OverlayHostProvider is mounted.
 */
export default function PortalOverlay({ visible, onRequestClose, children }) {
  const host = useOverlayHost();
  const idRef = useRef(null);
  if (!idRef.current) {
    idRef.current = `portal-${nextPortalId++}`;
  }
  const onCloseRef = useRef(onRequestClose);
  onCloseRef.current = onRequestClose;

  useEffect(() => {
    if (!host) return undefined;
    const id = idRef.current;
    if (visible) {
      host.upsert(id, children, () => onCloseRef.current?.());
    } else {
      host.remove(id);
    }
    return undefined;
  }, [host, visible, children]);

  useEffect(() => {
    if (!host) return undefined;
    const id = idRef.current;
    return () => host.remove(id);
  }, [host]);

  if (!visible) return null;
  if (host) return null;

  return (
    <View pointerEvents="box-none" style={styles.fallback}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  fallback: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 1000,
  },
});
