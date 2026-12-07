import { memo } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Strings } from '@/constants/strings';
import * as tokens from '@/theme/tokens';
import type { ElderlySummary } from '@root/lib/elderly';

import { ROLE_LOOK } from '../members/role-badge';
import { Avatar } from '../pillbox/blocks';
import { Icon, TONE } from '../pillbox/ui';

const L = Strings.elderlyList;
const CHEVRON_SIZE = 20;
const ROLE_ICON_SIZE = 12;

/** One profile in "Profil Lansia": name, the caregiver's role and how many pillboxes it has. */
export const ElderlyRow = memo(function ElderlyRow({
  profile,
  onOpen,
}: {
  profile: ElderlySummary;
  onOpen: (profile: ElderlySummary) => void;
}) {
  const role = Strings.shell.roles[profile.my_role];
  const pillboxes = L.pillboxCount(profile.device_count);
  const line = L.rowLine(role, pillboxes);
  const look = ROLE_LOOK[profile.my_role];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={L.rowA11y(profile.full_name, line)}
      onPress={() => onOpen(profile)}
      className="min-h-[72px] flex-row items-center gap-3 rounded-3xl border border-line bg-surface p-4 active:opacity-80"
      style={{ boxShadow: tokens.shadow.card }}>
      <Avatar name={profile.full_name} />
      <View className="flex-1 gap-1">
        <Text className="text-body font-bold text-ink" numberOfLines={1}>
          {profile.full_name}
        </Text>
        <View className="flex-row flex-wrap items-center gap-x-2 gap-y-1">
          <View className={`flex-row items-center gap-1 rounded-full px-2 py-0.5 ${TONE[look.tone].soft}`}>
            <Icon name={look.icon} size={ROLE_ICON_SIZE} color={TONE[look.tone].icon} />
            <Text className={`text-caption font-semibold ${TONE[look.tone].fg}`}>{role}</Text>
          </View>
          <Text className={`text-caption ${profile.device_count > 0 ? 'text-ink-muted' : 'font-semibold text-late-fg'}`}>
            {pillboxes}
          </Text>
        </View>
      </View>
      <Icon name="chevron-forward" size={CHEVRON_SIZE} color={tokens.colors.ink.muted} />
    </Pressable>
  );
});
