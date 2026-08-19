<template>
  <div class="flex justify-center items-center text-blue-400" id="bottom">
    <span class="cursor-pointer px-2 py-1" @click="BrowserOpenURL(certUrl)">{{ t('footer.cert_download') }}</span>
    <span class="cursor-pointer px-2 py-1" @click="BrowserOpenURL('https://github.com/putyy/res-downloader')">{{ t('footer.source_code') }}</span>
    <span class="cursor-pointer px-2 py-1" @click="BrowserOpenURL('https://github.com/putyy/res-downloader/issues')">{{ t('footer.help') }}</span>
    <span class="cursor-pointer px-2 py-1" @click="BrowserOpenURL('https://github.com/putyy/res-downloader/releases')">{{ t('footer.update_log') }}</span>
  </div>
</template>

<script lang="ts" setup>
import {useI18n} from 'vue-i18n'
import {BrowserOpenURL} from "../../wailsjs/runtime"

defineProps<{
  certUrl: string
}>()

const {t} = useI18n()
</script>
