<template>
  <section class="border-t border-[var(--ws-border)] pt-4">
    <div class="flex items-center justify-between gap-3">
      <label :for="bulk ? `${id}-enabled` : id" class="input-label mb-0 cursor-pointer">
        {{ t('admin.accounts.openai.ignoreDefaultServiceTierDowngrade') }}
      </label>
      <input
        v-if="bulk"
        :id="`${id}-enabled`"
        v-model="apply"
        :data-testid="`${id}-enabled`"
        :aria-controls="id"
        type="checkbox"
        class="h-4 w-4 shrink-0 cursor-pointer accent-[var(--ws-action)]"
      />
      <Toggle
        v-else
        :id="id"
        v-model="enabled"
        :aria-describedby="`${id}-description`"
        :disabled="disabled"
        class="disabled:opacity-50"
        data-testid="openai-ignore-default-service-tier-downgrade-toggle"
      />
    </div>
    <p :id="`${id}-description`" class="input-hint mt-1">
      {{ t('admin.accounts.openai.ignoreDefaultServiceTierDowngradeDesc') }}
    </p>
    <div v-if="bulk" class="mt-3 flex items-center justify-between gap-3 rounded-md bg-[var(--ws-inset)] px-3 py-2">
      <label :for="id" class="text-[13px] text-[var(--ws-text)]">
        {{ t('admin.accounts.openai.bulkTierDowngradeValue') }}
      </label>
      <Toggle
        :id="id"
        v-model="enabled"
        :disabled="!apply"
        class="disabled:opacity-50"
        data-testid="bulk-edit-openai-ignore-default-service-tier-downgrade-toggle"
      />
    </div>
    <p
      v-else-if="!disabled && !enabled"
      class="mt-3 rounded-md bg-[var(--ws-selected)] px-3 py-2 text-xs leading-relaxed text-[var(--ws-text)]"
      data-testid="openai-ignore-default-service-tier-downgrade-custom-base-url-hint"
    >
      {{ t('admin.accounts.openai.ignoreDefaultServiceTierDowngradeCustomBaseUrlHint') }}
    </p>
  </section>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import Toggle from '@/components/common/Toggle.vue'

defineProps<{ id: string; disabled?: boolean; bulk?: boolean }>()
const enabled = defineModel<boolean>({ required: true })
const apply = defineModel<boolean>('apply')
const { t } = useI18n()
</script>
