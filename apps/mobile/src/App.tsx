import { useEffect, useState } from 'react';
import { BackHandler, Platform, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Inter_400Regular, Inter_500Medium, Inter_700Bold, useFonts } from '@expo-google-fonts/inter';
import { StatusBar } from 'expo-status-bar';
import type { PreviewTheme } from '@bridle/domain';
import { ComponentPreview } from './ComponentPreview';
import { destinations, Home, type Destination } from './Home';
import { palettes, ThemeContext } from './theme';
import { IconButton, Label, Surface } from './ui/core';

type Route = 'home' | Destination;
const themeKey = 'bridle.theme';
const previewComponents = process.env.EXPO_PUBLIC_BRIDLE_PREVIEW === 'components';

export default function App() {
  const [route, setRoute] = useState<Route>('home');
  const [theme, setTheme] = useState<PreviewTheme>('dark');
  const [loaded] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_700Bold });

  useEffect(() => {
    let active = true;
    void AsyncStorage.getItem(themeKey).then(value => {
      if (active && (value === 'light' || value === 'dark')) setTheme(value);
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'android' || route === 'home') return;
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      setRoute('home');
      return true;
    });
    return () => listener.remove();
  }, [route]);

  const switchTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    void AsyncStorage.setItem(themeKey, next).catch(() => {});
  };

  return (
    <SafeAreaProvider>
      <ThemeContext.Provider value={theme}>
        <SafeAreaView style={[styles.app, { backgroundColor: palettes[theme].canvas }]}>
          <StatusBar style={theme === 'dark' ? 'light' : 'dark'} />
          {loaded && (previewComponents ? <ComponentPreview onTheme={switchTheme} /> : route === 'home' ? (
            <Home mode={theme} onTheme={switchTheme} navigate={setRoute} />
          ) : (
            <View style={styles.destination}>
              <View style={styles.header}>
                <IconButton label="Back to Home" icon="back" onPress={() => setRoute('home')} />
                <Label accessibilityRole="header" size="title" weight="bold">{destinations[route]}</Label>
              </View>
              <Surface>
                <Label tone="muted">This screen will be connected in a later module.</Label>
              </Surface>
            </View>
          ))}
        </SafeAreaView>
      </ThemeContext.Provider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  app: { flex: 1 },
  destination: { width: '100%', maxWidth: 500, alignSelf: 'center', padding: 24, gap: 18 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
