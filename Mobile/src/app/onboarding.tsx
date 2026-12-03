import { router, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, BackHandler, Platform, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeIn } from 'react-native-reanimated';

import { ONBOARDING_CONTENT, ONBOARDING_TEXT_SLIDES } from '@/components/onboarding/slides';
import { Button, Icon } from '@/components/pillbox/ui';
import { BrandHeader } from '@/components/ui/brand-header';
import { Pager } from '@/components/ui/pager';
import { StepProgress } from '@/components/ui/step-progress';
import { Strings } from '@/constants/strings';
import { markOnboardingSeen } from '@/lib/onboarding';

const S = Strings.onboarding;
const COUNT = ONBOARDING_CONTENT.length;
const LAST = COUNT - 1;

// Leave onboarding for good: navigate first, then flag it, so the screen is gone before it reorders.
function finish(to: Href) {
  router.replace(to);
  markOnboardingSeen();
}

export default function OnboardingScreen() {
  const [index, setIndex] = useState(0);
  const last = index === LAST;
  const Preview = ONBOARDING_CONTENT[index].Preview;
  const insets = useSafeAreaInsets();

  // Android back on slides 2-3 goes to the previous slide instead of leaving the app.
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (index === 0) return false;
      setIndex((current) => Math.max(0, current - 1));
      return true;
    });
    return () => subscription.remove();
  }, [index]);

  // Announce page changes to screen readers.
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(S.pageA11y(index + 1, COUNT));
  }, [index]);

  return (
    <View className="flex-1 bg-primary" style={{ paddingTop: insets.top }}>
      <StatusBar style="light" />
      <View className="flex-1 flex-col lg:flex-row">
        {/* Brand panel: also the illustration area. Header sits inside it so the top is seamless. */}
        <View className="flex-1 bg-primary px-5 pb-3 pt-1 lg:w-[46%] lg:flex-none lg:px-10 lg:py-10 xl:px-12">
          <BrandHeader
            tone="inverse"
            right={
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={S.skip}
                onPress={() => finish('/auth/login')}
                className="min-h-[44px] items-center justify-center rounded-full px-3 active:opacity-60">
                <Text className="text-body-sm font-semibold text-white">{S.skip}</Text>
              </Pressable>
            }
          />
          <View className="flex-1 items-center justify-center py-3 lg:py-8">
            <Animated.View key={index} entering={FadeIn.duration(180)} style={{ width: '100%' }}>
              <View className="mx-auto w-full max-w-[340px] lg:max-w-[480px] xl:max-w-[540px]">
                <Preview />
              </View>
            </Animated.View>
          </View>
        </View>

        {/* Text + controls on white. */}
        <View className="flex-1 bg-surface lg:px-10 lg:py-10 xl:px-12">
          <View className="flex-1 lg:mx-auto lg:w-full lg:max-w-[560px]">
            <Pager pages={ONBOARDING_TEXT_SLIDES} index={index} onIndexChange={setIndex} />

            <View className="gap-3 px-5 pb-5 pt-2 lg:px-0 lg:pb-0 lg:pt-6">
              <View className="flex-row items-center justify-between">
                <View className="min-w-[44px]">
                  {index > 0 ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={S.back}
                      onPress={() => setIndex(index - 1)}
                      hitSlop={8}
                      className="h-11 w-11 items-center justify-center rounded-full active:bg-primary-light">
                      <Icon name="chevron-back" size={22} />
                    </Pressable>
                  ) : null}
                </View>
                <Text className="text-caption font-semibold tracking-wide text-ink-muted">
                  {S.counter(index + 1, COUNT)}
                </Text>
              </View>
              <StepProgress count={COUNT} index={index} onSelect={setIndex} />
              <Button
                label={last ? S.start : S.next}
                icon={last ? undefined : 'arrow-forward'}
                onPress={() => (last ? finish('/auth/register') : setIndex(index + 1))}
              />
            </View>
          </View>
        </View>
      </View>
      <View className="bg-surface" style={{ height: insets.bottom }} />
    </View>
  );
}
