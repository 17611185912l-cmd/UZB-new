import {clone,normalizeConfig} from './model.ts'
import type {ConfigState,Stored} from './types'
export function readStored(raw:string):Stored {
 const saved=JSON.parse(raw) as {config?:ConfigState;draft?:ConfigState;revision?:number}
 const config=saved.config||saved.draft
 if(!config||![1,2].includes(Number(config.schema)))throw Error('配置数据版本不兼容')
 return {config:normalizeConfig(config),revision:typeof saved.revision==='number'?saved.revision:0}
}
export function writeStored(value:Stored):string {
 return JSON.stringify({config:normalizeConfig(value.config),revision:value.revision})
}
export function persistChange(current:Stored,mutate:(config:ConfigState)=>void,write:(raw:string)=>void):Stored {
 const next=clone(current)
 mutate(next.config)
 next.config=normalizeConfig(next.config);next.revision++
 write(JSON.stringify(next))
 return next
}
