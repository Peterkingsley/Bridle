import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { StyleProp, TextProps, ViewStyle } from 'react-native';
import { font, radius, spacing, useTheme } from '../theme';
import { Icon, type IconName } from './Icon';

const sizes = { caption: 11, small: 13, body: 15, title: 18, heading: 24, amount: 32 };

export function Label({ tone = 'ink', size = 'body', weight = 'regular', style, ...props }: TextProps & {
  tone?: 'ink' | 'muted' | 'error' | 'result' | 'onAccent' | 'tintInk';
  size?: keyof typeof sizes;
  weight?: keyof typeof font;
}) {
  const theme = useTheme();
  return <Text {...props} style={[{ color: theme[tone], fontSize: sizes[size], fontFamily: font[weight] }, style]} />;
}

export function Surface({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const theme = useTheme();
  return <View style={[styles.surface, { backgroundColor: theme.panel, borderColor: theme.line }, style]}>{children}</View>;
}

export function Button({ label, onPress, secondary, disabled, loading, icon,trailingIcon,leading,style,textStyle }: {
  label: string; onPress?: () => void; secondary?: boolean; disabled?: boolean; loading?: boolean; icon?: IconName;
  trailingIcon?:IconName;leading?:ReactNode;style?:StyleProp<ViewStyle>;textStyle?:TextProps['style'];
}) {
  const theme = useTheme();
  const inactive = disabled || loading;
  const ink = inactive ? theme.muted : secondary ? theme.ink : theme.onAccent;
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      disabled={inactive} onPress={onPress}
      style={({ pressed }) => [styles.button, {
        backgroundColor: inactive ? theme.quiet : secondary ? theme.panel : theme.accent,
        borderColor: secondary ? theme.line : 'transparent', opacity: pressed ? 0.82 : 1,
      },style]}
    >
      {loading ? <ActivityIndicator color={ink} /> : leading ?? (icon && <Icon name={icon} color={ink} size={18} />)}
      <Label weight="bold" size="small" style={[{ color: ink, textAlign: 'center', flexShrink: 1 },textStyle]}>{label}</Label>
      {!loading&&trailingIcon&&<Icon name={trailingIcon} color={ink} size={16}/>}
    </Pressable>
  );
}

export function IconButton({ label, icon, onPress, disabled }: {
  label: string; icon: IconName; onPress: () => void; disabled?: boolean;
}) {
  const theme = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [styles.iconButton, { backgroundColor: theme.menu, opacity: pressed ? 0.7 : 1 }]}
    >
      <Icon name={icon} color={disabled ? theme.muted : theme.ink} />
    </Pressable>
  );
}

export function Row({ label, icon, trailing, onPress, disabled }: {
  label: string; icon?: IconName; trailing?: ReactNode; onPress?: () => void; disabled?: boolean;
}) {
  const theme = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }}
      onPress={onPress} disabled={disabled}
      style={({ pressed }) => [styles.row, { borderTopColor: theme.line, opacity: disabled || pressed ? 0.65 : 1 }]}
    >
      {icon && <Icon name={icon} color={theme.ink} size={19} />}
      <Label weight="bold" size="small" style={styles.flex}>{label}</Label>
      {trailing}
    </Pressable>
  );
}

export function Badge({ label }: { label: string }) {
  const theme = useTheme();
  return <View style={[styles.badge, { backgroundColor: theme.soft }]}><Label weight="bold" size="caption" tone="tintInk">{label}</Label></View>;
}

export function PickerButton({ label, onPress, icon }: { label: string; onPress: () => void; icon?: ReactNode }) {
  const theme = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={'Choose ' + label} onPress={onPress}
      style={({ pressed }) => [styles.picker, { backgroundColor: theme.panel, borderColor: theme.line, opacity: pressed ? 0.7 : 1 }]}
    >
      {icon}
      <Label weight="bold" size="small" style={styles.shrink}>{label}</Label>
      <Icon name="down" color={theme.muted} size={15} />
    </Pressable>
  );
}

export function AmountField({ label, value, onChange, trailing, error, disabled, result }: {
  label: string; value: string; onChange?: (value: string) => void; trailing?: ReactNode;
  error?: string; disabled?: boolean; result?: boolean;
}) {
  const theme = useTheme();
  return (
    <View style={styles.field}>
      <Label size="small" weight="medium" tone="muted">{label}</Label>
      <View style={[styles.amount, { backgroundColor: result ? theme.soft : theme.quiet, borderColor: error ? theme.error : theme.line }]}>
        {onChange ? (
          <TextInput accessibilityLabel={label} accessibilityHint={error} inputMode="decimal" editable={!disabled}
            value={value} onChangeText={onChange} placeholder="0" placeholderTextColor={theme.muted}
            style={[styles.input, { color: theme.ink }]} />
        ) : <Label size="title" weight="bold" tone={result ? 'result' : 'ink'} style={styles.flex}>{value}</Label>}
        {trailing}
      </View>
      {!!error && <Label size="small" tone="error" accessibilityLiveRegion="polite">{error}</Label>}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  surface: { padding: spacing.lg, borderWidth: 1, borderRadius: radius.surface, gap: spacing.md },
  button: { minHeight: 48, borderRadius: radius.input, borderWidth: 1, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: spacing.sm },
  iconButton: { minWidth: 44, minHeight: 44, borderRadius: radius.round, alignItems: 'center', justifyContent: 'center' },
  row: { minHeight: 48, paddingVertical: spacing.md, borderTopWidth: StyleSheet.hairlineWidth, alignItems: 'center', flexDirection: 'row', gap: spacing.md },
  badge: { alignSelf: 'flex-start', paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, borderRadius: radius.round },
  picker: { minHeight: 44, borderRadius: radius.round, borderWidth: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs },
  field: { gap: spacing.xs },
  amount: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 56, paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.input, borderWidth: 1 },
  input: { flex: 1, minWidth: 50, fontFamily: font.bold, fontSize: 21, paddingVertical: spacing.sm },
});
