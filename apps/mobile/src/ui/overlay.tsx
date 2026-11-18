import { useRef } from 'react';
import type { ReactNode } from 'react';
import { AccessibilityInfo, Modal, Platform, Pressable, ScrollView, StyleSheet, View, findNodeHandle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { radius, spacing, useTheme } from '../theme';
import { IconButton, Label } from './core';
import { Icon } from './Icon';

export function Overlay({ visible, title, onClose, placement = 'sheet', children, headerLeading, hideHeaderTitle }: {
  visible: boolean; title: string; onClose: () => void; placement?: 'sheet' | 'menu'; children: ReactNode;
  headerLeading?:ReactNode; hideHeaderTitle?:boolean;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const titleRef = useRef<View>(null);
  const focusTitle = () => {
    if (Platform.OS === 'web') return;
    const id = findNodeHandle(titleRef.current);
    if (id) AccessibilityInfo.setAccessibilityFocus(id);
  };
  return (
    <Modal animationType="none" visible={visible} transparent onRequestClose={onClose} onShow={focusTitle}>
      <View style={[styles.overlay, { paddingTop: insets.top + spacing.lg }]}>
        <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: theme.scrim }]} onPress={onClose} accessible={false} />
        <View accessibilityViewIsModal
          style={[styles.panel, placement === 'menu' ? styles.menu : styles.sheet, {
            backgroundColor: placement === 'menu' ? theme.menu : theme.panel,
            borderColor: theme.line, paddingBottom: placement === 'menu' ? spacing.md : Math.max(insets.bottom, spacing.lg),
            marginTop: placement === 'menu' ? 40 : 'auto',
          }]}
        >
          <View style={styles.header}>
            {headerLeading}
            <View ref={titleRef} accessible accessibilityRole="header" accessibilityLabel={title} style={styles.title}>
              {!hideHeaderTitle&&<Label size="heading" weight="bold">{title}</Label>}
            </View>
            <IconButton label={'Close ' + title} icon="close" onPress={onClose} />
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" bounces={false}>{children}</ScrollView>
        </View>
      </View>
    </Modal>
  );
}

export interface PickerOption {
  key: string;
  label: string;
  description?: string;
  icon?: ReactNode;
}

export function PickerSheet({ title, options, selected, visible, onClose, onSelect }: {
  title: string; options: readonly PickerOption[]; selected?: string; visible: boolean;
  onClose: () => void; onSelect: (key: string) => void;
}) {
  const theme = useTheme();
  return (
    <Overlay title={title} visible={visible} onClose={onClose}>
      {options.map(option => {
        const active = selected === option.key;
        return (
          <Pressable key={option.key} accessibilityRole="button" accessibilityState={{ selected: active }} onPress={() => onSelect(option.key)}
            style={({ pressed }) => [styles.option, { backgroundColor: active ? theme.soft : theme.quiet, borderColor: active ? theme.tintInk : theme.line, opacity: pressed ? 0.75 : 1 }]}
          >
            {option.icon}
            <View style={styles.title}>
              <Label size="small" weight="bold">{option.label}</Label>
              {option.description && <Label size="caption" tone="muted">{option.description}</Label>}
            </View>
            <Icon name={active ? 'tick' : 'right'} color={active ? theme.tintInk : theme.muted} size={17} />
          </Pressable>
        );
      })}
    </Overlay>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1 },
  panel: { borderWidth: 1, padding: spacing.lg, maxHeight: '84%' },
  menu: { width: '76%', maxWidth: 304, marginHorizontal: spacing.xl, alignSelf: 'flex-start', borderRadius: radius.sheet },
  sheet: { width: '100%', maxWidth: 520, alignSelf: 'center', borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm },
  title: { flex: 1 },
  option: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, minHeight: 48, borderRadius: radius.input, marginBottom: spacing.sm, borderWidth: 1 },
});
