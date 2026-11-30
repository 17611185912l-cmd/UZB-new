<script setup lang="ts">
import {computed,nextTick,ref,watch} from 'vue'
import {type FormInstance} from 'element-plus'
import type {PageConfig,PageModule} from '../types'
import {clone,configModules,teacherSubjects,teacherSubjectsOf} from '../model'
import {state,busy,canEdit} from '../store'
import ContextGuide from './context-guide.vue'

const props=defineProps<{modelValue:boolean;page:PageConfig|null}>()
const emit=defineEmits<{'update:modelValue':[value:boolean];save:[modules:PageModule[]]}>()
const draft=ref<PageModule[]>([]),form=ref<FormInstance>()
const course=computed(()=>draft.value.find(m=>m.kind==='course'))
const teachers=computed(()=>draft.value.find(m=>m.kind==='teachers'))
const teacherSubjectPath=computed(()=>`${draft.value.findIndex(m=>m.kind==='teachers')}.options.teacherSubjects`)
watch(()=>props.modelValue,async open=>{
 if(open&&props.page){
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
 <el-dialog :model-value="modelValue" :title="`${page?.name||''}内页配置`" width="640px" class="admin-dialog subject-config-dialog" append-to-body align-center :show-close="!busy" :close-on-click-modal="false" :close-on-press-escape="false" @update:model-value="emit('update:modelValue',$event)">
  <context-guide context="subject-edit" :detail="page?.name"/>
  <el-form v-if="course&&teachers" ref="form" :model="draft" label-position="top" :disabled="!canEdit||busy">
   <el-form-item label="关联课程"><el-select v-model="course.options.courseId" filterable clearable placeholder="请选择课程"><el-option v-for="c in state.config.courses.filter(c=>c.subject===page?.id)" :key="c.id" :value="c.id" :label="`${c.name} · ¥${c.price}/${c.unit}`"/></el-select></el-form-item>
   <el-form-item label="老师学科" :prop="teacherSubjectPath" :rules="[{type:'array',required:true,min:1,message:'请选择老师学科',trigger:'change'}]"><el-select v-model="teachers.options.teacherSubjects" multiple filterable clearable placeholder="请选择老师学科（可多选）"><el-option v-for="subject in teacherSubjects" :key="subject.value" :value="subject.value" :label="subject.label"/></el-select></el-form-item>
  </el-form>
  <el-empty v-else description="学科配置不完整，请关闭后重试"/>
  <template #footer><el-space><el-button :disabled="busy" @click="emit('update:modelValue',false)">取消</el-button><el-button type="primary" :disabled="!canEdit||!course||!teachers" :loading="busy" @click="save">保存并生效</el-button></el-space></template>
 </el-dialog>
</template>
