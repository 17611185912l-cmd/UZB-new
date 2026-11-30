<script setup lang="ts">
import {computed,ref,watch} from 'vue'
import {specMeta,requirements,specSections,contracts,appendices} from '../prototype-spec'
import SpecSectionContent from './spec-section-content.vue'
const props=defineProps<{modelValue:boolean}>()
const emit=defineEmits<{'update:modelValue':[value:boolean]}>()
const tab=ref('requirements'),keyword=ref(''),sectionId=ref('overview')
const downloadUrl=`${import.meta.env.BASE_URL}prototype-development-test-spec.md`
const filtered=computed(()=>requirements.filter(r=>`${r.id}${r.group}${r.title}${r.acceptance}`.toLowerCase().includes(keyword.value.trim().toLowerCase())))
const activeSection=computed(()=>specSections.find(s=>s.id===sectionId.value)!)
watch(()=>props.modelValue,open=>{if(open){tab.value='requirements';keyword.value=''}})
function openSection(id:string){sectionId.value=id;tab.value='section'}
</script>
<template>
 <el-dialog :model-value="modelValue" title="开发与测试说明 · 需求列表" width="1080px" class="admin-dialog spec-catalog-dialog" append-to-body align-center :close-on-click-modal="false" :close-on-press-escape="false" @update:model-value="emit('update:modelValue',$event)">
  <div class="spec-catalog-meta"><span>{{specMeta.version}} · {{requirements.length}}项需求 · {{specSections.length}}个上下文</span><el-link type="primary" :href="downloadUrl" download="原型开发与测试说明.md">下载完整 Markdown</el-link></div>
  <el-tabs v-model="tab"><el-tab-pane name="requirements" label="需求列表"><el-input v-model="keyword" clearable placeholder="搜索需求ID、分组或内容" class="mb"/><el-table :data="filtered" max-height="430" row-key="id"><el-table-column prop="id" label="需求ID" width="90"/><el-table-column prop="group" label="分组" width="100"/><el-table-column prop="title" label="需求" min-width="160"/><el-table-column prop="acceptance" label="验收标准" min-width="300"/><el-table-column label="操作" align="center" header-align="center" width="100"><template #default="{row}"><el-button link type="primary" @click="openSection(row.section)">查看说明</el-button></template></el-table-column><template #empty><el-empty description="没有匹配的需求"/></template></el-table><p class="spec-catalog-count">显示{{filtered.length}} / {{requirements.length}}项；具体场景及字段约束见“查看说明”。</p></el-tab-pane>
   <el-tab-pane name="section" label="页面与操作说明"><el-select v-model="sectionId" filterable aria-label="选择说明上下文" class="mb"><el-option v-for="section in specSections" :key="section.id" :label="section.title" :value="section.id"/></el-select><div class="catalog-scroll"><spec-section-content :section="activeSection"/></div></el-tab-pane>
   <el-tab-pane name="integration" label="接口建议与待定事项"><div class="catalog-scroll spec-content"><p>当前存储：{{specMeta.storage}} 以下接口为生产接入建议，尚未实现。</p><div class="spec-table-wrap"><table class="spec-table"><thead><tr><th>能力 / 方法</th><th>路径 / 输入</th><th>输出与约束</th></tr></thead><tbody><tr v-for="contract in contracts" :key="contract.name"><td>{{contract.name}}<small>{{contract.method}}</small></td><td>{{contract.path}}<small>{{contract.input}}</small></td><td>{{contract.output}}<small>{{contract.rules}}</small></td></tr></tbody></table></div><section v-for="appendix in appendices" :key="appendix.title"><h3>{{appendix.title}}</h3><p v-for="paragraph in appendix.paragraphs" :key="paragraph">{{paragraph}}</p><div v-if="appendix.table" class="spec-table-wrap"><table class="spec-table"><thead><tr><th v-for="header in appendix.table.headers" :key="header">{{header}}</th></tr></thead><tbody><tr v-for="(row,index) in appendix.table.rows" :key="index"><td v-for="(cell,cellIndex) in row" :key="cellIndex">{{cell}}</td></tr></tbody></table></div><pre v-if="appendix.code">{{appendix.code}}</pre></section></div></el-tab-pane>
  </el-tabs><template #footer><el-button @click="emit('update:modelValue',false)">关闭</el-button></template>
 </el-dialog>
</template>
