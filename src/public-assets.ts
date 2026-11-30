// Preserve uploaded/external URLs; resolve bundled public assets under the deployed base.
export function publicAssetUrl(value:string):string {
 return value.startsWith('/assets/')?`${import.meta.env.BASE_URL}${value.slice(1)}`:value
}
