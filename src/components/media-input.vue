<script setup lang="ts">
import {ElMessage,type UploadFile} from 'element-plus'
import {state} from '../store'
import {publicAssetUrl} from '../public-assets'
withDefaults(defineProps<{modelValue:string;uploadOnly?:boolean}>(),{uploadOnly:false})
const emit=defineEmits<{ 'update:modelValue':[value:string] }>()
function fileChange(file:UploadFile){const raw=file.raw;if(!raw)return;if(!['image/png','image/jpeg','image/webp','image/svg+xml'].includes(raw.type)||raw.size>2*1024*1024){ElMessage.error('请选择 PNG / JPG / WebP / SVG 图片，大小不超过 2MB');return}const reader=new FileReader();reader.onload=()=>emit('update:modelValue',String(reader.result));reader.readAsDataURL(raw)}
</script>
<template><div class="media-input"><el-image v-if="modelValue" :src="publicAssetUrl(modelValue)" fit="contain" class="media-thumb"><template #error><el-text type="danger">图片无效</el-text></template></el-image><div class="media-controls"><el-input v-if="!uploadOnly" :model-value="modelValue" placeholder="图片地址或选择已有素材" clearable @update:model-value="emit('update:modelValue',$event)"/><el-space><el-select v-if="!uploadOnly" placeholder="从素材库选择" :model-value="undefined" @change="emit('update:modelValue',String($event))" style="width:200px"><el-option v-for="m in state.config.materials" :key="m.id" :value="m.url" :label="m.name"/></el-select><el-upload :auto-upload="false" :show-file-list="false" accept="image/*" :on-change="fileChange"><el-button>{{uploadOnly?'上传图片':'本地上传'}}</el-button></el-upload></el-space><el-text v-if="!uploadOnly" type="info" size="small">图片仅保存在本地原型，支持 PNG / JPG / WebP / SVG，≤ 2MB</el-text></div></div></template>
