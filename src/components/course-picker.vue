<script setup lang="ts">
import {computed,reactive,ref,watch} from 'vue'
import {ElMessage} from 'element-plus'
import type {Course,PageKey} from '../types'
import {state,busy,canEdit} from '../store'
import {courseSubjectOptions,courseSubjectValue,courseTypes} from '../course-display'
import CourseInfoColumns from './course-info-columns.vue'
import ContextGuide from './context-guide.vue'

const props=defineProps<{modelValue:boolean;subject?:PageKey;ownerName:string;courseId:string;guideContext:string}>()
const emit=defineEmits<{'update:modelValue':[value:boolean];select:[id:string]}>()
const open=computed({get:()=>props.modelValue,set:value=>emit('update:modelValue',value)})
const filters=reactive({keyword:'',subject:'',type:''}),applied=ref({...filters})
const page=ref(1),size=ref(10),selectedId=ref('')
const filtered=computed(()=>state.config.courses.filter(course=>
 (!applied.value.keyword||`${course.name} ${course.subtitle}`.toLowerCase().includes(applied.value.keyword.toLowerCase()))&&
 (!applied.value.subject||courseSubjectValue(course.subject)===applied.value.subject)&&
 (!applied.value.type||course.type===applied.value.type)))
const rows=computed(()=>filtered.value.slice((page.value-1)*size.value,page.value*size.value))
watch(()=>props.modelValue,value=>{if(value){
 const defaultSubject=courseSubjectValue(props.subject??'')
 Object.assign(filters,{keyword:'',subject:courseSubjectOptions.some(item=>item.value===defaultSubject)?defaultSubject:'',type:''});query()
}})
watch(()=>filtered.value.length,total=>page.value=Math.min(page.value,Math.max(1,Math.ceil(total/size.value))))
function query(){applied.value={...filters,keyword:filters.keyword.trim()};page.value=1;selectedId.value=''}
function reset(){Object.assign(filters,{keyword:'',subject:'',type:''});query()}
function reason(course:Course):string {
 if(course.id===props.courseId)return '已关联'
 if(props.subject&&course.subject!==props.subject)return '不属于当前学科'
 return ''
}
function confirm(){
 if(!canEdit.value||busy.value||!selectedId.value)return
 const course=state.config.courses.find(value=>value.id===selectedId.value)
 if(!course||reason(course)){ElMessage.warning(course?reason(course):'课程不存在，请重新选择');return}
 emit('select',course.id);open.value=false
}
</script>
<template>
 <el-dialog v-model="open" title="新增关联课程" width="1120px" class="admin-dialog course-picker-dialog" append-to-body align-center :close-on-click-modal="false" :close-on-press-escape="false" :show-close="!busy">
  <template #header="{titleId}"><div :id="titleId" class="association-title"><span>新增关联课程</span><el-tag :title="ownerName">{{ownerName}}</el-tag></div></template>
  <context-guide :context="guideContext" :detail="ownerName"/>
  <el-form inline class="association-query course-query" @submit.prevent="query">
   <el-form-item label="课程"><el-input v-model="filters.keyword" clearable placeholder="课程名称或标题" @keyup.enter="query"/></el-form-item>
   <el-form-item label="科目"><el-select v-model="filters.subject" clearable placeholder="全部" aria-label="课程科目"><el-option v-for="item in courseSubjectOptions" :key="item.value" :value="item.value" :label="item.label"/></el-select></el-form-item>
   <el-form-item label="类型"><el-select v-model="filters.type" clearable placeholder="全部" aria-label="课程类型"><el-option v-for="item in courseTypes" :key="item.value" :value="item.value" :label="item.label"/></el-select></el-form-item>
   <el-form-item><el-button type="primary" @click="query">查询</el-button><el-button @click="reset">重置</el-button></el-form-item>
  </el-form>
  <el-text type="info" class="course-selection-note">{{subject?'每个学科关联一门课程；已关联及其他学科课程不可选择。':'每个条目关联一门课程；已关联课程不可重复选择。'}}</el-text>
  <el-table :data="rows" row-key="id" max-height="390" empty-text="暂无符合条件的课程">
   <el-table-column label="选择" width="60"><template #default="{row}"><el-radio v-model="selectedId" :value="row.id" :disabled="!!reason(row)||!canEdit||busy" :aria-label="`选择${row.name}`"/></template></el-table-column>
   <course-info-columns/>
   <el-table-column label="关联状态" min-width="130"><template #default="{row}"><el-text :type="reason(row)?'info':'success'">{{reason(row)||'未关联'}}</el-text></template></el-table-column>
  </el-table>
  <el-pagination v-model:current-page="page" v-model:page-size="size" :total="filtered.length" :page-sizes="[10,20,50]" layout="total, sizes, prev, pager, next" @size-change="page=1"/>
  <template #footer><div class="course-picker-footer"><el-text type="info">已选择 {{selectedId?1:0}} 门课程</el-text><el-space><el-button :disabled="busy" @click="open=false">取消</el-button><el-button type="primary" :disabled="!selectedId||!canEdit||busy" @click="confirm">确认关联</el-button></el-space></div></template>
 </el-dialog>
</template>
