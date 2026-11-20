import { useEffect,useRef } from 'react';
import type { ReactNode,RefObject } from 'react';
import { AccessibilityInfo, Modal, Platform, Pressable, ScrollView, StyleSheet, View, findNodeHandle,useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { radius, spacing, useTheme } from '../theme';
import { IconButton, Label } from './core';
import { Icon } from './Icon';

export function Overlay({ visible, title, onClose, placement = 'sheet', children, headerLeading, hideHeaderTitle,returnFocusRef,titleStyle }: {
  visible: boolean; title: string; onClose: () => void; placement?: 'sheet' | 'menu'; children: ReactNode;
  headerLeading?:ReactNode; hideHeaderTitle?:boolean;
  returnFocusRef?:RefObject<View|null>;titleStyle?:import('react-native').TextStyle;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const {width}=useWindowDimensions();
  const titleRef = useRef<View>(null);
  const wasVisible=useRef(false);
  useEffect(()=>{
    const restore=wasVisible.current&&!visible;wasVisible.current=visible;
    if(!restore||!returnFocusRef)return;
    const frame=requestAnimationFrame(()=>{const target=returnFocusRef.current;if(!target)return;if(Platform.OS==='web')target.focus();else{const id=findNodeHandle(target);if(id)AccessibilityInfo.setAccessibilityFocus(id);}});
    return()=>cancelAnimationFrame(frame);
  },[visible,returnFocusRef]);
  const focusTitle = () => {
    if (Platform.OS === 'web') return;
    const id = findNodeHandle(titleRef.current);
    if (id) AccessibilityInfo.setAccessibilityFocus(id);
  };
  return (
    <Modal animationType="none" visible={visible} transparent onRequestClose={onClose} onShow={focusTitle}>
      <View style={[styles.overlay, { paddingTop: placement==='menu'?0:insets.top + spacing.lg }]}>
        <Pressable testID="overlay-backdrop" focusable={false} style={[StyleSheet.absoluteFill, { backgroundColor: theme.scrim }]} onPress={onClose} accessible={false} />
        <View accessibilityViewIsModal testID={placement==='menu'?'home-menu-panel':undefined}
          style={[styles.panel, placement === 'menu' ? styles.menu : styles.sheet, {
            backgroundColor: placement === 'menu' ? theme.menu : theme.panel,
            borderColor: theme.line, paddingBottom: placement === 'menu' ? 14 : Math.max(insets.bottom, spacing.lg),
            marginTop: placement === 'menu' ? Math.max(12,106-insets.top) : 'auto',
            ...(placement==='menu'?{width:Math.min(272,width-48),marginLeft:Math.max(0,(width-400)/2)+24}:{}),
          }]}
        >
          {placement==='menu'&&<View pointerEvents="none" style={[StyleSheet.absoluteFill,{borderWidth:1,borderColor:theme.line,borderRadius:20}]}/>}
          <View style={[styles.header,placement==='menu'?{height:36,marginBottom:7}:undefined]}>
            {headerLeading}
            <View ref={titleRef} accessible accessibilityRole="header" accessibilityLabel={title} style={styles.title}>
              {!hideHeaderTitle&&<Label size="heading" weight="bold" style={[placement==='menu'?{fontSize:20,lineHeight:24}:undefined,titleStyle]}>{title}</Label>}
            </View>
            {placement==='menu'?<Pressable accessibilityRole="button" accessibilityLabel={'Close '+title} hitSlop={7} onPress={onClose} style={{width:30,height:30,borderRadius:15,backgroundColor:theme.control,alignItems:'center',justifyContent:'center'}}><Icon name="close" color={theme.ink} size={18}/></Pressable>:<IconButton label={'Close ' + title} icon="close" onPress={onClose} />}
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
  menu: { height:314,paddingTop:14,paddingLeft:15,paddingRight:13,borderWidth:0,alignSelf:'flex-start',borderRadius:20 },
  sheet: { width: '100%', maxWidth: 520, alignSelf: 'center', borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm },
  title: { flex: 1 },
  option: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, minHeight: 48, borderRadius: radius.input, marginBottom: spacing.sm, borderWidth: 1 },
});
