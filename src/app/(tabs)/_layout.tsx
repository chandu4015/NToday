import React from 'react';
import { StyleSheet, Platform } from 'react-native';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useLanguage } from '@/context/LanguageContext';
import { usePreferences } from '@/context/PreferencesContext';

export default function TabLayout() {
  const { isTelugu } = useLanguage();
  const { resolvedAppearance } = usePreferences();
  const isLight = resolvedAppearance === 'light';

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: isLight ? '#FFFFFF' : '#09090B',
          borderTopColor: isLight ? '#E2E8F0' : '#27272a',
          borderTopWidth: StyleSheet.hairlineWidth,
          height: Platform.OS === 'ios' ? 84 : 62,
          paddingBottom: Platform.OS === 'ios' ? 24 : 8,
          paddingTop: 8,
        },
        tabBarActiveTintColor: isLight ? '#0F172A' : '#FFFFFF',
        tabBarInactiveTintColor: isLight ? '#64748B' : '#71717A',
        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: '700',
        },
      }}>
      {/* 1. Feed */}
      <Tabs.Screen
        name="index"
        options={{
          title: isTelugu ? 'ఫీడ్' : 'Feed',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'newspaper' : 'newspaper-outline'}
              size={22}
              color={focused ? (isLight ? '#2563EB' : '#3B82F6') : (color as string)}
            />
          ),
        }}
      />

      {/* 2. Explore */}
      <Tabs.Screen
        name="explore"
        options={{
          title: isTelugu ? 'శోధన' : 'Explore',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'compass' : 'compass-outline'}
              size={23}
              color={focused ? '#FFFFFF' : (color as string)}
            />
          ),
        }}
      />

      {/* 3. Videos */}
      <Tabs.Screen
        name="videos"
        options={{
          title: isTelugu ? 'వీడియోలు' : 'Videos',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'play-circle' : 'play-circle-outline'}
              size={24}
              color={focused ? (isLight ? '#2563EB' : '#3B82F6') : (color as string)}
            />
          ),
        }}
      />

      {/* 4. Bookmarks */}
      <Tabs.Screen
        name="bookmarks"
        options={{
          title: isTelugu ? 'సేవ్ చేసినవి' : 'Saved',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'bookmark' : 'bookmark-outline'}
              size={22}
              color={focused ? '#FFFFFF' : (color as string)}
            />
          ),
        }}
      />

      {/* 5. Account */}
      <Tabs.Screen
        name="account"
        options={{
          title: isTelugu ? 'ఖాతా' : 'Account',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'person' : 'person-outline'}
              size={22}
              color={focused ? '#FFFFFF' : (color as string)}
            />
          ),
        }}
      />
    </Tabs>
  );
}
