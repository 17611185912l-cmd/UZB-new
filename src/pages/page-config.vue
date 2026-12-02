<script setup lang="ts">
import {computed,ref} from 'vue'
import type {PageConfig,PageModule} from '../types'
import {state,commit,canEdit,operatorName} from '../store'
import {configModules,saveHomeModule,saveSubjectConfig,teacherSubjectsOf,teacherSubjects,labelOf} from '../model'
import {execute} from '../actions'
import ModuleEditor from '../components/module-editor.vue'
import ContextGuide from '../components/context-guide.vue'
import SubjectConfigEditor from '../components/subject-config-editor.vue'

defineProps<{subjectMode:boolean}>()
const editOpen=ref(false),activeModule=ref<PageModule|null>(null)
const subjectOpen=ref(false),activeSubject=ref<PageConfig|null>(null)
const home=computed(()=>state.config.pages.find(p=>p.id==='home')!)
const rows=computed(()=>configModules(home.value))
const subjectRows=computed(()=>state.config.pages.filter(p=>p.id!=='home'))
function edit(module:PageModule){activeModule.value=module;editOpen.value=true}
function editSubject(subject:PageConfig){activeSubject.value=subject;subjectOpen.value=true}
function courseName(subject:PageConfig){
 const courseId=configModules(subject).find(m=>m.kind==='course')?.options.courseId
 return state.config.courses.find(c=>c.id===courseId)?.name||'未关联课程'
}
function associatedSubjects(subject:PageConfig){
 return teacherSubjectsOf(subject).map(value=>labelOf(value,teacherSubjects)).join('、')||'未配置'
}
async function save(module:PageModule){
 if(await execute(()=>commit(d=>saveHomeModule(d,module,operatorName.value))))editOpen.value=false
}
async function saveSubject(config:Pick<PageConfig,'name'|'modules'>){
 const subject=activeSubject.value
 if(!subject)return
 if(await execute(()=>commit(d=>saveSubjectConfig(d,subject.id,config,operatorName.value))))subjectOpen.value=false
}
const modifiedTimeFormat=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'})
function modifiedTime(value?:string){if(!value)return '—';const date=new Date(value);return Number.isNaN(date.getTime())?'—':modifiedTimeFormat.format(date).replace(/\//g,'-')}
</script>

<template>
 <div class="module-page">
  <context-guide :context="subjectMode?'subject-list':'home-list'"/>
  <section class="data-panel module-panel">
   <div class="table-toolbar"><h1>{{subjectMode?'学科内页配置':'首页配置'}}</h1></div>
   <el-table v-if="subjectMode" :data="subjectRows" row-key="id">
    <el-table-column prop="name" label="学科标题" min-width="120" show-overflow-tooltip/>
    <el-table-column label="关联课程" min-width="260" show-overflow-tooltip><template #default="{row}">{{courseName(row)}}</template></el-table-column>
    <el-table-column label="关联科目" min-width="160" show-overflow-tooltip><template #default="{row}">{{associatedSubjects(row)}}</template></el-table-column>
    <el-table-column label="修改时间" width="190"><template #default="{row}">{{modifiedTime(row.updatedAt)}}</template></el-table-column>
    <el-table-column label="修改人" width="130"><template #default="{row}">{{row.updatedBy||'—'}}</template></el-table-column>
    <el-table-column label="操作" align="center" header-align="center" width="140" fixed="right"><template #default="{row}"><el-button link type="primary" @click="editSubject(row)">{{canEdit?'配置':'查看'}}</el-button></template></el-table-column>
    <template #empty><el-empty description="暂无学科配置"/></template>
   </el-table>
   <el-table v-else :data="rows" row-key="id">
    <el-table-column label="模块" min-width="360"><template #default="{row}"><div class="module-identity"><b>{{row.name}}</b></div></template></el-table-column>
    <el-table-column label="修改时间" width="190"><template #default="{row}">{{modifiedTime(row.updatedAt)}}</template></el-table-column>
    <el-table-column label="修改人" width="130"><template #default="{row}">{{row.updatedBy||'—'}}</template></el-table-column>
    <el-table-column label="操作" align="center" header-align="center" width="180" fixed="right"><template #default="{row}"><el-button link type="primary" @click="edit(row)">{{canEdit?'配置':'查看'}}</el-button></template></el-table-column>
    <template #empty><el-empty description="没有匹配模块"/></template>
   </el-table>
  </section>
  <module-editor v-model="editOpen" :module="activeModule" @save="save"/>
  <subject-config-editor v-model="subjectOpen" :page="activeSubject" @save="saveSubject"/>
 </div>
</template>
