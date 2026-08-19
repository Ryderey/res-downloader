<template>
  <div class="h-full flex flex-col px-5 pt-5 overflow-y-auto [&::-webkit-scrollbar]:hidden">
    <IndexToolbar
        :isProxy="isProxy"
        :count="data.length"
        v-model:resourcesType="resourcesType"
        :classifyOptions="classify"
        @open="open"
        @close="close"
        @clear="clear"
        @batch-down="batchDown"
        @batch-cancel="batchCancel"
        @export="batchExport"
        @import="showImport=true"
    />
    <div class="flex-1">
      <NDataTable
          :columns="columns"
          :data="filteredData"
          :bordered="false"
          :max-height="tableHeight"
          :row-key="rowKey"
          :virtual-scroll="true"
          :header-height="48"
          :height-for-row="()=> 48"
          :checked-row-keys="checkedRowKeysValue"
          @update:checked-row-keys="handleCheck"
          @update:filters="updateFilters"
          style="--wails-draggable:no-drag"
      />
    </div>
    <IndexFooter :certUrl="certUrl"/>
    <Preview v-model:showModal="showPreviewRow" :previewRow="previewRow"/>
    <ShowLoading :loadingText="loadingText" :isLoading="loading"/>
    <ImportJson v-model:showModal="showImport" @submit="handleImport"/>
    <Password v-model:showModal="showPassword" @submit="handlePassword"/>
  </div>
</template>

<script lang="ts" setup>
import {computed, onMounted, ref, watch} from "vue"
import type {appType} from "@/types/app"
import type {DataTableRowKey, DataTableFilterState, DataTableBaseColumn} from "naive-ui"
import Preview from "@/components/Preview.vue"
import ShowLoading from "@/components/ShowLoading.vue"
// @ts-ignore
import {getDecryptionArray} from '@/assets/js/decrypt.js'
import {useIndexStore} from "@/stores"
import appApi from "@/api/app"
import IndexToolbar from "@/components/index/IndexToolbar.vue"
import IndexFooter from "@/components/IndexFooter.vue"
import ImportJson from "@/components/ImportJson.vue"
import {useEventStore} from "@/stores/event"
import {BrowserOpenURL, ClipboardSetText, Quit} from "../../wailsjs/runtime"
import Password from "@/components/Password.vue"
import {useI18n} from 'vue-i18n'
import {useDialog} from 'naive-ui'
import * as bind from "../../wailsjs/go/core/Bind"
import {DialogOptions} from "naive-ui/es/dialog/src/DialogProvider"
import {useDownloadQueue} from "@/views/index/useDownloadQueue"
import {useResourceColumns} from "@/views/index/useResourceColumns"

const {t} = useI18n()
const store = useIndexStore()
const eventStore = useEventStore()
const dialog = useDialog()

const isProxy = computed(() => store.isProxy)
const certUrl = computed(() => store.baseUrl + "/api/cert")
const data = ref<any[]>([])
const filterClassify = ref<string[]>([])
const filteredData = computed(() => {
  let result = data.value
  if (filterClassify.value.length > 0) {
    result = result.filter(item => filterClassify.value.includes(item.Classify))
  }
  if (descriptionSearchValue.value) {
    result = result.filter(item => item.Description?.toLowerCase().includes(descriptionSearchValue.value.toLowerCase()))
  }
  if (urlSearchValue.value) {
    result = result.filter(item => item.Url?.toLowerCase().includes(urlSearchValue.value.toLowerCase()))
  }
  return result
})

const tableHeight = ref(800)
const resourcesType = ref<string[]>(["all"])
const checkedRowKeysValue = ref<DataTableRowKey[]>([])
const showPreviewRow = ref(false)
const previewRow = ref<appType.MediaInfo>()
const loading = ref(false)
const loadingText = ref("")
const showImport = ref(false)
const showPassword = ref(false)
let isOpenProxy = false
let isInstall = false

const classify = ref([
  {value: "all", label: computed(() => t("index.all"))},
])

const updateItem = (id: string, updater: (item: any) => void) => {
  const item = data.value.find(i => i.Id === id)
  if (item) updater(item)
}

function cacheData() {
  localStorage.setItem("resources-data", JSON.stringify(data.value))
}

const queue = useDownloadQueue({data, updateItem, cacheData})

const {columns, descriptionSearchValue, urlSearchValue, classifyAlias} = useResourceColumns({
  classify,
  checkedCount: computed(() => checkedRowKeysValue.value.length),
  onDownload: (row, index) => queue.download(row, index),
  onPreview: (row) => {
    previewRow.value = row
    showPreviewRow.value = true
  },
  onAction: (row, index, type) => dataAction(row, index, type),
  onDescriptionChange: (index, value) => {
    data.value[index].Description = value
    cacheData()
  },
  onOpenFolder: (savePath) => appApi.openFolder({filePath: savePath})
})

onMounted(() => {
  try {
    window.addEventListener("resize", resetTableHeight)
    loading.value = true
    handleInstall().then((is: boolean) => {
      isInstall = true
      loading.value = false
    })
    checkLoading()
    watch(showPassword, () => {
      if (!showPassword.value) {
        checkLoading()
      }
    })
  } catch (e) {
    window.$message?.error(JSON.stringify(e), {duration: 5000})
  }

  buildClassify()

  const temp = localStorage.getItem("resources-type")
  if (temp) {
    resourcesType.value = JSON.parse(temp).res
  } else {
    appApi.setType(resourcesType.value)
  }

  const cache = localStorage.getItem("resources-data")
  if (cache) {
    data.value = JSON.parse(cache)
  }

  resetTableHeight()

  eventStore.addHandle({
    type: "newResources",
    event: (res: appType.MediaInfo) => {
      if (store.globalConfig.InsertTail) {
        data.value.push(res)
      } else {
        data.value.unshift(res)
      }
      cacheData()
    }
  })

  eventStore.addHandle({
    type: "downloadProgress",
    event: (res: appType.DownloadProgress) => {
      switch (res.Status) {
        case "running":
          updateItem(res.Id, item => {
            item.SavePath = res.Message
            item.Status = 'running'
          })
          break
        case "done":
          queue.finishProgress(res.Id, res.SavePath, 'done')
          break
        case "error":
          queue.finishProgress(res.Id, res.Message, 'error')
          break
      }
    }
  })
})

watch(() => store.globalConfig.MimeMap, () => buildClassify())

watch(resourcesType, () => {
  localStorage.setItem("resources-type", JSON.stringify({res: resourcesType.value}))
  appApi.setType(resourcesType.value)
})

const resetTableHeight = () => {
  try {
    const headerHeight = document.getElementById("header")?.offsetHeight || 0
    const bottomHeight = document.getElementById("bottom")?.offsetHeight || 0
    // @ts-ignore
    const theadHeight = document.getElementsByClassName("n-data-table-thead")[0]?.offsetHeight || 0
    const height = document.documentElement.clientHeight || window.innerHeight
    tableHeight.value = height - headerHeight - bottomHeight - theadHeight - 20
  } catch (e) {
    console.log(e)
  }
}

const buildClassify = () => {
  const mimeMap = store.globalConfig.MimeMap ?? {}
  const seen = new Set()
  classify.value = [
    {value: "all", label: computed(() => t("index.all"))},
    ...Object.values(mimeMap)
        .filter(({Type}) => {
          if (seen.has(Type)) return false
          seen.add(Type)
          return true
        })
        .map(({Type}) => ({
          value: Type,
          label: classifyAlias[Type] ?? Type,
        })),
  ]
}

const copyText = (text: string) => {
  ClipboardSetText(text).then((is: boolean) => {
    is ? window?.$message?.success(t("common.copy_success")) : window?.$message?.error(t("common.copy_fail"))
  })
}

const dataAction = (row: appType.MediaInfo, index: number, type: string) => {
  switch (type) {
    case "down":
      queue.download(row, index)
      break
    case "cancel":
      queue.cancelRunning(row)
      break
    case "copy":
      copyText(row.Url)
      break
    case "json":
      copyText(encodeURIComponent(JSON.stringify(row)))
      break
    case "open":
      BrowserOpenURL(row.Url)
      break
    case "decode":
      decodeWxFile(row, index)
      break
    case "delete":
      if (row.Status === "pending" || row.Status === "running") {
        window?.$message?.error(t("index.delete_tip"))
        return
      }
      appApi.delete({sign: [row.UrlSign]}).then(() => {
        data.value.splice(index, 1)
        cacheData()
      })
      break
  }
}

const rowKey = (row: appType.MediaInfo) => row.Id

const handleCheck = (rowKeys: DataTableRowKey[]) => {
  checkedRowKeysValue.value = rowKeys
}

const updateFilters = (filters: DataTableFilterState, initiatorColumn: DataTableBaseColumn) => {
  filterClassify.value = filters.Classify as string[]
}

const batchDown = async () => {
  if (checkedRowKeysValue.value.length <= 0) {
    window?.$message?.error(t("index.use_data"))
    return
  }
  if (!store.globalConfig.SaveDirectory) {
    window?.$message?.error(t("index.save_path_empty"))
    return
  }
  data.value.forEach((item, index) => {
    if (checkedRowKeysValue.value.includes(item.Id) && item.Classify !== 'live' && item.Classify !== 'm3u8') {
      queue.download(item, index)
    }
  })
  checkedRowKeysValue.value = []
}

const batchCancel = async () => {
  if (checkedRowKeysValue.value.length <= 0) {
    window?.$message?.error(t("index.use_data"))
    return
  }
  loading.value = true
  const targets = data.value.filter(item => checkedRowKeysValue.value.includes(item.Id))
  await Promise.allSettled(targets.map(item => queue.cancelRunning(item)))
  loading.value = false
  checkedRowKeysValue.value = []
  cacheData()
}

const batchExport = (type?: string) => {
  if (checkedRowKeysValue.value.length <= 0) {
    window?.$message?.error(t("index.use_data"))
    return
  }
  if (!store.globalConfig.SaveDirectory) {
    window?.$message?.error(t("index.save_path_empty"))
    return
  }
  loadingText.value = t("common.loading")
  loading.value = true
  let jsonData = data.value.filter(item => checkedRowKeysValue.value.includes(item.Id))
  jsonData = type === "url"
      ? jsonData.map(item => item.Url)
      : jsonData.map(item => encodeURIComponent(JSON.stringify(item)))
  appApi.batchExport({content: jsonData.join("\n")}).then((res: appType.Res) => {
    loading.value = false
    if (res.code === 0) {
      window?.$message?.error(res.message)
      return
    }
    window?.$message?.success(t("index.import_success"))
    window?.$message?.info(t("index.save_path") + "：" + res.data?.file_name, {duration: 5000})
  })
}

const decodeWxFile = (row: appType.MediaInfo, index: number) => {
  if (!row.DecodeKey) {
    window?.$message?.error(t("index.video_decode_no"))
    return
  }
  appApi.openFileDialog().then((res: appType.Res) => {
    if (res.code === 0) {
      window?.$message?.error(res.message)
      return
    }
    if (!res.data.file) return
    loadingText.value = t("index.video_decode_loading")
    loading.value = true
    appApi.wxFileDecode({
      ...row,
      filename: res.data.file,
      decodeStr: queue.uint8ArrayToBase64(getDecryptionArray(row.DecodeKey))
    }).then((res: appType.Res) => {
      loading.value = false
      if (res.code === 0) {
        window?.$message?.error(res.message)
        return
      }
      data.value[index].SavePath = res.data.save_path
      data.value[index].Status = "done"
      cacheData()
      window?.$message?.success(t("index.video_decode_success"))
    })
  })
}

const handleImport = (content: string) => {
  if (!content) {
    window?.$message?.error(t("view.import_empty"))
    return
  }
  const newItems: any[] = []
  content.split("\n").forEach((line) => {
    try {
      const res = JSON.parse(decodeURIComponent(line))
      if (res && res?.Id) {
        res.Id = res.Id + Math.floor(Math.random() * 100000)
        res.SavePath = ""
        res.Status = "ready"
        newItems.push(res)
      }
    } catch (e) {
      console.log(e)
    }
  })
  if (newItems.length > 0) {
    data.value = [...newItems, ...data.value]
    cacheData()
  }
  showImport.value = false
}

const handlePassword = async (password: string, isCache: boolean) => {
  const res = await appApi.setSystemPassword({password, isCache})
  if (res.code === 0) {
    window.$message?.error(res.message)
    return
  }
  if (isOpenProxy) {
    showPassword.value = false
    store.openProxy()
    return
  }
  handleInstall().then((is: boolean) => {
    if (is) {
      showPassword.value = false
    }
  })
}

const handleInstall = async () => {
  isOpenProxy = false
  const res = await appApi.install()
  if (res.code === 1) {
    store.globalConfig.AutoProxy && store.openProxy()
    return true
  }
  window.$message?.error(res.message, {duration: 5000})
  if (store.envInfo.platform === "windows" && res.message.includes("Access is denied")) {
    window.$message?.error(t("index.win_install_tip"))
  } else if (["darwin", "linux"].includes(store.envInfo.platform)) {
    showPassword.value = true
  }
  return false
}

const checkLoading = () => {
  setTimeout(() => {
    if (loading.value && !isInstall && !showPassword.value) {
      dialog.warning({
        title: t("index.start_err_tip"),
        content: t("index.start_err_content"),
        positiveText: t("index.start_err_positiveText"),
        negativeText: t("index.start_err_negativeText"),
        draggable: false,
        closeOnEsc: false,
        closable: false,
        maskClosable: false,
        onPositiveClick: () => {
          bind.ResetApp()
        },
        onNegativeClick: () => {
          Quit()
        }
      } as DialogOptions)
    }
  }, 6000)
}

const open = () => {
  isOpenProxy = true
  store.openProxy().then((res: appType.Res) => {
    if (res.code === 1) {
      return
    }
    if (["darwin", "linux"].includes(store.envInfo.platform)) {
      showPassword.value = true
    } else {
      window.$message?.error(res.message)
    }
  })
}

const close = () => {
  store.unsetProxy()
}

const clear = async () => {
  const hasChecked = checkedRowKeysValue.value.length > 0
  const removable = (item: any) => hasChecked
      ? checkedRowKeysValue.value.includes(item.Id) && item.Status !== "pending" && item.Status !== "running"
      : item.Status !== "pending" && item.Status !== "running"
  const signs = data.value.filter(item => removable(item)).map(item => item.UrlSign)
  const newData = data.value.filter(item => !removable(item))
  if (hasChecked) {
    checkedRowKeysValue.value = []
  }
  await appApi.delete({sign: signs})
  data.value = newData
  cacheData()
}
</script>
