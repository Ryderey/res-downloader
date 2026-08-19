import {computed, h, ref, type Ref} from "vue"
import type {appType} from "@/types/app"
import type {ImageRenderToolbarProps} from "naive-ui"
import {NButton, NIcon, NImage, NInput, NTooltip, NPopover, NGradientText} from "naive-ui"
import {SearchOutline} from "@vicons/ionicons5"
import Action from "@/components/Action.vue"
import ActionDesc from "@/components/ActionDesc.vue"
import ShowOrEdit from "@/components/ShowOrEdit.vue"
import {formatSize} from "@/func"
import {useI18n} from "vue-i18n"

interface ColumnsOptions {
    // 分类选项（含 all），由页面根据 MimeMap 构建
    classify: Ref<{ value: string, label: any }[]>
    // 已勾选行数，用于表头展示
    checkedCount: Ref<number>
    onDownload: (row: appType.MediaInfo, index: number) => void
    onPreview: (row: appType.MediaInfo) => void
    onAction: (row: appType.MediaInfo, index: number, type: string) => void
    onDescriptionChange: (index: number, value: string) => void
    onOpenFolder: (savePath: string) => void
}

export function useResourceColumns({
    classify,
    checkedCount,
    onDownload,
    onPreview,
    onAction,
    onDescriptionChange,
    onOpenFolder
}: ColumnsOptions) {
    const {t} = useI18n()

    const descriptionSearchValue = ref("")
    const urlSearchValue = ref("")

    const classifyAlias: { [key: string]: any } = {
        image: computed(() => t("index.image")),
        audio: computed(() => t("index.audio")),
        video: computed(() => t("index.video")),
        m3u8: computed(() => t("index.m3u8")),
        live: computed(() => t("index.live")),
        xls: computed(() => t("index.xls")),
        doc: computed(() => t("index.doc")),
        pdf: computed(() => t("index.pdf")),
        stream: computed(() => t("index.stream")),
        font: computed(() => t("index.font"))
    }

    const dwStatus = computed<any>(() => {
        return {
            ready: t("index.ready"),
            pending: t("index.pending"),
            running: t("index.running"),
            error: t("index.error"),
            done: t("index.done"),
            handle: t("index.handle")
        }
    })

    const renderToolbar = ({nodes}: ImageRenderToolbarProps) => {
        return [
            nodes.rotateCounterclockwise,
            nodes.rotateClockwise,
            nodes.resizeToOriginalSize,
            nodes.zoomOut,
            nodes.zoomIn,
            nodes.close
        ]
    }

    const columns = ref<any[]>([
        {
            type: "selection",
        },
        {
            title: () => {
                if (checkedCount.value > 0) {
                    return h(NGradientText, {type: "success"}, t("index.choice") + `(${checkedCount.value})`)
                }
                return h('div', {class: 'flex items-center'}, [
                    t('index.domain'),
                    h(NPopover, {
                        style: "--wails-draggable:no-drag",
                        trigger: 'click',
                        placement: 'bottom',
                        showArrow: true,
                    }, {
                        trigger: () => h(NIcon, {
                            size: "18",
                            class: `ml-1 cursor-pointer ${urlSearchValue.value ? "text-green-600" : "text-gray-500"}`,
                            onClick: (e: MouseEvent) => e.stopPropagation()
                        }, h(SearchOutline)),
                        default: () => h('div', {class: 'p-2 w-64'}, [
                            h(NInput, {
                                value: urlSearchValue.value,
                                'onUpdate:value': (val: string) => urlSearchValue.value = val,
                                placeholder: t('index.search_description'),
                                clearable: true
                            }, {
                                prefix: () => h(NIcon, {component: SearchOutline})
                            })
                        ])
                    })
                ])
            },
            key: "Domain",
            width: 90,
            render: (row: appType.MediaInfo) => {
                return h(NTooltip, {
                    trigger: 'hover',
                    placement: 'top'
                }, {
                    trigger: () => h('span', {
                        class: 'cursor-default'
                    }, row.Domain),
                    default: () => row.Url
                })
            }
        },
        {
            title: computed(() => t("index.type")),
            key: "Classify",
            width: 80,
            filterOptions: computed(() => Array.from(classify.value).slice(1)),
            filterMultiple: true,
            filter: (value: string, row: appType.MediaInfo) => {
                return !!~row.Classify.indexOf(String(value))
            },
            render: (row: appType.MediaInfo) => {
                const item = classify.value.find(item => item.value === row.Classify)
                return item ? item.label : row.Classify
            }
        },
        {
            title: computed(() => t("index.preview")),
            key: "Url",
            width: 80,
            render: (row: appType.MediaInfo) => {
                if (row.Classify === "image") {
                    return h("div", {
                        style: "width: 100%;max-height:80px;overflow:hidden;"
                    }, h(NImage, {
                        objectFit: "contain",
                        lazy: true,
                        "render-toolbar": renderToolbar,
                        src: row.Url
                    }))
                }
                return [
                    h(
                        NButton,
                        {
                            strong: true,
                            tertiary: true,
                            type: "info",
                            size: "small",
                            style: {
                                margin: "2px"
                            },
                            onClick: () => {
                                if (row.Classify === "audio" || row.Classify === "video" || row.Classify === "m3u8" || row.Classify === "live") {
                                    onPreview(row)
                                }
                            }
                        },
                        {
                            default: () => {
                                if (row.Classify === "audio" || row.Classify === "video" || row.Classify === "m3u8" || row.Classify === "live") {
                                    return t("index.preview")
                                }
                                return t("index.preview_tip")
                            }
                        }
                    ),
                ]
            }
        },
        {
            title: computed(() => t("index.status")),
            key: "Status",
            width: 80,
            render: (row: appType.MediaInfo, index: number) => {
                let status = "info"
                if (row.Status === "done" || row.Status === "running") {
                    status = "success"
                } else if (row.Status === "pending") {
                    status = "warning"
                }

                return h(
                    NButton,
                    {
                        tertiary: true,
                        type: status as any,
                        size: "small",
                        style: {
                            margin: "2px"
                        },
                        onClick: () => {
                            if (row.SavePath && row.Status === "done") {
                                onOpenFolder(row.SavePath)
                            } else if (row.Status === "ready") {
                                onDownload(row, index)
                            }
                        }
                    },
                    {
                        default: () => {
                            return row.Status === "running" ? row.SavePath : dwStatus.value[row.Status as keyof typeof dwStatus]
                        }
                    }
                )
            }
        },
        {
            title: () => h('div', {class: 'flex items-center'}, [
                t('index.description'),
                h(NPopover, {
                    style: "--wails-draggable:no-drag",
                    trigger: 'click',
                    placement: 'bottom',
                    showArrow: true,
                }, {
                    trigger: () => h(NIcon, {
                        size: "18",
                        class: `ml-1 cursor-pointer ${descriptionSearchValue.value ? "text-green-600" : "text-gray-500"}`,
                        onClick: (e: MouseEvent) => e.stopPropagation()
                    }, h(SearchOutline)),
                    default: () => h('div', {class: 'p-2 w-64'}, [
                        h(NInput, {
                            value: descriptionSearchValue.value,
                            'onUpdate:value': (val: string) => descriptionSearchValue.value = val,
                            placeholder: t('index.search_description'),
                            clearable: true
                        }, {
                            prefix: () => h(NIcon, {component: SearchOutline})
                        })
                    ])
                })
            ]),
            key: "Description",
            width: 150,
            render: (row: appType.MediaInfo, index: number) => {
                return h(ShowOrEdit, {
                    value: row.Description,
                    onUpdateValue(v: string) {
                        onDescriptionChange(index, v)
                    }
                })
            }
        },
        {
            title: computed(() => t("index.resource_size")),
            key: "Size",
            width: 120,
            sorter: (row1: appType.MediaInfo, row2: appType.MediaInfo) => row1.Size - row2.Size,
            render(row: appType.MediaInfo, index: number) {
                return formatSize(row.Size)
            }
        },
        {
            title: computed(() => t("index.save_path")),
            key: "SavePath",
            render(row: appType.MediaInfo, index: number) {
                return h("a",
                    {
                        href: "javascript:;",
                        class: "ellipsis-2",
                        style: {
                            color: "#5a95d0"
                        },
                        onClick: () => {
                            if (row.SavePath && row.Status === "done") {
                                onOpenFolder(row.SavePath)
                            }
                        }
                    },
                    row.Status === "running" ? "" : row.SavePath
                )
            }
        },
        {
            key: "actions",
            width: 130,
            render(row: appType.MediaInfo, index: number) {
                return h(Action, {key: index, row: row, index: index, onAction: onAction})
            },
            title() {
                return h(ActionDesc)
            }
        }
    ])

    return {
        columns,
        descriptionSearchValue,
        urlSearchValue,
        classifyAlias,
    }
}
