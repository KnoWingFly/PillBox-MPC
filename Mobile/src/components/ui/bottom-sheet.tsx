import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Strings } from '@/constants/strings';
import * as tokens from '@/theme/tokens';

import { Icon } from '../pillbox/ui';

const CLOSE_ICON_SIZE = 22;

/**
 * Modal shell shared by every bottom sheet: backdrop, rounded panel (centered and width-capped on
 * wide screens) and the drag handle. Tapping the backdrop or Android back runs `onClose`.
 */
export function SheetFrame({ visible, onClose, children }: { visible: boolean; onClose: () => void; children: ReactNode }) {
  return (
    // statusBarTranslucent: on Android the backdrop also covers the status bar instead of stopping under it.
    <Modal visible={visible} transparent animationType="slide" statusBarTranslucent onRequestClose={onClose}>
      <View className="flex-1 justify-end">
        <Pressable
          className="absolute inset-0 bg-black/40"
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={Strings.common.close}
        />
        <View
          className="max-h-[92%] w-full max-w-[480px] self-center rounded-t-3xl bg-surface"
          style={{ boxShadow: tokens.shadow.raised }}
          accessibilityViewIsModal>
          <View className="items-center pt-3">
            <View className="h-1.5 w-12 rounded-full bg-line" />
          </View>
          {children}
        </View>
      </View>
    </Modal>
  );
}

/**
 * Bottom sheet with a title row (title, optional badge, subtitle, close button), scrollable
 * content and an optional footer that stays visible under the content (e.g. "Terapkan").
 */
export function BottomSheet({
  visible,
  title,
  subtitle,
  badge,
  footer,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  subtitle?: string;
  /** Small pill next to the title (e.g. "3 Terhubung"). */
  badge?: ReactNode;
  footer?: ReactNode;
  onClose: () => void;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const bottomPad = insets.bottom + tokens.spacing.lg;
  return (
    <SheetFrame visible={visible} onClose={onClose}>
      <View className="flex-row items-start gap-3 px-5 pb-3 pt-3">
        <View className="flex-1 gap-1">
          <View className="flex-row flex-wrap items-center gap-2">
            <Text className="text-heading font-bold text-ink" accessibilityRole="header">
              {title}
            </Text>
            {badge}
          </View>
          {subtitle && <Text className="text-body-sm text-ink-muted">{subtitle}</Text>}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={Strings.common.close}
          onPress={onClose}
          hitSlop={tokens.spacing.xs}
          className="h-11 w-11 items-center justify-center rounded-full bg-canvas active:opacity-75">
          <Icon name="close" size={CLOSE_ICON_SIZE} color={tokens.colors.ink.DEFAULT} />
        </Pressable>
      </View>
      <ScrollView
        contentContainerClassName="gap-4 px-5 pt-1"
        contentContainerStyle={footer ? { paddingBottom: tokens.spacing.lg } : { paddingBottom: bottomPad }}>
        {children}
      </ScrollView>
      {footer && (
        <View className="gap-2 border-t border-line px-5 pt-3" style={{ paddingBottom: bottomPad }}>
          {footer}
        </View>
      )}
    </SheetFrame>
  );
}
