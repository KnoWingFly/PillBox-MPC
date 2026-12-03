import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, type ComponentRef, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandHeader } from '@/components/ui/brand-header';

import AuthAside from './auth-aside';

/**
 * Split auth page. From `lg` the brand panel fills the left half and the form sits directly on the
 * light page on the right, with no card around it. On phones the brand becomes a teal header strip
 * and the form continues below on the same light page.
 */
export default function AuthScreen({ title, subtitle, children, overlay, footer, scrollKey }: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  /** Floats above the page and does not scroll with it, e.g. a toast. */
  overlay?: ReactNode;
  /** One trust/legal line below the form. */
  footer?: ReactNode;
  /** Change this to return the form to the top (used when Masuk and Buat Akun swap). */
  scrollKey?: string;
}) {
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [scrollKey]);

  return (
    <View className="flex-1 bg-primary lg:bg-canvas" style={{ paddingTop: insets.top }}>
      <StatusBar style="light" />
      <View className="flex-1 flex-row">
        {/*
          Always rendered and hidden with CSS below `lg`. Branching on window width here would
          render different markup on the server than on the client and trigger a hydration error
          (the panel is static now, so there is no animation to pause).
        */}
        <View className="hidden lg:flex lg:flex-1">
          <AuthAside />
        </View>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} className="flex-1 bg-canvas">
          <ScrollView
            ref={scrollRef}
            contentContainerClassName="flex-grow lg:justify-center"
            keyboardShouldPersistTaps="handled">
            <View className="bg-primary px-5 pb-5 pt-3 lg:hidden">
              <BrandHeader tone="inverse" />
            </View>
            <View className="w-full max-w-[460px] self-center px-5 pb-10 pt-7 lg:max-w-[480px] lg:px-0 lg:py-14">
              <Animated.View key={title} entering={FadeIn.duration(200)} className="gap-1.5">
                <Text className="text-display font-bold tracking-tight text-ink" accessibilityRole="header">
                  {title}
                </Text>
                {subtitle ? <Text className="text-body-sm text-ink-muted">{subtitle}</Text> : null}
              </Animated.View>
              <View className="mt-6">{children}</View>
              {footer ? <View className="mt-6">{footer}</View> : null}
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
      {overlay}
      <View className="bg-canvas" style={{ height: insets.bottom }} />
    </View>
  );
}
