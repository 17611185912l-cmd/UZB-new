<script setup lang="ts">
import {computed,ref,watch} from 'vue'
import {Plus,Refresh,Search} from '@element-plus/icons-vue'
import {ElMessage} from 'element-plus'
import {state,commit,busy,canEdit} from '../store'
import {execute,confirmAction} from '../actions'
import {bindingIssue,eligibility,subjects,grades,types,labelOf} from '../model'
import {uid} from '../data'
import ContextGuide from './context-guide.vue'
import {publicAssetUrl} from '../public-assets'
import type {Binding,ConfigState,Teacher} from '../types'

const props=defineProps<{modelValue:boolean;centerId:string}>()
const emit=defineEmits<{ 'update:modelValue':[value:boolean] }>()
const open=computed({get:()=>props.modelValue,set:value=>emit('update:modelValue',value)})
const center=computed(()=>state.config.centers.find(c=>c.id===props.centerId))
const page=ref(1),size=ref(10),controlRevision=ref(0)
const linked=computed(()=>state.config.bindings.filter(b=>b.centerId===props.centerId&&state.config.teachers.some(t=>t.id===b.teacherId)).sort((a,b)=>a.sort-b.sort))
const rows=computed(()=>linked.value.slice((page.value-1)*size.value,page.value*size.value))
const teacherOf=(id:string)=>state.config.teachers.find(t=>t.id===id)!
const add=ref(false)
const filters=ref({keyword:'',subject:'',type:''}),applied=ref({...filters.value})
const candidatePage=ref(1),candidateSize=ref(10),candidateIds=ref<string[]>([]),candidateRevision=ref(0)
const candidates=computed(()=>state.config.teachers.filter(t=>{
 const f=applied.value
 return (!f.keyword||`${t.name}${t.school}`.includes(f.keyword))&&(!f.subject||t.subjects.includes(f.subject))&&(!f.type||t.type===f.type)
}))
const candidateRows=computed(()=>candidates.value.slice((candidatePage.value-1)*candidateSize.value,candidatePage.value*candidateSize.value))
watch(()=>[props.modelValue,props.centerId],()=>{page.value=1;add.value=false;candidateIds.value=[]})
watch(()=>linked.value.length,()=>{page.value=Math.min(page.value,Math.max(1,Math.ceil(linked.value.length/size.value)))})

function candidateReason(t:Teacher,config:ConfigState=state.config){
 if(config.bindings.some(b=>b.centerId===props.centerId&&b.teacherId===t.id))return '已关联'
 if(!t.verified)return '尚未实名认证'
 const current=config.centers.find(c=>c.id===props.centerId)
 if(!current)return '学习中心已不存在'
 if(!t.subjects.length||!t.grades.length)return '老师未配置授课范围'
 return ''
}
function query(){applied.value={...filters.value,keyword:filters.value.keyword.trim()};candidatePage.value=1;candidateIds.value=[];candidateRevision.value++}
function reset(){filters.value={keyword:'',subject:'',type:''};query()}
function startAdd(){reset();add.value=true}
async function saveBindings(){
 if(!candidateIds.value.length||busy.value||!canEdit.value)return
 const ids=[...candidateIds.value],centerId=props.centerId
 const ok=await execute(()=>commit(`为${center.value?.name}关联 ${ids.length} 位教师`,draft=>{
  const current=draft.centers.find(c=>c.id===centerId)
  if(!current)throw Error('学习中心已不存在')
  const lastSort=Math.max(0,...draft.bindings.filter(b=>b.centerId===centerId).map(b=>b.sort))
  ids.forEach((id,index)=>{
   const teacher=draft.teachers.find(t=>t.id===id)
   if(!teacher)throw Error('教师已不存在，请重新选择')
   const reason=candidateReason(teacher,draft)
   if(reason)throw Error(`${teacher.name}：${reason}`)
   const binding:Binding={id:uid('binding'),centerId,teacherId:id,recommended:false,sort:lastSort+(index+1)*10}
   const issue=bindingIssue(draft,binding)
   if(issue)throw Error(issue)
   draft.bindings.push(binding)
  })
 }),'已关联教师')
 if(ok){add.value=false;page.value=1;candidateIds.value=[]}
}
async function updateBinding(binding:Binding,patch:Partial<Pick<Binding,'recommended'|'sort'>>){
 const ok=await execute(()=>commit(`调整教师关联 ${binding.id}`,draft=>{
  const current=draft.bindings.find(b=>b.id===binding.id&&b.centerId===props.centerId)
  if(!current)throw Error('关联关系已不存在，请重新打开')
  const next={...current,...patch},issue=bindingIssue(draft,next)
  if(issue)throw Error(issue)
  Object.assign(current,next)
 }))
 if(!ok)controlRevision.value++
}
function changeSort(binding:Binding,value:number|undefined){
 if(value===undefined||!Number.isFinite(value)){controlRevision.value++;ElMessage.warning('请输入展示顺序');return}
 if(value!==binding.sort)void updateBinding(binding,{sort:value})
}
async function remove(binding:Binding){
 if(!await confirmAction(`解除“${teacherOf(binding.teacherId).name}”与“${center.value?.name}”的关联？教师资料及其他学习中心的关联保留。`,'解除关联','teacher-unlink'))return
 await execute(()=>commit(`解除中心教师关联 ${binding.id}`,draft=>{draft.bindings=draft.bindings.filter(b=>b.id!==binding.id||b.centerId!==props.centerId)}),'已解除关联')
}
</script>

<template>
 <el-dialog v-model="open" width="1120px" class="admin-dialog center-teachers-dialog" append-to-body align-center :close-on-click-modal="false" :close-on-press-escape="false" :show-close="!busy">
  <template #header="{titleId}"><div :id="titleId" class="association-title"><span>关联教师</span><el-tag>{{center?.name}}</el-tag></div></template>
  <context-guide context="teacher-links" :detail="center?.name"/>
  <div class="table-toolbar"><el-text type="info">已关联 {{linked.length}} 位教师</el-text><el-button type="primary" :icon="Plus" :disabled="!canEdit||busy||!center" @click="startAdd">新增关联教师</el-button></div>
  <el-table :key="`${state.revision}-${controlRevision}`" :data="rows" row-key="id" max-height="480" empty-text="暂无关联教师">
   <el-table-column label="教师" min-width="210"><template #default="{row}"><div class="identity"><el-image :src="publicAssetUrl(teacherOf(row.teacherId).avatar)" class="row-avatar" fit="cover"/><div><b>{{teacherOf(row.teacherId).name}}</b><small>{{labelOf(teacherOf(row.teacherId).type,types)}} · {{teacherOf(row.teacherId).experience}} 年经验</small></div></div></template></el-table-column>
   <el-table-column label="老师授课范围" min-width="230"><template #default="{row}">{{teacherOf(row.teacherId).subjects.map((s:string)=>labelOf(s,subjects)).join('、')}}<small class="cell-sub">{{teacherOf(row.teacherId).grades.map((g:string)=>labelOf(g,grades)).join('、')}}</small></template></el-table-column>
   <el-table-column label="推荐" width="95"><template #default="{row}"><el-switch :model-value="row.recommended" :aria-label="`${teacherOf(row.teacherId).name}本中心推荐`" :disabled="!canEdit||busy" @change="(value:string|number|boolean)=>updateBinding(row,{recommended:Boolean(value)})"/></template></el-table-column>
   <el-table-column label="顺序" width="120"><template #default="{row}"><el-input-number :model-value="row.sort" :aria-label="`${teacherOf(row.teacherId).name}展示顺序`" :min="0" :precision="0" controls-position="right" :disabled="!canEdit||busy" @change="(value:number|undefined)=>changeSort(row,value)"/></template></el-table-column>
   <el-table-column label="前台可见性" min-width="130"><template #default="{row}"><el-tag :type="eligibility(state.config,row)?'warning':'success'">{{eligibility(state.config,row)||'可展示'}}</el-tag></template></el-table-column>
   <el-table-column label="操作" align="center" header-align="center" fixed="right" width="120"><template #default="{row}"><el-button link type="danger" :disabled="!canEdit||busy" @click="remove(row)">解除关联</el-button></template></el-table-column>
  </el-table>
  <el-pagination v-model:current-page="page" v-model:page-size="size" :total="linked.length" :page-sizes="[10,20,50]" layout="total, sizes, prev, pager, next" @size-change="page=1"/>
  <template #footer><el-button :disabled="busy" @click="open=false">关闭</el-button></template>
  <el-dialog v-model="add" title="新增关联教师" width="1000px" class="admin-dialog teacher-candidates-dialog" append-to-body align-center :close-on-click-modal="false" :close-on-press-escape="false" :show-close="!busy">
   <context-guide context="teacher-candidates" :detail="center?.name"/>
   <el-form inline class="association-query" @submit.prevent="query">
    <el-form-item label="教师"><el-input v-model="filters.keyword" clearable placeholder="姓名 / 院校" @keyup.enter="query"/></el-form-item>
    <el-form-item label="学科"><el-select v-model="filters.subject" clearable placeholder="全部学科"><el-option v-for="s in subjects" :key="s.value" :value="s.value" :label="s.label"/></el-select></el-form-item>
    <el-form-item label="类型"><el-select v-model="filters.type" clearable placeholder="全部类型"><el-option v-for="t in types" :key="t.value" :value="t.value" :label="t.label"/></el-select></el-form-item>
    <el-form-item><el-button :icon="Refresh" @click="reset">重置</el-button><el-button type="primary" :icon="Search" @click="query">查询</el-button></el-form-item>
   </el-form>
   <el-table :key="candidateRevision" :data="candidateRows" row-key="id" max-height="440" @selection-change="(teachers:Teacher[])=>candidateIds=teachers.filter(t=>!candidateReason(t)).map(t=>t.id)">
    <el-table-column type="selection" :reserve-selection="true" :selectable="(teacher:Teacher)=>!candidateReason(teacher)" width="45"/>
    <el-table-column label="教师" min-width="210"><template #default="{row}"><div class="identity"><el-image :src="publicAssetUrl(row.avatar)" class="row-avatar" fit="cover"/><div><b>{{row.name}}</b></div></div></template></el-table-column>
    <el-table-column label="类型" width="110"><template #default="{row}">{{labelOf(row.type,types)}}</template></el-table-column>
    <el-table-column label="学科" min-width="110"><template #default="{row}">{{row.subjects.map((s:string)=>labelOf(s,subjects)).join('、')}}</template></el-table-column>
    <el-table-column label="授课年级" min-width="190"><template #default="{row}">{{row.grades.map((g:string)=>labelOf(g,grades)).join('、')}}</template></el-table-column>
    <el-table-column label="关联状态" min-width="180"><template #default="{row}"><el-text :type="candidateReason(row)?'info':'success'">{{candidateReason(row)||'可关联'}}</el-text></template></el-table-column>
    <template #empty><el-empty description="暂无符合条件的教师"><el-button @click="reset">重置查询</el-button></el-empty></template>
   </el-table>
   <el-pagination v-model:current-page="candidatePage" v-model:page-size="candidateSize" :total="candidates.length" :page-sizes="[10,20,50]" layout="total, sizes, prev, pager, next" @size-change="candidatePage=1"/>
   <template #footer><el-space><el-text type="info">已选择 {{candidateIds.length}} 位教师</el-text><el-button :disabled="busy" @click="add=false">取消</el-button><el-button type="primary" :disabled="!candidateIds.length||!canEdit" :loading="busy" @click="saveBindings">确认关联</el-button></el-space></template>
  </el-dialog>
 </el-dialog>
</template>
