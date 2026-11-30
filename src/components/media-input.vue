<script setup lang="ts">
import {ElMessage,type UploadFile} from 'element-plus'
import {publicAssetUrl} from '../public-assets'
defineProps<{modelValue:string}>()
const emit=defineEmits<{ 'update:modelValue':[value:string] }>()
function fileChange(file:UploadFile){const raw=file.raw;if(!raw)return;if(!['image/png','image/jpeg','image/webp','image/svg+xml'].includes(raw.type)||raw.size>2*1024*1024){ElMessage.error('请选择 PNG / JPG / WebP / SVG 图片，大小不超过 2MB');return}const reader=new FileReader();reader.onload=()=>emit('update:modelValue',String(reader.result));reader.readAsDataURL(raw)}
</script>
<template><div class="media-input"><el-image v-if="modelValue" :src="publicAssetUrl(modelValue)" fit="contain" class="media-thumb"><template #error><el-text type="danger">图片无效</el-text></template></el-image><div class="media-controls"><el-space><el-upload :auto-upload="false" :show-file-list="false" accept="image/*" :on-change="fileChange"><el-button>上传图片</el-button></el-upload></el-space></div></div></template>
