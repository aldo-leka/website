/** Before the first picture: only a browser that can draw it gets the page without its ordinary paper. */
export const LIVING_FIRST = `(function(){try{if(window.WebGL2RenderingContext&&!matchMedia("(forced-colors: active), (prefers-contrast: more)").matches)document.documentElement.dataset.living=""}catch(e){}})()`;
