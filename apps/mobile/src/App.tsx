import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Platform, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Inter_400Regular, Inter_500Medium, Inter_700Bold, useFonts } from '@expo-google-fonts/inter';
import { StatusBar } from 'expo-status-bar';
import type { PreviewTheme } from '@bridle/domain';
import { ComponentPreview } from './ComponentPreview';
import { destinations, Home, type Destination } from './Home';
import { palettes, ThemeContext } from './theme';
import { Button, IconButton, Label, Surface } from './ui/core';
import { Launch } from './onboarding/Launch';
import { Welcome } from './onboarding/Welcome';
import { AccessEntry } from './onboarding/AccessEntry';
import { bootstrapEntry, entryBack, finishOnboarding, restoreApiSession, type EntryRoute, type RestoreSession } from './onboarding/flow';

type Route = EntryRoute | Destination;
const themeKey = 'bridle.theme';
const preview = process.env.EXPO_PUBLIC_BRIDLE_PREVIEW;

export default function App({ restoreSession = restoreApiSession }: { restoreSession?: RestoreSession }) {
  const [route, setRoute] = useState<Route>('launch');
  const [slide, setSlide] = useState(0);
  const [theme, setTheme] = useState<PreviewTheme>('dark');
  const [ready, setReady] = useState(false);
  const [startupError, setStartupError] = useState(false);
  const [offline, setOffline] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [completionError, setCompletionError] = useState('');
  const completing = useRef(false);
  const [loaded, fontError] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_700Bold });

  useEffect(() => {
    const controller = new AbortController();
    setReady(false);
    setStartupError(false);
    void AsyncStorage.getItem(themeKey).then(savedTheme => {
      if (!controller.signal.aborted && (savedTheme === 'light' || savedTheme === 'dark')) setTheme(savedTheme);
    }).catch(() => {});
    void bootstrapEntry(AsyncStorage, restoreSession, controller.signal).then(entry => {
      if (controller.signal.aborted) return;
      setRoute(preview === 'home' ? 'home' : entry.route);
      setOffline(entry.session === 'unavailable');
      setReady(true);
    }).catch(() => {
      if (!controller.signal.aborted) setStartupError(true);
    });
    return () => controller.abort();
  }, [attempt, restoreSession]);

  const back = () => {
    if (busy || !ready) return false;
    if (route in destinations) { setRoute('home'); return true; }
    const previous = entryBack(route as EntryRoute, slide);
    if (!previous) return false;
    setCompletionError('');
    setRoute(previous.route);
    setSlide(previous.slide);
    return true;
  };
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const listener = BackHandler.addEventListener('hardwareBackPress', back);
    return () => listener.remove();
  });

  const switchTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    void AsyncStorage.setItem(themeKey, next).catch(() => {});
  };
  const finish = async (destination: 'signUp' | 'logIn') => {
    if (completing.current) return;
    completing.current = true;
    setBusy(true);
    setCompletionError('');
    try {
      await finishOnboarding(AsyncStorage);
      setRoute(destination);
    } catch {
      setCompletionError('We couldn’t save your progress. Please try again.');
    } finally {
      completing.current = false;
      setBusy(false);
    }
  };
  const next = () => {
    if (slide < 2) { setSlide(slide + 1); setCompletionError(''); }
    else void finish('signUp');
  };

  let screen;
  if (startupError) {
    screen = <View style={styles.status}>
      <Label accessibilityRole="alert">We couldn’t open Bridle. Please try again.</Label>
      <Button label="Retry" onPress={() => setAttempt(attempt + 1)} />
    </View>;
  } else if ((!loaded && !fontError) || !ready) {
    screen = <View style={styles.status} accessibilityLabel="Opening Bridle" accessibilityState={{ busy: true }}>
      <ActivityIndicator color={palettes[theme].accent} />
    </View>;
  } else if (preview === 'components') {
    screen = <ComponentPreview onTheme={switchTheme} />;
  } else if (route === 'launch') {
    screen = <Launch open={() => { setSlide(0); setRoute('welcome'); }} />;
  } else if (route === 'welcome') {
    screen = <Welcome slide={slide} busy={busy} error={completionError} next={next} back={back}
      skip={() => void finish('signUp')} login={() => void finish('logIn')} onTheme={switchTheme} />;
  } else if (route === 'signUp' || route === 'logIn' || route === 'recovery') {
    screen = <View style={styles.flex}>
      {offline && <Surface>
        <Label tone="muted" accessibilityRole="alert">We couldn’t check your session. Check your connection and try again.</Label>
        <Button label="Retry session check" secondary onPress={() => setAttempt(attempt + 1)} />
      </Surface>}
      <AccessEntry key={route} route={route} back={back} navigate={setRoute} />
    </View>;
  } else if (route === 'home') {
    screen = <Home mode={theme} onTheme={switchTheme} navigate={setRoute} />;
  } else {
    screen = <View style={styles.destination}>
      <View style={styles.header}>
        <IconButton label="Back to Home" icon="back" onPress={() => setRoute('home')} />
        <Label accessibilityRole="header" size="title" weight="bold">{destinations[route]}</Label>
      </View>
      <Surface><Label tone="muted">This screen will be connected in a later module.</Label></Surface>
    </View>;
  }
  return <SafeAreaProvider>
    <ThemeContext.Provider value={theme}>
      <SafeAreaView style={[styles.flex, { backgroundColor: palettes[theme].canvas }]}>
        <StatusBar style={theme === 'dark' ? 'light' : 'dark'} />
        {screen}
      </SafeAreaView>
    </ThemeContext.Provider>
  </SafeAreaProvider>;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  status: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, gap: 20 },
  destination: { width: '100%', maxWidth: 500, alignSelf: 'center', padding: 24, gap: 18 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
