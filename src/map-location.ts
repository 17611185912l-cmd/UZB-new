export interface MapLocation {
 address:string;lat:number;lng:number;province:string;city:string;district:string
}
export interface PlaceResult extends MapLocation {id:string;name:string}

interface PlaceResponse {
 place_id?:number;lat:string;lon:string;display_name:string;name?:string
 address?:{state?:string;province?:string;city?:string;town?:string;municipality?:string;county?:string;state_district?:string;city_district?:string;district?:string;suburb?:string}
}
export function validMapPoint(lat:number,lng:number):boolean {
 return Number.isFinite(lat)&&Number.isFinite(lng)&&lat>=-90&&lat<=90&&lng>=-180&&lng<=180
}
export function placeLocation(value:PlaceResponse):PlaceResult {
 const lat=Number(value.lat),lng=Number(value.lon),area=value.address??{}
 if(!validMapPoint(lat,lng)||!value.display_name?.trim())throw Error('地图没有返回有效地点，请重新选点')
 const province=area.province||area.state||''
 const cityCandidates=[area.city,area.municipality,area.county,area.state_district,area.town].filter((v):v is string=>!!v)
 const city=cityCandidates.find(v=>/(市|自治州|地区|盟)$/.test(v))||value.display_name.split(/[,，]/).map(v=>v.trim()).find(v=>/(市|自治州|地区|盟)$/.test(v))||(/市$/.test(province)?province:'')
 const districtCandidates=[area.city_district,area.district,area.county,area.city,area.suburb].filter((v):v is string=>!!v&&v!==city)
 const district=districtCandidates.find(v=>/(区|县|旗)$/.test(v))||''
 return {id:String(value.place_id??`${lat},${lng}`),name:value.name||value.display_name.split(',')[0]!,address:value.display_name,lat,lng,
  province,city,district}
}
export function applyMapLocation(record:Record<string,string|number|boolean|string[]>,location:MapLocation):void {
 if(!location.address.trim()||!validMapPoint(location.lat,location.lng))throw Error('请选择有效地图位置并填写详细地址')
 record.address=location.address.trim();record.lat=location.lat;record.lng=location.lng
 // Clear missing region parts so an old center's district cannot follow a new point.
 for(const key of ['province','city','district'] as const)record[key]=location[key]
}

// Public Nominatim service: explicit searches only, cached and at most one request per second.
const cache=new Map<string,unknown>()
let nextRequestAt=0
async function mapRequest(path:string,params:Record<string,string>,signal:AbortSignal):Promise<unknown> {
 const url=new URL(`https://nominatim.openstreetmap.org/${path}`)
 for(const [key,value] of Object.entries({...params,format:'jsonv2',addressdetails:'1','accept-language':'zh-CN'}))url.searchParams.set(key,value)
 const key=url.toString()
 if(cache.has(key))return cache.get(key)
 const delay=Math.max(0,nextRequestAt-Date.now());nextRequestAt=Date.now()+delay+1100
 if(delay)await new Promise<void>((resolve,reject)=>{
  const timer=setTimeout(()=>{signal.removeEventListener('abort',abort);resolve()},delay)
  function abort(){clearTimeout(timer);reject(new DOMException('Aborted','AbortError'))}
  if(signal.aborted)abort();else signal.addEventListener('abort',abort,{once:true})
 })
 signal.throwIfAborted()
 const response=await fetch(url,{signal:AbortSignal.any([signal,AbortSignal.timeout(15000)])})
 if(!response.ok)throw Error('地址服务暂不可用，请稍后重试')
 const result:unknown=await response.json()
 cache.set(key,result)
 return result
}
function isPlace(value:unknown):value is PlaceResponse {
 return typeof value==='object'&&value!==null&&'lat' in value&&'lon' in value&&'display_name' in value&&typeof value.lat==='string'&&typeof value.lon==='string'&&typeof value.display_name==='string'
}
export async function searchMapPlaces(query:string,signal:AbortSignal):Promise<PlaceResult[]> {
 const result=await mapRequest('search',{q:query.trim(),limit:'6',countrycodes:'cn'},signal)
 if(!Array.isArray(result))throw Error('地址检索失败，请重试')
 return result.filter(isPlace).map(placeLocation)
}
export async function reverseMapPoint(lat:number,lng:number,signal:AbortSignal):Promise<PlaceResult> {
 if(!validMapPoint(lat,lng))throw Error('所选位置无效')
 const result=await mapRequest('reverse',{lat:String(lat),lon:String(lng),zoom:'18'},signal)
 if(!isPlace(result))throw Error('未识别到地址，请补充所选位置的详细地址')
 const location=placeLocation(result)
 // Reverse geocoding may report a nearby POI; retain the user's actual map point.
 return {...location,lat,lng}
}
