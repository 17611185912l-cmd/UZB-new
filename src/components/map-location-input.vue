<script setup lang="ts">
import {computed,nextTick,onBeforeUnmount,ref,watch} from 'vue'
import {Location,Search,Refresh} from '@element-plus/icons-vue'
import {ElMessage} from 'element-plus'
import * as L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import ContextGuide from './context-guide.vue'
import {reverseMapPoint,searchMapPlaces,validMapPoint,type MapLocation,type PlaceResult} from '../map-location'

const props=defineProps<{modelValue:string;lat:number;lng:number;province:string;city:string;district:string;disabled?:boolean}>()
const emit=defineEmits<{select:[location:MapLocation]}>()
const open=ref(false),mapElement=ref<HTMLDivElement>(),query=ref(''),results=ref<PlaceResult[]>([]),searched=ref(false)
const selected=ref<MapLocation|null>(null),loading=ref(false),error=ref(''),tileError=ref(false)
let map:L.Map|undefined,tiles:L.TileLayer|undefined,marker:L.Marker|undefined,request:AbortController|undefined,requestId=0
const icon=L.divIcon({className:'map-selected-pin',html:'<span></span>',iconSize:[28,38],iconAnchor:[14,38]})
const canConfirm=computed(()=>!loading.value&&!props.disabled&&!!selected.value?.address.trim())
watch(open,value=>{
 if(value){
  query.value='';results.value=[];searched.value=false;error.value='';tileError.value=false
  selected.value=props.modelValue&&validMapPoint(props.lat,props.lng)?{address:props.modelValue,lat:props.lat,lng:props.lng,province:props.province,city:props.city,district:props.district}:null
 }else cancelRequest()
})
watch(searched,async()=>{await nextTick();map?.invalidateSize()})
function cancelRequest(){requestId++;request?.abort();request=undefined;loading.value=false}
function startMap(){
 if(!mapElement.value)return
 const position=selected.value?L.latLng(selected.value.lat,selected.value.lng):L.latLng(34.26,108.94)
 map=L.map(mapElement.value,{center:position,zoom:selected.value?16:12,zoomControl:true})
 tiles=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
  maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>'
 }).addTo(map)
 tiles.on('tileerror',()=>tileError.value=true)
 map.on('click',(event:L.LeafletMouseEvent)=>{if(!loading.value)void selectPoint(event.latlng.lat,event.latlng.lng)})
 if(selected.value)putMarker(selected.value.lat,selected.value.lng)
 map.invalidateSize()
}
function putMarker(lat:number,lng:number){
 if(!map)return
 if(marker)marker.setLatLng([lat,lng])
 else{
  marker=L.marker([lat,lng],{icon,draggable:true,title:'已选位置，可拖动调整'}).addTo(map)
  marker.on('dragend',()=>{const point=marker!.getLatLng();void selectPoint(point.lat,point.lng)})
 }
}
async function search(){
 if(!query.value.trim()){ElMessage.warning('请输入地点或地址');return}
 cancelRequest();const id=++requestId;request=new AbortController();loading.value=true;error.value=''
 try{const places=await searchMapPlaces(query.value,request.signal);if(id===requestId){results.value=places;searched.value=true}}
 catch(e){if(id===requestId)error.value=e instanceof Error&&e.name==='TimeoutError'?'地址检索超时，请重试':'地址检索失败，请检查网络后重试'}
 finally{if(id===requestId)loading.value=false}
}
function selectResult(result:PlaceResult){
 selected.value={...result};error.value='';putMarker(result.lat,result.lng);map?.setView([result.lat,result.lng],17)
}
async function selectPoint(lat:number,lng:number){
 cancelRequest();const id=++requestId;request=new AbortController();loading.value=true;error.value=''
 selected.value={address:'',lat,lng,province:'',city:'',district:''};putMarker(lat,lng)
 try{const point=await reverseMapPoint(lat,lng,request.signal);if(id===requestId)selected.value=point}
 catch{if(id===requestId)error.value='地址识别失败，可重新选点或补充所选位置的详细地址'}
 finally{if(id===requestId)loading.value=false}
}
function confirm(){if(!canConfirm.value||!selected.value)return;emit('select',{...selected.value,address:selected.value.address.trim()});open.value=false}
function stopMap(){map?.remove();map=undefined;tiles=undefined;marker=undefined}
onBeforeUnmount(()=>{cancelRequest();stopMap()})
</script>

<template>
 <div class="map-address-field">
  <el-input :model-value="modelValue" readonly placeholder="请在地图上选择详细地址" :disabled="disabled" @click="!disabled&&(open=true)"/>
  <el-button :icon="Location" :disabled="disabled" @click="open=true">地图选点</el-button>
 </div>
 <el-dialog v-model="open" title="选择学习中心地址" width="880px" class="admin-dialog map-location-dialog" append-to-body align-center :close-on-click-modal="false" :close-on-press-escape="false" @opened="startMap" @closed="stopMap">
  <context-guide context="map"/>
  <el-form @submit.prevent="search"><el-form-item class="map-search-field"><el-input v-model="query" aria-label="搜索地点或地址" placeholder="输入地点或地址，建议包含城市" clearable :disabled="loading"/><el-button type="primary" :icon="Search" :loading="loading" @click="search">搜索</el-button></el-form-item></el-form>
  <el-alert v-if="error" :title="error" type="warning" :closable="false" class="mb"/>
  <div class="map-picker-layout" :class="{'has-results':searched}">
   <aside v-if="searched" class="map-search-results" aria-label="地址搜索结果"><el-empty v-if="!results.length" description="未找到地点，请补充城市或街道" :image-size="50"/><button v-for="place in results" :key="place.id" type="button" class="map-result" :disabled="loading" @click="selectResult(place)"><b>{{place.name}}</b><small>{{place.address}}</small></button></aside>
   <div class="map-picker-surface"><div ref="mapElement" class="location-map" aria-label="学习中心选点地图"/><div v-if="tileError" class="map-load-error"><el-text type="warning">地图加载失败</el-text><el-button size="small" :icon="Refresh" @click="tileError=false;tiles?.redraw()">重新加载</el-button></div><span class="map-instruction">点击地图或拖动标记调整位置</span></div>
  </div>
  <div v-if="selected" class="map-selected-address"><el-form-item label="选点地址"><el-input v-model="selected.address" aria-label="选点地址" placeholder="可补充门牌、楼层等详细信息" :disabled="loading" maxlength="300" show-word-limit/></el-form-item></div>
  <el-text v-else type="info" class="map-empty-selection">请搜索地点或点击地图选点</el-text>
  <div class="geocode-attribution">地址检索 &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a></div>
  <template #footer><el-space><el-button @click="open=false">取消</el-button><el-button type="primary" :disabled="!canConfirm" :loading="loading" @click="confirm">确认地址</el-button></el-space></template>
 </el-dialog>
</template>
