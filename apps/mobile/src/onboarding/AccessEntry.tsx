import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import { font, useTheme } from '../theme';
import { Button, IconButton, Label } from '../ui/core';
import type { EntryRoute } from './flow';
import googleMark from '../../assets/auth/google.png';
import appleMark from '../../assets/auth/apple.png';

// Modules 03 and 04 supply the account services behind these established routes.
export function AccessEntry({ route, navigate, back }: {
  route: 'signUp' | 'logIn' | 'recovery'; navigate: (route: EntryRoute) => void; back: () => void;
}) {
  const [error, setError] = useState('');
  const signup = route === 'signUp';
  const recovery = route === 'recovery';
  const unavailable = () => setError('Account access is currently unavailable. Please try again later.');
  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.page}>
        <View style={styles.back}><IconButton label="Back" icon="back" onPress={back} /></View>
        <Label accessibilityRole="header" weight="bold" style={styles.title}>
          {recovery ? 'Forgot password' : signup ? 'Create your account' : 'Log in to Bridle'}
        </Label>
        <Label tone="muted" style={styles.copy}>
          {recovery ? 'Enter your email address to reset your password.' : signup ? 'Get started with Bridle.' : 'Welcome back. Enter your details to continue.'}
        </Label>
        {signup && <AccountField label="Full name" placeholder="Enter your full name" />}
        <AccountField label="Email address" placeholder="Enter your email address" email />
        {!recovery && <AccountField label="Password" placeholder={signup ? 'Create a password' : 'Enter your password'} password />}
        {signup && <Label size="small" tone="muted">Use at least 8 characters.</Label>}
        {!signup && !recovery && <Button label="Forgot password?" secondary onPress={() => navigate('recovery')} />}
        {!!error && <Label accessibilityRole="alert" tone="error">{error}</Label>}
        <Button label={recovery ? 'Send reset code' : signup ? 'Create account' : 'Log in'} onPress={unavailable} />
        {!recovery && <>
          <AccountProviders signup={signup} onPress={unavailable} />
          <Button label={signup ? 'Already have an account? Log in' : 'New to Bridle? Sign up'} secondary
            onPress={() => navigate(signup ? 'logIn' : 'signUp')} />
        </>}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function AccountField({ label, placeholder, email, password, value, onChange, error, newPassword, disabled }: {
  label: string; placeholder: string; email?: boolean; password?: boolean; value?: string;
  onChange?: (value:string)=>void; error?: string; newPassword?: boolean; disabled?: boolean;
}) {
  const theme = useTheme();
  return <View style={styles.field}>
    <Label size="small">{label}</Label>
    <TextInput accessibilityLabel={label} accessibilityHint={error} placeholder={placeholder} placeholderTextColor={theme.muted} secureTextEntry={password}
      value={value} onChangeText={onChange} editable={!disabled}
      keyboardType={email ? 'email-address' : 'default'} autoCapitalize={email || password ? 'none' : 'words'} autoCorrect={!email && !password}
      autoComplete={email ? 'email' : password ? newPassword ? 'new-password' : 'current-password' : 'name'}
      style={[styles.input, { color: theme.ink, backgroundColor: theme.panel, borderColor: error ? theme.error : theme.line }]} />
    {!!error && <Label tone="error" size="small" accessibilityRole="alert">{error}</Label>}
  </View>;
}

export function AccountProviders({ signup, onPress }: { signup:boolean; onPress:()=>void }) {
  const theme = useTheme();
  return <>
    <View style={styles.divider}><View style={[styles.line,{ backgroundColor:theme.line }]} />
      <Label tone="muted" size="small">or continue with</Label><View style={[styles.line,{ backgroundColor:theme.line }]} /></View>
    {(['Google','Apple'] as const).map(provider => <View key={provider} style={styles.provider}>
      <Image source={provider === 'Google' ? googleMark : appleMark} style={styles.mark} contentFit="contain" />
      <View style={styles.flex}><Button label={(signup ? 'Sign up with ' : 'Sign in with ') + provider} secondary onPress={onPress} /></View>
    </View>)}
  </>;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { padding: 24, width: '100%', maxWidth: 400, alignSelf: 'center', gap: 12, paddingBottom: 40 },
  back: { alignSelf: 'flex-start', marginBottom: 16 },
  title: { fontSize: 35, lineHeight: 41 },
  copy: { lineHeight: 22, marginBottom: 6 },
  field: { gap: 8 },
  input: { minHeight: 50, borderWidth: 1, borderRadius: 13, paddingHorizontal: 14, fontFamily: font.regular, fontSize: 15 },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 6 },
  line: { height: 1, flex: 1 },
  provider: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  mark: { width: 22, height: 22, backgroundColor: '#FFFFFF', borderRadius: 4 },
});
