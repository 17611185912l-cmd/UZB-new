<script setup lang="ts">
import {computed,nextTick,ref,watch} from 'vue'
import {type FormInstance} from 'element-plus'
import type {PageConfig} from '../types'
import {clone,configModules,teacherSubjects,teacherSubjectsOf} from '../model'
import {busy,canEdit} from '../store'
import ContextGuide from './context-guide.vue'
import CourseAssociationField from './course-association-field.vue'

const props=defineProps<{modelValue:boolean;page:PageConfig|null}>()
const emit=defineEmits<{'update:modelValue':[value:boolean];save:[config:Pick<PageConfig,'name'|'modules'>]}>()
const draft=ref<Pick<PageConfig,'name'|'modules'>>({name:'',modules:[]}),form=ref<FormInstance>()
const course=computed(()=>draft.value.modules.find(m=>m.kind==='course'))
const teachers=computed(()=>draft.value.modules.find(m=>m.kind==='teachers'))
const coursePath=computed(()=>`modules.${draft.value.modules.findIndex(m=>m.kind==='course')}.options.courseId`)
const teacherSubjectPath=computed(()=>`modules.${draft.value.modules.findIndex(m=>m.kind==='teachers')}.options.teacherSubjects`)
watch(()=>props.modelValue,async open=>{
 if(open&&props.page){
  draft.value=clone({name:props.page.name,modules:configModules(props.page)})
  if(teachers.value)teachers.value.options.teacherSubjects=teacherSubjectsOf(props.page)
  await nextTick();form.value?.clearValidate()
 }
})
async function validateCourse(){
 await nextTick();await form.value?.validateField(coursePath.value).catch(()=>false)
}
async function save(){
 if(!canEdit.value||busy.value||!course.value||!teachers.value||!await form.value?.validate().catch(()=>false))return
 emit('save',clone(draft.value))
}
</script>

<template>
 <el-dialog :model-value="modelValue" :title="`${page?.name||''}内页配置`" width="1040px" class="admin-dialog subject-config-dialog" append-to-body align-center :show-close="!busy" :close-on-click-modal="false" :close-on-press-escape="false" @update:model-value="emit('update:modelValue',$event)">
  <context-guide context="subject-edit" :detail="page?.name"/>
  <el-form v-if="course&&teachers" ref="form" :model="draft" label-position="top" :disabled="!canEdit||busy">
   <el-form-item label="学科标题" prop="name" :rules="[{required:true,whitespace:true,message:'请填写学科标题',trigger:'blur'}]"><el-input v-model="draft.name" placeholder="请输入学科标题"/></el-form-item>
   <el-form-item label="关联课程" :prop="coursePath" :rules="[{required:true,whitespace:true,message:'请选择关联课程',trigger:'change'}]"><course-association-field v-if="modelValue&&page" v-model="course.options.courseId" :subject="page.id" :owner-name="`${draft.name.trim()||page.name}内页`" guide-context="subject-course-picker" @update:model-value="validateCourse"/></el-form-item>
   <el-form-item label="老师学科" :prop="teacherSubjectPath" :rules="[{type:'array',required:true,min:1,message:'请选择老师学科',trigger:'change'}]"><el-select v-model="teachers.options.teacherSubjects" multiple filterable clearable placeholder="请选择老师学科（可多选）"><el-option v-for="subject in teacherSubjects" :key="subject.value" :value="subject.value" :label="subject.label"/></el-select></el-form-item>
  </el-form>
  <el-empty v-else description="学科配置不完整，请关闭后重试"/>
  <template #footer><el-space><el-button :disabled="busy" @click="emit('update:modelValue',false)">取消</el-button><el-button type="primary" :disabled="!canEdit||!course||!teachers" :loading="busy" @click="save">保存并生效</el-button></el-space></template>
 </el-dialog>
</template>
