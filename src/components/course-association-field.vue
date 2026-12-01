<script setup lang="ts">
import {computed,ref,watch} from 'vue'
import type {PageKey} from '../types'
import {state,busy,canEdit} from '../store'
import CourseInfoColumns from './course-info-columns.vue'
import CoursePicker from './course-picker.vue'

const props=defineProps<{modelValue:string;subject?:PageKey;ownerName:string;guideContext:string}>()
const emit=defineEmits<{'update:modelValue':[value:string]}>()
const pickerOpen=ref(false)
const linkedCourse=computed(()=>state.config.courses.find(value=>value.id===props.modelValue))
watch(()=>props.ownerName,()=>pickerOpen.value=false)
</script>
<template>
 <div class="course-association-content">
  <div class="table-toolbar"><el-text type="info">已关联 {{modelValue?1:0}} 门课程</el-text><el-button type="primary" :disabled="!canEdit||busy" @click="pickerOpen=true">{{modelValue?'更换关联课程':'新增关联课程'}}</el-button></div>
  <el-table :data="linkedCourse?[linkedCourse]:[]" row-key="id" empty-text="暂无关联课程"><course-info-columns/><el-table-column label="操作" align="center" header-align="center" width="100"><template #default><el-button link type="danger" :disabled="!canEdit||busy" @click="emit('update:modelValue','')">解除关联</el-button></template></el-table-column></el-table>
  <div v-if="modelValue&&!linkedCourse" class="course-missing"><el-text type="warning">关联课程已失效，请重新选择或解除关联。</el-text><el-button link type="danger" :disabled="!canEdit||busy" @click="emit('update:modelValue','')">解除关联</el-button></div>
 </div>
 <course-picker v-model="pickerOpen" :subject="subject" :owner-name="ownerName" :course-id="modelValue" :guide-context="guideContext" @select="id=>emit('update:modelValue',id)"/>
</template>
