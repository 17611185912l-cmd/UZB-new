<script setup lang="ts">
import {computed,ref,watch} from 'vue'
import {Document} from '@element-plus/icons-vue'
import {specSections} from '../prototype-spec'
import SpecSectionContent from './spec-section-content.vue'
const props=defineProps<{context:string;detail?:string}>()
const active=ref('')
const section=computed(()=>specSections.find(s=>s.id===props.context))
watch(()=>[props.context,props.detail],()=>active.value='')
</script>
<template>
 <section v-if="section" class="context-guide" :data-guide-context="context" data-prototype-documentation="true" data-exclude-from-product="true" :aria-label="`开发与测试说明（非功能备注） · ${section.title}`">
  <el-collapse v-model="active" accordion><el-collapse-item :name="context"><template #title><span class="guide-label"><el-icon><Document/></el-icon><span>开发与测试说明（非功能备注） · {{section.title}}</span></span><span class="guide-hint">{{active===context?'收起':'展开'}}</span></template>
   <div class="guide-scroll" tabindex="0" :aria-label="`${section.title}说明内容`"><spec-section-content :section="section" :detail="detail"/></div>
  </el-collapse-item></el-collapse>
 </section>
</template>
