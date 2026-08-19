import {computed, ref, type Ref} from "vue"
import type {appType} from "@/types/app"
import appApi from "@/api/app"
import {useIndexStore} from "@/stores"
// @ts-ignore
import {getDecryptionArray} from '@/assets/js/decrypt.js'
import {useI18n} from "vue-i18n"

interface DownloadQueueOptions {
    data: Ref<any[]>
    updateItem: (id: string, updater: (item: any) => void) => void
    cacheData: () => void
}

export function useDownloadQueue({data, updateItem, cacheData}: DownloadQueueOptions) {
    const {t} = useI18n()
    const store = useIndexStore()

    const downloadQueue = ref<appType.MediaInfo[]>([])
    let activeDownloads = 0

    const maxConcurrentDownloads = computed(() => {
        return store.globalConfig.DownNumber
    })

    const uint8ArrayToBase64 = (bytes: any) => {
        return window.btoa(Array.from(bytes, (byte: any) => String.fromCharCode(byte)).join(''))
    }

    const removeFromQueue = (id: string) => {
        const queueIndex = downloadQueue.value.findIndex(item => item.Id === id)
        if (queueIndex !== -1) {
            downloadQueue.value.splice(queueIndex, 1)
        }
    }

    const download = (row: appType.MediaInfo, index: number) => {
        if (!store.globalConfig.SaveDirectory) {
            window?.$message?.error(t("index.save_path_empty"))
            return
        }

        if (data.value.some(item => item.Id === row.Id && item.Status === "running")) {
            return
        }

        if (downloadQueue.value.some(item => item.Id === row.Id || item.Url === row.Url)) {
            return
        }

        if (activeDownloads >= maxConcurrentDownloads.value) {
            row.Status = "pending"
            downloadQueue.value.push(row)
            window?.$message?.info(t("index.download_queued", {count: downloadQueue.value.length}))
            return
        }

        startDownload(row, index)
    }

    const startDownload = (row: appType.MediaInfo, index: number) => {
        activeDownloads++

        const decodeStr = row.DecodeKey
            ? uint8ArrayToBase64(getDecryptionArray(row.DecodeKey))
            : ""

        appApi.download({...row, decodeStr}).then((res: appType.Res) => {
            if (res.code === 0) {
                window?.$message?.error(res.message)
            }
        })
    }

    const checkQueue = () => {
        if (downloadQueue.value.length > 0 && activeDownloads < maxConcurrentDownloads.value) {
            const nextItem = downloadQueue.value.shift()
            if (nextItem) {
                const index = data.value.findIndex(item => item.Id === nextItem.Id)
                if (index !== -1) {
                    startDownload(nextItem, index)
                }
            }
        }
    }

    // 下载完成或失败时调用：更新状态、释放并发位、触发出队
    const finishProgress = (id: string, savePath: string, status: string) => {
        updateItem(id, item => {
            item.SavePath = savePath
            item.Status = status
        })
        if (activeDownloads > 0) {
            activeDownloads--
        }
        cacheData()
        checkQueue()
    }

    // 取消进行中的下载（队列清理 + 释放并发位），后端取消请求由调用方发起
    const cancelRunning = async (row: appType.MediaInfo) => {
        if (row.Status === "pending") {
            removeFromQueue(row.Id)
            updateItem(row.Id, item => {
                item.Status = 'ready'
                item.SavePath = ''
            })
            cacheData()
            return
        }

        if (row.Status === "running") {
            appApi.cancel({id: row.Id}).then((res) => {
                updateItem(row.Id, item => {
                    item.Status = 'ready'
                    item.SavePath = ''
                })
                if (activeDownloads > 0) {
                    activeDownloads--
                }
                cacheData()
                checkQueue()
                if (res.code === 0) {
                    window?.$message?.error(res.message)
                    return
                }
            })
        }
    }

    return {
        downloadQueue,
        uint8ArrayToBase64,
        removeFromQueue,
        download,
        finishProgress,
        cancelRunning,
    }
}
