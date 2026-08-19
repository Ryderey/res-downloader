import {defineStore} from "pinia"
import {ref} from "vue"
import {EventsOn} from "../../wailsjs/runtime"
import {appType} from "@/types/app"

export const useEventStore = defineStore('ws-store', () => {
    const handles = ref<any>({})

    const init = () => {
        for (const type in handles.value) {
            listen(type)
        }
    }

    const addHandle = (handle: appType.Handle) => {
        handles.value[handle.type] = handle.event
        listen(handle.type)
    }

    const listen = (type: string) => {
        EventsOn(type, (res: any) => {
            handles.value[type]?.(res)
        })
    }

    return {
        init, addHandle
    }
})
