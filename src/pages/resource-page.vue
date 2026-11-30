<script setup lang="ts">
import {computed,ref} from 'vue'
import {Plus,Refresh,Search} from '@element-plus/icons-vue'
import {ElMessage} from 'element-plus'
import RecordEditor from '../components/record-editor.vue'
import CenterTeachersDialog from '../components/center-teachers-dialog.vue'
import ContextGuide from '../components/context-guide.vue'
import type {Field,Value} from '../components/record-editor.vue'
import {canEdit,commit,state} from '../store'
import {confirmAction,execute} from '../actions'
import {clone,subjects,labelOf,bindingIssue} from '../model'
import {newCenter} from '../data'
import type {Center} from '../types'
const associationOpen=ref(false),associationCenter=ref('')
function associate(id:string){associationCenter.value=id;associationOpen.value=true}
const filters=ref({keyword:'',subject:''}),applied=ref({...filters.value}),page=ref(1),size=ref(10),selected=ref<string[]>([])
const editOpen=ref(false),view=ref(false),record=ref<Record<string,Value>>({}),viewRow=ref<Center>(),editing=ref('')
const fields:Field[]=[
 {key:'name',label:'名称',required:true,tip:'用于小程序显示'},{key:'region',label:'省市区',kind:'region',required:true},
 {key:'address',label:'详细地址',kind:'map',required:true},{key:'manager',label:'负责人',required:true},
 {key:'phone',label:'联系电话',required:true,pattern:/^[\d+\-() ]{7,20}$/},{key:'hours',label:'营业时间'},
 {key:'sort',label:'推荐顺序',kind:'number',tip:'距离相同时按此顺序排列'},{key:'description',label:'中心简介',kind:'textarea'}
]
const filtered=computed(()=>state.config.centers.filter(c=>(!applied.value.keyword||`${c.name}${c.id}${c.province}${c.city}${c.district}${c.address}`.includes(applied.value.keyword))&&(!applied.value.subject||c.subjects.includes(applied.value.subject))))
const rows=computed(()=>filtered.value.slice((page.value-1)*size.value,page.value*size.value))
function query(){applied.value={...filters.value};page.value=1;selected.value=[]}
function reset(){filters.value={keyword:'',subject:''};query()}
function edit(row?:Center){
 editing.value=row?.id||''
 record.value=clone(row??newCenter()) as unknown as Record<string,Value>
 editOpen.value=true
}
async function save(value:Record<string,Value>){
 value.name=String(value.name).trim()
 if(state.config.centers.some(c=>c.id!==editing.value&&(c.id===value.id||c.name===value.name))){ElMessage.error('编码或名称已存在，请修改后保存');return}
 const ok=await execute(()=>commit(`${editing.value?'编辑':'新增'}学习中心：${value.name}`,config=>{
  const next=value as unknown as Center,index=config.centers.findIndex(c=>c.id===editing.value)
  if(index<0)config.centers.unshift(next);else config.centers[index]=next
  const issue=config.bindings.map(b=>bindingIssue(config,b)).find(Boolean);if(issue)throw Error(`关联教师资料异常：${issue}`)
 }))
 if(ok)editOpen.value=false
}
const bindingCount=(id:string)=>state.config.bindings.filter(b=>b.centerId===id).length
function usedReason(id:string){return bindingCount(id)||state.config.courses.some(c=>c.centerIds.includes(id))||state.config.location.defaultCenterId===id?'已被教师、课程或默认定位使用，解除引用后可删除':''}
async function remove(ids:string[]){
 const reason=ids.map(usedReason).find(Boolean);if(reason){ElMessage.warning(reason);return}
 if(!await confirmAction(`将删除所选 ${ids.length} 个学习中心。`,'删除学习中心','center-delete'))return
 if(await execute(()=>commit(`删除学习中心 ${ids.length} 条`,config=>{config.centers=config.centers.filter(c=>!ids.includes(c.id))}))){selected.value=[];page.value=1}
}
function display(value:Value|undefined){return Array.isArray(value)?value.map(v=>labelOf(v,subjects)).join('、'):String(value??'—')}
function detailValue(key:string){if(key==='region')return viewRow.value?[viewRow.value.province,viewRow.value.city,viewRow.value.district].filter(Boolean).join(' / '):undefined;return viewRow.value?(viewRow.value as unknown as Record<string,Value>)[key]:undefined}
</script>
<template><div class="resource-page">
<context-guide context="center-list"/>

<el-form inline class="query-panel" @submit.prevent="query"><el-form-item label="关键词"><el-input v-model="filters.keyword" clearable placeholder="名称 / 编码 / 地址" @keyup.enter="query"/></el-form-item><el-form-item label="学科"><el-select v-model="filters.subject" clearable placeholder="全部学科" style="width:130px"><el-option v-for="s in subjects" :key="s.value" :value="s.value" :label="s.label"/></el-select></el-form-item><el-form-item class="query-actions"><el-button :icon="Refresh" @click="reset">重置</el-button><el-button type="primary" :icon="Search" @click="query">查询</el-button></el-form-item></el-form>
<section class="data-panel resource-panel"><div class="table-toolbar"><h1>学习中心管理</h1><el-space :size="12"><el-text v-if="selected.length" type="info">已选择 {{selected.length}} 条</el-text><el-button :disabled="!selected.length||!canEdit" type="danger" plain @click="remove(selected)">批量删除</el-button><el-button type="primary" :icon="Plus" :disabled="!canEdit" @click="edit()">新增学习中心</el-button></el-space></div>
<el-table height="100%" :key="state.revision" :data="rows" row-key="id" @selection-change="(items:Center[])=>selected=items.map(c=>c.id)"><el-table-column type="selection" width="45"/><el-table-column label="名称 / 编码" min-width="200"><template #default="{row}"><div class="identity"><div><b>{{row.name}}</b><small>{{row.id}}</small></div></div></template></el-table-column><el-table-column label="所在地区 / 地址" min-width="220" show-overflow-tooltip><template #default="{row}">{{row.province}} · {{row.city}} · {{row.district}}<small class="cell-sub">{{row.address}}</small></template></el-table-column><el-table-column prop="phone" label="联系电话" width="140"/><el-table-column label="关联教师" width="90"><template #default="{row}"><el-button link type="primary" @click="associate(row.id)">{{bindingCount(row.id)}} 位</el-button></template></el-table-column><el-table-column prop="sort" label="顺序" width="70"/><el-table-column label="操作" align="center" header-align="center" fixed="right" width="220"><template #default="{row}"><el-button link type="primary" @click="viewRow=row;view=true">查看</el-button><el-button link type="primary" :disabled="!canEdit" @click="edit(row)">编辑</el-button><el-button link type="primary" @click="associate(row.id)">关联教师</el-button><el-tooltip :content="usedReason(row.id)||'删除学习中心'"><el-button link type="danger" :disabled="!canEdit||!!usedReason(row.id)" @click="remove([row.id])">删除</el-button></el-tooltip></template></el-table-column><template #empty><el-empty description="暂无符合条件的学习中心"><el-button @click="reset">重置查询</el-button></el-empty></template></el-table>
<el-pagination v-model:current-page="page" v-model:page-size="size" :total="filtered.length" :page-sizes="[10,20,50]" layout="total, sizes, prev, pager, next" @size-change="page=1"/>
</section>
<record-editor v-model="editOpen" :title="`${editing?'编辑':'新增'}学习中心`" :guide-context="editing?'center-edit':'center-create'" :guide-detail="editing?String(record.name):'新增学习中心'" :record="record" :fields="fields" @save="save"/>
<el-dialog v-model="view" title="学习中心详情" width="680px" class="admin-dialog" append-to-body align-center :close-on-click-modal="false" :close-on-press-escape="false"><context-guide context="center-detail" :detail="viewRow?.name"/><el-descriptions :column="1" border><el-descriptions-item v-for="f in fields" :key="f.key" :label="f.label">{{display(detailValue(f.key))}}</el-descriptions-item></el-descriptions><template #footer><el-space><el-button @click="view=false">关闭</el-button><el-button type="primary" @click="view=false;associate(viewRow!.id)">关联教师</el-button></el-space></template></el-dialog>
<center-teachers-dialog v-if="associationCenter" v-model="associationOpen" :center-id="associationCenter"/>
</div></template>
