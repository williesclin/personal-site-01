import {Fragment, jsx, jsxs} from './jsx-runtime.mjs';

export {Fragment};
export function jsxDEV(type, props, key, staticChildren) {
 return (staticChildren ? jsxs : jsx)(type,props,key);
}
