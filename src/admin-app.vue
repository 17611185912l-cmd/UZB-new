<script setup lang="ts">
import {computed,onMounted,onBeforeUnmount,ref} from 'vue'
import {Fold,Expand,House,Reading,OfficeBuilding,Document} from '@element-plus/icons-vue'
import {load,busy,loadError,canEdit,operatorName} from './store'
import PageConfig from './pages/page-config.vue'
import ResourcePage from './pages/resource-page.vue'
import ContextGuide from './components/context-guide.vue'
import SpecCatalog from './components/spec-catalog.vue'
const menu=[{id:'home',name:'首页配置',icon:House},{id:'subjects',name:'学科内页配置',icon:Reading},{id:'centers',name:'学习中心管理',icon:OfficeBuilding}]
const resolvePage=(page:string)=>page==='bindings'?'centers':menu.some(m=>m.id===page)?page:'home'
const current=ref(resolvePage(location.hash.slice(1))),collapsed=ref(false),specOpen=ref(false)
function syncNavigation(){current.value=resolvePage(location.hash.slice(1));if(location.hash!==`#${current.value}`)history.replaceState(null,'',`#${current.value}`)}
syncNavigation()
window.addEventListener('hashchange',syncNavigation)
onBeforeUnmount(()=>window.removeEventListener('hashchange',syncNavigation))
const currentName=computed(()=>menu.find(m=>m.id===current.value)!.name)
function navigate(page:string){current.value=resolvePage(page);location.hash=current.value}
onMounted(load)
</script>
<template><div class="admin-app"><aside class="system-nav" :class="{'collapsed':collapsed}"><div class="brand"><img src="/assets/brand/youzuobiao-logo.svg" alt="优坐标"/><b v-if="!collapsed">优坐标管理系统</b></div><el-menu :default-active="current" :collapse="collapsed" @select="navigate"><div v-if="!collapsed" class="menu-group">运营配置</div><el-menu-item v-for="m in menu" :key="m.id" :index="m.id"><el-icon><component :is="m.icon"/></el-icon><template #title>{{m.name}}</template></el-menu-item></el-menu></aside><section class="admin-content"><header class="topbar"><el-space :size="18"><el-button text :icon="collapsed?Expand:Fold" aria-label="展开或收起导航" @click="collapsed=!collapsed"/><el-breadcrumb separator="/"><el-breadcrumb-item>运营管理</el-breadcrumb-item><el-breadcrumb-item>{{currentName}}</el-breadcrumb-item></el-breadcrumb></el-space><el-space><el-button :icon="Document" data-prototype-documentation="true" data-exclude-from-product="true" @click="specOpen=true">开发与测试说明（非功能）</el-button><el-avatar :size="32">运</el-avatar><span class="operator">{{operatorName}}</span></el-space></header><main class="page-shell" v-loading="busy"><context-guide v-if="loadError||!canEdit" context="runtime"/><el-alert v-if="!canEdit" title="当前为仅查看权限，可浏览；编辑、绑定与删除已禁用。" type="warning" show-icon :closable="false" class="mb"/><el-result v-if="loadError" icon="error" title="配置加载失败" :sub-title="loadError"><template #extra><el-button type="primary" @click="load">重新加载</el-button></template></el-result><template v-else><page-config v-if="current==='home'||current==='subjects'" :key="current" :subject-mode="current==='subjects'"/><resource-page v-else-if="current==='centers'"/></template></main></section><spec-catalog v-model="specOpen"/></div></template>
