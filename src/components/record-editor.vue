<script setup lang="ts">
import {computed,nextTick,reactive,ref,watch} from 'vue'
import type {FormInstance,FormRules} from 'element-plus'
import MediaInput from './media-input.vue'
import ContextGuide from './context-guide.vue'
import MapLocationInput from './map-location-input.vue'
import {applyMapLocation,type MapLocation} from '../map-location'
import {applyRegionSelection,regionOptionsWithCurrent,regionPath} from '../regions'
import {clone} from '../model'
import {busy,canEdit} from '../store'
import type {Option} from '../types'
export type Value=string|number|boolean|string[]
export interface Field {key:string;label:string;kind?:'text'|'textarea'|'number'|'select'|'multi'|'switch'|'image'|'map'|'region';options?:Option[];required?:boolean;min?:number;max?:number;tip?:string;pattern?:RegExp;placeholder?:string}
const props=defineProps<{modelValue:boolean;title:string;record:Record<string,Value>;fields:Field[];guideContext?:string;guideDetail?:string}>()
const emit=defineEmits<{'update:modelValue':[v:boolean];save:[record:Record<string,Value>]}>()
const form=ref<FormInstance>(),draft=reactive<Record<string,Value>>({}),rules=reactive<FormRules>({})
const regionChoices=computed(()=>regionOptionsWithCurrent(regionPath(draft.province,draft.city,draft.district)))
watch(()=>props.modelValue,async open=>{
 if(!open)return
 Object.keys(draft).forEach(key=>delete draft[key]);Object.assign(draft,clone(props.record))
 Object.keys(rules).forEach(key=>delete rules[key])
 for(const field of props.fields){
  if(field.kind==='region'){
   draft[field.key]=regionPath(draft.province,draft.city,draft.district)
   rules[field.key]=[{type:'array',len:3,required:field.required,message:'请选择完整省市区',trigger:'change'}]
  }else rules[field.key]=[
   {required:field.required,...(field.kind==='number'?{type:'number' as const}:field.kind==='multi'?{type:'array' as const}:field.kind==='switch'?{type:'boolean' as const}:{type:'string' as const,whitespace:true}),message:`请${['select','multi','map'].includes(field.kind||'')?'选择':'填写'}${field.label}`,trigger:'change'},
   ...(field.pattern?[{pattern:field.pattern,message:`${field.label}格式不正确`,trigger:'blur'}]:[])
  ]
 }
 await nextTick();form.value?.clearValidate()
})
async function save(){
 if(!canEdit.value||busy.value||!await form.value?.validate().catch(()=>false))return
 const saved=clone(draft)
 for(const field of props.fields)if(field.kind==='region')delete saved[field.key]
 emit('save',saved)
}
const arr=(key:string)=>Array.isArray(draft[key])?draft[key] as string[]:[]
function selectRegion(key:string,value:unknown){
 const path=Array.isArray(value)&&value.every(item=>typeof item==='string')?value as string[]:[]
 draft[key]=path;applyRegionSelection(draft,path)
 void form.value?.validateField(key).catch(()=>false)
}
function selectLocation(location:MapLocation){
 applyMapLocation(draft,location)
 for(const field of props.fields)if(field.kind==='region')draft[field.key]=regionPath(draft.province,draft.city,draft.district)
 const keys=props.fields.filter(field=>['address','region','province','city','district'].includes(field.key)).map(field=>field.key)
 void form.value?.validateField(keys).catch(()=>false)
}
</script>

<template>
 <el-dialog :model-value="modelValue" :title="title" width="640px" class="admin-dialog" append-to-body align-center :close-on-click-modal="false" :close-on-press-escape="false" @update:model-value="emit('update:modelValue',$event)">
  <context-guide v-if="guideContext" :context="guideContext" :detail="guideDetail"/>
  <el-form ref="form" :model="draft" :rules="rules" label-position="top" :disabled="!canEdit||busy" class="record-form">
   <el-row :gutter="20"><el-col v-for="field in fields" :key="field.key" :span="24"><el-form-item :label="field.label" :prop="field.key">
    <el-cascader v-if="field.kind==='region'" :model-value="arr(field.key)" :options="regionChoices" placeholder="请选择省 / 市 / 区" clearable filterable @update:model-value="selectRegion(field.key,$event)"/>
    <map-location-input v-else-if="field.kind==='map'" :model-value="String(draft[field.key]||'')" :lat="Number(draft.lat)" :lng="Number(draft.lng)" :province="String(draft.province||'')" :city="String(draft.city||'')" :district="String(draft.district||'')" :disabled="!canEdit||busy" @select="selectLocation"/>
    <media-input v-else-if="field.kind==='image'" :model-value="String(draft[field.key]||'')" @update:model-value="draft[field.key]=$event"/>
    <el-input-number v-else-if="field.kind==='number'" :model-value="Number(draft[field.key])" :min="field.min??0" :max="field.max??999999" :precision="['lat','lng'].includes(field.key)?6:['price','originalPrice'].includes(field.key)?2:0" controls-position="right" @update:model-value="draft[field.key]=$event??0"/>
    <el-switch v-else-if="field.kind==='switch'" :model-value="Boolean(draft[field.key])" @update:model-value="draft[field.key]=Boolean($event)"/>
    <el-select v-else-if="field.kind==='multi'" :model-value="arr(field.key)" multiple filterable collapse-tags collapse-tags-tooltip @update:model-value="draft[field.key]=$event"><el-option v-for="option in field.options" :key="option.value" :value="option.value" :label="option.label"/></el-select>
    <el-select v-else-if="field.kind==='select'" :model-value="String(draft[field.key]??'')" filterable @update:model-value="draft[field.key]=String($event)"><el-option v-for="option in field.options" :key="option.value" :value="option.value" :label="option.label"/></el-select>
    <el-input v-else :model-value="String(draft[field.key]??'')" :type="field.kind==='textarea'?'textarea':'text'" :rows="3" :placeholder="field.placeholder" :maxlength="field.kind==='textarea'?400:120" show-word-limit @update:model-value="draft[field.key]=$event"/>
    <div v-if="field.tip" class="field-tip">{{field.tip}}</div>
   </el-form-item></el-col></el-row>
  </el-form>
  <template #footer><el-space><el-button @click="emit('update:modelValue',false)">取消</el-button><el-button type="primary" :loading="busy" :disabled="!canEdit" @click="save">保存并生效</el-button></el-space></template>
 </el-dialog>
</template>
