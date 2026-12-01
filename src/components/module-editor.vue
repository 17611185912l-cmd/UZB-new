<script setup lang="ts">
import {computed,nextTick,ref,watch} from 'vue'
import {ArrowUp,ArrowDown} from '@element-plus/icons-vue'
import {ElMessage,type FormInstance} from 'element-plus'
import type {PageModule,ContentItem} from '../types'
import {clone,homeItemIssue} from '../model'
import {state,busy,canEdit} from '../store'
import MediaInput from './media-input.vue'
import ContextGuide from './context-guide.vue'
import CourseAssociationField from './course-association-field.vue'
import {publicAssetUrl} from '../public-assets'

const props=defineProps<{modelValue:boolean;module:PageModule|null}>()
const emit=defineEmits<{'update:modelValue':[value:boolean];save:[module:PageModule]}>()
const draft=ref<PageModule>()
const editItem=ref(false),itemDraft=ref<ContentItem>(),itemIndex=ref(0),itemForm=ref<FormInstance>()
const hasSubtitle=computed(()=>draft.value?.kind==='trials')
const hasItemImage=computed(()=>draft.value?.kind!=='teacherTabs')
watch(()=>props.modelValue,open=>{if(open&&props.module){editItem.value=false;draft.value=clone(props.module)}})
async function edit(index:number){
 const current=draft.value?.items[index]
 if(!current)return
 itemIndex.value=index;itemDraft.value=clone(current);editItem.value=true
 await nextTick();itemForm.value?.clearValidate()
}
async function saveItem(){
 if(!canEdit.value||busy.value||!draft.value||!itemDraft.value||!await itemForm.value?.validate().catch(()=>false))return
 const value=itemDraft.value
 const issue=homeItemIssue(state.config,draft.value.kind,value)
 if(issue){ElMessage.warning(issue);return}
 if(!draft.value.items[itemIndex.value])return
 draft.value.items[itemIndex.value]=clone(value)
 draft.value.items.forEach((item,index)=>item.sort=(index+1)*10)
 editItem.value=false
}
function move(index:number,direction:number){
 if(!canEdit.value||busy.value||!draft.value||!draft.value.items[index]||!draft.value.items[index+direction])return
 const items=draft.value.items
 ;[items[index],items[index+direction]]=[items[index+direction],items[index]]
 items.forEach((item,index)=>item.sort=(index+1)*10)
}
function changeLinkType(){if(itemDraft.value)itemDraft.value.target=''}
function save(){
 if(!canEdit.value||busy.value||!draft.value)return
 emit('save',clone(draft.value))
}
</script>

<template>
 <el-dialog :model-value="modelValue" :title="`配置${module?.name||''}`" width="720px" class="admin-dialog module-dialog" append-to-body align-center :show-close="!busy" :close-on-click-modal="false" :close-on-press-escape="false" @update:model-value="emit('update:modelValue',$event)">
  <context-guide v-if="module" :context="`home-${module.kind}`" :detail="module.name"/>
  <template v-if="draft">
   <el-form :model="draft" label-position="top" :disabled="!canEdit||busy">
    <el-row :gutter="20">
     <el-col v-if="draft.kind==='trials'" :span="12"><el-form-item label="前台标题"><el-input v-model="draft.options.title" clearable placeholder="不需要标题可留空"/></el-form-item></el-col>
     <template v-if="draft.kind==='teacherTabs'">
      <el-col :span="12"><el-form-item label="按钮 / 更多文案"><el-input v-model="draft.options.actionText"/></el-form-item></el-col>
      <el-col :span="12"><el-form-item label="展示“全部”入口"><el-switch v-model="draft.options.showAll"/></el-form-item></el-col>
     </template>
    </el-row>
   </el-form>
   <div>
    <div class="table-toolbar"><b>内容条目</b></div>
    <el-table :data="draft.items">
     <el-table-column prop="name" label="标题" min-width="160"/>
     <el-table-column v-if="hasSubtitle" prop="subtitle" label="副标题" min-width="160" show-overflow-tooltip/>
     <el-table-column v-if="hasItemImage" label="图片" width="88"><template #default="{row}"><el-image v-if="row.image" :src="publicAssetUrl(row.image)" :alt="`${row.name}图片`" fit="contain" class="item-thumbnail"><template #error><span class="item-thumbnail-placeholder">加载失败</span></template></el-image><span v-else class="item-thumbnail"><span class="item-thumbnail-placeholder">未上传</span></span></template></el-table-column>
     <el-table-column label="排序" width="90"><template #default="{$index}"><el-tooltip content="上移"><el-button link :icon="ArrowUp" :disabled="$index===0||!canEdit||busy" @click="move($index,-1)"/></el-tooltip><el-tooltip content="下移"><el-button link :icon="ArrowDown" :disabled="$index===draft.items.length-1||!canEdit||busy" @click="move($index,1)"/></el-tooltip></template></el-table-column>
     <el-table-column label="操作" align="center" header-align="center" width="130"><template #default="{$index}"><el-button link type="primary" :disabled="!canEdit" @click="edit($index)">编辑</el-button></template></el-table-column>
    </el-table>
   </div>
  </template>
  <template #footer><el-space><el-button :disabled="busy" @click="emit('update:modelValue',false)">取消</el-button><el-button type="primary" :disabled="!canEdit" :loading="busy" @click="save">保存并生效</el-button></el-space></template>
 </el-dialog>
 <el-dialog v-model="editItem" destroy-on-close title="编辑内容条目" :width="draft?.kind==='trials'?'1040px':'640px'" class="admin-dialog" append-to-body align-center :show-close="!busy" :close-on-click-modal="false" :close-on-press-escape="false">
  <context-guide v-if="module" :context="`item-${module.kind}`" :detail="`${module.name} / ${module.items[itemIndex]?.name||'当前条目'}`"/>
  <el-form v-if="itemDraft" ref="itemForm" :model="itemDraft" label-position="top" :disabled="!canEdit||busy">
   <el-form-item label="标题" prop="name" :rules="[{required:true,whitespace:true,message:'请填写标题'}]"><el-input v-model="itemDraft.name" maxlength="30"/></el-form-item>
   <el-form-item v-if="hasSubtitle" label="副标题"><el-input v-model="itemDraft.subtitle" maxlength="60"/></el-form-item>
   <el-form-item v-if="hasItemImage" label="图片"><media-input :key="itemDraft.id" v-model="itemDraft.image"/></el-form-item>
   <el-form-item v-if="draft?.kind==='trials'" label="关联课程"><course-association-field v-if="editItem" :key="itemDraft.id" v-model="itemDraft.courseId" :owner-name="`体验试听 / ${itemDraft.name||'当前条目'}`" guide-context="trial-course-picker"/></el-form-item>
   <el-form-item v-if="draft?.kind!=='teacherTabs'" label="跳转类型"><el-select v-model="itemDraft.linkType" @change="changeLinkType"><el-option v-for="option in [{value:'none',label:'不跳转'},{value:'subject',label:'学科内页'},{value:'course',label:'课程详情'},{value:'page',label:'小程序页面'},{value:'url',label:'网页链接'},{value:'miniapp',label:'其他小程序'}]" :key="option.value" :value="option.value" :label="option.label"/></el-select></el-form-item>
   <el-form-item :label="draft?.kind==='teacherTabs'?'分类编码':'跳转地址'">
    <el-select v-if="draft?.kind==='teacherTabs'" v-model="itemDraft.target"><el-option label="推荐" value="recommended"/><el-option label="骨干教员" value="backbone"/><el-option label="专业教员" value="professional"/><el-option label="AI单词速记" value="vocabulary"/></el-select>
    <el-select v-else-if="itemDraft.linkType==='subject'" v-model="itemDraft.target"><el-option v-for="page in state.config.pages.filter(page=>page.id!=='home')" :key="page.id" :value="page.id" :label="page.name"/></el-select>
    <el-select v-else-if="itemDraft.linkType==='course'" v-model="itemDraft.target"><el-option v-for="course in state.config.courses" :key="course.id" :value="course.id" :label="course.name"/></el-select>
    <el-input v-else v-model="itemDraft.target" placeholder="页面路径、网址，或 appId:path"/>
   </el-form-item>
  </el-form>
  <template #footer><el-space><el-button :disabled="busy" @click="editItem=false">取消</el-button><el-button type="primary" @click="saveItem">确定条目</el-button></el-space></template>
 </el-dialog>
</template>
