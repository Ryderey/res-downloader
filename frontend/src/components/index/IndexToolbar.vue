<template>
  <div class="pb-2 z-40" id="header">
    <NSpace>
      <NButton v-if="isProxy" secondary type="primary" @click.stop="$emit('close')" style="--wails-draggable:no-drag">
        <span class="inline-block w-1.5 h-1.5 bg-red-600 rounded-full mr-1 animate-pulse"></span>
        {{ t("index.close_grab") }}{{ count > 0 ? `&nbsp;${t('index.total_resources', {count: count})}` : '' }}
      </NButton>
      <NButton v-else tertiary type="tertiary" @click.stop="$emit('open')" style="--wails-draggable:no-drag">
        {{ t("index.open_grab") }}{{ count > 0 ? `&nbsp;${t('index.total_resources', {count: count})}` : '' }}
      </NButton>
      <NSelect style="min-width: 100px;--wails-draggable:no-drag" :placeholder="t('index.grab_type')"
               :value="resourcesType" @update:value="selectChange"
               multiple clearable :max-tag-count="3" :options="classifyOptions"></NSelect>
      <NButtonGroup style="--wails-draggable:no-drag">

        <NButton v-if="rememberChoice" tertiary type="error" @click.stop="clear" style="--wails-draggable:no-drag">
          <template #icon>
            <n-icon>
              <TrashOutline/>
            </n-icon>
          </template>
          {{ t("index.clear_list") }}
        </NButton>
        <n-popconfirm
            v-else
            @positive-click="()=>{rememberChoice=rememberChoiceTmp;clear()}"
            :show-icon="false"
        >
          <template #trigger>
            <NButton tertiary type="error" style="--wails-draggable:no-drag">
              <template #icon>
                <n-icon>
                  <TrashOutline/>
                </n-icon>
              </template>
              {{ t("index.clear_list") }}
            </NButton>
          </template>
          <div>
            <div class="flex flex-row items-center text-red-700 my-2 text-base">
              <n-icon>
                <TrashOutline/>
              </n-icon>
              <p class="ml-1">{{ t("index.clear_list_tip") }}</p>
            </div>
            <NCheckbox
                v-model:checked="rememberChoiceTmp"
            >
              <span class="text-gray-400">{{ t('index.remember_clear_choice') }}</span>
            </NCheckbox>
          </div>
        </n-popconfirm>

        <NButton tertiary type="primary" @click.stop="$emit('batchDown')">
          <template #icon>
            <n-icon>
              <DownloadOutline/>
            </n-icon>
          </template>
          {{ t('index.batch_download') }}
        </NButton>
        <NButton tertiary type="info">
          <NPopover placement="bottom" trigger="hover">
            <template #trigger>
              <NIcon size="18" class="">
                <Apps/>
              </NIcon>
            </template>
            <div class="flex flex-col">
              <NButton tertiary type="error" @click.stop="$emit('batchCancel')" class="my-1">
                <template #icon>
                  <n-icon>
                    <CloseOutline/>
                  </n-icon>
                </template>
                {{ t('index.cancel_down') }}
              </NButton>
              <NButton tertiary type="warning" @click.stop="$emit('export')" class="my-1">
                <template #icon>
                  <n-icon>
                    <ArrowRedoCircleOutline/>
                  </n-icon>
                </template>
                {{ t('index.batch_export') }}
              </NButton>
              <NButton tertiary type="info" @click.stop="$emit('import')" class="my-1">
                <template #icon>
                  <n-icon>
                    <ServerOutline/>
                  </n-icon>
                </template>
                {{ t('index.batch_import') }}
              </NButton>
              <NButton tertiary type="primary" @click.stop="$emit('export', 'url')" class="my-1">
                <template #icon>
                  <n-icon>
                    <ArrowRedoCircleOutline/>
                  </n-icon>
                </template>
                {{ t('index.export_url') }}
              </NButton>
            </div>
          </NPopover>
        </NButton>
      </NButtonGroup>
    </NSpace>
  </div>
</template>

<script lang="ts" setup>
import {ref, watch} from "vue"
import {useI18n} from "vue-i18n"
import {NSpace, NButton, NButtonGroup, NSelect, NIcon, NPopconfirm, NCheckbox, NPopover} from "naive-ui"
import {
  DownloadOutline,
  ArrowRedoCircleOutline,
  ServerOutline,
  Apps,
  TrashOutline,
  CloseOutline
} from "@vicons/ionicons5"

const {t} = useI18n()

defineProps<{
  isProxy: boolean
  count: number
  resourcesType: string[]
  classifyOptions: any[]
}>()

const emit = defineEmits<{
  (e: "open"): void
  (e: "close"): void
  (e: "update:resourcesType", value: string[]): void
  (e: "clear"): void
  (e: "batchDown"): void
  (e: "batchCancel"): void
  (e: "export", type?: string): void
  (e: "import"): void
}>()

const rememberChoice = ref(false)
const rememberChoiceTmp = ref(false)

const choiceCache = localStorage.getItem("remember-clear-choice")
if (choiceCache === "1") {
  rememberChoice.value = true
}

watch(rememberChoice, () => {
  if (rememberChoice.value) {
    localStorage.setItem("remember-clear-choice", "1")
  } else {
    localStorage.removeItem("remember-clear-choice")
  }
})

const clear = () => {
  emit("clear")
}

const selectChange = (value: string[]) => {
  emit("update:resourcesType", value)
}
</script>
