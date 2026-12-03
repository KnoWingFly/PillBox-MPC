import { Text, View } from 'react-native';

import { Strings } from '@/constants/strings';

import { Avatar, AVATAR_SIZE } from '../pillbox/blocks';

const C = Strings.caregivers;
/** Avatars drawn before the rest collapse into "+N" (like the people on a shared document). */
const MAX_VISIBLE = 4;

/** Overlapping initials avatars; past MAX_VISIBLE the rest show as one "+N" bubble. */
export function AvatarStack({ people }: { people: readonly { id: string; name: string }[] }) {
  const shown = people.slice(0, MAX_VISIBLE);
  const extra = people.length - shown.length;
  return (
    // Decorative: the row that holds it says who is in it.
    <View className="flex-row items-center" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      {shown.map((person, index) => (
        <View key={person.id} className={`rounded-full border-2 border-surface ${index > 0 ? '-ml-3' : ''}`}>
          <Avatar name={person.name} size="sm" />
        </View>
      ))}
      {extra > 0 && (
        <View
          className={`-ml-3 items-center justify-center rounded-full border-2 border-surface bg-line ${AVATAR_SIZE.sm.box}`}>
          <Text className={`font-bold text-ink ${AVATAR_SIZE.sm.text}`}>{C.more(extra)}</Text>
        </View>
      )}
    </View>
  );
}
