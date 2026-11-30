import {computed,reactive,ref,toRaw} from 'vue'
import {makeSeed} from './data'
import {clone} from './model'
import {readStored,writeStored} from './persistence'
import type {ConfigState,Stored} from './types'
const KEY='yz-home-subject-admin-v1'
export const state=reactive<Stored>({config:makeSeed(),revision:0})
export const busy=ref(false),loadError=ref(''),canEdit=ref(true)
export const operatorName=computed(()=>canEdit.value?'运营管理员':'只读查看员')
const delay=()=>new Promise<void>(resolve=>setTimeout(resolve,180))
export async function load(){
 busy.value=true;loadError.value=''
 try{
  await delay()
  const raw=localStorage.getItem(KEY)
  if(raw){const saved=readStored(raw);localStorage.setItem(KEY,writeStored(saved));Object.assign(state,saved)}
 }catch(e){loadError.value=e instanceof Error?e.message:'配置加载失败'}finally{busy.value=false}
}
export async function commit(_action:string,mutate:(config:ConfigState)=>void){
 if(!canEdit.value)throw Error('当前账号仅有查看权限')
 if(busy.value)throw Error('正在保存，请稍后再试')
 busy.value=true
 try{
  await delay()
  const next=clone(toRaw(state));mutate(next.config);next.revision++
  localStorage.setItem(KEY,writeStored(next));Object.assign(state,next)
 }catch(e){throw e instanceof Error?e:Error('保存失败，请检查浏览器存储空间')}finally{busy.value=false}
}
export const errorText=(e:unknown)=>e instanceof Error?e.message:'操作失败，请重试'
