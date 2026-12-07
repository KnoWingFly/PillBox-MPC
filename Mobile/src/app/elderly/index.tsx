import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ElderlyRow } from '@/components/elderly/elderly-row';
import { Button, EmptyState, LoadErrorBox } from '@/components/pillbox/ui';
import { BackHeader } from '@/components/ui/back-header';
import { Strings } from '@/constants/strings';
import { useMyElderly } from '@/hooks/use-my-elderly';
import * as tokens from '@/theme/tokens';
import { canEdit } from '@root/lib/devices';
import type { ElderlySummary } from '@root/lib/elderly';

const L = Strings.elderlyList;

const keyOf = (p: ElderlySummary) => p.id;
const Gap = () => <View className="h-3" />;

/**
 * "Profil Lansia": every profile the caregiver belongs to, with or without a pillbox. OWNER and
 * ADMIN open the editor; a PEMANTAU opens the members screen (they can only look).
 */
export default function ElderlyListScreen() {
  const router = useRouter();
  const { profiles, loadError, refreshing, reload } = useMyElderly();

  const goBack = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, [router]);

  const open = useCallback(
    (profile: ElderlySummary) => {
      if (canEdit(profile.my_role)) router.push({ pathname: '/elderly/[id]/edit', params: { id: profile.id } });
      else router.push({ pathname: '/elderly/[id]/members', params: { id: profile.id, name: profile.full_name } });
    },
    [router],
  );

  const renderItem = useCallback(({ item }: { item: ElderlySummary }) => <ElderlyRow profile={item} onOpen={open} />, [open]);

  let body;
  if (profiles === null && !loadError) {
    body = (
      <View className="flex-1 items-center justify-center" accessibilityLabel={L.loading}>
        <ActivityIndicator color={tokens.colors.primary.DEFAULT} size="large" />
      </View>
    );
  } else if (profiles === null) {
    body = (
      <View className="p-4">
        <LoadErrorBox text={L.loadError} onRetry={() => void reload()} />
      </View>
    );
  } else {
    body = (
      <FlatList
        data={profiles}
        keyExtractor={keyOf}
        renderItem={renderItem}
        ItemSeparatorComponent={Gap}
        ListHeaderComponent={
          <View className="gap-2 pb-3">
            {loadError ? <LoadErrorBox text={L.loadError} onRetry={() => void reload()} /> : null}
            <Text className="text-body-sm text-ink-muted">{L.intro}</Text>
          </View>
        }
        ListEmptyComponent={<EmptyState icon="people-outline" title={L.empty.title} text={L.empty.text} />}
        contentContainerClassName="w-full max-w-[720px] self-center px-4 pb-8 pt-4"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void reload()}
            colors={[tokens.colors.primary.DEFAULT]}
            tintColor={tokens.colors.primary.DEFAULT}
          />
        }
      />
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-canvas" edges={['top', 'left', 'right', 'bottom']}>
      <BackHeader title={L.title} onBack={goBack} />
      {body}
      <View className="border-t border-line bg-surface px-4 py-3">
        <Button label={L.add} icon="person-add-outline" onPress={() => router.push('/elderly/new')} />
      </View>
    </SafeAreaView>
  );
}
