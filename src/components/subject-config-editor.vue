<script setup lang="ts">
import {computed,nextTick,ref,watch} from 'vue'
import {type FormInstance} from 'element-plus'
import type {PageConfig,PageModule} from '../types'
import {clone,configModules,teacherSubjects,teacherSubjectsOf} from '../model'
import {state,busy,canEdit} from '../store'
import ContextGuide from './context-guide.vue'
import CourseInfoColumns from './course-info-columns.vue'
import SubjectCoursePicker from './subject-course-picker.vue'

const props=defineProps<{modelValue:boolean;page:PageConfig|null}>()
const emit=defineEmits<{'update:modelValue':[value:boolean];save:[modules:PageModule[]]}>()
const draft=ref<PageModule[]>([]),form=ref<FormInstance>()
const coursePickerOpen=ref(false)
const course=computed(()=>draft.value.find(m=>m.kind==='course'))
const linkedCourse=computed(()=>state.config.courses.find(value=>value.id===course.value?.options.courseId))
const teachers=computed(()=>draft.value.find(m=>m.kind==='teachers'))
const teacherSubjectPath=computed(()=>`${draft.value.findIndex(m=>m.kind==='teachers')}.options.teacherSubjects`)
watch(()=>props.modelValue,async open=>{
 if(open&&props.page){
  coursePickerOpen.value=false
  draft.value=clone(configModules(props.page))
  if(teachers.value)teachers.value.options.teacherSubjects=teacherSubjectsOf(props.page)
  await nextTick();form.value?.clearValidate()
 }
})
async function save(){
 if(!canEdit.value||busy.value||!course.value||!teachers.value||!await form.value?.validate().catch(()=>false))return
 emit('save',clone(draft.value))
}
</script>

<template>
 <el-dialog :model-value="modelValue" :title="`${page?.name||''}内页配置`" width="1040px" class="admin-dialog subject-config-dialog" append-to-body align-center :show-close="!busy" :close-on-click-modal="false" :close-on-press-escape="false" @update:model-value="emit('update:modelValue',$event)">
  <context-guide context="subject-edit" :detail="page?.name"/>
  <el-form v-if="course&&teachers" ref="form" :model="draft" label-position="top" :disabled="!canEdit||busy">
   <el-form-item label="关联课程" class="subject-course-field"><div class="subject-course-content">
    <div class="table-toolbar"><el-text type="info">已关联 {{course.options.courseId?1:0}} 门课程</el-text><el-button type="primary" :disabled="!canEdit||busy" @click="coursePickerOpen=true">{{course.options.courseId?'更换关联课程':'新增关联课程'}}</el-button></div>
    <el-table :data="linkedCourse?[linkedCourse]:[]" row-key="id" empty-text="暂无关联课程"><course-info-columns/><el-table-column label="操作" align="center" header-align="center" width="100"><template #default><el-button link type="danger" :disabled="!canEdit||busy" @click="course.options.courseId=''">解除关联</el-button></template></el-table-column></el-table>
    <div v-if="course.options.courseId&&!linkedCourse" class="course-missing"><el-text type="warning">关联课程已失效，请重新选择或解除关联。</el-text><el-button link type="danger" :disabled="!canEdit||busy" @click="course.options.courseId=''">解除关联</el-button></div>
   </div></el-form-item>
   <el-form-item label="老师学科" :prop="teacherSubjectPath" :rules="[{type:'array',required:true,min:1,message:'请选择老师学科',trigger:'change'}]"><el-select v-model="teachers.options.teacherSubjects" multiple filterable clearable placeholder="请选择老师学科（可多选）"><el-option v-for="subject in teacherSubjects" :key="subject.value" :value="subject.value" :label="subject.label"/></el-select></el-form-item>
  </el-form>
  <el-empty v-else description="学科配置不完整，请关闭后重试"/>
  <template #footer><el-space><el-button :disabled="busy" @click="emit('update:modelValue',false)">取消</el-button><el-button type="primary" :disabled="!canEdit||!course||!teachers" :loading="busy" @click="save">保存并生效</el-button></el-space></template>
 </el-dialog>
 <subject-course-picker v-if="page&&course" v-model="coursePickerOpen" :page-id="page.id" :page-name="page.name" :course-id="course.options.courseId" @select="id=>{if(course)course.options.courseId=id}"/>
</template>
