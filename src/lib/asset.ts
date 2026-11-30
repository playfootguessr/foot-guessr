/** Data files store paths like "/images/x.jpg"; this makes them work when the site lives in a subfolder (GitHub Pages). */
export const asset = (path: string) => import.meta.env.BASE_URL + path.replace(/^\//, '')
