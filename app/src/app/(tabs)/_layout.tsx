import { Platform, Text, View } from 'react-native';
import { Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { colors } from '@/lib/theme';
import { Icon } from '@/components/ui';
import { HeaderActions } from '@/components/HeaderActions';

function Logo() {
  return (
    <Text style={{ fontFamily: Platform.select({ ios: 'Georgia', default: 'serif' }), fontStyle: 'italic', fontWeight: '700', fontSize: 24, color: colors.text }}>
      Ink<Text style={{ color: colors.accent }}>mate</Text>
    </Text>
  );
}

export default function TabsLayout() {
  const { t } = useTranslation();
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.bg },
        headerTintColor: colors.text,
        headerShadowVisible: false,
        headerTitle: () => <Logo />,
        headerTitleAlign: 'left',
        headerRight: () => <HeaderActions />,
        tabBarStyle: { backgroundColor: colors.bg, borderTopColor: colors.line },
        tabBarActiveTintColor: colors.text,
        tabBarInactiveTintColor: colors.muted,
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: t('tabs.feed'), tabBarIcon: ({ color, focused }) => <Icon name="home" color={color} filled={focused} /> }} />
      <Tabs.Screen name="contest" options={{ title: t('tabs.contest'), tabBarIcon: ({ color }) => <Icon name="trophy" color={color} /> }} />
      <Tabs.Screen
        name="new"
        options={{
          title: t('tabs.post'),
          tabBarLabel: () => null,
          tabBarIcon: () => (
            <View style={{ backgroundColor: colors.accent, borderRadius: 12, width: 48, height: 34, alignItems: 'center', justifyContent: 'center', marginTop: 10 }}>
              <Icon name="plus" color="#fff" />
            </View>
          ),
        }}
      />
      <Tabs.Screen name="nearby" options={{ title: t('tabs.nearby'), tabBarIcon: ({ color }) => <Icon name="radar" color={color} /> }} />
      <Tabs.Screen name="profile" options={{ title: t('tabs.profile'), tabBarIcon: ({ color, focused }) => <Icon name="user" color={color} filled={focused} /> }} />
    </Tabs>
  );
}
