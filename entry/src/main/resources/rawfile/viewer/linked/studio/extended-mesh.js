/*! Three.js r170, MIT. VRML uses Chevrotain v9.0.1 (Apache-2.0). See Chevrotain.LICENSE and fflate.LICENSE.
The MIT License

Copyright © 2010-2024 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
*/
(()=>{/**
 * @license
 * Copyright 2010-2024 Three.js Authors
 * SPDX-License-Identifier: MIT
 */var Cl="170";var wn=0,Ps=1,yn=2;var Sc=1,Il=2;var Mc=100;var wc=204,Rc=205;var Cc=0,Ic=1,Pc=2,ys=3,Lc=4,Nc=5,Oc=6,Dc=7,sa=0;var Fc="attached",Ku="detached",Pl=300;var Ll=303;var bt=1e3,Lt=1001,Ei=1002,ai=1003,Nl=1004;var Ol=1005;var an=1006,Dl=1007;var Un=1008;var Zu=1009;var oa=1015;var Fl=1023;var Ju=1028;var $i=2300,Qi=2301,lo=2302,kc=2400,Uc=2401,Bc=2402,$u=2500;var kl=0,Ls=1,Ir=2;var aa=0;var Ul="",Me="srgb",vn="srgb-linear",Bl="linear",ko="srgb";var Fi=7680;var zc=519;var Uo=35044;var Ti=2e3,Bo=2001,er=class{addEventListener(e,t){this._listeners===void 0&&(this._listeners={});let n=this._listeners;n[e]===void 0&&(n[e]=[]),n[e].indexOf(t)===-1&&n[e].push(t)}hasEventListener(e,t){if(this._listeners===void 0)return!1;let n=this._listeners;return n[e]!==void 0&&n[e].indexOf(t)!==-1}removeEventListener(e,t){if(this._listeners===void 0)return;let i=this._listeners[e];if(i!==void 0){let r=i.indexOf(t);r!==-1&&i.splice(r,1)}}dispatchEvent(e){if(this._listeners===void 0)return;let n=this._listeners[e.type];if(n!==void 0){e.target=this;let i=n.slice(0);for(let r=0,s=i.length;r<s;r++)i[r].call(this,e);e.target=null}}},Wt=["00","01","02","03","04","05","06","07","08","09","0a","0b","0c","0d","0e","0f","10","11","12","13","14","15","16","17","18","19","1a","1b","1c","1d","1e","1f","20","21","22","23","24","25","26","27","28","29","2a","2b","2c","2d","2e","2f","30","31","32","33","34","35","36","37","38","39","3a","3b","3c","3d","3e","3f","40","41","42","43","44","45","46","47","48","49","4a","4b","4c","4d","4e","4f","50","51","52","53","54","55","56","57","58","59","5a","5b","5c","5d","5e","5f","60","61","62","63","64","65","66","67","68","69","6a","6b","6c","6d","6e","6f","70","71","72","73","74","75","76","77","78","79","7a","7b","7c","7d","7e","7f","80","81","82","83","84","85","86","87","88","89","8a","8b","8c","8d","8e","8f","90","91","92","93","94","95","96","97","98","99","9a","9b","9c","9d","9e","9f","a0","a1","a2","a3","a4","a5","a6","a7","a8","a9","aa","ab","ac","ad","ae","af","b0","b1","b2","b3","b4","b5","b6","b7","b8","b9","ba","bb","bc","bd","be","bf","c0","c1","c2","c3","c4","c5","c6","c7","c8","c9","ca","cb","cc","cd","ce","cf","d0","d1","d2","d3","d4","d5","d6","d7","d8","d9","da","db","dc","dd","de","df","e0","e1","e2","e3","e4","e5","e6","e7","e8","e9","ea","eb","ec","ed","ee","ef","f0","f1","f2","f3","f4","f5","f6","f7","f8","f9","fa","fb","fc","fd","fe","ff"],Vc=1234567,Zi=Math.PI/180,_r=180/Math.PI;function Mn(){let o=Math.random()*4294967295|0,e=Math.random()*4294967295|0,t=Math.random()*4294967295|0,n=Math.random()*4294967295|0;return(Wt[o&255]+Wt[o>>8&255]+Wt[o>>16&255]+Wt[o>>24&255]+"-"+Wt[e&255]+Wt[e>>8&255]+"-"+Wt[e>>16&15|64]+Wt[e>>24&255]+"-"+Wt[t&63|128]+Wt[t>>8&255]+"-"+Wt[t>>16&255]+Wt[t>>24&255]+Wt[n&255]+Wt[n>>8&255]+Wt[n>>16&255]+Wt[n>>24&255]).toLowerCase()}function Bt(o,e,t){return Math.max(e,Math.min(t,o))}function ca(o,e){return(o%e+e)%e}function Qu(o,e,t,n,i){return n+(o-e)*(i-n)/(t-e)}function eh(o,e,t){return o!==e?(t-o)/(e-o):0}function xr(o,e,t){return(1-t)*o+t*e}function th(o,e,t,n){return xr(o,e,1-Math.exp(-t*n))}function nh(o,e=1){return e-Math.abs(ca(o,e*2)-e)}function ih(o,e,t){return o<=e?0:o>=t?1:(o=(o-e)/(t-e),o*o*(3-2*o))}function rh(o,e,t){return o<=e?0:o>=t?1:(o=(o-e)/(t-e),o*o*o*(o*(o*6-15)+10))}function sh(o,e){return o+Math.floor(Math.random()*(e-o+1))}function oh(o,e){return o+Math.random()*(e-o)}function ah(o){return o*(.5-Math.random())}function ch(o){o!==void 0&&(Vc=o);let e=Vc+=1831565813;return e=Math.imul(e^e>>>15,e|1),e^=e+Math.imul(e^e>>>7,e|61),((e^e>>>14)>>>0)/4294967296}function lh(o){return o*Zi}function uh(o){return o*_r}function hh(o){return(o&o-1)===0&&o!==0}function fh(o){return Math.pow(2,Math.ceil(Math.log(o)/Math.LN2))}function dh(o){return Math.pow(2,Math.floor(Math.log(o)/Math.LN2))}function ph(o,e,t,n,i){let r=Math.cos,s=Math.sin,c=r(t/2),l=s(t/2),a=r((e+n)/2),u=s((e+n)/2),h=r((e-n)/2),f=s((e-n)/2),d=r((n-e)/2),p=s((n-e)/2);switch(i){case"XYX":o.set(c*u,l*h,l*f,c*a);break;case"YZY":o.set(l*f,c*u,l*h,c*a);break;case"ZXZ":o.set(l*h,l*f,c*u,c*a);break;case"XZX":o.set(c*u,l*p,l*d,c*a);break;case"YXY":o.set(l*d,c*u,l*p,c*a);break;case"ZYZ":o.set(l*p,l*d,c*u,c*a);break;default:console.warn("THREE.MathUtils: .setQuaternionFromProperEuler() encountered an unknown order: "+i)}}function Sn(o,e){switch(e.constructor){case Float32Array:return o;case Uint32Array:return o/4294967295;case Uint16Array:return o/65535;case Uint8Array:return o/255;case Int32Array:return Math.max(o/2147483647,-1);case Int16Array:return Math.max(o/32767,-1);case Int8Array:return Math.max(o/127,-1);default:throw new Error("Invalid component type.")}}function xt(o,e){switch(e.constructor){case Float32Array:return o;case Uint32Array:return Math.round(o*4294967295);case Uint16Array:return Math.round(o*65535);case Uint8Array:return Math.round(o*255);case Int32Array:return Math.round(o*2147483647);case Int16Array:return Math.round(o*32767);case Int8Array:return Math.round(o*127);default:throw new Error("Invalid component type.")}}var wt={DEG2RAD:Zi,RAD2DEG:_r,generateUUID:Mn,clamp:Bt,euclideanModulo:ca,mapLinear:Qu,inverseLerp:eh,lerp:xr,damp:th,pingpong:nh,smoothstep:ih,smootherstep:rh,randInt:sh,randFloat:oh,randFloatSpread:ah,seededRandom:ch,degToRad:lh,radToDeg:uh,isPowerOfTwo:hh,ceilPowerOfTwo:fh,floorPowerOfTwo:dh,setQuaternionFromProperEuler:ph,normalize:xt,denormalize:Sn},ze=class o{constructor(e=0,t=0){o.prototype.isVector2=!0,this.x=e,this.y=t}get width(){return this.x}set width(e){this.x=e}get height(){return this.y}set height(e){this.y=e}set(e,t){return this.x=e,this.y=t,this}setScalar(e){return this.x=e,this.y=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;default:throw new Error("index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;default:throw new Error("index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y)}copy(e){return this.x=e.x,this.y=e.y,this}add(e){return this.x+=e.x,this.y+=e.y,this}addScalar(e){return this.x+=e,this.y+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this}subScalar(e){return this.x-=e,this.y-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this}multiply(e){return this.x*=e.x,this.y*=e.y,this}multiplyScalar(e){return this.x*=e,this.y*=e,this}divide(e){return this.x/=e.x,this.y/=e.y,this}divideScalar(e){return this.multiplyScalar(1/e)}applyMatrix3(e){let t=this.x,n=this.y,i=e.elements;return this.x=i[0]*t+i[3]*n+i[6],this.y=i[1]*t+i[4]*n+i[7],this}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this}clamp(e,t){return this.x=Math.max(e.x,Math.min(t.x,this.x)),this.y=Math.max(e.y,Math.min(t.y,this.y)),this}clampScalar(e,t){return this.x=Math.max(e,Math.min(t,this.x)),this.y=Math.max(e,Math.min(t,this.y)),this}clampLength(e,t){let n=this.length();return this.divideScalar(n||1).multiplyScalar(Math.max(e,Math.min(t,n)))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this}negate(){return this.x=-this.x,this.y=-this.y,this}dot(e){return this.x*e.x+this.y*e.y}cross(e){return this.x*e.y-this.y*e.x}lengthSq(){return this.x*this.x+this.y*this.y}length(){return Math.sqrt(this.x*this.x+this.y*this.y)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)}normalize(){return this.divideScalar(this.length()||1)}angle(){return Math.atan2(-this.y,-this.x)+Math.PI}angleTo(e){let t=Math.sqrt(this.lengthSq()*e.lengthSq());if(t===0)return Math.PI/2;let n=this.dot(e)/t;return Math.acos(Bt(n,-1,1))}distanceTo(e){return Math.sqrt(this.distanceToSquared(e))}distanceToSquared(e){let t=this.x-e.x,n=this.y-e.y;return t*t+n*n}manhattanDistanceTo(e){return Math.abs(this.x-e.x)+Math.abs(this.y-e.y)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this}lerpVectors(e,t,n){return this.x=e.x+(t.x-e.x)*n,this.y=e.y+(t.y-e.y)*n,this}equals(e){return e.x===this.x&&e.y===this.y}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this}rotateAround(e,t){let n=Math.cos(t),i=Math.sin(t),r=this.x-e.x,s=this.y-e.y;return this.x=r*n-s*i+e.x,this.y=r*i+s*n+e.y,this}random(){return this.x=Math.random(),this.y=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y}},qe=class o{constructor(e,t,n,i,r,s,c,l,a){o.prototype.isMatrix3=!0,this.elements=[1,0,0,0,1,0,0,0,1],e!==void 0&&this.set(e,t,n,i,r,s,c,l,a)}set(e,t,n,i,r,s,c,l,a){let u=this.elements;return u[0]=e,u[1]=i,u[2]=c,u[3]=t,u[4]=r,u[5]=l,u[6]=n,u[7]=s,u[8]=a,this}identity(){return this.set(1,0,0,0,1,0,0,0,1),this}copy(e){let t=this.elements,n=e.elements;return t[0]=n[0],t[1]=n[1],t[2]=n[2],t[3]=n[3],t[4]=n[4],t[5]=n[5],t[6]=n[6],t[7]=n[7],t[8]=n[8],this}extractBasis(e,t,n){return e.setFromMatrix3Column(this,0),t.setFromMatrix3Column(this,1),n.setFromMatrix3Column(this,2),this}setFromMatrix4(e){let t=e.elements;return this.set(t[0],t[4],t[8],t[1],t[5],t[9],t[2],t[6],t[10]),this}multiply(e){return this.multiplyMatrices(this,e)}premultiply(e){return this.multiplyMatrices(e,this)}multiplyMatrices(e,t){let n=e.elements,i=t.elements,r=this.elements,s=n[0],c=n[3],l=n[6],a=n[1],u=n[4],h=n[7],f=n[2],d=n[5],p=n[8],g=i[0],m=i[3],y=i[6],_=i[1],x=i[4],v=i[7],T=i[2],I=i[5],S=i[8];return r[0]=s*g+c*_+l*T,r[3]=s*m+c*x+l*I,r[6]=s*y+c*v+l*S,r[1]=a*g+u*_+h*T,r[4]=a*m+u*x+h*I,r[7]=a*y+u*v+h*S,r[2]=f*g+d*_+p*T,r[5]=f*m+d*x+p*I,r[8]=f*y+d*v+p*S,this}multiplyScalar(e){let t=this.elements;return t[0]*=e,t[3]*=e,t[6]*=e,t[1]*=e,t[4]*=e,t[7]*=e,t[2]*=e,t[5]*=e,t[8]*=e,this}determinant(){let e=this.elements,t=e[0],n=e[1],i=e[2],r=e[3],s=e[4],c=e[5],l=e[6],a=e[7],u=e[8];return t*s*u-t*c*a-n*r*u+n*c*l+i*r*a-i*s*l}invert(){let e=this.elements,t=e[0],n=e[1],i=e[2],r=e[3],s=e[4],c=e[5],l=e[6],a=e[7],u=e[8],h=u*s-c*a,f=c*l-u*r,d=a*r-s*l,p=t*h+n*f+i*d;if(p===0)return this.set(0,0,0,0,0,0,0,0,0);let g=1/p;return e[0]=h*g,e[1]=(i*a-u*n)*g,e[2]=(c*n-i*s)*g,e[3]=f*g,e[4]=(u*t-i*l)*g,e[5]=(i*r-c*t)*g,e[6]=d*g,e[7]=(n*l-a*t)*g,e[8]=(s*t-n*r)*g,this}transpose(){let e,t=this.elements;return e=t[1],t[1]=t[3],t[3]=e,e=t[2],t[2]=t[6],t[6]=e,e=t[5],t[5]=t[7],t[7]=e,this}getNormalMatrix(e){return this.setFromMatrix4(e).invert().transpose()}transposeIntoArray(e){let t=this.elements;return e[0]=t[0],e[1]=t[3],e[2]=t[6],e[3]=t[1],e[4]=t[4],e[5]=t[7],e[6]=t[2],e[7]=t[5],e[8]=t[8],this}setUvTransform(e,t,n,i,r,s,c){let l=Math.cos(r),a=Math.sin(r);return this.set(n*l,n*a,-n*(l*s+a*c)+s+e,-i*a,i*l,-i*(-a*s+l*c)+c+t,0,0,1),this}scale(e,t){return this.premultiply(uo.makeScale(e,t)),this}rotate(e){return this.premultiply(uo.makeRotation(-e)),this}translate(e,t){return this.premultiply(uo.makeTranslation(e,t)),this}makeTranslation(e,t){return e.isVector2?this.set(1,0,e.x,0,1,e.y,0,0,1):this.set(1,0,e,0,1,t,0,0,1),this}makeRotation(e){let t=Math.cos(e),n=Math.sin(e);return this.set(t,-n,0,n,t,0,0,0,1),this}makeScale(e,t){return this.set(e,0,0,0,t,0,0,0,1),this}equals(e){let t=this.elements,n=e.elements;for(let i=0;i<9;i++)if(t[i]!==n[i])return!1;return!0}fromArray(e,t=0){for(let n=0;n<9;n++)this.elements[n]=e[n+t];return this}toArray(e=[],t=0){let n=this.elements;return e[t]=n[0],e[t+1]=n[1],e[t+2]=n[2],e[t+3]=n[3],e[t+4]=n[4],e[t+5]=n[5],e[t+6]=n[6],e[t+7]=n[7],e[t+8]=n[8],e}clone(){return new this.constructor().fromArray(this.elements)}},uo=new qe;function mh(o){for(let e=o.length-1;e>=0;--e)if(o[e]>=65535)return!0;return!1}function zo(o){return document.createElementNS("http://www.w3.org/1999/xhtml",o)}var tt={enabled:!0,workingColorSpace:vn,spaces:{},convert:function(o,e,t){return this.enabled===!1||e===t||!e||!t||(this.spaces[e].transfer===ko&&(o.r=Yn(o.r),o.g=Yn(o.g),o.b=Yn(o.b)),this.spaces[e].primaries!==this.spaces[t].primaries&&(o.applyMatrix3(this.spaces[e].toXYZ),o.applyMatrix3(this.spaces[t].fromXYZ)),this.spaces[t].transfer===ko&&(o.r=Ji(o.r),o.g=Ji(o.g),o.b=Ji(o.b))),o},fromWorkingColorSpace:function(o,e){return this.convert(o,this.workingColorSpace,e)},toWorkingColorSpace:function(o,e){return this.convert(o,e,this.workingColorSpace)},getPrimaries:function(o){return this.spaces[o].primaries},getTransfer:function(o){return o===Ul?Bl:this.spaces[o].transfer},getLuminanceCoefficients:function(o,e=this.workingColorSpace){return o.fromArray(this.spaces[e].luminanceCoefficients)},define:function(o){Object.assign(this.spaces,o)},_getMatrix:function(o,e,t){return o.copy(this.spaces[e].toXYZ).multiply(this.spaces[t].fromXYZ)},_getDrawingBufferColorSpace:function(o){return this.spaces[o].outputColorSpaceConfig.drawingBufferColorSpace},_getUnpackColorSpace:function(o=this.workingColorSpace){return this.spaces[o].workingColorSpaceConfig.unpackColorSpace}};function Yn(o){return o<.04045?o*.0773993808:Math.pow(o*.9478672986+.0521327014,2.4)}function Ji(o){return o<.0031308?o*12.92:1.055*Math.pow(o,.41666)-.055}var Gc=[.64,.33,.3,.6,.15,.06],Hc=[.2126,.7152,.0722],Wc=[.3127,.329],Xc=new qe().set(.4123908,.3575843,.1804808,.212639,.7151687,.0721923,.0193308,.1191948,.9505322),qc=new qe().set(3.2409699,-1.5373832,-.4986108,-.9692436,1.8759675,.0415551,.0556301,-.203977,1.0569715);tt.define({[vn]:{primaries:Gc,whitePoint:Wc,transfer:Bl,toXYZ:Xc,fromXYZ:qc,luminanceCoefficients:Hc,workingColorSpaceConfig:{unpackColorSpace:Me},outputColorSpaceConfig:{drawingBufferColorSpace:Me}},[Me]:{primaries:Gc,whitePoint:Wc,transfer:ko,toXYZ:Xc,fromXYZ:qc,luminanceCoefficients:Hc,outputColorSpaceConfig:{drawingBufferColorSpace:Me}}});var ki,Vo=class{static getDataURL(e){if(/^data:/i.test(e.src)||typeof HTMLCanvasElement>"u")return e.src;let t;if(e instanceof HTMLCanvasElement)t=e;else{ki===void 0&&(ki=zo("canvas")),ki.width=e.width,ki.height=e.height;let n=ki.getContext("2d");e instanceof ImageData?n.putImageData(e,0,0):n.drawImage(e,0,0,e.width,e.height),t=ki}return t.width>2048||t.height>2048?(console.warn("THREE.ImageUtils.getDataURL: Image converted to jpg for performance reasons",e),t.toDataURL("image/jpeg",.6)):t.toDataURL("image/png")}static sRGBToLinear(e){if(typeof HTMLImageElement<"u"&&e instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&e instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&e instanceof ImageBitmap){let t=zo("canvas");t.width=e.width,t.height=e.height;let n=t.getContext("2d");n.drawImage(e,0,0,e.width,e.height);let i=n.getImageData(0,0,e.width,e.height),r=i.data;for(let s=0;s<r.length;s++)r[s]=Yn(r[s]/255)*255;return n.putImageData(i,0,0),t}else if(e.data){let t=e.data.slice(0);for(let n=0;n<t.length;n++)t instanceof Uint8Array||t instanceof Uint8ClampedArray?t[n]=Math.floor(Yn(t[n]/255)*255):t[n]=Yn(t[n]);return{data:t,width:e.width,height:e.height}}else return console.warn("THREE.ImageUtils.sRGBToLinear(): Unsupported image type. No color space conversion applied."),e}},gh=0,Go=class{constructor(e=null){this.isSource=!0,Object.defineProperty(this,"id",{value:gh++}),this.uuid=Mn(),this.data=e,this.dataReady=!0,this.version=0}set needsUpdate(e){e===!0&&this.version++}toJSON(e){let t=e===void 0||typeof e=="string";if(!t&&e.images[this.uuid]!==void 0)return e.images[this.uuid];let n={uuid:this.uuid,url:""},i=this.data;if(i!==null){let r;if(Array.isArray(i)){r=[];for(let s=0,c=i.length;s<c;s++)i[s].isDataTexture?r.push(ho(i[s].image)):r.push(ho(i[s]))}else r=ho(i);n.url=r}return t||(e.images[this.uuid]=n),n}};function ho(o){return typeof HTMLImageElement<"u"&&o instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&o instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&o instanceof ImageBitmap?Vo.getDataURL(o):o.data?{data:Array.from(o.data),width:o.width,height:o.height,type:o.data.constructor.name}:(console.warn("THREE.Texture: Unable to serialize Texture."),{})}var yh=0,cn=class o extends er{constructor(e=o.DEFAULT_IMAGE,t=o.DEFAULT_MAPPING,n=Lt,i=Lt,r=an,s=Un,c=Fl,l=Zu,a=o.DEFAULT_ANISOTROPY,u=Ul){super(),this.isTexture=!0,Object.defineProperty(this,"id",{value:yh++}),this.uuid=Mn(),this.name="",this.source=new Go(e),this.mipmaps=[],this.mapping=t,this.channel=0,this.wrapS=n,this.wrapT=i,this.magFilter=r,this.minFilter=s,this.anisotropy=a,this.format=c,this.internalFormat=null,this.type=l,this.offset=new ze(0,0),this.repeat=new ze(1,1),this.center=new ze(0,0),this.rotation=0,this.matrixAutoUpdate=!0,this.matrix=new qe,this.generateMipmaps=!0,this.premultiplyAlpha=!1,this.flipY=!0,this.unpackAlignment=4,this.colorSpace=u,this.userData={},this.version=0,this.onUpdate=null,this.isRenderTargetTexture=!1,this.pmremVersion=0}get image(){return this.source.data}set image(e=null){this.source.data=e}updateMatrix(){this.matrix.setUvTransform(this.offset.x,this.offset.y,this.repeat.x,this.repeat.y,this.rotation,this.center.x,this.center.y)}clone(){return new this.constructor().copy(this)}copy(e){return this.name=e.name,this.source=e.source,this.mipmaps=e.mipmaps.slice(0),this.mapping=e.mapping,this.channel=e.channel,this.wrapS=e.wrapS,this.wrapT=e.wrapT,this.magFilter=e.magFilter,this.minFilter=e.minFilter,this.anisotropy=e.anisotropy,this.format=e.format,this.internalFormat=e.internalFormat,this.type=e.type,this.offset.copy(e.offset),this.repeat.copy(e.repeat),this.center.copy(e.center),this.rotation=e.rotation,this.matrixAutoUpdate=e.matrixAutoUpdate,this.matrix.copy(e.matrix),this.generateMipmaps=e.generateMipmaps,this.premultiplyAlpha=e.premultiplyAlpha,this.flipY=e.flipY,this.unpackAlignment=e.unpackAlignment,this.colorSpace=e.colorSpace,this.userData=JSON.parse(JSON.stringify(e.userData)),this.needsUpdate=!0,this}toJSON(e){let t=e===void 0||typeof e=="string";if(!t&&e.textures[this.uuid]!==void 0)return e.textures[this.uuid];let n={metadata:{version:4.6,type:"Texture",generator:"Texture.toJSON"},uuid:this.uuid,name:this.name,image:this.source.toJSON(e).uuid,mapping:this.mapping,channel:this.channel,repeat:[this.repeat.x,this.repeat.y],offset:[this.offset.x,this.offset.y],center:[this.center.x,this.center.y],rotation:this.rotation,wrap:[this.wrapS,this.wrapT],format:this.format,internalFormat:this.internalFormat,type:this.type,colorSpace:this.colorSpace,minFilter:this.minFilter,magFilter:this.magFilter,anisotropy:this.anisotropy,flipY:this.flipY,generateMipmaps:this.generateMipmaps,premultiplyAlpha:this.premultiplyAlpha,unpackAlignment:this.unpackAlignment};return Object.keys(this.userData).length>0&&(n.userData=this.userData),t||(e.textures[this.uuid]=n),n}dispose(){this.dispatchEvent({type:"dispose"})}transformUv(e){if(this.mapping!==Pl)return e;if(e.applyMatrix3(this.matrix),e.x<0||e.x>1)switch(this.wrapS){case bt:e.x=e.x-Math.floor(e.x);break;case Lt:e.x=e.x<0?0:1;break;case Ei:Math.abs(Math.floor(e.x)%2)===1?e.x=Math.ceil(e.x)-e.x:e.x=e.x-Math.floor(e.x);break}if(e.y<0||e.y>1)switch(this.wrapT){case bt:e.y=e.y-Math.floor(e.y);break;case Lt:e.y=e.y<0?0:1;break;case Ei:Math.abs(Math.floor(e.y)%2)===1?e.y=Math.ceil(e.y)-e.y:e.y=e.y-Math.floor(e.y);break}return this.flipY&&(e.y=1-e.y),e}set needsUpdate(e){e===!0&&(this.version++,this.source.needsUpdate=!0)}set needsPMREMUpdate(e){e===!0&&this.pmremVersion++}};cn.DEFAULT_IMAGE=null;cn.DEFAULT_MAPPING=Pl;cn.DEFAULT_ANISOTROPY=1;var It=class o{constructor(e=0,t=0,n=0,i=1){o.prototype.isVector4=!0,this.x=e,this.y=t,this.z=n,this.w=i}get width(){return this.z}set width(e){this.z=e}get height(){return this.w}set height(e){this.w=e}set(e,t,n,i){return this.x=e,this.y=t,this.z=n,this.w=i,this}setScalar(e){return this.x=e,this.y=e,this.z=e,this.w=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setZ(e){return this.z=e,this}setW(e){return this.w=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;case 2:this.z=t;break;case 3:this.w=t;break;default:throw new Error("index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;case 2:return this.z;case 3:return this.w;default:throw new Error("index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y,this.z,this.w)}copy(e){return this.x=e.x,this.y=e.y,this.z=e.z,this.w=e.w!==void 0?e.w:1,this}add(e){return this.x+=e.x,this.y+=e.y,this.z+=e.z,this.w+=e.w,this}addScalar(e){return this.x+=e,this.y+=e,this.z+=e,this.w+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this.z=e.z+t.z,this.w=e.w+t.w,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this.z+=e.z*t,this.w+=e.w*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this.z-=e.z,this.w-=e.w,this}subScalar(e){return this.x-=e,this.y-=e,this.z-=e,this.w-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this.z=e.z-t.z,this.w=e.w-t.w,this}multiply(e){return this.x*=e.x,this.y*=e.y,this.z*=e.z,this.w*=e.w,this}multiplyScalar(e){return this.x*=e,this.y*=e,this.z*=e,this.w*=e,this}applyMatrix4(e){let t=this.x,n=this.y,i=this.z,r=this.w,s=e.elements;return this.x=s[0]*t+s[4]*n+s[8]*i+s[12]*r,this.y=s[1]*t+s[5]*n+s[9]*i+s[13]*r,this.z=s[2]*t+s[6]*n+s[10]*i+s[14]*r,this.w=s[3]*t+s[7]*n+s[11]*i+s[15]*r,this}divide(e){return this.x/=e.x,this.y/=e.y,this.z/=e.z,this.w/=e.w,this}divideScalar(e){return this.multiplyScalar(1/e)}setAxisAngleFromQuaternion(e){this.w=2*Math.acos(e.w);let t=Math.sqrt(1-e.w*e.w);return t<1e-4?(this.x=1,this.y=0,this.z=0):(this.x=e.x/t,this.y=e.y/t,this.z=e.z/t),this}setAxisAngleFromRotationMatrix(e){let t,n,i,r,l=e.elements,a=l[0],u=l[4],h=l[8],f=l[1],d=l[5],p=l[9],g=l[2],m=l[6],y=l[10];if(Math.abs(u-f)<.01&&Math.abs(h-g)<.01&&Math.abs(p-m)<.01){if(Math.abs(u+f)<.1&&Math.abs(h+g)<.1&&Math.abs(p+m)<.1&&Math.abs(a+d+y-3)<.1)return this.set(1,0,0,0),this;t=Math.PI;let x=(a+1)/2,v=(d+1)/2,T=(y+1)/2,I=(u+f)/4,S=(h+g)/4,w=(p+m)/4;return x>v&&x>T?x<.01?(n=0,i=.707106781,r=.707106781):(n=Math.sqrt(x),i=I/n,r=S/n):v>T?v<.01?(n=.707106781,i=0,r=.707106781):(i=Math.sqrt(v),n=I/i,r=w/i):T<.01?(n=.707106781,i=.707106781,r=0):(r=Math.sqrt(T),n=S/r,i=w/r),this.set(n,i,r,t),this}let _=Math.sqrt((m-p)*(m-p)+(h-g)*(h-g)+(f-u)*(f-u));return Math.abs(_)<.001&&(_=1),this.x=(m-p)/_,this.y=(h-g)/_,this.z=(f-u)/_,this.w=Math.acos((a+d+y-1)/2),this}setFromMatrixPosition(e){let t=e.elements;return this.x=t[12],this.y=t[13],this.z=t[14],this.w=t[15],this}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this.z=Math.min(this.z,e.z),this.w=Math.min(this.w,e.w),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this.z=Math.max(this.z,e.z),this.w=Math.max(this.w,e.w),this}clamp(e,t){return this.x=Math.max(e.x,Math.min(t.x,this.x)),this.y=Math.max(e.y,Math.min(t.y,this.y)),this.z=Math.max(e.z,Math.min(t.z,this.z)),this.w=Math.max(e.w,Math.min(t.w,this.w)),this}clampScalar(e,t){return this.x=Math.max(e,Math.min(t,this.x)),this.y=Math.max(e,Math.min(t,this.y)),this.z=Math.max(e,Math.min(t,this.z)),this.w=Math.max(e,Math.min(t,this.w)),this}clampLength(e,t){let n=this.length();return this.divideScalar(n||1).multiplyScalar(Math.max(e,Math.min(t,n)))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this.w=Math.floor(this.w),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this.w=Math.ceil(this.w),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this.w=Math.round(this.w),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this.w=Math.trunc(this.w),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this.w=-this.w,this}dot(e){return this.x*e.x+this.y*e.y+this.z*e.z+this.w*e.w}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)+Math.abs(this.w)}normalize(){return this.divideScalar(this.length()||1)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this.z+=(e.z-this.z)*t,this.w+=(e.w-this.w)*t,this}lerpVectors(e,t,n){return this.x=e.x+(t.x-e.x)*n,this.y=e.y+(t.y-e.y)*n,this.z=e.z+(t.z-e.z)*n,this.w=e.w+(t.w-e.w)*n,this}equals(e){return e.x===this.x&&e.y===this.y&&e.z===this.z&&e.w===this.w}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this.z=e[t+2],this.w=e[t+3],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e[t+2]=this.z,e[t+3]=this.w,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this.z=e.getZ(t),this.w=e.getW(t),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this.w=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z,yield this.w}};var Mt=class{constructor(e=0,t=0,n=0,i=1){this.isQuaternion=!0,this._x=e,this._y=t,this._z=n,this._w=i}static slerpFlat(e,t,n,i,r,s,c){let l=n[i+0],a=n[i+1],u=n[i+2],h=n[i+3],f=r[s+0],d=r[s+1],p=r[s+2],g=r[s+3];if(c===0){e[t+0]=l,e[t+1]=a,e[t+2]=u,e[t+3]=h;return}if(c===1){e[t+0]=f,e[t+1]=d,e[t+2]=p,e[t+3]=g;return}if(h!==g||l!==f||a!==d||u!==p){let m=1-c,y=l*f+a*d+u*p+h*g,_=y>=0?1:-1,x=1-y*y;if(x>Number.EPSILON){let T=Math.sqrt(x),I=Math.atan2(T,y*_);m=Math.sin(m*I)/T,c=Math.sin(c*I)/T}let v=c*_;if(l=l*m+f*v,a=a*m+d*v,u=u*m+p*v,h=h*m+g*v,m===1-c){let T=1/Math.sqrt(l*l+a*a+u*u+h*h);l*=T,a*=T,u*=T,h*=T}}e[t]=l,e[t+1]=a,e[t+2]=u,e[t+3]=h}static multiplyQuaternionsFlat(e,t,n,i,r,s){let c=n[i],l=n[i+1],a=n[i+2],u=n[i+3],h=r[s],f=r[s+1],d=r[s+2],p=r[s+3];return e[t]=c*p+u*h+l*d-a*f,e[t+1]=l*p+u*f+a*h-c*d,e[t+2]=a*p+u*d+c*f-l*h,e[t+3]=u*p-c*h-l*f-a*d,e}get x(){return this._x}set x(e){this._x=e,this._onChangeCallback()}get y(){return this._y}set y(e){this._y=e,this._onChangeCallback()}get z(){return this._z}set z(e){this._z=e,this._onChangeCallback()}get w(){return this._w}set w(e){this._w=e,this._onChangeCallback()}set(e,t,n,i){return this._x=e,this._y=t,this._z=n,this._w=i,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._w)}copy(e){return this._x=e.x,this._y=e.y,this._z=e.z,this._w=e.w,this._onChangeCallback(),this}setFromEuler(e,t=!0){let n=e._x,i=e._y,r=e._z,s=e._order,c=Math.cos,l=Math.sin,a=c(n/2),u=c(i/2),h=c(r/2),f=l(n/2),d=l(i/2),p=l(r/2);switch(s){case"XYZ":this._x=f*u*h+a*d*p,this._y=a*d*h-f*u*p,this._z=a*u*p+f*d*h,this._w=a*u*h-f*d*p;break;case"YXZ":this._x=f*u*h+a*d*p,this._y=a*d*h-f*u*p,this._z=a*u*p-f*d*h,this._w=a*u*h+f*d*p;break;case"ZXY":this._x=f*u*h-a*d*p,this._y=a*d*h+f*u*p,this._z=a*u*p+f*d*h,this._w=a*u*h-f*d*p;break;case"ZYX":this._x=f*u*h-a*d*p,this._y=a*d*h+f*u*p,this._z=a*u*p-f*d*h,this._w=a*u*h+f*d*p;break;case"YZX":this._x=f*u*h+a*d*p,this._y=a*d*h+f*u*p,this._z=a*u*p-f*d*h,this._w=a*u*h-f*d*p;break;case"XZY":this._x=f*u*h-a*d*p,this._y=a*d*h-f*u*p,this._z=a*u*p+f*d*h,this._w=a*u*h+f*d*p;break;default:console.warn("THREE.Quaternion: .setFromEuler() encountered an unknown order: "+s)}return t===!0&&this._onChangeCallback(),this}setFromAxisAngle(e,t){let n=t/2,i=Math.sin(n);return this._x=e.x*i,this._y=e.y*i,this._z=e.z*i,this._w=Math.cos(n),this._onChangeCallback(),this}setFromRotationMatrix(e){let t=e.elements,n=t[0],i=t[4],r=t[8],s=t[1],c=t[5],l=t[9],a=t[2],u=t[6],h=t[10],f=n+c+h;if(f>0){let d=.5/Math.sqrt(f+1);this._w=.25/d,this._x=(u-l)*d,this._y=(r-a)*d,this._z=(s-i)*d}else if(n>c&&n>h){let d=2*Math.sqrt(1+n-c-h);this._w=(u-l)/d,this._x=.25*d,this._y=(i+s)/d,this._z=(r+a)/d}else if(c>h){let d=2*Math.sqrt(1+c-n-h);this._w=(r-a)/d,this._x=(i+s)/d,this._y=.25*d,this._z=(l+u)/d}else{let d=2*Math.sqrt(1+h-n-c);this._w=(s-i)/d,this._x=(r+a)/d,this._y=(l+u)/d,this._z=.25*d}return this._onChangeCallback(),this}setFromUnitVectors(e,t){let n=e.dot(t)+1;return n<Number.EPSILON?(n=0,Math.abs(e.x)>Math.abs(e.z)?(this._x=-e.y,this._y=e.x,this._z=0,this._w=n):(this._x=0,this._y=-e.z,this._z=e.y,this._w=n)):(this._x=e.y*t.z-e.z*t.y,this._y=e.z*t.x-e.x*t.z,this._z=e.x*t.y-e.y*t.x,this._w=n),this.normalize()}angleTo(e){return 2*Math.acos(Math.abs(Bt(this.dot(e),-1,1)))}rotateTowards(e,t){let n=this.angleTo(e);if(n===0)return this;let i=Math.min(1,t/n);return this.slerp(e,i),this}identity(){return this.set(0,0,0,1)}invert(){return this.conjugate()}conjugate(){return this._x*=-1,this._y*=-1,this._z*=-1,this._onChangeCallback(),this}dot(e){return this._x*e._x+this._y*e._y+this._z*e._z+this._w*e._w}lengthSq(){return this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w}length(){return Math.sqrt(this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w)}normalize(){let e=this.length();return e===0?(this._x=0,this._y=0,this._z=0,this._w=1):(e=1/e,this._x=this._x*e,this._y=this._y*e,this._z=this._z*e,this._w=this._w*e),this._onChangeCallback(),this}multiply(e){return this.multiplyQuaternions(this,e)}premultiply(e){return this.multiplyQuaternions(e,this)}multiplyQuaternions(e,t){let n=e._x,i=e._y,r=e._z,s=e._w,c=t._x,l=t._y,a=t._z,u=t._w;return this._x=n*u+s*c+i*a-r*l,this._y=i*u+s*l+r*c-n*a,this._z=r*u+s*a+n*l-i*c,this._w=s*u-n*c-i*l-r*a,this._onChangeCallback(),this}slerp(e,t){if(t===0)return this;if(t===1)return this.copy(e);let n=this._x,i=this._y,r=this._z,s=this._w,c=s*e._w+n*e._x+i*e._y+r*e._z;if(c<0?(this._w=-e._w,this._x=-e._x,this._y=-e._y,this._z=-e._z,c=-c):this.copy(e),c>=1)return this._w=s,this._x=n,this._y=i,this._z=r,this;let l=1-c*c;if(l<=Number.EPSILON){let d=1-t;return this._w=d*s+t*this._w,this._x=d*n+t*this._x,this._y=d*i+t*this._y,this._z=d*r+t*this._z,this.normalize(),this}let a=Math.sqrt(l),u=Math.atan2(a,c),h=Math.sin((1-t)*u)/a,f=Math.sin(t*u)/a;return this._w=s*h+this._w*f,this._x=n*h+this._x*f,this._y=i*h+this._y*f,this._z=r*h+this._z*f,this._onChangeCallback(),this}slerpQuaternions(e,t,n){return this.copy(e).slerp(t,n)}random(){let e=2*Math.PI*Math.random(),t=2*Math.PI*Math.random(),n=Math.random(),i=Math.sqrt(1-n),r=Math.sqrt(n);return this.set(i*Math.sin(e),i*Math.cos(e),r*Math.sin(t),r*Math.cos(t))}equals(e){return e._x===this._x&&e._y===this._y&&e._z===this._z&&e._w===this._w}fromArray(e,t=0){return this._x=e[t],this._y=e[t+1],this._z=e[t+2],this._w=e[t+3],this._onChangeCallback(),this}toArray(e=[],t=0){return e[t]=this._x,e[t+1]=this._y,e[t+2]=this._z,e[t+3]=this._w,e}fromBufferAttribute(e,t){return this._x=e.getX(t),this._y=e.getY(t),this._z=e.getZ(t),this._w=e.getW(t),this._onChangeCallback(),this}toJSON(){return this.toArray()}_onChange(e){return this._onChangeCallback=e,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._w}},H=class o{constructor(e=0,t=0,n=0){o.prototype.isVector3=!0,this.x=e,this.y=t,this.z=n}set(e,t,n){return n===void 0&&(n=this.z),this.x=e,this.y=t,this.z=n,this}setScalar(e){return this.x=e,this.y=e,this.z=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setZ(e){return this.z=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;case 2:this.z=t;break;default:throw new Error("index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;case 2:return this.z;default:throw new Error("index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y,this.z)}copy(e){return this.x=e.x,this.y=e.y,this.z=e.z,this}add(e){return this.x+=e.x,this.y+=e.y,this.z+=e.z,this}addScalar(e){return this.x+=e,this.y+=e,this.z+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this.z=e.z+t.z,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this.z+=e.z*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this.z-=e.z,this}subScalar(e){return this.x-=e,this.y-=e,this.z-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this.z=e.z-t.z,this}multiply(e){return this.x*=e.x,this.y*=e.y,this.z*=e.z,this}multiplyScalar(e){return this.x*=e,this.y*=e,this.z*=e,this}multiplyVectors(e,t){return this.x=e.x*t.x,this.y=e.y*t.y,this.z=e.z*t.z,this}applyEuler(e){return this.applyQuaternion(Yc.setFromEuler(e))}applyAxisAngle(e,t){return this.applyQuaternion(Yc.setFromAxisAngle(e,t))}applyMatrix3(e){let t=this.x,n=this.y,i=this.z,r=e.elements;return this.x=r[0]*t+r[3]*n+r[6]*i,this.y=r[1]*t+r[4]*n+r[7]*i,this.z=r[2]*t+r[5]*n+r[8]*i,this}applyNormalMatrix(e){return this.applyMatrix3(e).normalize()}applyMatrix4(e){let t=this.x,n=this.y,i=this.z,r=e.elements,s=1/(r[3]*t+r[7]*n+r[11]*i+r[15]);return this.x=(r[0]*t+r[4]*n+r[8]*i+r[12])*s,this.y=(r[1]*t+r[5]*n+r[9]*i+r[13])*s,this.z=(r[2]*t+r[6]*n+r[10]*i+r[14])*s,this}applyQuaternion(e){let t=this.x,n=this.y,i=this.z,r=e.x,s=e.y,c=e.z,l=e.w,a=2*(s*i-c*n),u=2*(c*t-r*i),h=2*(r*n-s*t);return this.x=t+l*a+s*h-c*u,this.y=n+l*u+c*a-r*h,this.z=i+l*h+r*u-s*a,this}project(e){return this.applyMatrix4(e.matrixWorldInverse).applyMatrix4(e.projectionMatrix)}unproject(e){return this.applyMatrix4(e.projectionMatrixInverse).applyMatrix4(e.matrixWorld)}transformDirection(e){let t=this.x,n=this.y,i=this.z,r=e.elements;return this.x=r[0]*t+r[4]*n+r[8]*i,this.y=r[1]*t+r[5]*n+r[9]*i,this.z=r[2]*t+r[6]*n+r[10]*i,this.normalize()}divide(e){return this.x/=e.x,this.y/=e.y,this.z/=e.z,this}divideScalar(e){return this.multiplyScalar(1/e)}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this.z=Math.min(this.z,e.z),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this.z=Math.max(this.z,e.z),this}clamp(e,t){return this.x=Math.max(e.x,Math.min(t.x,this.x)),this.y=Math.max(e.y,Math.min(t.y,this.y)),this.z=Math.max(e.z,Math.min(t.z,this.z)),this}clampScalar(e,t){return this.x=Math.max(e,Math.min(t,this.x)),this.y=Math.max(e,Math.min(t,this.y)),this.z=Math.max(e,Math.min(t,this.z)),this}clampLength(e,t){let n=this.length();return this.divideScalar(n||1).multiplyScalar(Math.max(e,Math.min(t,n)))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this}dot(e){return this.x*e.x+this.y*e.y+this.z*e.z}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)}normalize(){return this.divideScalar(this.length()||1)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this.z+=(e.z-this.z)*t,this}lerpVectors(e,t,n){return this.x=e.x+(t.x-e.x)*n,this.y=e.y+(t.y-e.y)*n,this.z=e.z+(t.z-e.z)*n,this}cross(e){return this.crossVectors(this,e)}crossVectors(e,t){let n=e.x,i=e.y,r=e.z,s=t.x,c=t.y,l=t.z;return this.x=i*l-r*c,this.y=r*s-n*l,this.z=n*c-i*s,this}projectOnVector(e){let t=e.lengthSq();if(t===0)return this.set(0,0,0);let n=e.dot(this)/t;return this.copy(e).multiplyScalar(n)}projectOnPlane(e){return fo.copy(this).projectOnVector(e),this.sub(fo)}reflect(e){return this.sub(fo.copy(e).multiplyScalar(2*this.dot(e)))}angleTo(e){let t=Math.sqrt(this.lengthSq()*e.lengthSq());if(t===0)return Math.PI/2;let n=this.dot(e)/t;return Math.acos(Bt(n,-1,1))}distanceTo(e){return Math.sqrt(this.distanceToSquared(e))}distanceToSquared(e){let t=this.x-e.x,n=this.y-e.y,i=this.z-e.z;return t*t+n*n+i*i}manhattanDistanceTo(e){return Math.abs(this.x-e.x)+Math.abs(this.y-e.y)+Math.abs(this.z-e.z)}setFromSpherical(e){return this.setFromSphericalCoords(e.radius,e.phi,e.theta)}setFromSphericalCoords(e,t,n){let i=Math.sin(t)*e;return this.x=i*Math.sin(n),this.y=Math.cos(t)*e,this.z=i*Math.cos(n),this}setFromCylindrical(e){return this.setFromCylindricalCoords(e.radius,e.theta,e.y)}setFromCylindricalCoords(e,t,n){return this.x=e*Math.sin(t),this.y=n,this.z=e*Math.cos(t),this}setFromMatrixPosition(e){let t=e.elements;return this.x=t[12],this.y=t[13],this.z=t[14],this}setFromMatrixScale(e){let t=this.setFromMatrixColumn(e,0).length(),n=this.setFromMatrixColumn(e,1).length(),i=this.setFromMatrixColumn(e,2).length();return this.x=t,this.y=n,this.z=i,this}setFromMatrixColumn(e,t){return this.fromArray(e.elements,t*4)}setFromMatrix3Column(e,t){return this.fromArray(e.elements,t*3)}setFromEuler(e){return this.x=e._x,this.y=e._y,this.z=e._z,this}setFromColor(e){return this.x=e.r,this.y=e.g,this.z=e.b,this}equals(e){return e.x===this.x&&e.y===this.y&&e.z===this.z}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this.z=e[t+2],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e[t+2]=this.z,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this.z=e.getZ(t),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this}randomDirection(){let e=Math.random()*Math.PI*2,t=Math.random()*2-1,n=Math.sqrt(1-t*t);return this.x=n*Math.cos(e),this.y=t,this.z=n*Math.sin(e),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z}},fo=new H,Yc=new Mt,pn=class{constructor(e=new H(1/0,1/0,1/0),t=new H(-1/0,-1/0,-1/0)){this.isBox3=!0,this.min=e,this.max=t}set(e,t){return this.min.copy(e),this.max.copy(t),this}setFromArray(e){this.makeEmpty();for(let t=0,n=e.length;t<n;t+=3)this.expandByPoint(An.fromArray(e,t));return this}setFromBufferAttribute(e){this.makeEmpty();for(let t=0,n=e.count;t<n;t++)this.expandByPoint(An.fromBufferAttribute(e,t));return this}setFromPoints(e){this.makeEmpty();for(let t=0,n=e.length;t<n;t++)this.expandByPoint(e[t]);return this}setFromCenterAndSize(e,t){let n=An.copy(t).multiplyScalar(.5);return this.min.copy(e).sub(n),this.max.copy(e).add(n),this}setFromObject(e,t=!1){return this.makeEmpty(),this.expandByObject(e,t)}clone(){return new this.constructor().copy(this)}copy(e){return this.min.copy(e.min),this.max.copy(e.max),this}makeEmpty(){return this.min.x=this.min.y=this.min.z=1/0,this.max.x=this.max.y=this.max.z=-1/0,this}isEmpty(){return this.max.x<this.min.x||this.max.y<this.min.y||this.max.z<this.min.z}getCenter(e){return this.isEmpty()?e.set(0,0,0):e.addVectors(this.min,this.max).multiplyScalar(.5)}getSize(e){return this.isEmpty()?e.set(0,0,0):e.subVectors(this.max,this.min)}expandByPoint(e){return this.min.min(e),this.max.max(e),this}expandByVector(e){return this.min.sub(e),this.max.add(e),this}expandByScalar(e){return this.min.addScalar(-e),this.max.addScalar(e),this}expandByObject(e,t=!1){e.updateWorldMatrix(!1,!1);let n=e.geometry;if(n!==void 0){let r=n.getAttribute("position");if(t===!0&&r!==void 0&&e.isInstancedMesh!==!0)for(let s=0,c=r.count;s<c;s++)e.isMesh===!0?e.getVertexPosition(s,An):An.fromBufferAttribute(r,s),An.applyMatrix4(e.matrixWorld),this.expandByPoint(An);else e.boundingBox!==void 0?(e.boundingBox===null&&e.computeBoundingBox(),Gr.copy(e.boundingBox)):(n.boundingBox===null&&n.computeBoundingBox(),Gr.copy(n.boundingBox)),Gr.applyMatrix4(e.matrixWorld),this.union(Gr)}let i=e.children;for(let r=0,s=i.length;r<s;r++)this.expandByObject(i[r],t);return this}containsPoint(e){return e.x>=this.min.x&&e.x<=this.max.x&&e.y>=this.min.y&&e.y<=this.max.y&&e.z>=this.min.z&&e.z<=this.max.z}containsBox(e){return this.min.x<=e.min.x&&e.max.x<=this.max.x&&this.min.y<=e.min.y&&e.max.y<=this.max.y&&this.min.z<=e.min.z&&e.max.z<=this.max.z}getParameter(e,t){return t.set((e.x-this.min.x)/(this.max.x-this.min.x),(e.y-this.min.y)/(this.max.y-this.min.y),(e.z-this.min.z)/(this.max.z-this.min.z))}intersectsBox(e){return e.max.x>=this.min.x&&e.min.x<=this.max.x&&e.max.y>=this.min.y&&e.min.y<=this.max.y&&e.max.z>=this.min.z&&e.min.z<=this.max.z}intersectsSphere(e){return this.clampPoint(e.center,An),An.distanceToSquared(e.center)<=e.radius*e.radius}intersectsPlane(e){let t,n;return e.normal.x>0?(t=e.normal.x*this.min.x,n=e.normal.x*this.max.x):(t=e.normal.x*this.max.x,n=e.normal.x*this.min.x),e.normal.y>0?(t+=e.normal.y*this.min.y,n+=e.normal.y*this.max.y):(t+=e.normal.y*this.max.y,n+=e.normal.y*this.min.y),e.normal.z>0?(t+=e.normal.z*this.min.z,n+=e.normal.z*this.max.z):(t+=e.normal.z*this.max.z,n+=e.normal.z*this.min.z),t<=-e.constant&&n>=-e.constant}intersectsTriangle(e){if(this.isEmpty())return!1;this.getCenter(hr),Hr.subVectors(this.max,hr),Ui.subVectors(e.a,hr),Bi.subVectors(e.b,hr),zi.subVectors(e.c,hr),$n.subVectors(Bi,Ui),Qn.subVectors(zi,Bi),vi.subVectors(Ui,zi);let t=[0,-$n.z,$n.y,0,-Qn.z,Qn.y,0,-vi.z,vi.y,$n.z,0,-$n.x,Qn.z,0,-Qn.x,vi.z,0,-vi.x,-$n.y,$n.x,0,-Qn.y,Qn.x,0,-vi.y,vi.x,0];return!po(t,Ui,Bi,zi,Hr)||(t=[1,0,0,0,1,0,0,0,1],!po(t,Ui,Bi,zi,Hr))?!1:(Wr.crossVectors($n,Qn),t=[Wr.x,Wr.y,Wr.z],po(t,Ui,Bi,zi,Hr))}clampPoint(e,t){return t.copy(e).clamp(this.min,this.max)}distanceToPoint(e){return this.clampPoint(e,An).distanceTo(e)}getBoundingSphere(e){return this.isEmpty()?e.makeEmpty():(this.getCenter(e.center),e.radius=this.getSize(An).length()*.5),e}intersect(e){return this.min.max(e.min),this.max.min(e.max),this.isEmpty()&&this.makeEmpty(),this}union(e){return this.min.min(e.min),this.max.max(e.max),this}applyMatrix4(e){return this.isEmpty()?this:(Vn[0].set(this.min.x,this.min.y,this.min.z).applyMatrix4(e),Vn[1].set(this.min.x,this.min.y,this.max.z).applyMatrix4(e),Vn[2].set(this.min.x,this.max.y,this.min.z).applyMatrix4(e),Vn[3].set(this.min.x,this.max.y,this.max.z).applyMatrix4(e),Vn[4].set(this.max.x,this.min.y,this.min.z).applyMatrix4(e),Vn[5].set(this.max.x,this.min.y,this.max.z).applyMatrix4(e),Vn[6].set(this.max.x,this.max.y,this.min.z).applyMatrix4(e),Vn[7].set(this.max.x,this.max.y,this.max.z).applyMatrix4(e),this.setFromPoints(Vn),this)}translate(e){return this.min.add(e),this.max.add(e),this}equals(e){return e.min.equals(this.min)&&e.max.equals(this.max)}},Vn=[new H,new H,new H,new H,new H,new H,new H,new H],An=new H,Gr=new pn,Ui=new H,Bi=new H,zi=new H,$n=new H,Qn=new H,vi=new H,hr=new H,Hr=new H,Wr=new H,xi=new H;function po(o,e,t,n,i){for(let r=0,s=o.length-3;r<=s;r+=3){xi.fromArray(o,r);let c=i.x*Math.abs(xi.x)+i.y*Math.abs(xi.y)+i.z*Math.abs(xi.z),l=e.dot(xi),a=t.dot(xi),u=n.dot(xi);if(Math.max(-Math.max(l,a,u),Math.min(l,a,u))>c)return!1}return!0}var vh=new pn,fr=new H,mo=new H,ln=class{constructor(e=new H,t=-1){this.isSphere=!0,this.center=e,this.radius=t}set(e,t){return this.center.copy(e),this.radius=t,this}setFromPoints(e,t){let n=this.center;t!==void 0?n.copy(t):vh.setFromPoints(e).getCenter(n);let i=0;for(let r=0,s=e.length;r<s;r++)i=Math.max(i,n.distanceToSquared(e[r]));return this.radius=Math.sqrt(i),this}copy(e){return this.center.copy(e.center),this.radius=e.radius,this}isEmpty(){return this.radius<0}makeEmpty(){return this.center.set(0,0,0),this.radius=-1,this}containsPoint(e){return e.distanceToSquared(this.center)<=this.radius*this.radius}distanceToPoint(e){return e.distanceTo(this.center)-this.radius}intersectsSphere(e){let t=this.radius+e.radius;return e.center.distanceToSquared(this.center)<=t*t}intersectsBox(e){return e.intersectsSphere(this)}intersectsPlane(e){return Math.abs(e.distanceToPoint(this.center))<=this.radius}clampPoint(e,t){let n=this.center.distanceToSquared(e);return t.copy(e),n>this.radius*this.radius&&(t.sub(this.center).normalize(),t.multiplyScalar(this.radius).add(this.center)),t}getBoundingBox(e){return this.isEmpty()?(e.makeEmpty(),e):(e.set(this.center,this.center),e.expandByScalar(this.radius),e)}applyMatrix4(e){return this.center.applyMatrix4(e),this.radius=this.radius*e.getMaxScaleOnAxis(),this}translate(e){return this.center.add(e),this}expandByPoint(e){if(this.isEmpty())return this.center.copy(e),this.radius=0,this;fr.subVectors(e,this.center);let t=fr.lengthSq();if(t>this.radius*this.radius){let n=Math.sqrt(t),i=(n-this.radius)*.5;this.center.addScaledVector(fr,i/n),this.radius+=i}return this}union(e){return e.isEmpty()?this:this.isEmpty()?(this.copy(e),this):(this.center.equals(e.center)===!0?this.radius=Math.max(this.radius,e.radius):(mo.subVectors(e.center,this.center).setLength(e.radius),this.expandByPoint(fr.copy(e.center).add(mo)),this.expandByPoint(fr.copy(e.center).sub(mo))),this)}equals(e){return e.center.equals(this.center)&&e.radius===this.radius}clone(){return new this.constructor().copy(this)}},Gn=new H,go=new H,Xr=new H,ei=new H,yo=new H,qr=new H,vo=new H,tr=class{constructor(e=new H,t=new H(0,0,-1)){this.origin=e,this.direction=t}set(e,t){return this.origin.copy(e),this.direction.copy(t),this}copy(e){return this.origin.copy(e.origin),this.direction.copy(e.direction),this}at(e,t){return t.copy(this.origin).addScaledVector(this.direction,e)}lookAt(e){return this.direction.copy(e).sub(this.origin).normalize(),this}recast(e){return this.origin.copy(this.at(e,Gn)),this}closestPointToPoint(e,t){t.subVectors(e,this.origin);let n=t.dot(this.direction);return n<0?t.copy(this.origin):t.copy(this.origin).addScaledVector(this.direction,n)}distanceToPoint(e){return Math.sqrt(this.distanceSqToPoint(e))}distanceSqToPoint(e){let t=Gn.subVectors(e,this.origin).dot(this.direction);return t<0?this.origin.distanceToSquared(e):(Gn.copy(this.origin).addScaledVector(this.direction,t),Gn.distanceToSquared(e))}distanceSqToSegment(e,t,n,i){go.copy(e).add(t).multiplyScalar(.5),Xr.copy(t).sub(e).normalize(),ei.copy(this.origin).sub(go);let r=e.distanceTo(t)*.5,s=-this.direction.dot(Xr),c=ei.dot(this.direction),l=-ei.dot(Xr),a=ei.lengthSq(),u=Math.abs(1-s*s),h,f,d,p;if(u>0)if(h=s*l-c,f=s*c-l,p=r*u,h>=0)if(f>=-p)if(f<=p){let g=1/u;h*=g,f*=g,d=h*(h+s*f+2*c)+f*(s*h+f+2*l)+a}else f=r,h=Math.max(0,-(s*f+c)),d=-h*h+f*(f+2*l)+a;else f=-r,h=Math.max(0,-(s*f+c)),d=-h*h+f*(f+2*l)+a;else f<=-p?(h=Math.max(0,-(-s*r+c)),f=h>0?-r:Math.min(Math.max(-r,-l),r),d=-h*h+f*(f+2*l)+a):f<=p?(h=0,f=Math.min(Math.max(-r,-l),r),d=f*(f+2*l)+a):(h=Math.max(0,-(s*r+c)),f=h>0?r:Math.min(Math.max(-r,-l),r),d=-h*h+f*(f+2*l)+a);else f=s>0?-r:r,h=Math.max(0,-(s*f+c)),d=-h*h+f*(f+2*l)+a;return n&&n.copy(this.origin).addScaledVector(this.direction,h),i&&i.copy(go).addScaledVector(Xr,f),d}intersectSphere(e,t){Gn.subVectors(e.center,this.origin);let n=Gn.dot(this.direction),i=Gn.dot(Gn)-n*n,r=e.radius*e.radius;if(i>r)return null;let s=Math.sqrt(r-i),c=n-s,l=n+s;return l<0?null:c<0?this.at(l,t):this.at(c,t)}intersectsSphere(e){return this.distanceSqToPoint(e.center)<=e.radius*e.radius}distanceToPlane(e){let t=e.normal.dot(this.direction);if(t===0)return e.distanceToPoint(this.origin)===0?0:null;let n=-(this.origin.dot(e.normal)+e.constant)/t;return n>=0?n:null}intersectPlane(e,t){let n=this.distanceToPlane(e);return n===null?null:this.at(n,t)}intersectsPlane(e){let t=e.distanceToPoint(this.origin);return t===0||e.normal.dot(this.direction)*t<0}intersectBox(e,t){let n,i,r,s,c,l,a=1/this.direction.x,u=1/this.direction.y,h=1/this.direction.z,f=this.origin;return a>=0?(n=(e.min.x-f.x)*a,i=(e.max.x-f.x)*a):(n=(e.max.x-f.x)*a,i=(e.min.x-f.x)*a),u>=0?(r=(e.min.y-f.y)*u,s=(e.max.y-f.y)*u):(r=(e.max.y-f.y)*u,s=(e.min.y-f.y)*u),n>s||r>i||((r>n||isNaN(n))&&(n=r),(s<i||isNaN(i))&&(i=s),h>=0?(c=(e.min.z-f.z)*h,l=(e.max.z-f.z)*h):(c=(e.max.z-f.z)*h,l=(e.min.z-f.z)*h),n>l||c>i)||((c>n||n!==n)&&(n=c),(l<i||i!==i)&&(i=l),i<0)?null:this.at(n>=0?n:i,t)}intersectsBox(e){return this.intersectBox(e,Gn)!==null}intersectTriangle(e,t,n,i,r){yo.subVectors(t,e),qr.subVectors(n,e),vo.crossVectors(yo,qr);let s=this.direction.dot(vo),c;if(s>0){if(i)return null;c=1}else if(s<0)c=-1,s=-s;else return null;ei.subVectors(this.origin,e);let l=c*this.direction.dot(qr.crossVectors(ei,qr));if(l<0)return null;let a=c*this.direction.dot(yo.cross(ei));if(a<0||l+a>s)return null;let u=-c*ei.dot(vo);return u<0?null:this.at(u/s,r)}applyMatrix4(e){return this.origin.applyMatrix4(e),this.direction.transformDirection(e),this}equals(e){return e.origin.equals(this.origin)&&e.direction.equals(this.direction)}clone(){return new this.constructor().copy(this)}},Ae=class o{constructor(e,t,n,i,r,s,c,l,a,u,h,f,d,p,g,m){o.prototype.isMatrix4=!0,this.elements=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],e!==void 0&&this.set(e,t,n,i,r,s,c,l,a,u,h,f,d,p,g,m)}set(e,t,n,i,r,s,c,l,a,u,h,f,d,p,g,m){let y=this.elements;return y[0]=e,y[4]=t,y[8]=n,y[12]=i,y[1]=r,y[5]=s,y[9]=c,y[13]=l,y[2]=a,y[6]=u,y[10]=h,y[14]=f,y[3]=d,y[7]=p,y[11]=g,y[15]=m,this}identity(){return this.set(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1),this}clone(){return new o().fromArray(this.elements)}copy(e){let t=this.elements,n=e.elements;return t[0]=n[0],t[1]=n[1],t[2]=n[2],t[3]=n[3],t[4]=n[4],t[5]=n[5],t[6]=n[6],t[7]=n[7],t[8]=n[8],t[9]=n[9],t[10]=n[10],t[11]=n[11],t[12]=n[12],t[13]=n[13],t[14]=n[14],t[15]=n[15],this}copyPosition(e){let t=this.elements,n=e.elements;return t[12]=n[12],t[13]=n[13],t[14]=n[14],this}setFromMatrix3(e){let t=e.elements;return this.set(t[0],t[3],t[6],0,t[1],t[4],t[7],0,t[2],t[5],t[8],0,0,0,0,1),this}extractBasis(e,t,n){return e.setFromMatrixColumn(this,0),t.setFromMatrixColumn(this,1),n.setFromMatrixColumn(this,2),this}makeBasis(e,t,n){return this.set(e.x,t.x,n.x,0,e.y,t.y,n.y,0,e.z,t.z,n.z,0,0,0,0,1),this}extractRotation(e){let t=this.elements,n=e.elements,i=1/Vi.setFromMatrixColumn(e,0).length(),r=1/Vi.setFromMatrixColumn(e,1).length(),s=1/Vi.setFromMatrixColumn(e,2).length();return t[0]=n[0]*i,t[1]=n[1]*i,t[2]=n[2]*i,t[3]=0,t[4]=n[4]*r,t[5]=n[5]*r,t[6]=n[6]*r,t[7]=0,t[8]=n[8]*s,t[9]=n[9]*s,t[10]=n[10]*s,t[11]=0,t[12]=0,t[13]=0,t[14]=0,t[15]=1,this}makeRotationFromEuler(e){let t=this.elements,n=e.x,i=e.y,r=e.z,s=Math.cos(n),c=Math.sin(n),l=Math.cos(i),a=Math.sin(i),u=Math.cos(r),h=Math.sin(r);if(e.order==="XYZ"){let f=s*u,d=s*h,p=c*u,g=c*h;t[0]=l*u,t[4]=-l*h,t[8]=a,t[1]=d+p*a,t[5]=f-g*a,t[9]=-c*l,t[2]=g-f*a,t[6]=p+d*a,t[10]=s*l}else if(e.order==="YXZ"){let f=l*u,d=l*h,p=a*u,g=a*h;t[0]=f+g*c,t[4]=p*c-d,t[8]=s*a,t[1]=s*h,t[5]=s*u,t[9]=-c,t[2]=d*c-p,t[6]=g+f*c,t[10]=s*l}else if(e.order==="ZXY"){let f=l*u,d=l*h,p=a*u,g=a*h;t[0]=f-g*c,t[4]=-s*h,t[8]=p+d*c,t[1]=d+p*c,t[5]=s*u,t[9]=g-f*c,t[2]=-s*a,t[6]=c,t[10]=s*l}else if(e.order==="ZYX"){let f=s*u,d=s*h,p=c*u,g=c*h;t[0]=l*u,t[4]=p*a-d,t[8]=f*a+g,t[1]=l*h,t[5]=g*a+f,t[9]=d*a-p,t[2]=-a,t[6]=c*l,t[10]=s*l}else if(e.order==="YZX"){let f=s*l,d=s*a,p=c*l,g=c*a;t[0]=l*u,t[4]=g-f*h,t[8]=p*h+d,t[1]=h,t[5]=s*u,t[9]=-c*u,t[2]=-a*u,t[6]=d*h+p,t[10]=f-g*h}else if(e.order==="XZY"){let f=s*l,d=s*a,p=c*l,g=c*a;t[0]=l*u,t[4]=-h,t[8]=a*u,t[1]=f*h+g,t[5]=s*u,t[9]=d*h-p,t[2]=p*h-d,t[6]=c*u,t[10]=g*h+f}return t[3]=0,t[7]=0,t[11]=0,t[12]=0,t[13]=0,t[14]=0,t[15]=1,this}makeRotationFromQuaternion(e){return this.compose(xh,e,_h)}lookAt(e,t,n){let i=this.elements;return sn.subVectors(e,t),sn.lengthSq()===0&&(sn.z=1),sn.normalize(),ti.crossVectors(n,sn),ti.lengthSq()===0&&(Math.abs(n.z)===1?sn.x+=1e-4:sn.z+=1e-4,sn.normalize(),ti.crossVectors(n,sn)),ti.normalize(),Yr.crossVectors(sn,ti),i[0]=ti.x,i[4]=Yr.x,i[8]=sn.x,i[1]=ti.y,i[5]=Yr.y,i[9]=sn.y,i[2]=ti.z,i[6]=Yr.z,i[10]=sn.z,this}multiply(e){return this.multiplyMatrices(this,e)}premultiply(e){return this.multiplyMatrices(e,this)}multiplyMatrices(e,t){let n=e.elements,i=t.elements,r=this.elements,s=n[0],c=n[4],l=n[8],a=n[12],u=n[1],h=n[5],f=n[9],d=n[13],p=n[2],g=n[6],m=n[10],y=n[14],_=n[3],x=n[7],v=n[11],T=n[15],I=i[0],S=i[4],w=i[8],E=i[12],D=i[1],N=i[5],O=i[9],B=i[13],k=i[2],Y=i[6],X=i[10],j=i[14],J=i[3],K=i[7],re=i[11],se=i[15];return r[0]=s*I+c*D+l*k+a*J,r[4]=s*S+c*N+l*Y+a*K,r[8]=s*w+c*O+l*X+a*re,r[12]=s*E+c*B+l*j+a*se,r[1]=u*I+h*D+f*k+d*J,r[5]=u*S+h*N+f*Y+d*K,r[9]=u*w+h*O+f*X+d*re,r[13]=u*E+h*B+f*j+d*se,r[2]=p*I+g*D+m*k+y*J,r[6]=p*S+g*N+m*Y+y*K,r[10]=p*w+g*O+m*X+y*re,r[14]=p*E+g*B+m*j+y*se,r[3]=_*I+x*D+v*k+T*J,r[7]=_*S+x*N+v*Y+T*K,r[11]=_*w+x*O+v*X+T*re,r[15]=_*E+x*B+v*j+T*se,this}multiplyScalar(e){let t=this.elements;return t[0]*=e,t[4]*=e,t[8]*=e,t[12]*=e,t[1]*=e,t[5]*=e,t[9]*=e,t[13]*=e,t[2]*=e,t[6]*=e,t[10]*=e,t[14]*=e,t[3]*=e,t[7]*=e,t[11]*=e,t[15]*=e,this}determinant(){let e=this.elements,t=e[0],n=e[4],i=e[8],r=e[12],s=e[1],c=e[5],l=e[9],a=e[13],u=e[2],h=e[6],f=e[10],d=e[14],p=e[3],g=e[7],m=e[11],y=e[15];return p*(+r*l*h-i*a*h-r*c*f+n*a*f+i*c*d-n*l*d)+g*(+t*l*d-t*a*f+r*s*f-i*s*d+i*a*u-r*l*u)+m*(+t*a*h-t*c*d-r*s*h+n*s*d+r*c*u-n*a*u)+y*(-i*c*u-t*l*h+t*c*f+i*s*h-n*s*f+n*l*u)}transpose(){let e=this.elements,t;return t=e[1],e[1]=e[4],e[4]=t,t=e[2],e[2]=e[8],e[8]=t,t=e[6],e[6]=e[9],e[9]=t,t=e[3],e[3]=e[12],e[12]=t,t=e[7],e[7]=e[13],e[13]=t,t=e[11],e[11]=e[14],e[14]=t,this}setPosition(e,t,n){let i=this.elements;return e.isVector3?(i[12]=e.x,i[13]=e.y,i[14]=e.z):(i[12]=e,i[13]=t,i[14]=n),this}invert(){let e=this.elements,t=e[0],n=e[1],i=e[2],r=e[3],s=e[4],c=e[5],l=e[6],a=e[7],u=e[8],h=e[9],f=e[10],d=e[11],p=e[12],g=e[13],m=e[14],y=e[15],_=h*m*a-g*f*a+g*l*d-c*m*d-h*l*y+c*f*y,x=p*f*a-u*m*a-p*l*d+s*m*d+u*l*y-s*f*y,v=u*g*a-p*h*a+p*c*d-s*g*d-u*c*y+s*h*y,T=p*h*l-u*g*l-p*c*f+s*g*f+u*c*m-s*h*m,I=t*_+n*x+i*v+r*T;if(I===0)return this.set(0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0);let S=1/I;return e[0]=_*S,e[1]=(g*f*r-h*m*r-g*i*d+n*m*d+h*i*y-n*f*y)*S,e[2]=(c*m*r-g*l*r+g*i*a-n*m*a-c*i*y+n*l*y)*S,e[3]=(h*l*r-c*f*r-h*i*a+n*f*a+c*i*d-n*l*d)*S,e[4]=x*S,e[5]=(u*m*r-p*f*r+p*i*d-t*m*d-u*i*y+t*f*y)*S,e[6]=(p*l*r-s*m*r-p*i*a+t*m*a+s*i*y-t*l*y)*S,e[7]=(s*f*r-u*l*r+u*i*a-t*f*a-s*i*d+t*l*d)*S,e[8]=v*S,e[9]=(p*h*r-u*g*r-p*n*d+t*g*d+u*n*y-t*h*y)*S,e[10]=(s*g*r-p*c*r+p*n*a-t*g*a-s*n*y+t*c*y)*S,e[11]=(u*c*r-s*h*r-u*n*a+t*h*a+s*n*d-t*c*d)*S,e[12]=T*S,e[13]=(u*g*i-p*h*i+p*n*f-t*g*f-u*n*m+t*h*m)*S,e[14]=(p*c*i-s*g*i-p*n*l+t*g*l+s*n*m-t*c*m)*S,e[15]=(s*h*i-u*c*i+u*n*l-t*h*l-s*n*f+t*c*f)*S,this}scale(e){let t=this.elements,n=e.x,i=e.y,r=e.z;return t[0]*=n,t[4]*=i,t[8]*=r,t[1]*=n,t[5]*=i,t[9]*=r,t[2]*=n,t[6]*=i,t[10]*=r,t[3]*=n,t[7]*=i,t[11]*=r,this}getMaxScaleOnAxis(){let e=this.elements,t=e[0]*e[0]+e[1]*e[1]+e[2]*e[2],n=e[4]*e[4]+e[5]*e[5]+e[6]*e[6],i=e[8]*e[8]+e[9]*e[9]+e[10]*e[10];return Math.sqrt(Math.max(t,n,i))}makeTranslation(e,t,n){return e.isVector3?this.set(1,0,0,e.x,0,1,0,e.y,0,0,1,e.z,0,0,0,1):this.set(1,0,0,e,0,1,0,t,0,0,1,n,0,0,0,1),this}makeRotationX(e){let t=Math.cos(e),n=Math.sin(e);return this.set(1,0,0,0,0,t,-n,0,0,n,t,0,0,0,0,1),this}makeRotationY(e){let t=Math.cos(e),n=Math.sin(e);return this.set(t,0,n,0,0,1,0,0,-n,0,t,0,0,0,0,1),this}makeRotationZ(e){let t=Math.cos(e),n=Math.sin(e);return this.set(t,-n,0,0,n,t,0,0,0,0,1,0,0,0,0,1),this}makeRotationAxis(e,t){let n=Math.cos(t),i=Math.sin(t),r=1-n,s=e.x,c=e.y,l=e.z,a=r*s,u=r*c;return this.set(a*s+n,a*c-i*l,a*l+i*c,0,a*c+i*l,u*c+n,u*l-i*s,0,a*l-i*c,u*l+i*s,r*l*l+n,0,0,0,0,1),this}makeScale(e,t,n){return this.set(e,0,0,0,0,t,0,0,0,0,n,0,0,0,0,1),this}makeShear(e,t,n,i,r,s){return this.set(1,n,r,0,e,1,s,0,t,i,1,0,0,0,0,1),this}compose(e,t,n){let i=this.elements,r=t._x,s=t._y,c=t._z,l=t._w,a=r+r,u=s+s,h=c+c,f=r*a,d=r*u,p=r*h,g=s*u,m=s*h,y=c*h,_=l*a,x=l*u,v=l*h,T=n.x,I=n.y,S=n.z;return i[0]=(1-(g+y))*T,i[1]=(d+v)*T,i[2]=(p-x)*T,i[3]=0,i[4]=(d-v)*I,i[5]=(1-(f+y))*I,i[6]=(m+_)*I,i[7]=0,i[8]=(p+x)*S,i[9]=(m-_)*S,i[10]=(1-(f+g))*S,i[11]=0,i[12]=e.x,i[13]=e.y,i[14]=e.z,i[15]=1,this}decompose(e,t,n){let i=this.elements,r=Vi.set(i[0],i[1],i[2]).length(),s=Vi.set(i[4],i[5],i[6]).length(),c=Vi.set(i[8],i[9],i[10]).length();this.determinant()<0&&(r=-r),e.x=i[12],e.y=i[13],e.z=i[14],Tn.copy(this);let a=1/r,u=1/s,h=1/c;return Tn.elements[0]*=a,Tn.elements[1]*=a,Tn.elements[2]*=a,Tn.elements[4]*=u,Tn.elements[5]*=u,Tn.elements[6]*=u,Tn.elements[8]*=h,Tn.elements[9]*=h,Tn.elements[10]*=h,t.setFromRotationMatrix(Tn),n.x=r,n.y=s,n.z=c,this}makePerspective(e,t,n,i,r,s,c=Ti){let l=this.elements,a=2*r/(t-e),u=2*r/(n-i),h=(t+e)/(t-e),f=(n+i)/(n-i),d,p;if(c===Ti)d=-(s+r)/(s-r),p=-2*s*r/(s-r);else if(c===Bo)d=-s/(s-r),p=-s*r/(s-r);else throw new Error("THREE.Matrix4.makePerspective(): Invalid coordinate system: "+c);return l[0]=a,l[4]=0,l[8]=h,l[12]=0,l[1]=0,l[5]=u,l[9]=f,l[13]=0,l[2]=0,l[6]=0,l[10]=d,l[14]=p,l[3]=0,l[7]=0,l[11]=-1,l[15]=0,this}makeOrthographic(e,t,n,i,r,s,c=Ti){let l=this.elements,a=1/(t-e),u=1/(n-i),h=1/(s-r),f=(t+e)*a,d=(n+i)*u,p,g;if(c===Ti)p=(s+r)*h,g=-2*h;else if(c===Bo)p=r*h,g=-1*h;else throw new Error("THREE.Matrix4.makeOrthographic(): Invalid coordinate system: "+c);return l[0]=2*a,l[4]=0,l[8]=0,l[12]=-f,l[1]=0,l[5]=2*u,l[9]=0,l[13]=-d,l[2]=0,l[6]=0,l[10]=g,l[14]=-p,l[3]=0,l[7]=0,l[11]=0,l[15]=1,this}equals(e){let t=this.elements,n=e.elements;for(let i=0;i<16;i++)if(t[i]!==n[i])return!1;return!0}fromArray(e,t=0){for(let n=0;n<16;n++)this.elements[n]=e[n+t];return this}toArray(e=[],t=0){let n=this.elements;return e[t]=n[0],e[t+1]=n[1],e[t+2]=n[2],e[t+3]=n[3],e[t+4]=n[4],e[t+5]=n[5],e[t+6]=n[6],e[t+7]=n[7],e[t+8]=n[8],e[t+9]=n[9],e[t+10]=n[10],e[t+11]=n[11],e[t+12]=n[12],e[t+13]=n[13],e[t+14]=n[14],e[t+15]=n[15],e}},Vi=new H,Tn=new Ae,xh=new H(0,0,0),_h=new H(1,1,1),ti=new H,Yr=new H,sn=new H,jc=new Ae,Kc=new Mt,zt=class o{constructor(e=0,t=0,n=0,i=o.DEFAULT_ORDER){this.isEuler=!0,this._x=e,this._y=t,this._z=n,this._order=i}get x(){return this._x}set x(e){this._x=e,this._onChangeCallback()}get y(){return this._y}set y(e){this._y=e,this._onChangeCallback()}get z(){return this._z}set z(e){this._z=e,this._onChangeCallback()}get order(){return this._order}set order(e){this._order=e,this._onChangeCallback()}set(e,t,n,i=this._order){return this._x=e,this._y=t,this._z=n,this._order=i,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._order)}copy(e){return this._x=e._x,this._y=e._y,this._z=e._z,this._order=e._order,this._onChangeCallback(),this}setFromRotationMatrix(e,t=this._order,n=!0){let i=e.elements,r=i[0],s=i[4],c=i[8],l=i[1],a=i[5],u=i[9],h=i[2],f=i[6],d=i[10];switch(t){case"XYZ":this._y=Math.asin(Bt(c,-1,1)),Math.abs(c)<.9999999?(this._x=Math.atan2(-u,d),this._z=Math.atan2(-s,r)):(this._x=Math.atan2(f,a),this._z=0);break;case"YXZ":this._x=Math.asin(-Bt(u,-1,1)),Math.abs(u)<.9999999?(this._y=Math.atan2(c,d),this._z=Math.atan2(l,a)):(this._y=Math.atan2(-h,r),this._z=0);break;case"ZXY":this._x=Math.asin(Bt(f,-1,1)),Math.abs(f)<.9999999?(this._y=Math.atan2(-h,d),this._z=Math.atan2(-s,a)):(this._y=0,this._z=Math.atan2(l,r));break;case"ZYX":this._y=Math.asin(-Bt(h,-1,1)),Math.abs(h)<.9999999?(this._x=Math.atan2(f,d),this._z=Math.atan2(l,r)):(this._x=0,this._z=Math.atan2(-s,a));break;case"YZX":this._z=Math.asin(Bt(l,-1,1)),Math.abs(l)<.9999999?(this._x=Math.atan2(-u,a),this._y=Math.atan2(-h,r)):(this._x=0,this._y=Math.atan2(c,d));break;case"XZY":this._z=Math.asin(-Bt(s,-1,1)),Math.abs(s)<.9999999?(this._x=Math.atan2(f,a),this._y=Math.atan2(c,r)):(this._x=Math.atan2(-u,d),this._y=0);break;default:console.warn("THREE.Euler: .setFromRotationMatrix() encountered an unknown order: "+t)}return this._order=t,n===!0&&this._onChangeCallback(),this}setFromQuaternion(e,t,n){return jc.makeRotationFromQuaternion(e),this.setFromRotationMatrix(jc,t,n)}setFromVector3(e,t=this._order){return this.set(e.x,e.y,e.z,t)}reorder(e){return Kc.setFromEuler(this),this.setFromQuaternion(Kc,e)}equals(e){return e._x===this._x&&e._y===this._y&&e._z===this._z&&e._order===this._order}fromArray(e){return this._x=e[0],this._y=e[1],this._z=e[2],e[3]!==void 0&&(this._order=e[3]),this._onChangeCallback(),this}toArray(e=[],t=0){return e[t]=this._x,e[t+1]=this._y,e[t+2]=this._z,e[t+3]=this._order,e}_onChange(e){return this._onChangeCallback=e,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._order}};zt.DEFAULT_ORDER="XYZ";var Ho=class{constructor(){this.mask=1}set(e){this.mask=(1<<e|0)>>>0}enable(e){this.mask|=1<<e|0}enableAll(){this.mask=-1}toggle(e){this.mask^=1<<e|0}disable(e){this.mask&=~(1<<e|0)}disableAll(){this.mask=0}test(e){return(this.mask&e.mask)!==0}isEnabled(e){return(this.mask&(1<<e|0))!==0}},bh=0,Zc=new H,Gi=new Mt,Hn=new Ae,jr=new H,dr=new H,Ah=new H,Th=new Mt,Jc=new H(1,0,0),$c=new H(0,1,0),Qc=new H(0,0,1),el={type:"added"},Eh={type:"removed"},Hi={type:"childadded",child:null},xo={type:"childremoved",child:null},mt=class o extends er{constructor(){super(),this.isObject3D=!0,Object.defineProperty(this,"id",{value:bh++}),this.uuid=Mn(),this.name="",this.type="Object3D",this.parent=null,this.children=[],this.up=o.DEFAULT_UP.clone();let e=new H,t=new zt,n=new Mt,i=new H(1,1,1);function r(){n.setFromEuler(t,!1)}function s(){t.setFromQuaternion(n,void 0,!1)}t._onChange(r),n._onChange(s),Object.defineProperties(this,{position:{configurable:!0,enumerable:!0,value:e},rotation:{configurable:!0,enumerable:!0,value:t},quaternion:{configurable:!0,enumerable:!0,value:n},scale:{configurable:!0,enumerable:!0,value:i},modelViewMatrix:{value:new Ae},normalMatrix:{value:new qe}}),this.matrix=new Ae,this.matrixWorld=new Ae,this.matrixAutoUpdate=o.DEFAULT_MATRIX_AUTO_UPDATE,this.matrixWorldAutoUpdate=o.DEFAULT_MATRIX_WORLD_AUTO_UPDATE,this.matrixWorldNeedsUpdate=!1,this.layers=new Ho,this.visible=!0,this.castShadow=!1,this.receiveShadow=!1,this.frustumCulled=!0,this.renderOrder=0,this.animations=[],this.userData={}}onBeforeShadow(){}onAfterShadow(){}onBeforeRender(){}onAfterRender(){}applyMatrix4(e){this.matrixAutoUpdate&&this.updateMatrix(),this.matrix.premultiply(e),this.matrix.decompose(this.position,this.quaternion,this.scale)}applyQuaternion(e){return this.quaternion.premultiply(e),this}setRotationFromAxisAngle(e,t){this.quaternion.setFromAxisAngle(e,t)}setRotationFromEuler(e){this.quaternion.setFromEuler(e,!0)}setRotationFromMatrix(e){this.quaternion.setFromRotationMatrix(e)}setRotationFromQuaternion(e){this.quaternion.copy(e)}rotateOnAxis(e,t){return Gi.setFromAxisAngle(e,t),this.quaternion.multiply(Gi),this}rotateOnWorldAxis(e,t){return Gi.setFromAxisAngle(e,t),this.quaternion.premultiply(Gi),this}rotateX(e){return this.rotateOnAxis(Jc,e)}rotateY(e){return this.rotateOnAxis($c,e)}rotateZ(e){return this.rotateOnAxis(Qc,e)}translateOnAxis(e,t){return Zc.copy(e).applyQuaternion(this.quaternion),this.position.add(Zc.multiplyScalar(t)),this}translateX(e){return this.translateOnAxis(Jc,e)}translateY(e){return this.translateOnAxis($c,e)}translateZ(e){return this.translateOnAxis(Qc,e)}localToWorld(e){return this.updateWorldMatrix(!0,!1),e.applyMatrix4(this.matrixWorld)}worldToLocal(e){return this.updateWorldMatrix(!0,!1),e.applyMatrix4(Hn.copy(this.matrixWorld).invert())}lookAt(e,t,n){e.isVector3?jr.copy(e):jr.set(e,t,n);let i=this.parent;this.updateWorldMatrix(!0,!1),dr.setFromMatrixPosition(this.matrixWorld),this.isCamera||this.isLight?Hn.lookAt(dr,jr,this.up):Hn.lookAt(jr,dr,this.up),this.quaternion.setFromRotationMatrix(Hn),i&&(Hn.extractRotation(i.matrixWorld),Gi.setFromRotationMatrix(Hn),this.quaternion.premultiply(Gi.invert()))}add(e){if(arguments.length>1){for(let t=0;t<arguments.length;t++)this.add(arguments[t]);return this}return e===this?(console.error("THREE.Object3D.add: object can't be added as a child of itself.",e),this):(e&&e.isObject3D?(e.removeFromParent(),e.parent=this,this.children.push(e),e.dispatchEvent(el),Hi.child=e,this.dispatchEvent(Hi),Hi.child=null):console.error("THREE.Object3D.add: object not an instance of THREE.Object3D.",e),this)}remove(e){if(arguments.length>1){for(let n=0;n<arguments.length;n++)this.remove(arguments[n]);return this}let t=this.children.indexOf(e);return t!==-1&&(e.parent=null,this.children.splice(t,1),e.dispatchEvent(Eh),xo.child=e,this.dispatchEvent(xo),xo.child=null),this}removeFromParent(){let e=this.parent;return e!==null&&e.remove(this),this}clear(){return this.remove(...this.children)}attach(e){return this.updateWorldMatrix(!0,!1),Hn.copy(this.matrixWorld).invert(),e.parent!==null&&(e.parent.updateWorldMatrix(!0,!1),Hn.multiply(e.parent.matrixWorld)),e.applyMatrix4(Hn),e.removeFromParent(),e.parent=this,this.children.push(e),e.updateWorldMatrix(!1,!0),e.dispatchEvent(el),Hi.child=e,this.dispatchEvent(Hi),Hi.child=null,this}getObjectById(e){return this.getObjectByProperty("id",e)}getObjectByName(e){return this.getObjectByProperty("name",e)}getObjectByProperty(e,t){if(this[e]===t)return this;for(let n=0,i=this.children.length;n<i;n++){let s=this.children[n].getObjectByProperty(e,t);if(s!==void 0)return s}}getObjectsByProperty(e,t,n=[]){this[e]===t&&n.push(this);let i=this.children;for(let r=0,s=i.length;r<s;r++)i[r].getObjectsByProperty(e,t,n);return n}getWorldPosition(e){return this.updateWorldMatrix(!0,!1),e.setFromMatrixPosition(this.matrixWorld)}getWorldQuaternion(e){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(dr,e,Ah),e}getWorldScale(e){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(dr,Th,e),e}getWorldDirection(e){this.updateWorldMatrix(!0,!1);let t=this.matrixWorld.elements;return e.set(t[8],t[9],t[10]).normalize()}raycast(){}traverse(e){e(this);let t=this.children;for(let n=0,i=t.length;n<i;n++)t[n].traverse(e)}traverseVisible(e){if(this.visible===!1)return;e(this);let t=this.children;for(let n=0,i=t.length;n<i;n++)t[n].traverseVisible(e)}traverseAncestors(e){let t=this.parent;t!==null&&(e(t),t.traverseAncestors(e))}updateMatrix(){this.matrix.compose(this.position,this.quaternion,this.scale),this.matrixWorldNeedsUpdate=!0}updateMatrixWorld(e){this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||e)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,e=!0);let t=this.children;for(let n=0,i=t.length;n<i;n++)t[n].updateMatrixWorld(e)}updateWorldMatrix(e,t){let n=this.parent;if(e===!0&&n!==null&&n.updateWorldMatrix(!0,!1),this.matrixAutoUpdate&&this.updateMatrix(),this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),t===!0){let i=this.children;for(let r=0,s=i.length;r<s;r++)i[r].updateWorldMatrix(!1,!0)}}toJSON(e){let t=e===void 0||typeof e=="string",n={};t&&(e={geometries:{},materials:{},textures:{},images:{},shapes:{},skeletons:{},animations:{},nodes:{}},n.metadata={version:4.6,type:"Object",generator:"Object3D.toJSON"});let i={};i.uuid=this.uuid,i.type=this.type,this.name!==""&&(i.name=this.name),this.castShadow===!0&&(i.castShadow=!0),this.receiveShadow===!0&&(i.receiveShadow=!0),this.visible===!1&&(i.visible=!1),this.frustumCulled===!1&&(i.frustumCulled=!1),this.renderOrder!==0&&(i.renderOrder=this.renderOrder),Object.keys(this.userData).length>0&&(i.userData=this.userData),i.layers=this.layers.mask,i.matrix=this.matrix.toArray(),i.up=this.up.toArray(),this.matrixAutoUpdate===!1&&(i.matrixAutoUpdate=!1),this.isInstancedMesh&&(i.type="InstancedMesh",i.count=this.count,i.instanceMatrix=this.instanceMatrix.toJSON(),this.instanceColor!==null&&(i.instanceColor=this.instanceColor.toJSON())),this.isBatchedMesh&&(i.type="BatchedMesh",i.perObjectFrustumCulled=this.perObjectFrustumCulled,i.sortObjects=this.sortObjects,i.drawRanges=this._drawRanges,i.reservedRanges=this._reservedRanges,i.visibility=this._visibility,i.active=this._active,i.bounds=this._bounds.map(c=>({boxInitialized:c.boxInitialized,boxMin:c.box.min.toArray(),boxMax:c.box.max.toArray(),sphereInitialized:c.sphereInitialized,sphereRadius:c.sphere.radius,sphereCenter:c.sphere.center.toArray()})),i.maxInstanceCount=this._maxInstanceCount,i.maxVertexCount=this._maxVertexCount,i.maxIndexCount=this._maxIndexCount,i.geometryInitialized=this._geometryInitialized,i.geometryCount=this._geometryCount,i.matricesTexture=this._matricesTexture.toJSON(e),this._colorsTexture!==null&&(i.colorsTexture=this._colorsTexture.toJSON(e)),this.boundingSphere!==null&&(i.boundingSphere={center:i.boundingSphere.center.toArray(),radius:i.boundingSphere.radius}),this.boundingBox!==null&&(i.boundingBox={min:i.boundingBox.min.toArray(),max:i.boundingBox.max.toArray()}));function r(c,l){return c[l.uuid]===void 0&&(c[l.uuid]=l.toJSON(e)),l.uuid}if(this.isScene)this.background&&(this.background.isColor?i.background=this.background.toJSON():this.background.isTexture&&(i.background=this.background.toJSON(e).uuid)),this.environment&&this.environment.isTexture&&this.environment.isRenderTargetTexture!==!0&&(i.environment=this.environment.toJSON(e).uuid);else if(this.isMesh||this.isLine||this.isPoints){i.geometry=r(e.geometries,this.geometry);let c=this.geometry.parameters;if(c!==void 0&&c.shapes!==void 0){let l=c.shapes;if(Array.isArray(l))for(let a=0,u=l.length;a<u;a++){let h=l[a];r(e.shapes,h)}else r(e.shapes,l)}}if(this.isSkinnedMesh&&(i.bindMode=this.bindMode,i.bindMatrix=this.bindMatrix.toArray(),this.skeleton!==void 0&&(r(e.skeletons,this.skeleton),i.skeleton=this.skeleton.uuid)),this.material!==void 0)if(Array.isArray(this.material)){let c=[];for(let l=0,a=this.material.length;l<a;l++)c.push(r(e.materials,this.material[l]));i.material=c}else i.material=r(e.materials,this.material);if(this.children.length>0){i.children=[];for(let c=0;c<this.children.length;c++)i.children.push(this.children[c].toJSON(e).object)}if(this.animations.length>0){i.animations=[];for(let c=0;c<this.animations.length;c++){let l=this.animations[c];i.animations.push(r(e.animations,l))}}if(t){let c=s(e.geometries),l=s(e.materials),a=s(e.textures),u=s(e.images),h=s(e.shapes),f=s(e.skeletons),d=s(e.animations),p=s(e.nodes);c.length>0&&(n.geometries=c),l.length>0&&(n.materials=l),a.length>0&&(n.textures=a),u.length>0&&(n.images=u),h.length>0&&(n.shapes=h),f.length>0&&(n.skeletons=f),d.length>0&&(n.animations=d),p.length>0&&(n.nodes=p)}return n.object=i,n;function s(c){let l=[];for(let a in c){let u=c[a];delete u.metadata,l.push(u)}return l}}clone(e){return new this.constructor().copy(this,e)}copy(e,t=!0){if(this.name=e.name,this.up.copy(e.up),this.position.copy(e.position),this.rotation.order=e.rotation.order,this.quaternion.copy(e.quaternion),this.scale.copy(e.scale),this.matrix.copy(e.matrix),this.matrixWorld.copy(e.matrixWorld),this.matrixAutoUpdate=e.matrixAutoUpdate,this.matrixWorldAutoUpdate=e.matrixWorldAutoUpdate,this.matrixWorldNeedsUpdate=e.matrixWorldNeedsUpdate,this.layers.mask=e.layers.mask,this.visible=e.visible,this.castShadow=e.castShadow,this.receiveShadow=e.receiveShadow,this.frustumCulled=e.frustumCulled,this.renderOrder=e.renderOrder,this.animations=e.animations.slice(),this.userData=JSON.parse(JSON.stringify(e.userData)),t===!0)for(let n=0;n<e.children.length;n++){let i=e.children[n];this.add(i.clone())}return this}};mt.DEFAULT_UP=new H(0,1,0);mt.DEFAULT_MATRIX_AUTO_UPDATE=!0;mt.DEFAULT_MATRIX_WORLD_AUTO_UPDATE=!0;var En=new H,Wn=new H,_o=new H,Xn=new H,Wi=new H,Xi=new H,tl=new H,bo=new H,Ao=new H,To=new H,Eo=new It,So=new It,Mo=new It,si=class o{constructor(e=new H,t=new H,n=new H){this.a=e,this.b=t,this.c=n}static getNormal(e,t,n,i){i.subVectors(n,t),En.subVectors(e,t),i.cross(En);let r=i.lengthSq();return r>0?i.multiplyScalar(1/Math.sqrt(r)):i.set(0,0,0)}static getBarycoord(e,t,n,i,r){En.subVectors(i,t),Wn.subVectors(n,t),_o.subVectors(e,t);let s=En.dot(En),c=En.dot(Wn),l=En.dot(_o),a=Wn.dot(Wn),u=Wn.dot(_o),h=s*a-c*c;if(h===0)return r.set(0,0,0),null;let f=1/h,d=(a*l-c*u)*f,p=(s*u-c*l)*f;return r.set(1-d-p,p,d)}static containsPoint(e,t,n,i){return this.getBarycoord(e,t,n,i,Xn)===null?!1:Xn.x>=0&&Xn.y>=0&&Xn.x+Xn.y<=1}static getInterpolation(e,t,n,i,r,s,c,l){return this.getBarycoord(e,t,n,i,Xn)===null?(l.x=0,l.y=0,"z"in l&&(l.z=0),"w"in l&&(l.w=0),null):(l.setScalar(0),l.addScaledVector(r,Xn.x),l.addScaledVector(s,Xn.y),l.addScaledVector(c,Xn.z),l)}static getInterpolatedAttribute(e,t,n,i,r,s){return Eo.setScalar(0),So.setScalar(0),Mo.setScalar(0),Eo.fromBufferAttribute(e,t),So.fromBufferAttribute(e,n),Mo.fromBufferAttribute(e,i),s.setScalar(0),s.addScaledVector(Eo,r.x),s.addScaledVector(So,r.y),s.addScaledVector(Mo,r.z),s}static isFrontFacing(e,t,n,i){return En.subVectors(n,t),Wn.subVectors(e,t),En.cross(Wn).dot(i)<0}set(e,t,n){return this.a.copy(e),this.b.copy(t),this.c.copy(n),this}setFromPointsAndIndices(e,t,n,i){return this.a.copy(e[t]),this.b.copy(e[n]),this.c.copy(e[i]),this}setFromAttributeAndIndices(e,t,n,i){return this.a.fromBufferAttribute(e,t),this.b.fromBufferAttribute(e,n),this.c.fromBufferAttribute(e,i),this}clone(){return new this.constructor().copy(this)}copy(e){return this.a.copy(e.a),this.b.copy(e.b),this.c.copy(e.c),this}getArea(){return En.subVectors(this.c,this.b),Wn.subVectors(this.a,this.b),En.cross(Wn).length()*.5}getMidpoint(e){return e.addVectors(this.a,this.b).add(this.c).multiplyScalar(1/3)}getNormal(e){return o.getNormal(this.a,this.b,this.c,e)}getPlane(e){return e.setFromCoplanarPoints(this.a,this.b,this.c)}getBarycoord(e,t){return o.getBarycoord(e,this.a,this.b,this.c,t)}getInterpolation(e,t,n,i,r){return o.getInterpolation(e,this.a,this.b,this.c,t,n,i,r)}containsPoint(e){return o.containsPoint(e,this.a,this.b,this.c)}isFrontFacing(e){return o.isFrontFacing(this.a,this.b,this.c,e)}intersectsBox(e){return e.intersectsTriangle(this)}closestPointToPoint(e,t){let n=this.a,i=this.b,r=this.c,s,c;Wi.subVectors(i,n),Xi.subVectors(r,n),bo.subVectors(e,n);let l=Wi.dot(bo),a=Xi.dot(bo);if(l<=0&&a<=0)return t.copy(n);Ao.subVectors(e,i);let u=Wi.dot(Ao),h=Xi.dot(Ao);if(u>=0&&h<=u)return t.copy(i);let f=l*h-u*a;if(f<=0&&l>=0&&u<=0)return s=l/(l-u),t.copy(n).addScaledVector(Wi,s);To.subVectors(e,r);let d=Wi.dot(To),p=Xi.dot(To);if(p>=0&&d<=p)return t.copy(r);let g=d*a-l*p;if(g<=0&&a>=0&&p<=0)return c=a/(a-p),t.copy(n).addScaledVector(Xi,c);let m=u*p-d*h;if(m<=0&&h-u>=0&&d-p>=0)return tl.subVectors(r,i),c=(h-u)/(h-u+(d-p)),t.copy(i).addScaledVector(tl,c);let y=1/(m+g+f);return s=g*y,c=f*y,t.copy(n).addScaledVector(Wi,s).addScaledVector(Xi,c)}equals(e){return e.a.equals(this.a)&&e.b.equals(this.b)&&e.c.equals(this.c)}},zl={aliceblue:15792383,antiquewhite:16444375,aqua:65535,aquamarine:8388564,azure:15794175,beige:16119260,bisque:16770244,black:0,blanchedalmond:16772045,blue:255,blueviolet:9055202,brown:10824234,burlywood:14596231,cadetblue:6266528,chartreuse:8388352,chocolate:13789470,coral:16744272,cornflowerblue:6591981,cornsilk:16775388,crimson:14423100,cyan:65535,darkblue:139,darkcyan:35723,darkgoldenrod:12092939,darkgray:11119017,darkgreen:25600,darkgrey:11119017,darkkhaki:12433259,darkmagenta:9109643,darkolivegreen:5597999,darkorange:16747520,darkorchid:10040012,darkred:9109504,darksalmon:15308410,darkseagreen:9419919,darkslateblue:4734347,darkslategray:3100495,darkslategrey:3100495,darkturquoise:52945,darkviolet:9699539,deeppink:16716947,deepskyblue:49151,dimgray:6908265,dimgrey:6908265,dodgerblue:2003199,firebrick:11674146,floralwhite:16775920,forestgreen:2263842,fuchsia:16711935,gainsboro:14474460,ghostwhite:16316671,gold:16766720,goldenrod:14329120,gray:8421504,green:32768,greenyellow:11403055,grey:8421504,honeydew:15794160,hotpink:16738740,indianred:13458524,indigo:4915330,ivory:16777200,khaki:15787660,lavender:15132410,lavenderblush:16773365,lawngreen:8190976,lemonchiffon:16775885,lightblue:11393254,lightcoral:15761536,lightcyan:14745599,lightgoldenrodyellow:16448210,lightgray:13882323,lightgreen:9498256,lightgrey:13882323,lightpink:16758465,lightsalmon:16752762,lightseagreen:2142890,lightskyblue:8900346,lightslategray:7833753,lightslategrey:7833753,lightsteelblue:11584734,lightyellow:16777184,lime:65280,limegreen:3329330,linen:16445670,magenta:16711935,maroon:8388608,mediumaquamarine:6737322,mediumblue:205,mediumorchid:12211667,mediumpurple:9662683,mediumseagreen:3978097,mediumslateblue:8087790,mediumspringgreen:64154,mediumturquoise:4772300,mediumvioletred:13047173,midnightblue:1644912,mintcream:16121850,mistyrose:16770273,moccasin:16770229,navajowhite:16768685,navy:128,oldlace:16643558,olive:8421376,olivedrab:7048739,orange:16753920,orangered:16729344,orchid:14315734,palegoldenrod:15657130,palegreen:10025880,paleturquoise:11529966,palevioletred:14381203,papayawhip:16773077,peachpuff:16767673,peru:13468991,pink:16761035,plum:14524637,powderblue:11591910,purple:8388736,rebeccapurple:6697881,red:16711680,rosybrown:12357519,royalblue:4286945,saddlebrown:9127187,salmon:16416882,sandybrown:16032864,seagreen:3050327,seashell:16774638,sienna:10506797,silver:12632256,skyblue:8900331,slateblue:6970061,slategray:7372944,slategrey:7372944,snow:16775930,springgreen:65407,steelblue:4620980,tan:13808780,teal:32896,thistle:14204888,tomato:16737095,turquoise:4251856,violet:15631086,wheat:16113331,white:16777215,whitesmoke:16119285,yellow:16776960,yellowgreen:10145074},ni={h:0,s:0,l:0},Kr={h:0,s:0,l:0};function wo(o,e,t){return t<0&&(t+=1),t>1&&(t-=1),t<1/6?o+(e-o)*6*t:t<1/2?e:t<2/3?o+(e-o)*6*(2/3-t):o}var _e=class{constructor(e,t,n){return this.isColor=!0,this.r=1,this.g=1,this.b=1,this.set(e,t,n)}set(e,t,n){if(t===void 0&&n===void 0){let i=e;i&&i.isColor?this.copy(i):typeof i=="number"?this.setHex(i):typeof i=="string"&&this.setStyle(i)}else this.setRGB(e,t,n);return this}setScalar(e){return this.r=e,this.g=e,this.b=e,this}setHex(e,t=Me){return e=Math.floor(e),this.r=(e>>16&255)/255,this.g=(e>>8&255)/255,this.b=(e&255)/255,tt.toWorkingColorSpace(this,t),this}setRGB(e,t,n,i=tt.workingColorSpace){return this.r=e,this.g=t,this.b=n,tt.toWorkingColorSpace(this,i),this}setHSL(e,t,n,i=tt.workingColorSpace){if(e=ca(e,1),t=Bt(t,0,1),n=Bt(n,0,1),t===0)this.r=this.g=this.b=n;else{let r=n<=.5?n*(1+t):n+t-n*t,s=2*n-r;this.r=wo(s,r,e+1/3),this.g=wo(s,r,e),this.b=wo(s,r,e-1/3)}return tt.toWorkingColorSpace(this,i),this}setStyle(e,t=Me){function n(r){r!==void 0&&parseFloat(r)<1&&console.warn("THREE.Color: Alpha component of "+e+" will be ignored.")}let i;if(i=/^(\w+)\(([^\)]*)\)/.exec(e)){let r,s=i[1],c=i[2];switch(s){case"rgb":case"rgba":if(r=/^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(c))return n(r[4]),this.setRGB(Math.min(255,parseInt(r[1],10))/255,Math.min(255,parseInt(r[2],10))/255,Math.min(255,parseInt(r[3],10))/255,t);if(r=/^\s*(\d+)\%\s*,\s*(\d+)\%\s*,\s*(\d+)\%\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(c))return n(r[4]),this.setRGB(Math.min(100,parseInt(r[1],10))/100,Math.min(100,parseInt(r[2],10))/100,Math.min(100,parseInt(r[3],10))/100,t);break;case"hsl":case"hsla":if(r=/^\s*(\d*\.?\d+)\s*,\s*(\d*\.?\d+)\%\s*,\s*(\d*\.?\d+)\%\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(c))return n(r[4]),this.setHSL(parseFloat(r[1])/360,parseFloat(r[2])/100,parseFloat(r[3])/100,t);break;default:console.warn("THREE.Color: Unknown color model "+e)}}else if(i=/^\#([A-Fa-f\d]+)$/.exec(e)){let r=i[1],s=r.length;if(s===3)return this.setRGB(parseInt(r.charAt(0),16)/15,parseInt(r.charAt(1),16)/15,parseInt(r.charAt(2),16)/15,t);if(s===6)return this.setHex(parseInt(r,16),t);console.warn("THREE.Color: Invalid hex color "+e)}else if(e&&e.length>0)return this.setColorName(e,t);return this}setColorName(e,t=Me){let n=zl[e.toLowerCase()];return n!==void 0?this.setHex(n,t):console.warn("THREE.Color: Unknown color "+e),this}clone(){return new this.constructor(this.r,this.g,this.b)}copy(e){return this.r=e.r,this.g=e.g,this.b=e.b,this}copySRGBToLinear(e){return this.r=Yn(e.r),this.g=Yn(e.g),this.b=Yn(e.b),this}copyLinearToSRGB(e){return this.r=Ji(e.r),this.g=Ji(e.g),this.b=Ji(e.b),this}convertSRGBToLinear(){return this.copySRGBToLinear(this),this}convertLinearToSRGB(){return this.copyLinearToSRGB(this),this}getHex(e=Me){return tt.fromWorkingColorSpace(Xt.copy(this),e),Math.round(Bt(Xt.r*255,0,255))*65536+Math.round(Bt(Xt.g*255,0,255))*256+Math.round(Bt(Xt.b*255,0,255))}getHexString(e=Me){return("000000"+this.getHex(e).toString(16)).slice(-6)}getHSL(e,t=tt.workingColorSpace){tt.fromWorkingColorSpace(Xt.copy(this),t);let n=Xt.r,i=Xt.g,r=Xt.b,s=Math.max(n,i,r),c=Math.min(n,i,r),l,a,u=(c+s)/2;if(c===s)l=0,a=0;else{let h=s-c;switch(a=u<=.5?h/(s+c):h/(2-s-c),s){case n:l=(i-r)/h+(i<r?6:0);break;case i:l=(r-n)/h+2;break;case r:l=(n-i)/h+4;break}l/=6}return e.h=l,e.s=a,e.l=u,e}getRGB(e,t=tt.workingColorSpace){return tt.fromWorkingColorSpace(Xt.copy(this),t),e.r=Xt.r,e.g=Xt.g,e.b=Xt.b,e}getStyle(e=Me){tt.fromWorkingColorSpace(Xt.copy(this),e);let t=Xt.r,n=Xt.g,i=Xt.b;return e!==Me?`color(${e} ${t.toFixed(3)} ${n.toFixed(3)} ${i.toFixed(3)})`:`rgb(${Math.round(t*255)},${Math.round(n*255)},${Math.round(i*255)})`}offsetHSL(e,t,n){return this.getHSL(ni),this.setHSL(ni.h+e,ni.s+t,ni.l+n)}add(e){return this.r+=e.r,this.g+=e.g,this.b+=e.b,this}addColors(e,t){return this.r=e.r+t.r,this.g=e.g+t.g,this.b=e.b+t.b,this}addScalar(e){return this.r+=e,this.g+=e,this.b+=e,this}sub(e){return this.r=Math.max(0,this.r-e.r),this.g=Math.max(0,this.g-e.g),this.b=Math.max(0,this.b-e.b),this}multiply(e){return this.r*=e.r,this.g*=e.g,this.b*=e.b,this}multiplyScalar(e){return this.r*=e,this.g*=e,this.b*=e,this}lerp(e,t){return this.r+=(e.r-this.r)*t,this.g+=(e.g-this.g)*t,this.b+=(e.b-this.b)*t,this}lerpColors(e,t,n){return this.r=e.r+(t.r-e.r)*n,this.g=e.g+(t.g-e.g)*n,this.b=e.b+(t.b-e.b)*n,this}lerpHSL(e,t){this.getHSL(ni),e.getHSL(Kr);let n=xr(ni.h,Kr.h,t),i=xr(ni.s,Kr.s,t),r=xr(ni.l,Kr.l,t);return this.setHSL(n,i,r),this}setFromVector3(e){return this.r=e.x,this.g=e.y,this.b=e.z,this}applyMatrix3(e){let t=this.r,n=this.g,i=this.b,r=e.elements;return this.r=r[0]*t+r[3]*n+r[6]*i,this.g=r[1]*t+r[4]*n+r[7]*i,this.b=r[2]*t+r[5]*n+r[8]*i,this}equals(e){return e.r===this.r&&e.g===this.g&&e.b===this.b}fromArray(e,t=0){return this.r=e[t],this.g=e[t+1],this.b=e[t+2],this}toArray(e=[],t=0){return e[t]=this.r,e[t+1]=this.g,e[t+2]=this.b,e}fromBufferAttribute(e,t){return this.r=e.getX(t),this.g=e.getY(t),this.b=e.getZ(t),this}toJSON(){return this.getHex()}*[Symbol.iterator](){yield this.r,yield this.g,yield this.b}},Xt=new _e;_e.NAMES=zl;var Sh=0,Kt=class extends er{static get type(){return"Material"}get type(){return this.constructor.type}set type(e){}constructor(){super(),this.isMaterial=!0,Object.defineProperty(this,"id",{value:Sh++}),this.uuid=Mn(),this.name="",this.blending=Sc,this.side=wn,this.vertexColors=!1,this.opacity=1,this.transparent=!1,this.alphaHash=!1,this.blendSrc=wc,this.blendDst=Rc,this.blendEquation=Mc,this.blendSrcAlpha=null,this.blendDstAlpha=null,this.blendEquationAlpha=null,this.blendColor=new _e(0,0,0),this.blendAlpha=0,this.depthFunc=ys,this.depthTest=!0,this.depthWrite=!0,this.stencilWriteMask=255,this.stencilFunc=zc,this.stencilRef=0,this.stencilFuncMask=255,this.stencilFail=Fi,this.stencilZFail=Fi,this.stencilZPass=Fi,this.stencilWrite=!1,this.clippingPlanes=null,this.clipIntersection=!1,this.clipShadows=!1,this.shadowSide=null,this.colorWrite=!0,this.precision=null,this.polygonOffset=!1,this.polygonOffsetFactor=0,this.polygonOffsetUnits=0,this.dithering=!1,this.alphaToCoverage=!1,this.premultipliedAlpha=!1,this.forceSinglePass=!1,this.visible=!0,this.toneMapped=!0,this.userData={},this.version=0,this._alphaTest=0}get alphaTest(){return this._alphaTest}set alphaTest(e){this._alphaTest>0!=e>0&&this.version++,this._alphaTest=e}onBeforeRender(){}onBeforeCompile(){}customProgramCacheKey(){return this.onBeforeCompile.toString()}setValues(e){if(e!==void 0)for(let t in e){let n=e[t];if(n===void 0){console.warn(`THREE.Material: parameter '${t}' has value of undefined.`);continue}let i=this[t];if(i===void 0){console.warn(`THREE.Material: '${t}' is not a property of THREE.${this.type}.`);continue}i&&i.isColor?i.set(n):i&&i.isVector3&&n&&n.isVector3?i.copy(n):this[t]=n}}toJSON(e){let t=e===void 0||typeof e=="string";t&&(e={textures:{},images:{}});let n={metadata:{version:4.6,type:"Material",generator:"Material.toJSON"}};n.uuid=this.uuid,n.type=this.type,this.name!==""&&(n.name=this.name),this.color&&this.color.isColor&&(n.color=this.color.getHex()),this.roughness!==void 0&&(n.roughness=this.roughness),this.metalness!==void 0&&(n.metalness=this.metalness),this.sheen!==void 0&&(n.sheen=this.sheen),this.sheenColor&&this.sheenColor.isColor&&(n.sheenColor=this.sheenColor.getHex()),this.sheenRoughness!==void 0&&(n.sheenRoughness=this.sheenRoughness),this.emissive&&this.emissive.isColor&&(n.emissive=this.emissive.getHex()),this.emissiveIntensity!==void 0&&this.emissiveIntensity!==1&&(n.emissiveIntensity=this.emissiveIntensity),this.specular&&this.specular.isColor&&(n.specular=this.specular.getHex()),this.specularIntensity!==void 0&&(n.specularIntensity=this.specularIntensity),this.specularColor&&this.specularColor.isColor&&(n.specularColor=this.specularColor.getHex()),this.shininess!==void 0&&(n.shininess=this.shininess),this.clearcoat!==void 0&&(n.clearcoat=this.clearcoat),this.clearcoatRoughness!==void 0&&(n.clearcoatRoughness=this.clearcoatRoughness),this.clearcoatMap&&this.clearcoatMap.isTexture&&(n.clearcoatMap=this.clearcoatMap.toJSON(e).uuid),this.clearcoatRoughnessMap&&this.clearcoatRoughnessMap.isTexture&&(n.clearcoatRoughnessMap=this.clearcoatRoughnessMap.toJSON(e).uuid),this.clearcoatNormalMap&&this.clearcoatNormalMap.isTexture&&(n.clearcoatNormalMap=this.clearcoatNormalMap.toJSON(e).uuid,n.clearcoatNormalScale=this.clearcoatNormalScale.toArray()),this.dispersion!==void 0&&(n.dispersion=this.dispersion),this.iridescence!==void 0&&(n.iridescence=this.iridescence),this.iridescenceIOR!==void 0&&(n.iridescenceIOR=this.iridescenceIOR),this.iridescenceThicknessRange!==void 0&&(n.iridescenceThicknessRange=this.iridescenceThicknessRange),this.iridescenceMap&&this.iridescenceMap.isTexture&&(n.iridescenceMap=this.iridescenceMap.toJSON(e).uuid),this.iridescenceThicknessMap&&this.iridescenceThicknessMap.isTexture&&(n.iridescenceThicknessMap=this.iridescenceThicknessMap.toJSON(e).uuid),this.anisotropy!==void 0&&(n.anisotropy=this.anisotropy),this.anisotropyRotation!==void 0&&(n.anisotropyRotation=this.anisotropyRotation),this.anisotropyMap&&this.anisotropyMap.isTexture&&(n.anisotropyMap=this.anisotropyMap.toJSON(e).uuid),this.map&&this.map.isTexture&&(n.map=this.map.toJSON(e).uuid),this.matcap&&this.matcap.isTexture&&(n.matcap=this.matcap.toJSON(e).uuid),this.alphaMap&&this.alphaMap.isTexture&&(n.alphaMap=this.alphaMap.toJSON(e).uuid),this.lightMap&&this.lightMap.isTexture&&(n.lightMap=this.lightMap.toJSON(e).uuid,n.lightMapIntensity=this.lightMapIntensity),this.aoMap&&this.aoMap.isTexture&&(n.aoMap=this.aoMap.toJSON(e).uuid,n.aoMapIntensity=this.aoMapIntensity),this.bumpMap&&this.bumpMap.isTexture&&(n.bumpMap=this.bumpMap.toJSON(e).uuid,n.bumpScale=this.bumpScale),this.normalMap&&this.normalMap.isTexture&&(n.normalMap=this.normalMap.toJSON(e).uuid,n.normalMapType=this.normalMapType,n.normalScale=this.normalScale.toArray()),this.displacementMap&&this.displacementMap.isTexture&&(n.displacementMap=this.displacementMap.toJSON(e).uuid,n.displacementScale=this.displacementScale,n.displacementBias=this.displacementBias),this.roughnessMap&&this.roughnessMap.isTexture&&(n.roughnessMap=this.roughnessMap.toJSON(e).uuid),this.metalnessMap&&this.metalnessMap.isTexture&&(n.metalnessMap=this.metalnessMap.toJSON(e).uuid),this.emissiveMap&&this.emissiveMap.isTexture&&(n.emissiveMap=this.emissiveMap.toJSON(e).uuid),this.specularMap&&this.specularMap.isTexture&&(n.specularMap=this.specularMap.toJSON(e).uuid),this.specularIntensityMap&&this.specularIntensityMap.isTexture&&(n.specularIntensityMap=this.specularIntensityMap.toJSON(e).uuid),this.specularColorMap&&this.specularColorMap.isTexture&&(n.specularColorMap=this.specularColorMap.toJSON(e).uuid),this.envMap&&this.envMap.isTexture&&(n.envMap=this.envMap.toJSON(e).uuid,this.combine!==void 0&&(n.combine=this.combine)),this.envMapRotation!==void 0&&(n.envMapRotation=this.envMapRotation.toArray()),this.envMapIntensity!==void 0&&(n.envMapIntensity=this.envMapIntensity),this.reflectivity!==void 0&&(n.reflectivity=this.reflectivity),this.refractionRatio!==void 0&&(n.refractionRatio=this.refractionRatio),this.gradientMap&&this.gradientMap.isTexture&&(n.gradientMap=this.gradientMap.toJSON(e).uuid),this.transmission!==void 0&&(n.transmission=this.transmission),this.transmissionMap&&this.transmissionMap.isTexture&&(n.transmissionMap=this.transmissionMap.toJSON(e).uuid),this.thickness!==void 0&&(n.thickness=this.thickness),this.thicknessMap&&this.thicknessMap.isTexture&&(n.thicknessMap=this.thicknessMap.toJSON(e).uuid),this.attenuationDistance!==void 0&&this.attenuationDistance!==1/0&&(n.attenuationDistance=this.attenuationDistance),this.attenuationColor!==void 0&&(n.attenuationColor=this.attenuationColor.getHex()),this.size!==void 0&&(n.size=this.size),this.shadowSide!==null&&(n.shadowSide=this.shadowSide),this.sizeAttenuation!==void 0&&(n.sizeAttenuation=this.sizeAttenuation),this.blending!==Sc&&(n.blending=this.blending),this.side!==wn&&(n.side=this.side),this.vertexColors===!0&&(n.vertexColors=!0),this.opacity<1&&(n.opacity=this.opacity),this.transparent===!0&&(n.transparent=!0),this.blendSrc!==wc&&(n.blendSrc=this.blendSrc),this.blendDst!==Rc&&(n.blendDst=this.blendDst),this.blendEquation!==Mc&&(n.blendEquation=this.blendEquation),this.blendSrcAlpha!==null&&(n.blendSrcAlpha=this.blendSrcAlpha),this.blendDstAlpha!==null&&(n.blendDstAlpha=this.blendDstAlpha),this.blendEquationAlpha!==null&&(n.blendEquationAlpha=this.blendEquationAlpha),this.blendColor&&this.blendColor.isColor&&(n.blendColor=this.blendColor.getHex()),this.blendAlpha!==0&&(n.blendAlpha=this.blendAlpha),this.depthFunc!==ys&&(n.depthFunc=this.depthFunc),this.depthTest===!1&&(n.depthTest=this.depthTest),this.depthWrite===!1&&(n.depthWrite=this.depthWrite),this.colorWrite===!1&&(n.colorWrite=this.colorWrite),this.stencilWriteMask!==255&&(n.stencilWriteMask=this.stencilWriteMask),this.stencilFunc!==zc&&(n.stencilFunc=this.stencilFunc),this.stencilRef!==0&&(n.stencilRef=this.stencilRef),this.stencilFuncMask!==255&&(n.stencilFuncMask=this.stencilFuncMask),this.stencilFail!==Fi&&(n.stencilFail=this.stencilFail),this.stencilZFail!==Fi&&(n.stencilZFail=this.stencilZFail),this.stencilZPass!==Fi&&(n.stencilZPass=this.stencilZPass),this.stencilWrite===!0&&(n.stencilWrite=this.stencilWrite),this.rotation!==void 0&&this.rotation!==0&&(n.rotation=this.rotation),this.polygonOffset===!0&&(n.polygonOffset=!0),this.polygonOffsetFactor!==0&&(n.polygonOffsetFactor=this.polygonOffsetFactor),this.polygonOffsetUnits!==0&&(n.polygonOffsetUnits=this.polygonOffsetUnits),this.linewidth!==void 0&&this.linewidth!==1&&(n.linewidth=this.linewidth),this.dashSize!==void 0&&(n.dashSize=this.dashSize),this.gapSize!==void 0&&(n.gapSize=this.gapSize),this.scale!==void 0&&(n.scale=this.scale),this.dithering===!0&&(n.dithering=!0),this.alphaTest>0&&(n.alphaTest=this.alphaTest),this.alphaHash===!0&&(n.alphaHash=!0),this.alphaToCoverage===!0&&(n.alphaToCoverage=!0),this.premultipliedAlpha===!0&&(n.premultipliedAlpha=!0),this.forceSinglePass===!0&&(n.forceSinglePass=!0),this.wireframe===!0&&(n.wireframe=!0),this.wireframeLinewidth>1&&(n.wireframeLinewidth=this.wireframeLinewidth),this.wireframeLinecap!=="round"&&(n.wireframeLinecap=this.wireframeLinecap),this.wireframeLinejoin!=="round"&&(n.wireframeLinejoin=this.wireframeLinejoin),this.flatShading===!0&&(n.flatShading=!0),this.visible===!1&&(n.visible=!1),this.toneMapped===!1&&(n.toneMapped=!1),this.fog===!1&&(n.fog=!1),Object.keys(this.userData).length>0&&(n.userData=this.userData);function i(r){let s=[];for(let c in r){let l=r[c];delete l.metadata,s.push(l)}return s}if(t){let r=i(e.textures),s=i(e.images);r.length>0&&(n.textures=r),s.length>0&&(n.images=s)}return n}clone(){return new this.constructor().copy(this)}copy(e){this.name=e.name,this.blending=e.blending,this.side=e.side,this.vertexColors=e.vertexColors,this.opacity=e.opacity,this.transparent=e.transparent,this.blendSrc=e.blendSrc,this.blendDst=e.blendDst,this.blendEquation=e.blendEquation,this.blendSrcAlpha=e.blendSrcAlpha,this.blendDstAlpha=e.blendDstAlpha,this.blendEquationAlpha=e.blendEquationAlpha,this.blendColor.copy(e.blendColor),this.blendAlpha=e.blendAlpha,this.depthFunc=e.depthFunc,this.depthTest=e.depthTest,this.depthWrite=e.depthWrite,this.stencilWriteMask=e.stencilWriteMask,this.stencilFunc=e.stencilFunc,this.stencilRef=e.stencilRef,this.stencilFuncMask=e.stencilFuncMask,this.stencilFail=e.stencilFail,this.stencilZFail=e.stencilZFail,this.stencilZPass=e.stencilZPass,this.stencilWrite=e.stencilWrite;let t=e.clippingPlanes,n=null;if(t!==null){let i=t.length;n=new Array(i);for(let r=0;r!==i;++r)n[r]=t[r].clone()}return this.clippingPlanes=n,this.clipIntersection=e.clipIntersection,this.clipShadows=e.clipShadows,this.shadowSide=e.shadowSide,this.colorWrite=e.colorWrite,this.precision=e.precision,this.polygonOffset=e.polygonOffset,this.polygonOffsetFactor=e.polygonOffsetFactor,this.polygonOffsetUnits=e.polygonOffsetUnits,this.dithering=e.dithering,this.alphaTest=e.alphaTest,this.alphaHash=e.alphaHash,this.alphaToCoverage=e.alphaToCoverage,this.premultipliedAlpha=e.premultipliedAlpha,this.forceSinglePass=e.forceSinglePass,this.visible=e.visible,this.toneMapped=e.toneMapped,this.userData=JSON.parse(JSON.stringify(e.userData)),this}dispose(){this.dispatchEvent({type:"dispose"})}set needsUpdate(e){e===!0&&this.version++}onBuild(){console.warn("Material: onBuild() has been removed.")}},Gt=class extends Kt{static get type(){return"MeshBasicMaterial"}constructor(e){super(),this.isMeshBasicMaterial=!0,this.color=new _e(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new zt,this.combine=sa,this.reflectivity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.specularMap=e.specularMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.combine=e.combine,this.reflectivity=e.reflectivity,this.refractionRatio=e.refractionRatio,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.fog=e.fog,this}};var Ot=new H,Zr=new ze,ft=class{constructor(e,t,n=!1){if(Array.isArray(e))throw new TypeError("THREE.BufferAttribute: array should be a Typed Array.");this.isBufferAttribute=!0,this.name="",this.array=e,this.itemSize=t,this.count=e!==void 0?e.length/t:0,this.normalized=n,this.usage=Uo,this.updateRanges=[],this.gpuType=oa,this.version=0}onUploadCallback(){}set needsUpdate(e){e===!0&&this.version++}setUsage(e){return this.usage=e,this}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}copy(e){return this.name=e.name,this.array=new e.array.constructor(e.array),this.itemSize=e.itemSize,this.count=e.count,this.normalized=e.normalized,this.usage=e.usage,this.gpuType=e.gpuType,this}copyAt(e,t,n){e*=this.itemSize,n*=t.itemSize;for(let i=0,r=this.itemSize;i<r;i++)this.array[e+i]=t.array[n+i];return this}copyArray(e){return this.array.set(e),this}applyMatrix3(e){if(this.itemSize===2)for(let t=0,n=this.count;t<n;t++)Zr.fromBufferAttribute(this,t),Zr.applyMatrix3(e),this.setXY(t,Zr.x,Zr.y);else if(this.itemSize===3)for(let t=0,n=this.count;t<n;t++)Ot.fromBufferAttribute(this,t),Ot.applyMatrix3(e),this.setXYZ(t,Ot.x,Ot.y,Ot.z);return this}applyMatrix4(e){for(let t=0,n=this.count;t<n;t++)Ot.fromBufferAttribute(this,t),Ot.applyMatrix4(e),this.setXYZ(t,Ot.x,Ot.y,Ot.z);return this}applyNormalMatrix(e){for(let t=0,n=this.count;t<n;t++)Ot.fromBufferAttribute(this,t),Ot.applyNormalMatrix(e),this.setXYZ(t,Ot.x,Ot.y,Ot.z);return this}transformDirection(e){for(let t=0,n=this.count;t<n;t++)Ot.fromBufferAttribute(this,t),Ot.transformDirection(e),this.setXYZ(t,Ot.x,Ot.y,Ot.z);return this}set(e,t=0){return this.array.set(e,t),this}getComponent(e,t){let n=this.array[e*this.itemSize+t];return this.normalized&&(n=Sn(n,this.array)),n}setComponent(e,t,n){return this.normalized&&(n=xt(n,this.array)),this.array[e*this.itemSize+t]=n,this}getX(e){let t=this.array[e*this.itemSize];return this.normalized&&(t=Sn(t,this.array)),t}setX(e,t){return this.normalized&&(t=xt(t,this.array)),this.array[e*this.itemSize]=t,this}getY(e){let t=this.array[e*this.itemSize+1];return this.normalized&&(t=Sn(t,this.array)),t}setY(e,t){return this.normalized&&(t=xt(t,this.array)),this.array[e*this.itemSize+1]=t,this}getZ(e){let t=this.array[e*this.itemSize+2];return this.normalized&&(t=Sn(t,this.array)),t}setZ(e,t){return this.normalized&&(t=xt(t,this.array)),this.array[e*this.itemSize+2]=t,this}getW(e){let t=this.array[e*this.itemSize+3];return this.normalized&&(t=Sn(t,this.array)),t}setW(e,t){return this.normalized&&(t=xt(t,this.array)),this.array[e*this.itemSize+3]=t,this}setXY(e,t,n){return e*=this.itemSize,this.normalized&&(t=xt(t,this.array),n=xt(n,this.array)),this.array[e+0]=t,this.array[e+1]=n,this}setXYZ(e,t,n,i){return e*=this.itemSize,this.normalized&&(t=xt(t,this.array),n=xt(n,this.array),i=xt(i,this.array)),this.array[e+0]=t,this.array[e+1]=n,this.array[e+2]=i,this}setXYZW(e,t,n,i,r){return e*=this.itemSize,this.normalized&&(t=xt(t,this.array),n=xt(n,this.array),i=xt(i,this.array),r=xt(r,this.array)),this.array[e+0]=t,this.array[e+1]=n,this.array[e+2]=i,this.array[e+3]=r,this}onUpload(e){return this.onUploadCallback=e,this}clone(){return new this.constructor(this.array,this.itemSize).copy(this)}toJSON(){let e={itemSize:this.itemSize,type:this.array.constructor.name,array:Array.from(this.array),normalized:this.normalized};return this.name!==""&&(e.name=this.name),this.usage!==Uo&&(e.usage=this.usage),e}};var br=class extends ft{constructor(e,t,n){super(new Uint16Array(e),t,n)}};var Wo=class extends ft{constructor(e,t,n){super(new Uint32Array(e),t,n)}};var ve=class extends ft{constructor(e,t,n){super(new Float32Array(e),t,n)}},Mh=0,dn=new Ae,Ro=new mt,qi=new H,on=new pn,pr=new pn,Ut=new H,Ve=class o extends er{constructor(){super(),this.isBufferGeometry=!0,Object.defineProperty(this,"id",{value:Mh++}),this.uuid=Mn(),this.name="",this.type="BufferGeometry",this.index=null,this.indirect=null,this.attributes={},this.morphAttributes={},this.morphTargetsRelative=!1,this.groups=[],this.boundingBox=null,this.boundingSphere=null,this.drawRange={start:0,count:1/0},this.userData={}}getIndex(){return this.index}setIndex(e){return Array.isArray(e)?this.index=new(mh(e)?Wo:br)(e,1):this.index=e,this}setIndirect(e){return this.indirect=e,this}getIndirect(){return this.indirect}getAttribute(e){return this.attributes[e]}setAttribute(e,t){return this.attributes[e]=t,this}deleteAttribute(e){return delete this.attributes[e],this}hasAttribute(e){return this.attributes[e]!==void 0}addGroup(e,t,n=0){this.groups.push({start:e,count:t,materialIndex:n})}clearGroups(){this.groups=[]}setDrawRange(e,t){this.drawRange.start=e,this.drawRange.count=t}applyMatrix4(e){let t=this.attributes.position;t!==void 0&&(t.applyMatrix4(e),t.needsUpdate=!0);let n=this.attributes.normal;if(n!==void 0){let r=new qe().getNormalMatrix(e);n.applyNormalMatrix(r),n.needsUpdate=!0}let i=this.attributes.tangent;return i!==void 0&&(i.transformDirection(e),i.needsUpdate=!0),this.boundingBox!==null&&this.computeBoundingBox(),this.boundingSphere!==null&&this.computeBoundingSphere(),this}applyQuaternion(e){return dn.makeRotationFromQuaternion(e),this.applyMatrix4(dn),this}rotateX(e){return dn.makeRotationX(e),this.applyMatrix4(dn),this}rotateY(e){return dn.makeRotationY(e),this.applyMatrix4(dn),this}rotateZ(e){return dn.makeRotationZ(e),this.applyMatrix4(dn),this}translate(e,t,n){return dn.makeTranslation(e,t,n),this.applyMatrix4(dn),this}scale(e,t,n){return dn.makeScale(e,t,n),this.applyMatrix4(dn),this}lookAt(e){return Ro.lookAt(e),Ro.updateMatrix(),this.applyMatrix4(Ro.matrix),this}center(){return this.computeBoundingBox(),this.boundingBox.getCenter(qi).negate(),this.translate(qi.x,qi.y,qi.z),this}setFromPoints(e){let t=this.getAttribute("position");if(t===void 0){let n=[];for(let i=0,r=e.length;i<r;i++){let s=e[i];n.push(s.x,s.y,s.z||0)}this.setAttribute("position",new ve(n,3))}else{for(let n=0,i=t.count;n<i;n++){let r=e[n];t.setXYZ(n,r.x,r.y,r.z||0)}e.length>t.count&&console.warn("THREE.BufferGeometry: Buffer size too small for points data. Use .dispose() and create a new geometry."),t.needsUpdate=!0}return this}computeBoundingBox(){this.boundingBox===null&&(this.boundingBox=new pn);let e=this.attributes.position,t=this.morphAttributes.position;if(e&&e.isGLBufferAttribute){console.error("THREE.BufferGeometry.computeBoundingBox(): GLBufferAttribute requires a manual bounding box.",this),this.boundingBox.set(new H(-1/0,-1/0,-1/0),new H(1/0,1/0,1/0));return}if(e!==void 0){if(this.boundingBox.setFromBufferAttribute(e),t)for(let n=0,i=t.length;n<i;n++){let r=t[n];on.setFromBufferAttribute(r),this.morphTargetsRelative?(Ut.addVectors(this.boundingBox.min,on.min),this.boundingBox.expandByPoint(Ut),Ut.addVectors(this.boundingBox.max,on.max),this.boundingBox.expandByPoint(Ut)):(this.boundingBox.expandByPoint(on.min),this.boundingBox.expandByPoint(on.max))}}else this.boundingBox.makeEmpty();(isNaN(this.boundingBox.min.x)||isNaN(this.boundingBox.min.y)||isNaN(this.boundingBox.min.z))&&console.error('THREE.BufferGeometry.computeBoundingBox(): Computed min/max have NaN values. The "position" attribute is likely to have NaN values.',this)}computeBoundingSphere(){this.boundingSphere===null&&(this.boundingSphere=new ln);let e=this.attributes.position,t=this.morphAttributes.position;if(e&&e.isGLBufferAttribute){console.error("THREE.BufferGeometry.computeBoundingSphere(): GLBufferAttribute requires a manual bounding sphere.",this),this.boundingSphere.set(new H,1/0);return}if(e){let n=this.boundingSphere.center;if(on.setFromBufferAttribute(e),t)for(let r=0,s=t.length;r<s;r++){let c=t[r];pr.setFromBufferAttribute(c),this.morphTargetsRelative?(Ut.addVectors(on.min,pr.min),on.expandByPoint(Ut),Ut.addVectors(on.max,pr.max),on.expandByPoint(Ut)):(on.expandByPoint(pr.min),on.expandByPoint(pr.max))}on.getCenter(n);let i=0;for(let r=0,s=e.count;r<s;r++)Ut.fromBufferAttribute(e,r),i=Math.max(i,n.distanceToSquared(Ut));if(t)for(let r=0,s=t.length;r<s;r++){let c=t[r],l=this.morphTargetsRelative;for(let a=0,u=c.count;a<u;a++)Ut.fromBufferAttribute(c,a),l&&(qi.fromBufferAttribute(e,a),Ut.add(qi)),i=Math.max(i,n.distanceToSquared(Ut))}this.boundingSphere.radius=Math.sqrt(i),isNaN(this.boundingSphere.radius)&&console.error('THREE.BufferGeometry.computeBoundingSphere(): Computed radius is NaN. The "position" attribute is likely to have NaN values.',this)}}computeTangents(){let e=this.index,t=this.attributes;if(e===null||t.position===void 0||t.normal===void 0||t.uv===void 0){console.error("THREE.BufferGeometry: .computeTangents() failed. Missing required attributes (index, position, normal or uv)");return}let n=t.position,i=t.normal,r=t.uv;this.hasAttribute("tangent")===!1&&this.setAttribute("tangent",new ft(new Float32Array(4*n.count),4));let s=this.getAttribute("tangent"),c=[],l=[];for(let w=0;w<n.count;w++)c[w]=new H,l[w]=new H;let a=new H,u=new H,h=new H,f=new ze,d=new ze,p=new ze,g=new H,m=new H;function y(w,E,D){a.fromBufferAttribute(n,w),u.fromBufferAttribute(n,E),h.fromBufferAttribute(n,D),f.fromBufferAttribute(r,w),d.fromBufferAttribute(r,E),p.fromBufferAttribute(r,D),u.sub(a),h.sub(a),d.sub(f),p.sub(f);let N=1/(d.x*p.y-p.x*d.y);isFinite(N)&&(g.copy(u).multiplyScalar(p.y).addScaledVector(h,-d.y).multiplyScalar(N),m.copy(h).multiplyScalar(d.x).addScaledVector(u,-p.x).multiplyScalar(N),c[w].add(g),c[E].add(g),c[D].add(g),l[w].add(m),l[E].add(m),l[D].add(m))}let _=this.groups;_.length===0&&(_=[{start:0,count:e.count}]);for(let w=0,E=_.length;w<E;++w){let D=_[w],N=D.start,O=D.count;for(let B=N,k=N+O;B<k;B+=3)y(e.getX(B+0),e.getX(B+1),e.getX(B+2))}let x=new H,v=new H,T=new H,I=new H;function S(w){T.fromBufferAttribute(i,w),I.copy(T);let E=c[w];x.copy(E),x.sub(T.multiplyScalar(T.dot(E))).normalize(),v.crossVectors(I,E);let N=v.dot(l[w])<0?-1:1;s.setXYZW(w,x.x,x.y,x.z,N)}for(let w=0,E=_.length;w<E;++w){let D=_[w],N=D.start,O=D.count;for(let B=N,k=N+O;B<k;B+=3)S(e.getX(B+0)),S(e.getX(B+1)),S(e.getX(B+2))}}computeVertexNormals(){let e=this.index,t=this.getAttribute("position");if(t!==void 0){let n=this.getAttribute("normal");if(n===void 0)n=new ft(new Float32Array(t.count*3),3),this.setAttribute("normal",n);else for(let f=0,d=n.count;f<d;f++)n.setXYZ(f,0,0,0);let i=new H,r=new H,s=new H,c=new H,l=new H,a=new H,u=new H,h=new H;if(e)for(let f=0,d=e.count;f<d;f+=3){let p=e.getX(f+0),g=e.getX(f+1),m=e.getX(f+2);i.fromBufferAttribute(t,p),r.fromBufferAttribute(t,g),s.fromBufferAttribute(t,m),u.subVectors(s,r),h.subVectors(i,r),u.cross(h),c.fromBufferAttribute(n,p),l.fromBufferAttribute(n,g),a.fromBufferAttribute(n,m),c.add(u),l.add(u),a.add(u),n.setXYZ(p,c.x,c.y,c.z),n.setXYZ(g,l.x,l.y,l.z),n.setXYZ(m,a.x,a.y,a.z)}else for(let f=0,d=t.count;f<d;f+=3)i.fromBufferAttribute(t,f+0),r.fromBufferAttribute(t,f+1),s.fromBufferAttribute(t,f+2),u.subVectors(s,r),h.subVectors(i,r),u.cross(h),n.setXYZ(f+0,u.x,u.y,u.z),n.setXYZ(f+1,u.x,u.y,u.z),n.setXYZ(f+2,u.x,u.y,u.z);this.normalizeNormals(),n.needsUpdate=!0}}normalizeNormals(){let e=this.attributes.normal;for(let t=0,n=e.count;t<n;t++)Ut.fromBufferAttribute(e,t),Ut.normalize(),e.setXYZ(t,Ut.x,Ut.y,Ut.z)}toNonIndexed(){function e(c,l){let a=c.array,u=c.itemSize,h=c.normalized,f=new a.constructor(l.length*u),d=0,p=0;for(let g=0,m=l.length;g<m;g++){c.isInterleavedBufferAttribute?d=l[g]*c.data.stride+c.offset:d=l[g]*u;for(let y=0;y<u;y++)f[p++]=a[d++]}return new ft(f,u,h)}if(this.index===null)return console.warn("THREE.BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed."),this;let t=new o,n=this.index.array,i=this.attributes;for(let c in i){let l=i[c],a=e(l,n);t.setAttribute(c,a)}let r=this.morphAttributes;for(let c in r){let l=[],a=r[c];for(let u=0,h=a.length;u<h;u++){let f=a[u],d=e(f,n);l.push(d)}t.morphAttributes[c]=l}t.morphTargetsRelative=this.morphTargetsRelative;let s=this.groups;for(let c=0,l=s.length;c<l;c++){let a=s[c];t.addGroup(a.start,a.count,a.materialIndex)}return t}toJSON(){let e={metadata:{version:4.6,type:"BufferGeometry",generator:"BufferGeometry.toJSON"}};if(e.uuid=this.uuid,e.type=this.type,this.name!==""&&(e.name=this.name),Object.keys(this.userData).length>0&&(e.userData=this.userData),this.parameters!==void 0){let l=this.parameters;for(let a in l)l[a]!==void 0&&(e[a]=l[a]);return e}e.data={attributes:{}};let t=this.index;t!==null&&(e.data.index={type:t.array.constructor.name,array:Array.prototype.slice.call(t.array)});let n=this.attributes;for(let l in n){let a=n[l];e.data.attributes[l]=a.toJSON(e.data)}let i={},r=!1;for(let l in this.morphAttributes){let a=this.morphAttributes[l],u=[];for(let h=0,f=a.length;h<f;h++){let d=a[h];u.push(d.toJSON(e.data))}u.length>0&&(i[l]=u,r=!0)}r&&(e.data.morphAttributes=i,e.data.morphTargetsRelative=this.morphTargetsRelative);let s=this.groups;s.length>0&&(e.data.groups=JSON.parse(JSON.stringify(s)));let c=this.boundingSphere;return c!==null&&(e.data.boundingSphere={center:c.center.toArray(),radius:c.radius}),e}clone(){return new this.constructor().copy(this)}copy(e){this.index=null,this.attributes={},this.morphAttributes={},this.groups=[],this.boundingBox=null,this.boundingSphere=null;let t={};this.name=e.name;let n=e.index;n!==null&&this.setIndex(n.clone(t));let i=e.attributes;for(let a in i){let u=i[a];this.setAttribute(a,u.clone(t))}let r=e.morphAttributes;for(let a in r){let u=[],h=r[a];for(let f=0,d=h.length;f<d;f++)u.push(h[f].clone(t));this.morphAttributes[a]=u}this.morphTargetsRelative=e.morphTargetsRelative;let s=e.groups;for(let a=0,u=s.length;a<u;a++){let h=s[a];this.addGroup(h.start,h.count,h.materialIndex)}let c=e.boundingBox;c!==null&&(this.boundingBox=c.clone());let l=e.boundingSphere;return l!==null&&(this.boundingSphere=l.clone()),this.drawRange.start=e.drawRange.start,this.drawRange.count=e.drawRange.count,this.userData=e.userData,this}dispose(){this.dispatchEvent({type:"dispose"})}},nl=new Ae,_i=new tr,Jr=new ln,il=new H,$r=new H,Qr=new H,es=new H,Co=new H,ts=new H,rl=new H,ns=new H,lt=class extends mt{constructor(e=new Ve,t=new Gt){super(),this.isMesh=!0,this.type="Mesh",this.geometry=e,this.material=t,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),e.morphTargetInfluences!==void 0&&(this.morphTargetInfluences=e.morphTargetInfluences.slice()),e.morphTargetDictionary!==void 0&&(this.morphTargetDictionary=Object.assign({},e.morphTargetDictionary)),this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this}updateMorphTargets(){let t=this.geometry.morphAttributes,n=Object.keys(t);if(n.length>0){let i=t[n[0]];if(i!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,s=i.length;r<s;r++){let c=i[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[c]=r}}}}getVertexPosition(e,t){let n=this.geometry,i=n.attributes.position,r=n.morphAttributes.position,s=n.morphTargetsRelative;t.fromBufferAttribute(i,e);let c=this.morphTargetInfluences;if(r&&c){ts.set(0,0,0);for(let l=0,a=r.length;l<a;l++){let u=c[l],h=r[l];u!==0&&(Co.fromBufferAttribute(h,e),s?ts.addScaledVector(Co,u):ts.addScaledVector(Co.sub(t),u))}t.add(ts)}return t}raycast(e,t){let n=this.geometry,i=this.material,r=this.matrixWorld;i!==void 0&&(n.boundingSphere===null&&n.computeBoundingSphere(),Jr.copy(n.boundingSphere),Jr.applyMatrix4(r),_i.copy(e.ray).recast(e.near),!(Jr.containsPoint(_i.origin)===!1&&(_i.intersectSphere(Jr,il)===null||_i.origin.distanceToSquared(il)>(e.far-e.near)**2))&&(nl.copy(r).invert(),_i.copy(e.ray).applyMatrix4(nl),!(n.boundingBox!==null&&_i.intersectsBox(n.boundingBox)===!1)&&this._computeIntersections(e,t,_i)))}_computeIntersections(e,t,n){let i,r=this.geometry,s=this.material,c=r.index,l=r.attributes.position,a=r.attributes.uv,u=r.attributes.uv1,h=r.attributes.normal,f=r.groups,d=r.drawRange;if(c!==null)if(Array.isArray(s))for(let p=0,g=f.length;p<g;p++){let m=f[p],y=s[m.materialIndex],_=Math.max(m.start,d.start),x=Math.min(c.count,Math.min(m.start+m.count,d.start+d.count));for(let v=_,T=x;v<T;v+=3){let I=c.getX(v),S=c.getX(v+1),w=c.getX(v+2);i=is(this,y,e,n,a,u,h,I,S,w),i&&(i.faceIndex=Math.floor(v/3),i.face.materialIndex=m.materialIndex,t.push(i))}}else{let p=Math.max(0,d.start),g=Math.min(c.count,d.start+d.count);for(let m=p,y=g;m<y;m+=3){let _=c.getX(m),x=c.getX(m+1),v=c.getX(m+2);i=is(this,s,e,n,a,u,h,_,x,v),i&&(i.faceIndex=Math.floor(m/3),t.push(i))}}else if(l!==void 0)if(Array.isArray(s))for(let p=0,g=f.length;p<g;p++){let m=f[p],y=s[m.materialIndex],_=Math.max(m.start,d.start),x=Math.min(l.count,Math.min(m.start+m.count,d.start+d.count));for(let v=_,T=x;v<T;v+=3){let I=v,S=v+1,w=v+2;i=is(this,y,e,n,a,u,h,I,S,w),i&&(i.faceIndex=Math.floor(v/3),i.face.materialIndex=m.materialIndex,t.push(i))}}else{let p=Math.max(0,d.start),g=Math.min(l.count,d.start+d.count);for(let m=p,y=g;m<y;m+=3){let _=m,x=m+1,v=m+2;i=is(this,s,e,n,a,u,h,_,x,v),i&&(i.faceIndex=Math.floor(m/3),t.push(i))}}}};function wh(o,e,t,n,i,r,s,c){let l;if(e.side===Ps?l=n.intersectTriangle(s,r,i,!0,c):l=n.intersectTriangle(i,r,s,e.side===wn,c),l===null)return null;ns.copy(c),ns.applyMatrix4(o.matrixWorld);let a=t.ray.origin.distanceTo(ns);return a<t.near||a>t.far?null:{distance:a,point:ns.clone(),object:o}}function is(o,e,t,n,i,r,s,c,l,a){o.getVertexPosition(c,$r),o.getVertexPosition(l,Qr),o.getVertexPosition(a,es);let u=wh(o,e,t,n,$r,Qr,es,rl);if(u){let h=new H;si.getBarycoord(rl,$r,Qr,es,h),i&&(u.uv=si.getInterpolatedAttribute(i,c,l,a,h,new ze)),r&&(u.uv1=si.getInterpolatedAttribute(r,c,l,a,h,new ze)),s&&(u.normal=si.getInterpolatedAttribute(s,c,l,a,h,new H),u.normal.dot(n.direction)>0&&u.normal.multiplyScalar(-1));let f={a:c,b:l,c:a,normal:new H,materialIndex:0};si.getNormal($r,Qr,es,f.normal),u.face=f,u.barycoord=h}return u}var vs=class o extends Ve{constructor(e=1,t=1,n=1,i=1,r=1,s=1){super(),this.type="BoxGeometry",this.parameters={width:e,height:t,depth:n,widthSegments:i,heightSegments:r,depthSegments:s};let c=this;i=Math.floor(i),r=Math.floor(r),s=Math.floor(s);let l=[],a=[],u=[],h=[],f=0,d=0;p("z","y","x",-1,-1,n,t,e,s,r,0),p("z","y","x",1,-1,n,t,-e,s,r,1),p("x","z","y",1,1,e,n,t,i,s,2),p("x","z","y",1,-1,e,n,-t,i,s,3),p("x","y","z",1,-1,e,t,n,i,r,4),p("x","y","z",-1,-1,e,t,-n,i,r,5),this.setIndex(l),this.setAttribute("position",new ve(a,3)),this.setAttribute("normal",new ve(u,3)),this.setAttribute("uv",new ve(h,2));function p(g,m,y,_,x,v,T,I,S,w,E){let D=v/S,N=T/w,O=v/2,B=T/2,k=I/2,Y=S+1,X=w+1,j=0,J=0,K=new H;for(let re=0;re<X;re++){let se=re*N-B;for(let le=0;le<Y;le++){let te=le*D-O;K[g]=te*_,K[m]=se*x,K[y]=k,a.push(K.x,K.y,K.z),K[g]=0,K[m]=0,K[y]=I>0?1:-1,u.push(K.x,K.y,K.z),h.push(le/S),h.push(1-re/w),j+=1}}for(let re=0;re<w;re++)for(let se=0;se<S;se++){let le=f+se+Y*re,te=f+se+Y*(re+1),he=f+(se+1)+Y*(re+1),W=f+(se+1)+Y*re;l.push(le,te,W),l.push(te,he,W),J+=6}c.addGroup(d,J,E),d+=J,f+=j}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new o(e.width,e.height,e.depth,e.widthSegments,e.heightSegments,e.depthSegments)}};function Rh(o){let e={};for(let t in o){e[t]={};for(let n in o[t]){let i=o[t][n];i&&(i.isColor||i.isMatrix3||i.isMatrix4||i.isVector2||i.isVector3||i.isVector4||i.isTexture||i.isQuaternion)?i.isRenderTargetTexture?(console.warn("UniformsUtils: Textures of render targets cannot be cloned via cloneUniforms() or mergeUniforms()."),e[t][n]=null):e[t][n]=i.clone():Array.isArray(i)?e[t][n]=i.slice():e[t][n]=i}}return e}function $t(o){let e={};for(let t=0;t<o.length;t++){let n=Rh(o[t]);for(let i in n)e[i]=n[i]}return e}var xs=class extends mt{constructor(){super(),this.isCamera=!0,this.type="Camera",this.matrixWorldInverse=new Ae,this.projectionMatrix=new Ae,this.projectionMatrixInverse=new Ae,this.coordinateSystem=Ti}copy(e,t){return super.copy(e,t),this.matrixWorldInverse.copy(e.matrixWorldInverse),this.projectionMatrix.copy(e.projectionMatrix),this.projectionMatrixInverse.copy(e.projectionMatrixInverse),this.coordinateSystem=e.coordinateSystem,this}getWorldDirection(e){return super.getWorldDirection(e).negate()}updateMatrixWorld(e){super.updateMatrixWorld(e),this.matrixWorldInverse.copy(this.matrixWorld).invert()}updateWorldMatrix(e,t){super.updateWorldMatrix(e,t),this.matrixWorldInverse.copy(this.matrixWorld).invert()}clone(){return new this.constructor().copy(this)}},ii=new H,sl=new ze,ol=new ze,Rn=class extends xs{constructor(e=50,t=1,n=.1,i=2e3){super(),this.isPerspectiveCamera=!0,this.type="PerspectiveCamera",this.fov=e,this.zoom=1,this.near=n,this.far=i,this.focus=10,this.aspect=t,this.view=null,this.filmGauge=35,this.filmOffset=0,this.updateProjectionMatrix()}copy(e,t){return super.copy(e,t),this.fov=e.fov,this.zoom=e.zoom,this.near=e.near,this.far=e.far,this.focus=e.focus,this.aspect=e.aspect,this.view=e.view===null?null:Object.assign({},e.view),this.filmGauge=e.filmGauge,this.filmOffset=e.filmOffset,this}setFocalLength(e){let t=.5*this.getFilmHeight()/e;this.fov=_r*2*Math.atan(t),this.updateProjectionMatrix()}getFocalLength(){let e=Math.tan(Zi*.5*this.fov);return .5*this.getFilmHeight()/e}getEffectiveFOV(){return _r*2*Math.atan(Math.tan(Zi*.5*this.fov)/this.zoom)}getFilmWidth(){return this.filmGauge*Math.min(this.aspect,1)}getFilmHeight(){return this.filmGauge/Math.max(this.aspect,1)}getViewBounds(e,t,n){ii.set(-1,-1,.5).applyMatrix4(this.projectionMatrixInverse),t.set(ii.x,ii.y).multiplyScalar(-e/ii.z),ii.set(1,1,.5).applyMatrix4(this.projectionMatrixInverse),n.set(ii.x,ii.y).multiplyScalar(-e/ii.z)}getViewSize(e,t){return this.getViewBounds(e,sl,ol),t.subVectors(ol,sl)}setViewOffset(e,t,n,i,r,s){this.aspect=e/t,this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=e,this.view.fullHeight=t,this.view.offsetX=n,this.view.offsetY=i,this.view.width=r,this.view.height=s,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let e=this.near,t=e*Math.tan(Zi*.5*this.fov)/this.zoom,n=2*t,i=this.aspect*n,r=-.5*i,s=this.view;if(this.view!==null&&this.view.enabled){let l=s.fullWidth,a=s.fullHeight;r+=s.offsetX*i/l,t-=s.offsetY*n/a,i*=s.width/l,n*=s.height/a}let c=this.filmOffset;c!==0&&(r+=e*c/this.getFilmWidth()),this.projectionMatrix.makePerspective(r,r+i,t,t-n,e,this.far,this.coordinateSystem),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(e){let t=super.toJSON(e);return t.object.fov=this.fov,t.object.zoom=this.zoom,t.object.near=this.near,t.object.far=this.far,t.object.focus=this.focus,t.object.aspect=this.aspect,this.view!==null&&(t.object.view=Object.assign({},this.view)),t.object.filmGauge=this.filmGauge,t.object.filmOffset=this.filmOffset,t}};var Io=new H,Ch=new H,Ih=new qe,ri=class{constructor(e=new H(1,0,0),t=0){this.isPlane=!0,this.normal=e,this.constant=t}set(e,t){return this.normal.copy(e),this.constant=t,this}setComponents(e,t,n,i){return this.normal.set(e,t,n),this.constant=i,this}setFromNormalAndCoplanarPoint(e,t){return this.normal.copy(e),this.constant=-t.dot(this.normal),this}setFromCoplanarPoints(e,t,n){let i=Io.subVectors(n,t).cross(Ch.subVectors(e,t)).normalize();return this.setFromNormalAndCoplanarPoint(i,e),this}copy(e){return this.normal.copy(e.normal),this.constant=e.constant,this}normalize(){let e=1/this.normal.length();return this.normal.multiplyScalar(e),this.constant*=e,this}negate(){return this.constant*=-1,this.normal.negate(),this}distanceToPoint(e){return this.normal.dot(e)+this.constant}distanceToSphere(e){return this.distanceToPoint(e.center)-e.radius}projectPoint(e,t){return t.copy(e).addScaledVector(this.normal,-this.distanceToPoint(e))}intersectLine(e,t){let n=e.delta(Io),i=this.normal.dot(n);if(i===0)return this.distanceToPoint(e.start)===0?t.copy(e.start):null;let r=-(e.start.dot(this.normal)+this.constant)/i;return r<0||r>1?null:t.copy(e.start).addScaledVector(n,r)}intersectsLine(e){let t=this.distanceToPoint(e.start),n=this.distanceToPoint(e.end);return t<0&&n>0||n<0&&t>0}intersectsBox(e){return e.intersectsPlane(this)}intersectsSphere(e){return e.intersectsPlane(this)}coplanarPoint(e){return e.copy(this.normal).multiplyScalar(-this.constant)}applyMatrix4(e,t){let n=t||Ih.getNormalMatrix(e),i=this.coplanarPoint(Io).applyMatrix4(e),r=this.normal.applyMatrix3(n).normalize();return this.constant=-i.dot(r),this}translate(e){return this.constant-=e.dot(this.normal),this}equals(e){return e.normal.equals(this.normal)&&e.constant===this.constant}clone(){return new this.constructor().copy(this)}},bi=new ln,rs=new H,Xo=class{constructor(e=new ri,t=new ri,n=new ri,i=new ri,r=new ri,s=new ri){this.planes=[e,t,n,i,r,s]}set(e,t,n,i,r,s){let c=this.planes;return c[0].copy(e),c[1].copy(t),c[2].copy(n),c[3].copy(i),c[4].copy(r),c[5].copy(s),this}copy(e){let t=this.planes;for(let n=0;n<6;n++)t[n].copy(e.planes[n]);return this}setFromProjectionMatrix(e,t=Ti){let n=this.planes,i=e.elements,r=i[0],s=i[1],c=i[2],l=i[3],a=i[4],u=i[5],h=i[6],f=i[7],d=i[8],p=i[9],g=i[10],m=i[11],y=i[12],_=i[13],x=i[14],v=i[15];if(n[0].setComponents(l-r,f-a,m-d,v-y).normalize(),n[1].setComponents(l+r,f+a,m+d,v+y).normalize(),n[2].setComponents(l+s,f+u,m+p,v+_).normalize(),n[3].setComponents(l-s,f-u,m-p,v-_).normalize(),n[4].setComponents(l-c,f-h,m-g,v-x).normalize(),t===Ti)n[5].setComponents(l+c,f+h,m+g,v+x).normalize();else if(t===Bo)n[5].setComponents(c,h,g,x).normalize();else throw new Error("THREE.Frustum.setFromProjectionMatrix(): Invalid coordinate system: "+t);return this}intersectsObject(e){if(e.boundingSphere!==void 0)e.boundingSphere===null&&e.computeBoundingSphere(),bi.copy(e.boundingSphere).applyMatrix4(e.matrixWorld);else{let t=e.geometry;t.boundingSphere===null&&t.computeBoundingSphere(),bi.copy(t.boundingSphere).applyMatrix4(e.matrixWorld)}return this.intersectsSphere(bi)}intersectsSprite(e){return bi.center.set(0,0,0),bi.radius=.7071067811865476,bi.applyMatrix4(e.matrixWorld),this.intersectsSphere(bi)}intersectsSphere(e){let t=this.planes,n=e.center,i=-e.radius;for(let r=0;r<6;r++)if(t[r].distanceToPoint(n)<i)return!1;return!0}intersectsBox(e){let t=this.planes;for(let n=0;n<6;n++){let i=t[n];if(rs.x=i.normal.x>0?e.max.x:e.min.x,rs.y=i.normal.y>0?e.max.y:e.min.y,rs.z=i.normal.z>0?e.max.z:e.min.z,i.distanceToPoint(rs)<0)return!1}return!0}containsPoint(e){let t=this.planes;for(let n=0;n<6;n++)if(t[n].distanceToPoint(e)<0)return!1;return!0}clone(){return new this.constructor().copy(this)}};var Ph=`#ifdef USE_ALPHAHASH
	if ( diffuseColor.a < getAlphaHashThreshold( vPosition ) ) discard;
#endif`,Lh=`#ifdef USE_ALPHAHASH
	const float ALPHA_HASH_SCALE = 0.05;
	float hash2D( vec2 value ) {
		return fract( 1.0e4 * sin( 17.0 * value.x + 0.1 * value.y ) * ( 0.1 + abs( sin( 13.0 * value.y + value.x ) ) ) );
	}
	float hash3D( vec3 value ) {
		return hash2D( vec2( hash2D( value.xy ), value.z ) );
	}
	float getAlphaHashThreshold( vec3 position ) {
		float maxDeriv = max(
			length( dFdx( position.xyz ) ),
			length( dFdy( position.xyz ) )
		);
		float pixScale = 1.0 / ( ALPHA_HASH_SCALE * maxDeriv );
		vec2 pixScales = vec2(
			exp2( floor( log2( pixScale ) ) ),
			exp2( ceil( log2( pixScale ) ) )
		);
		vec2 alpha = vec2(
			hash3D( floor( pixScales.x * position.xyz ) ),
			hash3D( floor( pixScales.y * position.xyz ) )
		);
		float lerpFactor = fract( log2( pixScale ) );
		float x = ( 1.0 - lerpFactor ) * alpha.x + lerpFactor * alpha.y;
		float a = min( lerpFactor, 1.0 - lerpFactor );
		vec3 cases = vec3(
			x * x / ( 2.0 * a * ( 1.0 - a ) ),
			( x - 0.5 * a ) / ( 1.0 - a ),
			1.0 - ( ( 1.0 - x ) * ( 1.0 - x ) / ( 2.0 * a * ( 1.0 - a ) ) )
		);
		float threshold = ( x < ( 1.0 - a ) )
			? ( ( x < a ) ? cases.x : cases.y )
			: cases.z;
		return clamp( threshold , 1.0e-6, 1.0 );
	}
#endif`,Nh=`#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).g;
#endif`,Oh=`#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,Dh=`#ifdef USE_ALPHATEST
	#ifdef ALPHA_TO_COVERAGE
	diffuseColor.a = smoothstep( alphaTest, alphaTest + fwidth( diffuseColor.a ), diffuseColor.a );
	if ( diffuseColor.a == 0.0 ) discard;
	#else
	if ( diffuseColor.a < alphaTest ) discard;
	#endif
#endif`,Fh=`#ifdef USE_ALPHATEST
	uniform float alphaTest;
#endif`,kh=`#ifdef USE_AOMAP
	float ambientOcclusion = ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity + 1.0;
	reflectedLight.indirectDiffuse *= ambientOcclusion;
	#if defined( USE_CLEARCOAT )
		clearcoatSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_SHEEN )
		sheenSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_ENVMAP ) && defined( STANDARD )
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		reflectedLight.indirectSpecular *= computeSpecularOcclusion( dotNV, ambientOcclusion, material.roughness );
	#endif
#endif`,Uh=`#ifdef USE_AOMAP
	uniform sampler2D aoMap;
	uniform float aoMapIntensity;
#endif`,Bh=`#ifdef USE_BATCHING
	#if ! defined( GL_ANGLE_multi_draw )
	#define gl_DrawID _gl_DrawID
	uniform int _gl_DrawID;
	#endif
	uniform highp sampler2D batchingTexture;
	uniform highp usampler2D batchingIdTexture;
	mat4 getBatchingMatrix( const in float i ) {
		int size = textureSize( batchingTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( batchingTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( batchingTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( batchingTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( batchingTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
	float getIndirectIndex( const in int i ) {
		int size = textureSize( batchingIdTexture, 0 ).x;
		int x = i % size;
		int y = i / size;
		return float( texelFetch( batchingIdTexture, ivec2( x, y ), 0 ).r );
	}
#endif
#ifdef USE_BATCHING_COLOR
	uniform sampler2D batchingColorTexture;
	vec3 getBatchingColor( const in float i ) {
		int size = textureSize( batchingColorTexture, 0 ).x;
		int j = int( i );
		int x = j % size;
		int y = j / size;
		return texelFetch( batchingColorTexture, ivec2( x, y ), 0 ).rgb;
	}
#endif`,zh=`#ifdef USE_BATCHING
	mat4 batchingMatrix = getBatchingMatrix( getIndirectIndex( gl_DrawID ) );
#endif`,Vh=`vec3 transformed = vec3( position );
#ifdef USE_ALPHAHASH
	vPosition = vec3( position );
#endif`,Gh=`vec3 objectNormal = vec3( normal );
#ifdef USE_TANGENT
	vec3 objectTangent = vec3( tangent.xyz );
#endif`,Hh=`float G_BlinnPhong_Implicit( ) {
	return 0.25;
}
float D_BlinnPhong( const in float shininess, const in float dotNH ) {
	return RECIPROCAL_PI * ( shininess * 0.5 + 1.0 ) * pow( dotNH, shininess );
}
vec3 BRDF_BlinnPhong( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 specularColor, const in float shininess ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( specularColor, 1.0, dotVH );
	float G = G_BlinnPhong_Implicit( );
	float D = D_BlinnPhong( shininess, dotNH );
	return F * ( G * D );
} // validated`,Wh=`#ifdef USE_IRIDESCENCE
	const mat3 XYZ_TO_REC709 = mat3(
		 3.2404542, -0.9692660,  0.0556434,
		-1.5371385,  1.8760108, -0.2040259,
		-0.4985314,  0.0415560,  1.0572252
	);
	vec3 Fresnel0ToIor( vec3 fresnel0 ) {
		vec3 sqrtF0 = sqrt( fresnel0 );
		return ( vec3( 1.0 ) + sqrtF0 ) / ( vec3( 1.0 ) - sqrtF0 );
	}
	vec3 IorToFresnel0( vec3 transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - vec3( incidentIor ) ) / ( transmittedIor + vec3( incidentIor ) ) );
	}
	float IorToFresnel0( float transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - incidentIor ) / ( transmittedIor + incidentIor ));
	}
	vec3 evalSensitivity( float OPD, vec3 shift ) {
		float phase = 2.0 * PI * OPD * 1.0e-9;
		vec3 val = vec3( 5.4856e-13, 4.4201e-13, 5.2481e-13 );
		vec3 pos = vec3( 1.6810e+06, 1.7953e+06, 2.2084e+06 );
		vec3 var = vec3( 4.3278e+09, 9.3046e+09, 6.6121e+09 );
		vec3 xyz = val * sqrt( 2.0 * PI * var ) * cos( pos * phase + shift ) * exp( - pow2( phase ) * var );
		xyz.x += 9.7470e-14 * sqrt( 2.0 * PI * 4.5282e+09 ) * cos( 2.2399e+06 * phase + shift[ 0 ] ) * exp( - 4.5282e+09 * pow2( phase ) );
		xyz /= 1.0685e-7;
		vec3 rgb = XYZ_TO_REC709 * xyz;
		return rgb;
	}
	vec3 evalIridescence( float outsideIOR, float eta2, float cosTheta1, float thinFilmThickness, vec3 baseF0 ) {
		vec3 I;
		float iridescenceIOR = mix( outsideIOR, eta2, smoothstep( 0.0, 0.03, thinFilmThickness ) );
		float sinTheta2Sq = pow2( outsideIOR / iridescenceIOR ) * ( 1.0 - pow2( cosTheta1 ) );
		float cosTheta2Sq = 1.0 - sinTheta2Sq;
		if ( cosTheta2Sq < 0.0 ) {
			return vec3( 1.0 );
		}
		float cosTheta2 = sqrt( cosTheta2Sq );
		float R0 = IorToFresnel0( iridescenceIOR, outsideIOR );
		float R12 = F_Schlick( R0, 1.0, cosTheta1 );
		float T121 = 1.0 - R12;
		float phi12 = 0.0;
		if ( iridescenceIOR < outsideIOR ) phi12 = PI;
		float phi21 = PI - phi12;
		vec3 baseIOR = Fresnel0ToIor( clamp( baseF0, 0.0, 0.9999 ) );		vec3 R1 = IorToFresnel0( baseIOR, iridescenceIOR );
		vec3 R23 = F_Schlick( R1, 1.0, cosTheta2 );
		vec3 phi23 = vec3( 0.0 );
		if ( baseIOR[ 0 ] < iridescenceIOR ) phi23[ 0 ] = PI;
		if ( baseIOR[ 1 ] < iridescenceIOR ) phi23[ 1 ] = PI;
		if ( baseIOR[ 2 ] < iridescenceIOR ) phi23[ 2 ] = PI;
		float OPD = 2.0 * iridescenceIOR * thinFilmThickness * cosTheta2;
		vec3 phi = vec3( phi21 ) + phi23;
		vec3 R123 = clamp( R12 * R23, 1e-5, 0.9999 );
		vec3 r123 = sqrt( R123 );
		vec3 Rs = pow2( T121 ) * R23 / ( vec3( 1.0 ) - R123 );
		vec3 C0 = R12 + Rs;
		I = C0;
		vec3 Cm = Rs - T121;
		for ( int m = 1; m <= 2; ++ m ) {
			Cm *= r123;
			vec3 Sm = 2.0 * evalSensitivity( float( m ) * OPD, float( m ) * phi );
			I += Cm * Sm;
		}
		return max( I, vec3( 0.0 ) );
	}
#endif`,Xh=`#ifdef USE_BUMPMAP
	uniform sampler2D bumpMap;
	uniform float bumpScale;
	vec2 dHdxy_fwd() {
		vec2 dSTdx = dFdx( vBumpMapUv );
		vec2 dSTdy = dFdy( vBumpMapUv );
		float Hll = bumpScale * texture2D( bumpMap, vBumpMapUv ).x;
		float dBx = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdx ).x - Hll;
		float dBy = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdy ).x - Hll;
		return vec2( dBx, dBy );
	}
	vec3 perturbNormalArb( vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection ) {
		vec3 vSigmaX = normalize( dFdx( surf_pos.xyz ) );
		vec3 vSigmaY = normalize( dFdy( surf_pos.xyz ) );
		vec3 vN = surf_norm;
		vec3 R1 = cross( vSigmaY, vN );
		vec3 R2 = cross( vN, vSigmaX );
		float fDet = dot( vSigmaX, R1 ) * faceDirection;
		vec3 vGrad = sign( fDet ) * ( dHdxy.x * R1 + dHdxy.y * R2 );
		return normalize( abs( fDet ) * surf_norm - vGrad );
	}
#endif`,qh=`#if NUM_CLIPPING_PLANES > 0
	vec4 plane;
	#ifdef ALPHA_TO_COVERAGE
		float distanceToPlane, distanceGradient;
		float clipOpacity = 1.0;
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
			distanceGradient = fwidth( distanceToPlane ) / 2.0;
			clipOpacity *= smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			if ( clipOpacity == 0.0 ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			float unionClipOpacity = 1.0;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
				distanceGradient = fwidth( distanceToPlane ) / 2.0;
				unionClipOpacity *= 1.0 - smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			}
			#pragma unroll_loop_end
			clipOpacity *= 1.0 - unionClipOpacity;
		#endif
		diffuseColor.a *= clipOpacity;
		if ( diffuseColor.a == 0.0 ) discard;
	#else
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			if ( dot( vClipPosition, plane.xyz ) > plane.w ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			bool clipped = true;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				clipped = ( dot( vClipPosition, plane.xyz ) > plane.w ) && clipped;
			}
			#pragma unroll_loop_end
			if ( clipped ) discard;
		#endif
	#endif
#endif`,Yh=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
	uniform vec4 clippingPlanes[ NUM_CLIPPING_PLANES ];
#endif`,jh=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
#endif`,Kh=`#if NUM_CLIPPING_PLANES > 0
	vClipPosition = - mvPosition.xyz;
#endif`,Zh=`#if defined( USE_COLOR_ALPHA )
	diffuseColor *= vColor;
#elif defined( USE_COLOR )
	diffuseColor.rgb *= vColor;
#endif`,Jh=`#if defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#elif defined( USE_COLOR )
	varying vec3 vColor;
#endif`,$h=`#if defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#elif defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	varying vec3 vColor;
#endif`,Qh=`#if defined( USE_COLOR_ALPHA )
	vColor = vec4( 1.0 );
#elif defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	vColor = vec3( 1.0 );
#endif
#ifdef USE_COLOR
	vColor *= color;
#endif
#ifdef USE_INSTANCING_COLOR
	vColor.xyz *= instanceColor.xyz;
#endif
#ifdef USE_BATCHING_COLOR
	vec3 batchingColor = getBatchingColor( getIndirectIndex( gl_DrawID ) );
	vColor.xyz *= batchingColor.xyz;
#endif`,ef=`#define PI 3.141592653589793
#define PI2 6.283185307179586
#define PI_HALF 1.5707963267948966
#define RECIPROCAL_PI 0.3183098861837907
#define RECIPROCAL_PI2 0.15915494309189535
#define EPSILON 1e-6
#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
#define whiteComplement( a ) ( 1.0 - saturate( a ) )
float pow2( const in float x ) { return x*x; }
vec3 pow2( const in vec3 x ) { return x*x; }
float pow3( const in float x ) { return x*x*x; }
float pow4( const in float x ) { float x2 = x*x; return x2*x2; }
float max3( const in vec3 v ) { return max( max( v.x, v.y ), v.z ); }
float average( const in vec3 v ) { return dot( v, vec3( 0.3333333 ) ); }
highp float rand( const in vec2 uv ) {
	const highp float a = 12.9898, b = 78.233, c = 43758.5453;
	highp float dt = dot( uv.xy, vec2( a,b ) ), sn = mod( dt, PI );
	return fract( sin( sn ) * c );
}
#ifdef HIGH_PRECISION
	float precisionSafeLength( vec3 v ) { return length( v ); }
#else
	float precisionSafeLength( vec3 v ) {
		float maxComponent = max3( abs( v ) );
		return length( v / maxComponent ) * maxComponent;
	}
#endif
struct IncidentLight {
	vec3 color;
	vec3 direction;
	bool visible;
};
struct ReflectedLight {
	vec3 directDiffuse;
	vec3 directSpecular;
	vec3 indirectDiffuse;
	vec3 indirectSpecular;
};
#ifdef USE_ALPHAHASH
	varying vec3 vPosition;
#endif
vec3 transformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );
}
vec3 inverseTransformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( vec4( dir, 0.0 ) * matrix ).xyz );
}
mat3 transposeMat3( const in mat3 m ) {
	mat3 tmp;
	tmp[ 0 ] = vec3( m[ 0 ].x, m[ 1 ].x, m[ 2 ].x );
	tmp[ 1 ] = vec3( m[ 0 ].y, m[ 1 ].y, m[ 2 ].y );
	tmp[ 2 ] = vec3( m[ 0 ].z, m[ 1 ].z, m[ 2 ].z );
	return tmp;
}
bool isPerspectiveMatrix( mat4 m ) {
	return m[ 2 ][ 3 ] == - 1.0;
}
vec2 equirectUv( in vec3 dir ) {
	float u = atan( dir.z, dir.x ) * RECIPROCAL_PI2 + 0.5;
	float v = asin( clamp( dir.y, - 1.0, 1.0 ) ) * RECIPROCAL_PI + 0.5;
	return vec2( u, v );
}
vec3 BRDF_Lambert( const in vec3 diffuseColor ) {
	return RECIPROCAL_PI * diffuseColor;
}
vec3 F_Schlick( const in vec3 f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
}
float F_Schlick( const in float f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
} // validated`,tf=`#ifdef ENVMAP_TYPE_CUBE_UV
	#define cubeUV_minMipLevel 4.0
	#define cubeUV_minTileSize 16.0
	float getFace( vec3 direction ) {
		vec3 absDirection = abs( direction );
		float face = - 1.0;
		if ( absDirection.x > absDirection.z ) {
			if ( absDirection.x > absDirection.y )
				face = direction.x > 0.0 ? 0.0 : 3.0;
			else
				face = direction.y > 0.0 ? 1.0 : 4.0;
		} else {
			if ( absDirection.z > absDirection.y )
				face = direction.z > 0.0 ? 2.0 : 5.0;
			else
				face = direction.y > 0.0 ? 1.0 : 4.0;
		}
		return face;
	}
	vec2 getUV( vec3 direction, float face ) {
		vec2 uv;
		if ( face == 0.0 ) {
			uv = vec2( direction.z, direction.y ) / abs( direction.x );
		} else if ( face == 1.0 ) {
			uv = vec2( - direction.x, - direction.z ) / abs( direction.y );
		} else if ( face == 2.0 ) {
			uv = vec2( - direction.x, direction.y ) / abs( direction.z );
		} else if ( face == 3.0 ) {
			uv = vec2( - direction.z, direction.y ) / abs( direction.x );
		} else if ( face == 4.0 ) {
			uv = vec2( - direction.x, direction.z ) / abs( direction.y );
		} else {
			uv = vec2( direction.x, direction.y ) / abs( direction.z );
		}
		return 0.5 * ( uv + 1.0 );
	}
	vec3 bilinearCubeUV( sampler2D envMap, vec3 direction, float mipInt ) {
		float face = getFace( direction );
		float filterInt = max( cubeUV_minMipLevel - mipInt, 0.0 );
		mipInt = max( mipInt, cubeUV_minMipLevel );
		float faceSize = exp2( mipInt );
		highp vec2 uv = getUV( direction, face ) * ( faceSize - 2.0 ) + 1.0;
		if ( face > 2.0 ) {
			uv.y += faceSize;
			face -= 3.0;
		}
		uv.x += face * faceSize;
		uv.x += filterInt * 3.0 * cubeUV_minTileSize;
		uv.y += 4.0 * ( exp2( CUBEUV_MAX_MIP ) - faceSize );
		uv.x *= CUBEUV_TEXEL_WIDTH;
		uv.y *= CUBEUV_TEXEL_HEIGHT;
		#ifdef texture2DGradEXT
			return texture2DGradEXT( envMap, uv, vec2( 0.0 ), vec2( 0.0 ) ).rgb;
		#else
			return texture2D( envMap, uv ).rgb;
		#endif
	}
	#define cubeUV_r0 1.0
	#define cubeUV_m0 - 2.0
	#define cubeUV_r1 0.8
	#define cubeUV_m1 - 1.0
	#define cubeUV_r4 0.4
	#define cubeUV_m4 2.0
	#define cubeUV_r5 0.305
	#define cubeUV_m5 3.0
	#define cubeUV_r6 0.21
	#define cubeUV_m6 4.0
	float roughnessToMip( float roughness ) {
		float mip = 0.0;
		if ( roughness >= cubeUV_r1 ) {
			mip = ( cubeUV_r0 - roughness ) * ( cubeUV_m1 - cubeUV_m0 ) / ( cubeUV_r0 - cubeUV_r1 ) + cubeUV_m0;
		} else if ( roughness >= cubeUV_r4 ) {
			mip = ( cubeUV_r1 - roughness ) * ( cubeUV_m4 - cubeUV_m1 ) / ( cubeUV_r1 - cubeUV_r4 ) + cubeUV_m1;
		} else if ( roughness >= cubeUV_r5 ) {
			mip = ( cubeUV_r4 - roughness ) * ( cubeUV_m5 - cubeUV_m4 ) / ( cubeUV_r4 - cubeUV_r5 ) + cubeUV_m4;
		} else if ( roughness >= cubeUV_r6 ) {
			mip = ( cubeUV_r5 - roughness ) * ( cubeUV_m6 - cubeUV_m5 ) / ( cubeUV_r5 - cubeUV_r6 ) + cubeUV_m5;
		} else {
			mip = - 2.0 * log2( 1.16 * roughness );		}
		return mip;
	}
	vec4 textureCubeUV( sampler2D envMap, vec3 sampleDir, float roughness ) {
		float mip = clamp( roughnessToMip( roughness ), cubeUV_m0, CUBEUV_MAX_MIP );
		float mipF = fract( mip );
		float mipInt = floor( mip );
		vec3 color0 = bilinearCubeUV( envMap, sampleDir, mipInt );
		if ( mipF == 0.0 ) {
			return vec4( color0, 1.0 );
		} else {
			vec3 color1 = bilinearCubeUV( envMap, sampleDir, mipInt + 1.0 );
			return vec4( mix( color0, color1, mipF ), 1.0 );
		}
	}
#endif`,nf=`vec3 transformedNormal = objectNormal;
#ifdef USE_TANGENT
	vec3 transformedTangent = objectTangent;
#endif
#ifdef USE_BATCHING
	mat3 bm = mat3( batchingMatrix );
	transformedNormal /= vec3( dot( bm[ 0 ], bm[ 0 ] ), dot( bm[ 1 ], bm[ 1 ] ), dot( bm[ 2 ], bm[ 2 ] ) );
	transformedNormal = bm * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = bm * transformedTangent;
	#endif
#endif
#ifdef USE_INSTANCING
	mat3 im = mat3( instanceMatrix );
	transformedNormal /= vec3( dot( im[ 0 ], im[ 0 ] ), dot( im[ 1 ], im[ 1 ] ), dot( im[ 2 ], im[ 2 ] ) );
	transformedNormal = im * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = im * transformedTangent;
	#endif
#endif
transformedNormal = normalMatrix * transformedNormal;
#ifdef FLIP_SIDED
	transformedNormal = - transformedNormal;
#endif
#ifdef USE_TANGENT
	transformedTangent = ( modelViewMatrix * vec4( transformedTangent, 0.0 ) ).xyz;
	#ifdef FLIP_SIDED
		transformedTangent = - transformedTangent;
	#endif
#endif`,rf=`#ifdef USE_DISPLACEMENTMAP
	uniform sampler2D displacementMap;
	uniform float displacementScale;
	uniform float displacementBias;
#endif`,sf=`#ifdef USE_DISPLACEMENTMAP
	transformed += normalize( objectNormal ) * ( texture2D( displacementMap, vDisplacementMapUv ).x * displacementScale + displacementBias );
#endif`,of=`#ifdef USE_EMISSIVEMAP
	vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
	#ifdef DECODE_VIDEO_TEXTURE_EMISSIVE
		emissiveColor = sRGBTransferEOTF( emissiveColor );
	#endif
	totalEmissiveRadiance *= emissiveColor.rgb;
#endif`,af=`#ifdef USE_EMISSIVEMAP
	uniform sampler2D emissiveMap;
#endif`,cf="gl_FragColor = linearToOutputTexel( gl_FragColor );",lf=`vec4 LinearTransferOETF( in vec4 value ) {
	return value;
}
vec4 sRGBTransferEOTF( in vec4 value ) {
	return vec4( mix( pow( value.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), value.rgb * 0.0773993808, vec3( lessThanEqual( value.rgb, vec3( 0.04045 ) ) ) ), value.a );
}
vec4 sRGBTransferOETF( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}`,uf=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vec3 cameraToFrag;
		if ( isOrthographic ) {
			cameraToFrag = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToFrag = normalize( vWorldPosition - cameraPosition );
		}
		vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vec3 reflectVec = reflect( cameraToFrag, worldNormal );
		#else
			vec3 reflectVec = refract( cameraToFrag, worldNormal, refractionRatio );
		#endif
	#else
		vec3 reflectVec = vReflect;
	#endif
	#ifdef ENVMAP_TYPE_CUBE
		vec4 envColor = textureCube( envMap, envMapRotation * vec3( flipEnvMap * reflectVec.x, reflectVec.yz ) );
	#else
		vec4 envColor = vec4( 0.0 );
	#endif
	#ifdef ENVMAP_BLENDING_MULTIPLY
		outgoingLight = mix( outgoingLight, outgoingLight * envColor.xyz, specularStrength * reflectivity );
	#elif defined( ENVMAP_BLENDING_MIX )
		outgoingLight = mix( outgoingLight, envColor.xyz, specularStrength * reflectivity );
	#elif defined( ENVMAP_BLENDING_ADD )
		outgoingLight += envColor.xyz * specularStrength * reflectivity;
	#endif
#endif`,hf=`#ifdef USE_ENVMAP
	uniform float envMapIntensity;
	uniform float flipEnvMap;
	uniform mat3 envMapRotation;
	#ifdef ENVMAP_TYPE_CUBE
		uniform samplerCube envMap;
	#else
		uniform sampler2D envMap;
	#endif

#endif`,ff=`#ifdef USE_ENVMAP
	uniform float reflectivity;
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		varying vec3 vWorldPosition;
		uniform float refractionRatio;
	#else
		varying vec3 vReflect;
	#endif
#endif`,df=`#ifdef USE_ENVMAP
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS

		varying vec3 vWorldPosition;
	#else
		varying vec3 vReflect;
		uniform float refractionRatio;
	#endif
#endif`,pf=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vWorldPosition = worldPosition.xyz;
	#else
		vec3 cameraToVertex;
		if ( isOrthographic ) {
			cameraToVertex = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToVertex = normalize( worldPosition.xyz - cameraPosition );
		}
		vec3 worldNormal = inverseTransformDirection( transformedNormal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vReflect = reflect( cameraToVertex, worldNormal );
		#else
			vReflect = refract( cameraToVertex, worldNormal, refractionRatio );
		#endif
	#endif
#endif`,mf=`#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
#endif`,gf=`#ifdef USE_FOG
	varying float vFogDepth;
#endif`,yf=`#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`,vf=`#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`,xf=`#ifdef USE_GRADIENTMAP
	uniform sampler2D gradientMap;
#endif
vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
	float dotNL = dot( normal, lightDirection );
	vec2 coord = vec2( dotNL * 0.5 + 0.5, 0.0 );
	#ifdef USE_GRADIENTMAP
		return vec3( texture2D( gradientMap, coord ).r );
	#else
		vec2 fw = fwidth( coord ) * 0.5;
		return mix( vec3( 0.7 ), vec3( 1.0 ), smoothstep( 0.7 - fw.x, 0.7 + fw.x, coord.x ) );
	#endif
}`,_f=`#ifdef USE_LIGHTMAP
	uniform sampler2D lightMap;
	uniform float lightMapIntensity;
#endif`,bf=`LambertMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularStrength = specularStrength;`,Af=`varying vec3 vViewPosition;
struct LambertMaterial {
	vec3 diffuseColor;
	float specularStrength;
};
void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Lambert
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert`,Tf=`uniform bool receiveShadow;
uniform vec3 ambientLightColor;
#if defined( USE_LIGHT_PROBES )
	uniform vec3 lightProbe[ 9 ];
#endif
vec3 shGetIrradianceAt( in vec3 normal, in vec3 shCoefficients[ 9 ] ) {
	float x = normal.x, y = normal.y, z = normal.z;
	vec3 result = shCoefficients[ 0 ] * 0.886227;
	result += shCoefficients[ 1 ] * 2.0 * 0.511664 * y;
	result += shCoefficients[ 2 ] * 2.0 * 0.511664 * z;
	result += shCoefficients[ 3 ] * 2.0 * 0.511664 * x;
	result += shCoefficients[ 4 ] * 2.0 * 0.429043 * x * y;
	result += shCoefficients[ 5 ] * 2.0 * 0.429043 * y * z;
	result += shCoefficients[ 6 ] * ( 0.743125 * z * z - 0.247708 );
	result += shCoefficients[ 7 ] * 2.0 * 0.429043 * x * z;
	result += shCoefficients[ 8 ] * 0.429043 * ( x * x - y * y );
	return result;
}
vec3 getLightProbeIrradiance( const in vec3 lightProbe[ 9 ], const in vec3 normal ) {
	vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
	vec3 irradiance = shGetIrradianceAt( worldNormal, lightProbe );
	return irradiance;
}
vec3 getAmbientLightIrradiance( const in vec3 ambientLightColor ) {
	vec3 irradiance = ambientLightColor;
	return irradiance;
}
float getDistanceAttenuation( const in float lightDistance, const in float cutoffDistance, const in float decayExponent ) {
	float distanceFalloff = 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );
	if ( cutoffDistance > 0.0 ) {
		distanceFalloff *= pow2( saturate( 1.0 - pow4( lightDistance / cutoffDistance ) ) );
	}
	return distanceFalloff;
}
float getSpotAttenuation( const in float coneCosine, const in float penumbraCosine, const in float angleCosine ) {
	return smoothstep( coneCosine, penumbraCosine, angleCosine );
}
#if NUM_DIR_LIGHTS > 0
	struct DirectionalLight {
		vec3 direction;
		vec3 color;
	};
	uniform DirectionalLight directionalLights[ NUM_DIR_LIGHTS ];
	void getDirectionalLightInfo( const in DirectionalLight directionalLight, out IncidentLight light ) {
		light.color = directionalLight.color;
		light.direction = directionalLight.direction;
		light.visible = true;
	}
#endif
#if NUM_POINT_LIGHTS > 0
	struct PointLight {
		vec3 position;
		vec3 color;
		float distance;
		float decay;
	};
	uniform PointLight pointLights[ NUM_POINT_LIGHTS ];
	void getPointLightInfo( const in PointLight pointLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = pointLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float lightDistance = length( lVector );
		light.color = pointLight.color;
		light.color *= getDistanceAttenuation( lightDistance, pointLight.distance, pointLight.decay );
		light.visible = ( light.color != vec3( 0.0 ) );
	}
#endif
#if NUM_SPOT_LIGHTS > 0
	struct SpotLight {
		vec3 position;
		vec3 direction;
		vec3 color;
		float distance;
		float decay;
		float coneCos;
		float penumbraCos;
	};
	uniform SpotLight spotLights[ NUM_SPOT_LIGHTS ];
	void getSpotLightInfo( const in SpotLight spotLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = spotLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float angleCos = dot( light.direction, spotLight.direction );
		float spotAttenuation = getSpotAttenuation( spotLight.coneCos, spotLight.penumbraCos, angleCos );
		if ( spotAttenuation > 0.0 ) {
			float lightDistance = length( lVector );
			light.color = spotLight.color * spotAttenuation;
			light.color *= getDistanceAttenuation( lightDistance, spotLight.distance, spotLight.decay );
			light.visible = ( light.color != vec3( 0.0 ) );
		} else {
			light.color = vec3( 0.0 );
			light.visible = false;
		}
	}
#endif
#if NUM_RECT_AREA_LIGHTS > 0
	struct RectAreaLight {
		vec3 color;
		vec3 position;
		vec3 halfWidth;
		vec3 halfHeight;
	};
	uniform sampler2D ltc_1;	uniform sampler2D ltc_2;
	uniform RectAreaLight rectAreaLights[ NUM_RECT_AREA_LIGHTS ];
#endif
#if NUM_HEMI_LIGHTS > 0
	struct HemisphereLight {
		vec3 direction;
		vec3 skyColor;
		vec3 groundColor;
	};
	uniform HemisphereLight hemisphereLights[ NUM_HEMI_LIGHTS ];
	vec3 getHemisphereLightIrradiance( const in HemisphereLight hemiLight, const in vec3 normal ) {
		float dotNL = dot( normal, hemiLight.direction );
		float hemiDiffuseWeight = 0.5 * dotNL + 0.5;
		vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight );
		return irradiance;
	}
#endif`,Ef=`#ifdef USE_ENVMAP
	vec3 getIBLIrradiance( const in vec3 normal ) {
		#ifdef ENVMAP_TYPE_CUBE_UV
			vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
			vec4 envMapColor = textureCubeUV( envMap, envMapRotation * worldNormal, 1.0 );
			return PI * envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	vec3 getIBLRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
		#ifdef ENVMAP_TYPE_CUBE_UV
			vec3 reflectVec = reflect( - viewDir, normal );
			reflectVec = normalize( mix( reflectVec, normal, roughness * roughness) );
			reflectVec = inverseTransformDirection( reflectVec, viewMatrix );
			vec4 envMapColor = textureCubeUV( envMap, envMapRotation * reflectVec, roughness );
			return envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	#ifdef USE_ANISOTROPY
		vec3 getIBLAnisotropyRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
			#ifdef ENVMAP_TYPE_CUBE_UV
				vec3 bentNormal = cross( bitangent, viewDir );
				bentNormal = normalize( cross( bentNormal, bitangent ) );
				bentNormal = normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
				return getIBLRadiance( viewDir, bentNormal, roughness );
			#else
				return vec3( 0.0 );
			#endif
		}
	#endif
#endif`,Sf=`ToonMaterial material;
material.diffuseColor = diffuseColor.rgb;`,Mf=`varying vec3 vViewPosition;
struct ToonMaterial {
	vec3 diffuseColor;
};
void RE_Direct_Toon( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 irradiance = getGradientIrradiance( geometryNormal, directLight.direction ) * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Toon( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Toon
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Toon`,wf=`BlinnPhongMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularColor = specular;
material.specularShininess = shininess;
material.specularStrength = specularStrength;`,Rf=`varying vec3 vViewPosition;
struct BlinnPhongMaterial {
	vec3 diffuseColor;
	vec3 specularColor;
	float specularShininess;
	float specularStrength;
};
void RE_Direct_BlinnPhong( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
	reflectedLight.directSpecular += irradiance * BRDF_BlinnPhong( directLight.direction, geometryViewDir, geometryNormal, material.specularColor, material.specularShininess ) * material.specularStrength;
}
void RE_IndirectDiffuse_BlinnPhong( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_BlinnPhong
#define RE_IndirectDiffuse		RE_IndirectDiffuse_BlinnPhong`,Cf=`PhysicalMaterial material;
material.diffuseColor = diffuseColor.rgb * ( 1.0 - metalnessFactor );
vec3 dxy = max( abs( dFdx( nonPerturbedNormal ) ), abs( dFdy( nonPerturbedNormal ) ) );
float geometryRoughness = max( max( dxy.x, dxy.y ), dxy.z );
material.roughness = max( roughnessFactor, 0.0525 );material.roughness += geometryRoughness;
material.roughness = min( material.roughness, 1.0 );
#ifdef IOR
	material.ior = ior;
	#ifdef USE_SPECULAR
		float specularIntensityFactor = specularIntensity;
		vec3 specularColorFactor = specularColor;
		#ifdef USE_SPECULAR_COLORMAP
			specularColorFactor *= texture2D( specularColorMap, vSpecularColorMapUv ).rgb;
		#endif
		#ifdef USE_SPECULAR_INTENSITYMAP
			specularIntensityFactor *= texture2D( specularIntensityMap, vSpecularIntensityMapUv ).a;
		#endif
		material.specularF90 = mix( specularIntensityFactor, 1.0, metalnessFactor );
	#else
		float specularIntensityFactor = 1.0;
		vec3 specularColorFactor = vec3( 1.0 );
		material.specularF90 = 1.0;
	#endif
	material.specularColor = mix( min( pow2( ( material.ior - 1.0 ) / ( material.ior + 1.0 ) ) * specularColorFactor, vec3( 1.0 ) ) * specularIntensityFactor, diffuseColor.rgb, metalnessFactor );
#else
	material.specularColor = mix( vec3( 0.04 ), diffuseColor.rgb, metalnessFactor );
	material.specularF90 = 1.0;
#endif
#ifdef USE_CLEARCOAT
	material.clearcoat = clearcoat;
	material.clearcoatRoughness = clearcoatRoughness;
	material.clearcoatF0 = vec3( 0.04 );
	material.clearcoatF90 = 1.0;
	#ifdef USE_CLEARCOATMAP
		material.clearcoat *= texture2D( clearcoatMap, vClearcoatMapUv ).x;
	#endif
	#ifdef USE_CLEARCOAT_ROUGHNESSMAP
		material.clearcoatRoughness *= texture2D( clearcoatRoughnessMap, vClearcoatRoughnessMapUv ).y;
	#endif
	material.clearcoat = saturate( material.clearcoat );	material.clearcoatRoughness = max( material.clearcoatRoughness, 0.0525 );
	material.clearcoatRoughness += geometryRoughness;
	material.clearcoatRoughness = min( material.clearcoatRoughness, 1.0 );
#endif
#ifdef USE_DISPERSION
	material.dispersion = dispersion;
#endif
#ifdef USE_IRIDESCENCE
	material.iridescence = iridescence;
	material.iridescenceIOR = iridescenceIOR;
	#ifdef USE_IRIDESCENCEMAP
		material.iridescence *= texture2D( iridescenceMap, vIridescenceMapUv ).r;
	#endif
	#ifdef USE_IRIDESCENCE_THICKNESSMAP
		material.iridescenceThickness = (iridescenceThicknessMaximum - iridescenceThicknessMinimum) * texture2D( iridescenceThicknessMap, vIridescenceThicknessMapUv ).g + iridescenceThicknessMinimum;
	#else
		material.iridescenceThickness = iridescenceThicknessMaximum;
	#endif
#endif
#ifdef USE_SHEEN
	material.sheenColor = sheenColor;
	#ifdef USE_SHEEN_COLORMAP
		material.sheenColor *= texture2D( sheenColorMap, vSheenColorMapUv ).rgb;
	#endif
	material.sheenRoughness = clamp( sheenRoughness, 0.07, 1.0 );
	#ifdef USE_SHEEN_ROUGHNESSMAP
		material.sheenRoughness *= texture2D( sheenRoughnessMap, vSheenRoughnessMapUv ).a;
	#endif
#endif
#ifdef USE_ANISOTROPY
	#ifdef USE_ANISOTROPYMAP
		mat2 anisotropyMat = mat2( anisotropyVector.x, anisotropyVector.y, - anisotropyVector.y, anisotropyVector.x );
		vec3 anisotropyPolar = texture2D( anisotropyMap, vAnisotropyMapUv ).rgb;
		vec2 anisotropyV = anisotropyMat * normalize( 2.0 * anisotropyPolar.rg - vec2( 1.0 ) ) * anisotropyPolar.b;
	#else
		vec2 anisotropyV = anisotropyVector;
	#endif
	material.anisotropy = length( anisotropyV );
	if( material.anisotropy == 0.0 ) {
		anisotropyV = vec2( 1.0, 0.0 );
	} else {
		anisotropyV /= material.anisotropy;
		material.anisotropy = saturate( material.anisotropy );
	}
	material.alphaT = mix( pow2( material.roughness ), 1.0, pow2( material.anisotropy ) );
	material.anisotropyT = tbn[ 0 ] * anisotropyV.x + tbn[ 1 ] * anisotropyV.y;
	material.anisotropyB = tbn[ 1 ] * anisotropyV.x - tbn[ 0 ] * anisotropyV.y;
#endif`,If=`struct PhysicalMaterial {
	vec3 diffuseColor;
	float roughness;
	vec3 specularColor;
	float specularF90;
	float dispersion;
	#ifdef USE_CLEARCOAT
		float clearcoat;
		float clearcoatRoughness;
		vec3 clearcoatF0;
		float clearcoatF90;
	#endif
	#ifdef USE_IRIDESCENCE
		float iridescence;
		float iridescenceIOR;
		float iridescenceThickness;
		vec3 iridescenceFresnel;
		vec3 iridescenceF0;
	#endif
	#ifdef USE_SHEEN
		vec3 sheenColor;
		float sheenRoughness;
	#endif
	#ifdef IOR
		float ior;
	#endif
	#ifdef USE_TRANSMISSION
		float transmission;
		float transmissionAlpha;
		float thickness;
		float attenuationDistance;
		vec3 attenuationColor;
	#endif
	#ifdef USE_ANISOTROPY
		float anisotropy;
		float alphaT;
		vec3 anisotropyT;
		vec3 anisotropyB;
	#endif
};
vec3 clearcoatSpecularDirect = vec3( 0.0 );
vec3 clearcoatSpecularIndirect = vec3( 0.0 );
vec3 sheenSpecularDirect = vec3( 0.0 );
vec3 sheenSpecularIndirect = vec3(0.0 );
vec3 Schlick_to_F0( const in vec3 f, const in float f90, const in float dotVH ) {
    float x = clamp( 1.0 - dotVH, 0.0, 1.0 );
    float x2 = x * x;
    float x5 = clamp( x * x2 * x2, 0.0, 0.9999 );
    return ( f - vec3( f90 ) * x5 ) / ( 1.0 - x5 );
}
float V_GGX_SmithCorrelated( const in float alpha, const in float dotNL, const in float dotNV ) {
	float a2 = pow2( alpha );
	float gv = dotNL * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNV ) );
	float gl = dotNV * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNL ) );
	return 0.5 / max( gv + gl, EPSILON );
}
float D_GGX( const in float alpha, const in float dotNH ) {
	float a2 = pow2( alpha );
	float denom = pow2( dotNH ) * ( a2 - 1.0 ) + 1.0;
	return RECIPROCAL_PI * a2 / pow2( denom );
}
#ifdef USE_ANISOTROPY
	float V_GGX_SmithCorrelated_Anisotropic( const in float alphaT, const in float alphaB, const in float dotTV, const in float dotBV, const in float dotTL, const in float dotBL, const in float dotNV, const in float dotNL ) {
		float gv = dotNL * length( vec3( alphaT * dotTV, alphaB * dotBV, dotNV ) );
		float gl = dotNV * length( vec3( alphaT * dotTL, alphaB * dotBL, dotNL ) );
		float v = 0.5 / ( gv + gl );
		return saturate(v);
	}
	float D_GGX_Anisotropic( const in float alphaT, const in float alphaB, const in float dotNH, const in float dotTH, const in float dotBH ) {
		float a2 = alphaT * alphaB;
		highp vec3 v = vec3( alphaB * dotTH, alphaT * dotBH, a2 * dotNH );
		highp float v2 = dot( v, v );
		float w2 = a2 / v2;
		return RECIPROCAL_PI * a2 * pow2 ( w2 );
	}
#endif
#ifdef USE_CLEARCOAT
	vec3 BRDF_GGX_Clearcoat( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material) {
		vec3 f0 = material.clearcoatF0;
		float f90 = material.clearcoatF90;
		float roughness = material.clearcoatRoughness;
		float alpha = pow2( roughness );
		vec3 halfDir = normalize( lightDir + viewDir );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float dotNH = saturate( dot( normal, halfDir ) );
		float dotVH = saturate( dot( viewDir, halfDir ) );
		vec3 F = F_Schlick( f0, f90, dotVH );
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
		return F * ( V * D );
	}
#endif
vec3 BRDF_GGX( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material ) {
	vec3 f0 = material.specularColor;
	float f90 = material.specularF90;
	float roughness = material.roughness;
	float alpha = pow2( roughness );
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( f0, f90, dotVH );
	#ifdef USE_IRIDESCENCE
		F = mix( F, material.iridescenceFresnel, material.iridescence );
	#endif
	#ifdef USE_ANISOTROPY
		float dotTL = dot( material.anisotropyT, lightDir );
		float dotTV = dot( material.anisotropyT, viewDir );
		float dotTH = dot( material.anisotropyT, halfDir );
		float dotBL = dot( material.anisotropyB, lightDir );
		float dotBV = dot( material.anisotropyB, viewDir );
		float dotBH = dot( material.anisotropyB, halfDir );
		float V = V_GGX_SmithCorrelated_Anisotropic( material.alphaT, alpha, dotTV, dotBV, dotTL, dotBL, dotNV, dotNL );
		float D = D_GGX_Anisotropic( material.alphaT, alpha, dotNH, dotTH, dotBH );
	#else
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
	#endif
	return F * ( V * D );
}
vec2 LTC_Uv( const in vec3 N, const in vec3 V, const in float roughness ) {
	const float LUT_SIZE = 64.0;
	const float LUT_SCALE = ( LUT_SIZE - 1.0 ) / LUT_SIZE;
	const float LUT_BIAS = 0.5 / LUT_SIZE;
	float dotNV = saturate( dot( N, V ) );
	vec2 uv = vec2( roughness, sqrt( 1.0 - dotNV ) );
	uv = uv * LUT_SCALE + LUT_BIAS;
	return uv;
}
float LTC_ClippedSphereFormFactor( const in vec3 f ) {
	float l = length( f );
	return max( ( l * l + f.z ) / ( l + 1.0 ), 0.0 );
}
vec3 LTC_EdgeVectorFormFactor( const in vec3 v1, const in vec3 v2 ) {
	float x = dot( v1, v2 );
	float y = abs( x );
	float a = 0.8543985 + ( 0.4965155 + 0.0145206 * y ) * y;
	float b = 3.4175940 + ( 4.1616724 + y ) * y;
	float v = a / b;
	float theta_sintheta = ( x > 0.0 ) ? v : 0.5 * inversesqrt( max( 1.0 - x * x, 1e-7 ) ) - v;
	return cross( v1, v2 ) * theta_sintheta;
}
vec3 LTC_Evaluate( const in vec3 N, const in vec3 V, const in vec3 P, const in mat3 mInv, const in vec3 rectCoords[ 4 ] ) {
	vec3 v1 = rectCoords[ 1 ] - rectCoords[ 0 ];
	vec3 v2 = rectCoords[ 3 ] - rectCoords[ 0 ];
	vec3 lightNormal = cross( v1, v2 );
	if( dot( lightNormal, P - rectCoords[ 0 ] ) < 0.0 ) return vec3( 0.0 );
	vec3 T1, T2;
	T1 = normalize( V - N * dot( V, N ) );
	T2 = - cross( N, T1 );
	mat3 mat = mInv * transposeMat3( mat3( T1, T2, N ) );
	vec3 coords[ 4 ];
	coords[ 0 ] = mat * ( rectCoords[ 0 ] - P );
	coords[ 1 ] = mat * ( rectCoords[ 1 ] - P );
	coords[ 2 ] = mat * ( rectCoords[ 2 ] - P );
	coords[ 3 ] = mat * ( rectCoords[ 3 ] - P );
	coords[ 0 ] = normalize( coords[ 0 ] );
	coords[ 1 ] = normalize( coords[ 1 ] );
	coords[ 2 ] = normalize( coords[ 2 ] );
	coords[ 3 ] = normalize( coords[ 3 ] );
	vec3 vectorFormFactor = vec3( 0.0 );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 0 ], coords[ 1 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 1 ], coords[ 2 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 2 ], coords[ 3 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 3 ], coords[ 0 ] );
	float result = LTC_ClippedSphereFormFactor( vectorFormFactor );
	return vec3( result );
}
#if defined( USE_SHEEN )
float D_Charlie( float roughness, float dotNH ) {
	float alpha = pow2( roughness );
	float invAlpha = 1.0 / alpha;
	float cos2h = dotNH * dotNH;
	float sin2h = max( 1.0 - cos2h, 0.0078125 );
	return ( 2.0 + invAlpha ) * pow( sin2h, invAlpha * 0.5 ) / ( 2.0 * PI );
}
float V_Neubelt( float dotNV, float dotNL ) {
	return saturate( 1.0 / ( 4.0 * ( dotNL + dotNV - dotNL * dotNV ) ) );
}
vec3 BRDF_Sheen( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, vec3 sheenColor, const in float sheenRoughness ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float D = D_Charlie( sheenRoughness, dotNH );
	float V = V_Neubelt( dotNV, dotNL );
	return sheenColor * ( D * V );
}
#endif
float IBLSheenBRDF( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	float r2 = roughness * roughness;
	float a = roughness < 0.25 ? -339.2 * r2 + 161.4 * roughness - 25.9 : -8.48 * r2 + 14.3 * roughness - 9.95;
	float b = roughness < 0.25 ? 44.0 * r2 - 23.7 * roughness + 3.26 : 1.97 * r2 - 3.27 * roughness + 0.72;
	float DG = exp( a * dotNV + b ) + ( roughness < 0.25 ? 0.0 : 0.1 * ( roughness - 0.25 ) );
	return saturate( DG * RECIPROCAL_PI );
}
vec2 DFGApprox( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	const vec4 c0 = vec4( - 1, - 0.0275, - 0.572, 0.022 );
	const vec4 c1 = vec4( 1, 0.0425, 1.04, - 0.04 );
	vec4 r = roughness * c0 + c1;
	float a004 = min( r.x * r.x, exp2( - 9.28 * dotNV ) ) * r.x + r.y;
	vec2 fab = vec2( - 1.04, 1.04 ) * a004 + r.zw;
	return fab;
}
vec3 EnvironmentBRDF( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness ) {
	vec2 fab = DFGApprox( normal, viewDir, roughness );
	return specularColor * fab.x + specularF90 * fab.y;
}
#ifdef USE_IRIDESCENCE
void computeMultiscatteringIridescence( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float iridescence, const in vec3 iridescenceF0, const in float roughness, inout vec3 singleScatter, inout vec3 multiScatter ) {
#else
void computeMultiscattering( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness, inout vec3 singleScatter, inout vec3 multiScatter ) {
#endif
	vec2 fab = DFGApprox( normal, viewDir, roughness );
	#ifdef USE_IRIDESCENCE
		vec3 Fr = mix( specularColor, iridescenceF0, iridescence );
	#else
		vec3 Fr = specularColor;
	#endif
	vec3 FssEss = Fr * fab.x + specularF90 * fab.y;
	float Ess = fab.x + fab.y;
	float Ems = 1.0 - Ess;
	vec3 Favg = Fr + ( 1.0 - Fr ) * 0.047619;	vec3 Fms = FssEss * Favg / ( 1.0 - Ems * Favg );
	singleScatter += FssEss;
	multiScatter += Fms * Ems;
}
#if NUM_RECT_AREA_LIGHTS > 0
	void RE_Direct_RectArea_Physical( const in RectAreaLight rectAreaLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
		vec3 normal = geometryNormal;
		vec3 viewDir = geometryViewDir;
		vec3 position = geometryPosition;
		vec3 lightPos = rectAreaLight.position;
		vec3 halfWidth = rectAreaLight.halfWidth;
		vec3 halfHeight = rectAreaLight.halfHeight;
		vec3 lightColor = rectAreaLight.color;
		float roughness = material.roughness;
		vec3 rectCoords[ 4 ];
		rectCoords[ 0 ] = lightPos + halfWidth - halfHeight;		rectCoords[ 1 ] = lightPos - halfWidth - halfHeight;
		rectCoords[ 2 ] = lightPos - halfWidth + halfHeight;
		rectCoords[ 3 ] = lightPos + halfWidth + halfHeight;
		vec2 uv = LTC_Uv( normal, viewDir, roughness );
		vec4 t1 = texture2D( ltc_1, uv );
		vec4 t2 = texture2D( ltc_2, uv );
		mat3 mInv = mat3(
			vec3( t1.x, 0, t1.y ),
			vec3(    0, 1,    0 ),
			vec3( t1.z, 0, t1.w )
		);
		vec3 fresnel = ( material.specularColor * t2.x + ( vec3( 1.0 ) - material.specularColor ) * t2.y );
		reflectedLight.directSpecular += lightColor * fresnel * LTC_Evaluate( normal, viewDir, position, mInv, rectCoords );
		reflectedLight.directDiffuse += lightColor * material.diffuseColor * LTC_Evaluate( normal, viewDir, position, mat3( 1.0 ), rectCoords );
	}
#endif
void RE_Direct_Physical( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	#ifdef USE_CLEARCOAT
		float dotNLcc = saturate( dot( geometryClearcoatNormal, directLight.direction ) );
		vec3 ccIrradiance = dotNLcc * directLight.color;
		clearcoatSpecularDirect += ccIrradiance * BRDF_GGX_Clearcoat( directLight.direction, geometryViewDir, geometryClearcoatNormal, material );
	#endif
	#ifdef USE_SHEEN
		sheenSpecularDirect += irradiance * BRDF_Sheen( directLight.direction, geometryViewDir, geometryNormal, material.sheenColor, material.sheenRoughness );
	#endif
	reflectedLight.directSpecular += irradiance * BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Physical( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectSpecular_Physical( const in vec3 radiance, const in vec3 irradiance, const in vec3 clearcoatRadiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
	#ifdef USE_CLEARCOAT
		clearcoatSpecularIndirect += clearcoatRadiance * EnvironmentBRDF( geometryClearcoatNormal, geometryViewDir, material.clearcoatF0, material.clearcoatF90, material.clearcoatRoughness );
	#endif
	#ifdef USE_SHEEN
		sheenSpecularIndirect += irradiance * material.sheenColor * IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
	#endif
	vec3 singleScattering = vec3( 0.0 );
	vec3 multiScattering = vec3( 0.0 );
	vec3 cosineWeightedIrradiance = irradiance * RECIPROCAL_PI;
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( geometryNormal, geometryViewDir, material.specularColor, material.specularF90, material.iridescence, material.iridescenceFresnel, material.roughness, singleScattering, multiScattering );
	#else
		computeMultiscattering( geometryNormal, geometryViewDir, material.specularColor, material.specularF90, material.roughness, singleScattering, multiScattering );
	#endif
	vec3 totalScattering = singleScattering + multiScattering;
	vec3 diffuse = material.diffuseColor * ( 1.0 - max( max( totalScattering.r, totalScattering.g ), totalScattering.b ) );
	reflectedLight.indirectSpecular += radiance * singleScattering;
	reflectedLight.indirectSpecular += multiScattering * cosineWeightedIrradiance;
	reflectedLight.indirectDiffuse += diffuse * cosineWeightedIrradiance;
}
#define RE_Direct				RE_Direct_Physical
#define RE_Direct_RectArea		RE_Direct_RectArea_Physical
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Physical
#define RE_IndirectSpecular		RE_IndirectSpecular_Physical
float computeSpecularOcclusion( const in float dotNV, const in float ambientOcclusion, const in float roughness ) {
	return saturate( pow( dotNV + ambientOcclusion, exp2( - 16.0 * roughness - 1.0 ) ) - 1.0 + ambientOcclusion );
}`,Pf=`
vec3 geometryPosition = - vViewPosition;
vec3 geometryNormal = normal;
vec3 geometryViewDir = ( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( vViewPosition );
vec3 geometryClearcoatNormal = vec3( 0.0 );
#ifdef USE_CLEARCOAT
	geometryClearcoatNormal = clearcoatNormal;
#endif
#ifdef USE_IRIDESCENCE
	float dotNVi = saturate( dot( normal, geometryViewDir ) );
	if ( material.iridescenceThickness == 0.0 ) {
		material.iridescence = 0.0;
	} else {
		material.iridescence = saturate( material.iridescence );
	}
	if ( material.iridescence > 0.0 ) {
		material.iridescenceFresnel = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.specularColor );
		material.iridescenceF0 = Schlick_to_F0( material.iridescenceFresnel, 1.0, dotNVi );
	}
#endif
IncidentLight directLight;
#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )
	PointLight pointLight;
	#if defined( USE_SHADOWMAP ) && NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
		pointLight = pointLights[ i ];
		getPointLightInfo( pointLight, geometryPosition, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_POINT_LIGHT_SHADOWS )
		pointLightShadow = pointLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getPointShadow( pointShadowMap[ i ], pointLightShadow.shadowMapSize, pointLightShadow.shadowIntensity, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, vPointShadowCoord[ i ], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )
	SpotLight spotLight;
	vec4 spotColor;
	vec3 spotLightCoord;
	bool inSpotLightMap;
	#if defined( USE_SHADOWMAP ) && NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHTS; i ++ ) {
		spotLight = spotLights[ i ];
		getSpotLightInfo( spotLight, geometryPosition, directLight );
		#if ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#define SPOT_LIGHT_MAP_INDEX UNROLLED_LOOP_INDEX
		#elif ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		#define SPOT_LIGHT_MAP_INDEX NUM_SPOT_LIGHT_MAPS
		#else
		#define SPOT_LIGHT_MAP_INDEX ( UNROLLED_LOOP_INDEX - NUM_SPOT_LIGHT_SHADOWS + NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#endif
		#if ( SPOT_LIGHT_MAP_INDEX < NUM_SPOT_LIGHT_MAPS )
			spotLightCoord = vSpotLightCoord[ i ].xyz / vSpotLightCoord[ i ].w;
			inSpotLightMap = all( lessThan( abs( spotLightCoord * 2. - 1. ), vec3( 1.0 ) ) );
			spotColor = texture2D( spotLightMap[ SPOT_LIGHT_MAP_INDEX ], spotLightCoord.xy );
			directLight.color = inSpotLightMap ? directLight.color * spotColor.rgb : directLight.color;
		#endif
		#undef SPOT_LIGHT_MAP_INDEX
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		spotLightShadow = spotLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowIntensity, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
	DirectionalLight directionalLight;
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
		directionalLight = directionalLights[ i ];
		getDirectionalLightInfo( directionalLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
		directionalLightShadow = directionalLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_RECT_AREA_LIGHTS > 0 ) && defined( RE_Direct_RectArea )
	RectAreaLight rectAreaLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_RECT_AREA_LIGHTS; i ++ ) {
		rectAreaLight = rectAreaLights[ i ];
		RE_Direct_RectArea( rectAreaLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if defined( RE_IndirectDiffuse )
	vec3 iblIrradiance = vec3( 0.0 );
	vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );
	#if defined( USE_LIGHT_PROBES )
		irradiance += getLightProbeIrradiance( lightProbe, geometryNormal );
	#endif
	#if ( NUM_HEMI_LIGHTS > 0 )
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
			irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );
		}
		#pragma unroll_loop_end
	#endif
#endif
#if defined( RE_IndirectSpecular )
	vec3 radiance = vec3( 0.0 );
	vec3 clearcoatRadiance = vec3( 0.0 );
#endif`,Lf=`#if defined( RE_IndirectDiffuse )
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;
		irradiance += lightMapIrradiance;
	#endif
	#if defined( USE_ENVMAP ) && defined( STANDARD ) && defined( ENVMAP_TYPE_CUBE_UV )
		iblIrradiance += getIBLIrradiance( geometryNormal );
	#endif
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
	#ifdef USE_ANISOTROPY
		radiance += getIBLAnisotropyRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
	#else
		radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
	#endif
	#ifdef USE_CLEARCOAT
		clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );
	#endif
#endif`,Nf=`#if defined( RE_IndirectDiffuse )
	RE_IndirectDiffuse( irradiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
#if defined( RE_IndirectSpecular )
	RE_IndirectSpecular( radiance, iblIrradiance, clearcoatRadiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif`,Of=`#if defined( USE_LOGDEPTHBUF )
	gl_FragDepth = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( vFragDepth ) * logDepthBufFC * 0.5;
#endif`,Df=`#if defined( USE_LOGDEPTHBUF )
	uniform float logDepthBufFC;
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,Ff=`#ifdef USE_LOGDEPTHBUF
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,kf=`#ifdef USE_LOGDEPTHBUF
	vFragDepth = 1.0 + gl_Position.w;
	vIsPerspective = float( isPerspectiveMatrix( projectionMatrix ) );
#endif`,Uf=`#ifdef USE_MAP
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	#ifdef DECODE_VIDEO_TEXTURE
		sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
	#endif
	diffuseColor *= sampledDiffuseColor;
#endif`,Bf=`#ifdef USE_MAP
	uniform sampler2D map;
#endif`,zf=`#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
	#if defined( USE_POINTS_UV )
		vec2 uv = vUv;
	#else
		vec2 uv = ( uvTransform * vec3( gl_PointCoord.x, 1.0 - gl_PointCoord.y, 1 ) ).xy;
	#endif
#endif
#ifdef USE_MAP
	diffuseColor *= texture2D( map, uv );
#endif
#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, uv ).g;
#endif`,Vf=`#if defined( USE_POINTS_UV )
	varying vec2 vUv;
#else
	#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
		uniform mat3 uvTransform;
	#endif
#endif
#ifdef USE_MAP
	uniform sampler2D map;
#endif
#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,Gf=`float metalnessFactor = metalness;
#ifdef USE_METALNESSMAP
	vec4 texelMetalness = texture2D( metalnessMap, vMetalnessMapUv );
	metalnessFactor *= texelMetalness.b;
#endif`,Hf=`#ifdef USE_METALNESSMAP
	uniform sampler2D metalnessMap;
#endif`,Wf=`#ifdef USE_INSTANCING_MORPH
	float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	float morphTargetBaseInfluence = texelFetch( morphTexture, ivec2( 0, gl_InstanceID ), 0 ).r;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		morphTargetInfluences[i] =  texelFetch( morphTexture, ivec2( i + 1, gl_InstanceID ), 0 ).r;
	}
#endif`,Xf=`#if defined( USE_MORPHCOLORS )
	vColor *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		#if defined( USE_COLOR_ALPHA )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ) * morphTargetInfluences[ i ];
		#elif defined( USE_COLOR )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ).rgb * morphTargetInfluences[ i ];
		#endif
	}
#endif`,qf=`#ifdef USE_MORPHNORMALS
	objectNormal *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) objectNormal += getMorph( gl_VertexID, i, 1 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,Yf=`#ifdef USE_MORPHTARGETS
	#ifndef USE_INSTANCING_MORPH
		uniform float morphTargetBaseInfluence;
		uniform float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	#endif
	uniform sampler2DArray morphTargetsTexture;
	uniform ivec2 morphTargetsTextureSize;
	vec4 getMorph( const in int vertexIndex, const in int morphTargetIndex, const in int offset ) {
		int texelIndex = vertexIndex * MORPHTARGETS_TEXTURE_STRIDE + offset;
		int y = texelIndex / morphTargetsTextureSize.x;
		int x = texelIndex - y * morphTargetsTextureSize.x;
		ivec3 morphUV = ivec3( x, y, morphTargetIndex );
		return texelFetch( morphTargetsTexture, morphUV, 0 );
	}
#endif`,jf=`#ifdef USE_MORPHTARGETS
	transformed *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) transformed += getMorph( gl_VertexID, i, 0 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,Kf=`float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
#ifdef FLAT_SHADED
	vec3 fdx = dFdx( vViewPosition );
	vec3 fdy = dFdy( vViewPosition );
	vec3 normal = normalize( cross( fdx, fdy ) );
#else
	vec3 normal = normalize( vNormal );
	#ifdef DOUBLE_SIDED
		normal *= faceDirection;
	#endif
#endif
#if defined( USE_NORMALMAP_TANGENTSPACE ) || defined( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY )
	#ifdef USE_TANGENT
		mat3 tbn = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn = getTangentFrame( - vViewPosition, normal,
		#if defined( USE_NORMALMAP )
			vNormalMapUv
		#elif defined( USE_CLEARCOAT_NORMALMAP )
			vClearcoatNormalMapUv
		#else
			vUv
		#endif
		);
	#endif
	#if defined( DOUBLE_SIDED ) && ! defined( FLAT_SHADED )
		tbn[0] *= faceDirection;
		tbn[1] *= faceDirection;
	#endif
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	#ifdef USE_TANGENT
		mat3 tbn2 = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn2 = getTangentFrame( - vViewPosition, normal, vClearcoatNormalMapUv );
	#endif
	#if defined( DOUBLE_SIDED ) && ! defined( FLAT_SHADED )
		tbn2[0] *= faceDirection;
		tbn2[1] *= faceDirection;
	#endif
#endif
vec3 nonPerturbedNormal = normal;`,Zf=`#ifdef USE_NORMALMAP_OBJECTSPACE
	normal = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#ifdef FLIP_SIDED
		normal = - normal;
	#endif
	#ifdef DOUBLE_SIDED
		normal = normal * faceDirection;
	#endif
	normal = normalize( normalMatrix * normal );
#elif defined( USE_NORMALMAP_TANGENTSPACE )
	vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	mapN.xy *= normalScale;
	normal = normalize( tbn * mapN );
#elif defined( USE_BUMPMAP )
	normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd(), faceDirection );
#endif`,Jf=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,$f=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,Qf=`#ifndef FLAT_SHADED
	vNormal = normalize( transformedNormal );
	#ifdef USE_TANGENT
		vTangent = normalize( transformedTangent );
		vBitangent = normalize( cross( vNormal, vTangent ) * tangent.w );
	#endif
#endif`,ed=`#ifdef USE_NORMALMAP
	uniform sampler2D normalMap;
	uniform vec2 normalScale;
#endif
#ifdef USE_NORMALMAP_OBJECTSPACE
	uniform mat3 normalMatrix;
#endif
#if ! defined ( USE_TANGENT ) && ( defined ( USE_NORMALMAP_TANGENTSPACE ) || defined ( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY ) )
	mat3 getTangentFrame( vec3 eye_pos, vec3 surf_norm, vec2 uv ) {
		vec3 q0 = dFdx( eye_pos.xyz );
		vec3 q1 = dFdy( eye_pos.xyz );
		vec2 st0 = dFdx( uv.st );
		vec2 st1 = dFdy( uv.st );
		vec3 N = surf_norm;
		vec3 q1perp = cross( q1, N );
		vec3 q0perp = cross( N, q0 );
		vec3 T = q1perp * st0.x + q0perp * st1.x;
		vec3 B = q1perp * st0.y + q0perp * st1.y;
		float det = max( dot( T, T ), dot( B, B ) );
		float scale = ( det == 0.0 ) ? 0.0 : inversesqrt( det );
		return mat3( T * scale, B * scale, N );
	}
#endif`,td=`#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal = nonPerturbedNormal;
#endif`,nd=`#ifdef USE_CLEARCOAT_NORMALMAP
	vec3 clearcoatMapN = texture2D( clearcoatNormalMap, vClearcoatNormalMapUv ).xyz * 2.0 - 1.0;
	clearcoatMapN.xy *= clearcoatNormalScale;
	clearcoatNormal = normalize( tbn2 * clearcoatMapN );
#endif`,id=`#ifdef USE_CLEARCOATMAP
	uniform sampler2D clearcoatMap;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform sampler2D clearcoatNormalMap;
	uniform vec2 clearcoatNormalScale;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform sampler2D clearcoatRoughnessMap;
#endif`,rd=`#ifdef USE_IRIDESCENCEMAP
	uniform sampler2D iridescenceMap;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform sampler2D iridescenceThicknessMap;
#endif`,sd=`#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
#ifdef USE_TRANSMISSION
diffuseColor.a *= material.transmissionAlpha;
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`,od=`vec3 packNormalToRGB( const in vec3 normal ) {
	return normalize( normal ) * 0.5 + 0.5;
}
vec3 unpackRGBToNormal( const in vec3 rgb ) {
	return 2.0 * rgb.xyz - 1.0;
}
const float PackUpscale = 256. / 255.;const float UnpackDownscale = 255. / 256.;const float ShiftRight8 = 1. / 256.;
const float Inv255 = 1. / 255.;
const vec4 PackFactors = vec4( 1.0, 256.0, 256.0 * 256.0, 256.0 * 256.0 * 256.0 );
const vec2 UnpackFactors2 = vec2( UnpackDownscale, 1.0 / PackFactors.g );
const vec3 UnpackFactors3 = vec3( UnpackDownscale / PackFactors.rg, 1.0 / PackFactors.b );
const vec4 UnpackFactors4 = vec4( UnpackDownscale / PackFactors.rgb, 1.0 / PackFactors.a );
vec4 packDepthToRGBA( const in float v ) {
	if( v <= 0.0 )
		return vec4( 0., 0., 0., 0. );
	if( v >= 1.0 )
		return vec4( 1., 1., 1., 1. );
	float vuf;
	float af = modf( v * PackFactors.a, vuf );
	float bf = modf( vuf * ShiftRight8, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec4( vuf * Inv255, gf * PackUpscale, bf * PackUpscale, af );
}
vec3 packDepthToRGB( const in float v ) {
	if( v <= 0.0 )
		return vec3( 0., 0., 0. );
	if( v >= 1.0 )
		return vec3( 1., 1., 1. );
	float vuf;
	float bf = modf( v * PackFactors.b, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec3( vuf * Inv255, gf * PackUpscale, bf );
}
vec2 packDepthToRG( const in float v ) {
	if( v <= 0.0 )
		return vec2( 0., 0. );
	if( v >= 1.0 )
		return vec2( 1., 1. );
	float vuf;
	float gf = modf( v * 256., vuf );
	return vec2( vuf * Inv255, gf );
}
float unpackRGBAToDepth( const in vec4 v ) {
	return dot( v, UnpackFactors4 );
}
float unpackRGBToDepth( const in vec3 v ) {
	return dot( v, UnpackFactors3 );
}
float unpackRGToDepth( const in vec2 v ) {
	return v.r * UnpackFactors2.r + v.g * UnpackFactors2.g;
}
vec4 pack2HalfToRGBA( const in vec2 v ) {
	vec4 r = vec4( v.x, fract( v.x * 255.0 ), v.y, fract( v.y * 255.0 ) );
	return vec4( r.x - r.y / 255.0, r.y, r.z - r.w / 255.0, r.w );
}
vec2 unpackRGBATo2Half( const in vec4 v ) {
	return vec2( v.x + ( v.y / 255.0 ), v.z + ( v.w / 255.0 ) );
}
float viewZToOrthographicDepth( const in float viewZ, const in float near, const in float far ) {
	return ( viewZ + near ) / ( near - far );
}
float orthographicDepthToViewZ( const in float depth, const in float near, const in float far ) {
	return depth * ( near - far ) - near;
}
float viewZToPerspectiveDepth( const in float viewZ, const in float near, const in float far ) {
	return ( ( near + viewZ ) * far ) / ( ( far - near ) * viewZ );
}
float perspectiveDepthToViewZ( const in float depth, const in float near, const in float far ) {
	return ( near * far ) / ( ( far - near ) * depth - far );
}`,ad=`#ifdef PREMULTIPLIED_ALPHA
	gl_FragColor.rgb *= gl_FragColor.a;
#endif`,cd=`vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
	mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`,ld=`#ifdef DITHERING
	gl_FragColor.rgb = dithering( gl_FragColor.rgb );
#endif`,ud=`#ifdef DITHERING
	vec3 dithering( vec3 color ) {
		float grid_position = rand( gl_FragCoord.xy );
		vec3 dither_shift_RGB = vec3( 0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0 );
		dither_shift_RGB = mix( 2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position );
		return color + dither_shift_RGB;
	}
#endif`,hd=`float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
	vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
	roughnessFactor *= texelRoughness.g;
#endif`,fd=`#ifdef USE_ROUGHNESSMAP
	uniform sampler2D roughnessMap;
#endif`,dd=`#if NUM_SPOT_LIGHT_COORDS > 0
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#if NUM_SPOT_LIGHT_MAPS > 0
	uniform sampler2D spotLightMap[ NUM_SPOT_LIGHT_MAPS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		uniform sampler2D spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform sampler2D pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
	float texture2DCompare( sampler2D depths, vec2 uv, float compare ) {
		return step( compare, unpackRGBAToDepth( texture2D( depths, uv ) ) );
	}
	vec2 texture2DDistribution( sampler2D shadow, vec2 uv ) {
		return unpackRGBATo2Half( texture2D( shadow, uv ) );
	}
	float VSMShadow (sampler2D shadow, vec2 uv, float compare ){
		float occlusion = 1.0;
		vec2 distribution = texture2DDistribution( shadow, uv );
		float hard_shadow = step( compare , distribution.x );
		if (hard_shadow != 1.0 ) {
			float distance = compare - distribution.x ;
			float variance = max( 0.00000, distribution.y * distribution.y );
			float softness_probability = variance / (variance + distance * distance );			softness_probability = clamp( ( softness_probability - 0.3 ) / ( 0.95 - 0.3 ), 0.0, 1.0 );			occlusion = clamp( max( hard_shadow, softness_probability ), 0.0, 1.0 );
		}
		return occlusion;
	}
	float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
		float shadow = 1.0;
		shadowCoord.xyz /= shadowCoord.w;
		shadowCoord.z += shadowBias;
		bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
		bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
		if ( frustumTest ) {
		#if defined( SHADOWMAP_TYPE_PCF )
			vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
			float dx0 = - texelSize.x * shadowRadius;
			float dy0 = - texelSize.y * shadowRadius;
			float dx1 = + texelSize.x * shadowRadius;
			float dy1 = + texelSize.y * shadowRadius;
			float dx2 = dx0 / 2.0;
			float dy2 = dy0 / 2.0;
			float dx3 = dx1 / 2.0;
			float dy3 = dy1 / 2.0;
			shadow = (
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2, dy2 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy2 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, dy2 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2, dy3 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy3 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, dy3 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, dy1 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy1 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, dy1 ), shadowCoord.z )
			) * ( 1.0 / 17.0 );
		#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
			vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
			float dx = texelSize.x;
			float dy = texelSize.y;
			vec2 uv = shadowCoord.xy;
			vec2 f = fract( uv * shadowMapSize + 0.5 );
			uv -= f * texelSize;
			shadow = (
				texture2DCompare( shadowMap, uv, shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + vec2( dx, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + vec2( 0.0, dy ), shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + texelSize, shadowCoord.z ) +
				mix( texture2DCompare( shadowMap, uv + vec2( -dx, 0.0 ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, 0.0 ), shadowCoord.z ),
					 f.x ) +
				mix( texture2DCompare( shadowMap, uv + vec2( -dx, dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, dy ), shadowCoord.z ),
					 f.x ) +
				mix( texture2DCompare( shadowMap, uv + vec2( 0.0, -dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 0.0, 2.0 * dy ), shadowCoord.z ),
					 f.y ) +
				mix( texture2DCompare( shadowMap, uv + vec2( dx, -dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( dx, 2.0 * dy ), shadowCoord.z ),
					 f.y ) +
				mix( mix( texture2DCompare( shadowMap, uv + vec2( -dx, -dy ), shadowCoord.z ),
						  texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, -dy ), shadowCoord.z ),
						  f.x ),
					 mix( texture2DCompare( shadowMap, uv + vec2( -dx, 2.0 * dy ), shadowCoord.z ),
						  texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, 2.0 * dy ), shadowCoord.z ),
						  f.x ),
					 f.y )
			) * ( 1.0 / 9.0 );
		#elif defined( SHADOWMAP_TYPE_VSM )
			shadow = VSMShadow( shadowMap, shadowCoord.xy, shadowCoord.z );
		#else
			shadow = texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z );
		#endif
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	vec2 cubeToUV( vec3 v, float texelSizeY ) {
		vec3 absV = abs( v );
		float scaleToCube = 1.0 / max( absV.x, max( absV.y, absV.z ) );
		absV *= scaleToCube;
		v *= scaleToCube * ( 1.0 - 2.0 * texelSizeY );
		vec2 planar = v.xy;
		float almostATexel = 1.5 * texelSizeY;
		float almostOne = 1.0 - almostATexel;
		if ( absV.z >= almostOne ) {
			if ( v.z > 0.0 )
				planar.x = 4.0 - v.x;
		} else if ( absV.x >= almostOne ) {
			float signX = sign( v.x );
			planar.x = v.z * signX + 2.0 * signX;
		} else if ( absV.y >= almostOne ) {
			float signY = sign( v.y );
			planar.x = v.x + 2.0 * signY + 2.0;
			planar.y = v.z * signY - 2.0;
		}
		return vec2( 0.125, 0.25 ) * planar + vec2( 0.375, 0.75 );
	}
	float getPointShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;

		float lightToPositionLength = length( lightToPosition );
		if ( lightToPositionLength - shadowCameraFar <= 0.0 && lightToPositionLength - shadowCameraNear >= 0.0 ) {
			float dp = ( lightToPositionLength - shadowCameraNear ) / ( shadowCameraFar - shadowCameraNear );			dp += shadowBias;
			vec3 bd3D = normalize( lightToPosition );
			vec2 texelSize = vec2( 1.0 ) / ( shadowMapSize * vec2( 4.0, 2.0 ) );
			#if defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_PCF_SOFT ) || defined( SHADOWMAP_TYPE_VSM )
				vec2 offset = vec2( - 1, 1 ) * shadowRadius * texelSize.y;
				shadow = (
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xyy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yyy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xyx, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yyx, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xxy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yxy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xxx, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yxx, texelSize.y ), dp )
				) * ( 1.0 / 9.0 );
			#else
				shadow = texture2DCompare( shadowMap, cubeToUV( bd3D, texelSize.y ), dp );
			#endif
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
#endif`,pd=`#if NUM_SPOT_LIGHT_COORDS > 0
	uniform mat4 spotLightMatrix[ NUM_SPOT_LIGHT_COORDS ];
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform mat4 pointShadowMatrix[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
#endif`,md=`#if ( defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 ) ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
	vec3 shadowWorldNormal = inverseTransformDirection( transformedNormal, viewMatrix );
	vec4 shadowWorldPosition;
#endif
#if defined( USE_SHADOWMAP )
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias, 0 );
			vDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * pointLightShadows[ i ].shadowNormalBias, 0 );
			vPointShadowCoord[ i ] = pointShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
#endif
#if NUM_SPOT_LIGHT_COORDS > 0
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_COORDS; i ++ ) {
		shadowWorldPosition = worldPosition;
		#if ( defined( USE_SHADOWMAP ) && UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
			shadowWorldPosition.xyz += shadowWorldNormal * spotLightShadows[ i ].shadowNormalBias;
		#endif
		vSpotLightCoord[ i ] = spotLightMatrix[ i ] * shadowWorldPosition;
	}
	#pragma unroll_loop_end
#endif`,gd=`float getShadowMask() {
	float shadow = 1.0;
	#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
		directionalLight = directionalLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( directionalShadowMap[ i ], directionalLight.shadowMapSize, directionalLight.shadowIntensity, directionalLight.shadowBias, directionalLight.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_SHADOWS; i ++ ) {
		spotLight = spotLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( spotShadowMap[ i ], spotLight.shadowMapSize, spotLight.shadowIntensity, spotLight.shadowBias, spotLight.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
		pointLight = pointLightShadows[ i ];
		shadow *= receiveShadow ? getPointShadow( pointShadowMap[ i ], pointLight.shadowMapSize, pointLight.shadowIntensity, pointLight.shadowBias, pointLight.shadowRadius, vPointShadowCoord[ i ], pointLight.shadowCameraNear, pointLight.shadowCameraFar ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#endif
	return shadow;
}`,yd=`#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	mat4 boneMatY = getBoneMatrix( skinIndex.y );
	mat4 boneMatZ = getBoneMatrix( skinIndex.z );
	mat4 boneMatW = getBoneMatrix( skinIndex.w );
#endif`,vd=`#ifdef USE_SKINNING
	uniform mat4 bindMatrix;
	uniform mat4 bindMatrixInverse;
	uniform highp sampler2D boneTexture;
	mat4 getBoneMatrix( const in float i ) {
		int size = textureSize( boneTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( boneTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( boneTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( boneTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( boneTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
#endif`,xd=`#ifdef USE_SKINNING
	vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
	vec4 skinned = vec4( 0.0 );
	skinned += boneMatX * skinVertex * skinWeight.x;
	skinned += boneMatY * skinVertex * skinWeight.y;
	skinned += boneMatZ * skinVertex * skinWeight.z;
	skinned += boneMatW * skinVertex * skinWeight.w;
	transformed = ( bindMatrixInverse * skinned ).xyz;
#endif`,_d=`#ifdef USE_SKINNING
	mat4 skinMatrix = mat4( 0.0 );
	skinMatrix += skinWeight.x * boneMatX;
	skinMatrix += skinWeight.y * boneMatY;
	skinMatrix += skinWeight.z * boneMatZ;
	skinMatrix += skinWeight.w * boneMatW;
	skinMatrix = bindMatrixInverse * skinMatrix * bindMatrix;
	objectNormal = vec4( skinMatrix * vec4( objectNormal, 0.0 ) ).xyz;
	#ifdef USE_TANGENT
		objectTangent = vec4( skinMatrix * vec4( objectTangent, 0.0 ) ).xyz;
	#endif
#endif`,bd=`float specularStrength;
#ifdef USE_SPECULARMAP
	vec4 texelSpecular = texture2D( specularMap, vSpecularMapUv );
	specularStrength = texelSpecular.r;
#else
	specularStrength = 1.0;
#endif`,Ad=`#ifdef USE_SPECULARMAP
	uniform sampler2D specularMap;
#endif`,Td=`#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif`,Ed=`#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
uniform float toneMappingExposure;
vec3 LinearToneMapping( vec3 color ) {
	return saturate( toneMappingExposure * color );
}
vec3 ReinhardToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	return saturate( color / ( vec3( 1.0 ) + color ) );
}
vec3 CineonToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	color = max( vec3( 0.0 ), color - 0.004 );
	return pow( ( color * ( 6.2 * color + 0.5 ) ) / ( color * ( 6.2 * color + 1.7 ) + 0.06 ), vec3( 2.2 ) );
}
vec3 RRTAndODTFit( vec3 v ) {
	vec3 a = v * ( v + 0.0245786 ) - 0.000090537;
	vec3 b = v * ( 0.983729 * v + 0.4329510 ) + 0.238081;
	return a / b;
}
vec3 ACESFilmicToneMapping( vec3 color ) {
	const mat3 ACESInputMat = mat3(
		vec3( 0.59719, 0.07600, 0.02840 ),		vec3( 0.35458, 0.90834, 0.13383 ),
		vec3( 0.04823, 0.01566, 0.83777 )
	);
	const mat3 ACESOutputMat = mat3(
		vec3(  1.60475, -0.10208, -0.00327 ),		vec3( -0.53108,  1.10813, -0.07276 ),
		vec3( -0.07367, -0.00605,  1.07602 )
	);
	color *= toneMappingExposure / 0.6;
	color = ACESInputMat * color;
	color = RRTAndODTFit( color );
	color = ACESOutputMat * color;
	return saturate( color );
}
const mat3 LINEAR_REC2020_TO_LINEAR_SRGB = mat3(
	vec3( 1.6605, - 0.1246, - 0.0182 ),
	vec3( - 0.5876, 1.1329, - 0.1006 ),
	vec3( - 0.0728, - 0.0083, 1.1187 )
);
const mat3 LINEAR_SRGB_TO_LINEAR_REC2020 = mat3(
	vec3( 0.6274, 0.0691, 0.0164 ),
	vec3( 0.3293, 0.9195, 0.0880 ),
	vec3( 0.0433, 0.0113, 0.8956 )
);
vec3 agxDefaultContrastApprox( vec3 x ) {
	vec3 x2 = x * x;
	vec3 x4 = x2 * x2;
	return + 15.5 * x4 * x2
		- 40.14 * x4 * x
		+ 31.96 * x4
		- 6.868 * x2 * x
		+ 0.4298 * x2
		+ 0.1191 * x
		- 0.00232;
}
vec3 AgXToneMapping( vec3 color ) {
	const mat3 AgXInsetMatrix = mat3(
		vec3( 0.856627153315983, 0.137318972929847, 0.11189821299995 ),
		vec3( 0.0951212405381588, 0.761241990602591, 0.0767994186031903 ),
		vec3( 0.0482516061458583, 0.101439036467562, 0.811302368396859 )
	);
	const mat3 AgXOutsetMatrix = mat3(
		vec3( 1.1271005818144368, - 0.1413297634984383, - 0.14132976349843826 ),
		vec3( - 0.11060664309660323, 1.157823702216272, - 0.11060664309660294 ),
		vec3( - 0.016493938717834573, - 0.016493938717834257, 1.2519364065950405 )
	);
	const float AgxMinEv = - 12.47393;	const float AgxMaxEv = 4.026069;
	color *= toneMappingExposure;
	color = LINEAR_SRGB_TO_LINEAR_REC2020 * color;
	color = AgXInsetMatrix * color;
	color = max( color, 1e-10 );	color = log2( color );
	color = ( color - AgxMinEv ) / ( AgxMaxEv - AgxMinEv );
	color = clamp( color, 0.0, 1.0 );
	color = agxDefaultContrastApprox( color );
	color = AgXOutsetMatrix * color;
	color = pow( max( vec3( 0.0 ), color ), vec3( 2.2 ) );
	color = LINEAR_REC2020_TO_LINEAR_SRGB * color;
	color = clamp( color, 0.0, 1.0 );
	return color;
}
vec3 NeutralToneMapping( vec3 color ) {
	const float StartCompression = 0.8 - 0.04;
	const float Desaturation = 0.15;
	color *= toneMappingExposure;
	float x = min( color.r, min( color.g, color.b ) );
	float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
	color -= offset;
	float peak = max( color.r, max( color.g, color.b ) );
	if ( peak < StartCompression ) return color;
	float d = 1. - StartCompression;
	float newPeak = 1. - d * d / ( peak + d - StartCompression );
	color *= newPeak / peak;
	float g = 1. - 1. / ( Desaturation * ( peak - newPeak ) + 1. );
	return mix( color, vec3( newPeak ), g );
}
vec3 CustomToneMapping( vec3 color ) { return color; }`,Sd=`#ifdef USE_TRANSMISSION
	material.transmission = transmission;
	material.transmissionAlpha = 1.0;
	material.thickness = thickness;
	material.attenuationDistance = attenuationDistance;
	material.attenuationColor = attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		material.transmission *= texture2D( transmissionMap, vTransmissionMapUv ).r;
	#endif
	#ifdef USE_THICKNESSMAP
		material.thickness *= texture2D( thicknessMap, vThicknessMapUv ).g;
	#endif
	vec3 pos = vWorldPosition;
	vec3 v = normalize( cameraPosition - pos );
	vec3 n = inverseTransformDirection( normal, viewMatrix );
	vec4 transmitted = getIBLVolumeRefraction(
		n, v, material.roughness, material.diffuseColor, material.specularColor, material.specularF90,
		pos, modelMatrix, viewMatrix, projectionMatrix, material.dispersion, material.ior, material.thickness,
		material.attenuationColor, material.attenuationDistance );
	material.transmissionAlpha = mix( material.transmissionAlpha, transmitted.a, material.transmission );
	totalDiffuse = mix( totalDiffuse, transmitted.rgb, material.transmission );
#endif`,Md=`#ifdef USE_TRANSMISSION
	uniform float transmission;
	uniform float thickness;
	uniform float attenuationDistance;
	uniform vec3 attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		uniform sampler2D transmissionMap;
	#endif
	#ifdef USE_THICKNESSMAP
		uniform sampler2D thicknessMap;
	#endif
	uniform vec2 transmissionSamplerSize;
	uniform sampler2D transmissionSamplerMap;
	uniform mat4 modelMatrix;
	uniform mat4 projectionMatrix;
	varying vec3 vWorldPosition;
	float w0( float a ) {
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - a + 3.0 ) - 3.0 ) + 1.0 );
	}
	float w1( float a ) {
		return ( 1.0 / 6.0 ) * ( a *  a * ( 3.0 * a - 6.0 ) + 4.0 );
	}
	float w2( float a ){
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - 3.0 * a + 3.0 ) + 3.0 ) + 1.0 );
	}
	float w3( float a ) {
		return ( 1.0 / 6.0 ) * ( a * a * a );
	}
	float g0( float a ) {
		return w0( a ) + w1( a );
	}
	float g1( float a ) {
		return w2( a ) + w3( a );
	}
	float h0( float a ) {
		return - 1.0 + w1( a ) / ( w0( a ) + w1( a ) );
	}
	float h1( float a ) {
		return 1.0 + w3( a ) / ( w2( a ) + w3( a ) );
	}
	vec4 bicubic( sampler2D tex, vec2 uv, vec4 texelSize, float lod ) {
		uv = uv * texelSize.zw + 0.5;
		vec2 iuv = floor( uv );
		vec2 fuv = fract( uv );
		float g0x = g0( fuv.x );
		float g1x = g1( fuv.x );
		float h0x = h0( fuv.x );
		float h1x = h1( fuv.x );
		float h0y = h0( fuv.y );
		float h1y = h1( fuv.y );
		vec2 p0 = ( vec2( iuv.x + h0x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p1 = ( vec2( iuv.x + h1x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p2 = ( vec2( iuv.x + h0x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		vec2 p3 = ( vec2( iuv.x + h1x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		return g0( fuv.y ) * ( g0x * textureLod( tex, p0, lod ) + g1x * textureLod( tex, p1, lod ) ) +
			g1( fuv.y ) * ( g0x * textureLod( tex, p2, lod ) + g1x * textureLod( tex, p3, lod ) );
	}
	vec4 textureBicubic( sampler2D sampler, vec2 uv, float lod ) {
		vec2 fLodSize = vec2( textureSize( sampler, int( lod ) ) );
		vec2 cLodSize = vec2( textureSize( sampler, int( lod + 1.0 ) ) );
		vec2 fLodSizeInv = 1.0 / fLodSize;
		vec2 cLodSizeInv = 1.0 / cLodSize;
		vec4 fSample = bicubic( sampler, uv, vec4( fLodSizeInv, fLodSize ), floor( lod ) );
		vec4 cSample = bicubic( sampler, uv, vec4( cLodSizeInv, cLodSize ), ceil( lod ) );
		return mix( fSample, cSample, fract( lod ) );
	}
	vec3 getVolumeTransmissionRay( const in vec3 n, const in vec3 v, const in float thickness, const in float ior, const in mat4 modelMatrix ) {
		vec3 refractionVector = refract( - v, normalize( n ), 1.0 / ior );
		vec3 modelScale;
		modelScale.x = length( vec3( modelMatrix[ 0 ].xyz ) );
		modelScale.y = length( vec3( modelMatrix[ 1 ].xyz ) );
		modelScale.z = length( vec3( modelMatrix[ 2 ].xyz ) );
		return normalize( refractionVector ) * thickness * modelScale;
	}
	float applyIorToRoughness( const in float roughness, const in float ior ) {
		return roughness * clamp( ior * 2.0 - 2.0, 0.0, 1.0 );
	}
	vec4 getTransmissionSample( const in vec2 fragCoord, const in float roughness, const in float ior ) {
		float lod = log2( transmissionSamplerSize.x ) * applyIorToRoughness( roughness, ior );
		return textureBicubic( transmissionSamplerMap, fragCoord.xy, lod );
	}
	vec3 volumeAttenuation( const in float transmissionDistance, const in vec3 attenuationColor, const in float attenuationDistance ) {
		if ( isinf( attenuationDistance ) ) {
			return vec3( 1.0 );
		} else {
			vec3 attenuationCoefficient = -log( attenuationColor ) / attenuationDistance;
			vec3 transmittance = exp( - attenuationCoefficient * transmissionDistance );			return transmittance;
		}
	}
	vec4 getIBLVolumeRefraction( const in vec3 n, const in vec3 v, const in float roughness, const in vec3 diffuseColor,
		const in vec3 specularColor, const in float specularF90, const in vec3 position, const in mat4 modelMatrix,
		const in mat4 viewMatrix, const in mat4 projMatrix, const in float dispersion, const in float ior, const in float thickness,
		const in vec3 attenuationColor, const in float attenuationDistance ) {
		vec4 transmittedLight;
		vec3 transmittance;
		#ifdef USE_DISPERSION
			float halfSpread = ( ior - 1.0 ) * 0.025 * dispersion;
			vec3 iors = vec3( ior - halfSpread, ior, ior + halfSpread );
			for ( int i = 0; i < 3; i ++ ) {
				vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, iors[ i ], modelMatrix );
				vec3 refractedRayExit = position + transmissionRay;

				vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
				vec2 refractionCoords = ndcPos.xy / ndcPos.w;
				refractionCoords += 1.0;
				refractionCoords /= 2.0;

				vec4 transmissionSample = getTransmissionSample( refractionCoords, roughness, iors[ i ] );
				transmittedLight[ i ] = transmissionSample[ i ];
				transmittedLight.a += transmissionSample.a;
				transmittance[ i ] = diffuseColor[ i ] * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance )[ i ];
			}
			transmittedLight.a /= 3.0;

		#else

			vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, ior, modelMatrix );
			vec3 refractedRayExit = position + transmissionRay;
			vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
			vec2 refractionCoords = ndcPos.xy / ndcPos.w;
			refractionCoords += 1.0;
			refractionCoords /= 2.0;
			transmittedLight = getTransmissionSample( refractionCoords, roughness, ior );
			transmittance = diffuseColor * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance );

		#endif
		vec3 attenuatedColor = transmittance * transmittedLight.rgb;
		vec3 F = EnvironmentBRDF( n, v, specularColor, specularF90, roughness );
		float transmittanceFactor = ( transmittance.r + transmittance.g + transmittance.b ) / 3.0;
		return vec4( ( 1.0 - F ) * attenuatedColor, 1.0 - ( 1.0 - transmittedLight.a ) * transmittanceFactor );
	}
#endif`,wd=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_SPECULARMAP
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,Rd=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	uniform mat3 mapTransform;
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	uniform mat3 alphaMapTransform;
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	uniform mat3 lightMapTransform;
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	uniform mat3 aoMapTransform;
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	uniform mat3 bumpMapTransform;
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	uniform mat3 normalMapTransform;
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_DISPLACEMENTMAP
	uniform mat3 displacementMapTransform;
	varying vec2 vDisplacementMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	uniform mat3 emissiveMapTransform;
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	uniform mat3 metalnessMapTransform;
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	uniform mat3 roughnessMapTransform;
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	uniform mat3 anisotropyMapTransform;
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	uniform mat3 clearcoatMapTransform;
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform mat3 clearcoatNormalMapTransform;
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform mat3 clearcoatRoughnessMapTransform;
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	uniform mat3 sheenColorMapTransform;
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	uniform mat3 sheenRoughnessMapTransform;
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	uniform mat3 iridescenceMapTransform;
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform mat3 iridescenceThicknessMapTransform;
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SPECULARMAP
	uniform mat3 specularMapTransform;
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	uniform mat3 specularColorMapTransform;
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	uniform mat3 specularIntensityMapTransform;
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,Cd=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	vUv = vec3( uv, 1 ).xy;
#endif
#ifdef USE_MAP
	vMapUv = ( mapTransform * vec3( MAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ALPHAMAP
	vAlphaMapUv = ( alphaMapTransform * vec3( ALPHAMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_LIGHTMAP
	vLightMapUv = ( lightMapTransform * vec3( LIGHTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_AOMAP
	vAoMapUv = ( aoMapTransform * vec3( AOMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_BUMPMAP
	vBumpMapUv = ( bumpMapTransform * vec3( BUMPMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_NORMALMAP
	vNormalMapUv = ( normalMapTransform * vec3( NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DISPLACEMENTMAP
	vDisplacementMapUv = ( displacementMapTransform * vec3( DISPLACEMENTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_EMISSIVEMAP
	vEmissiveMapUv = ( emissiveMapTransform * vec3( EMISSIVEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_METALNESSMAP
	vMetalnessMapUv = ( metalnessMapTransform * vec3( METALNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ROUGHNESSMAP
	vRoughnessMapUv = ( roughnessMapTransform * vec3( ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ANISOTROPYMAP
	vAnisotropyMapUv = ( anisotropyMapTransform * vec3( ANISOTROPYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOATMAP
	vClearcoatMapUv = ( clearcoatMapTransform * vec3( CLEARCOATMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	vClearcoatNormalMapUv = ( clearcoatNormalMapTransform * vec3( CLEARCOAT_NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	vClearcoatRoughnessMapUv = ( clearcoatRoughnessMapTransform * vec3( CLEARCOAT_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCEMAP
	vIridescenceMapUv = ( iridescenceMapTransform * vec3( IRIDESCENCEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	vIridescenceThicknessMapUv = ( iridescenceThicknessMapTransform * vec3( IRIDESCENCE_THICKNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_COLORMAP
	vSheenColorMapUv = ( sheenColorMapTransform * vec3( SHEEN_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	vSheenRoughnessMapUv = ( sheenRoughnessMapTransform * vec3( SHEEN_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULARMAP
	vSpecularMapUv = ( specularMapTransform * vec3( SPECULARMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_COLORMAP
	vSpecularColorMapUv = ( specularColorMapTransform * vec3( SPECULAR_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	vSpecularIntensityMapUv = ( specularIntensityMapTransform * vec3( SPECULAR_INTENSITYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_TRANSMISSIONMAP
	vTransmissionMapUv = ( transmissionMapTransform * vec3( TRANSMISSIONMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_THICKNESSMAP
	vThicknessMapUv = ( thicknessMapTransform * vec3( THICKNESSMAP_UV, 1 ) ).xy;
#endif`,Id=`#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vec4 worldPosition = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		worldPosition = batchingMatrix * worldPosition;
	#endif
	#ifdef USE_INSTANCING
		worldPosition = instanceMatrix * worldPosition;
	#endif
	worldPosition = modelMatrix * worldPosition;
#endif`,Pd=`varying vec2 vUv;
uniform mat3 uvTransform;
void main() {
	vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	gl_Position = vec4( position.xy, 1.0, 1.0 );
}`,Ld=`uniform sampler2D t2D;
uniform float backgroundIntensity;
varying vec2 vUv;
void main() {
	vec4 texColor = texture2D( t2D, vUv );
	#ifdef DECODE_VIDEO_TEXTURE
		texColor = vec4( mix( pow( texColor.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), texColor.rgb * 0.0773993808, vec3( lessThanEqual( texColor.rgb, vec3( 0.04045 ) ) ) ), texColor.w );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,Nd=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,Od=`#ifdef ENVMAP_TYPE_CUBE
	uniform samplerCube envMap;
#elif defined( ENVMAP_TYPE_CUBE_UV )
	uniform sampler2D envMap;
#endif
uniform float flipEnvMap;
uniform float backgroundBlurriness;
uniform float backgroundIntensity;
uniform mat3 backgroundRotation;
varying vec3 vWorldDirection;
#include <cube_uv_reflection_fragment>
void main() {
	#ifdef ENVMAP_TYPE_CUBE
		vec4 texColor = textureCube( envMap, backgroundRotation * vec3( flipEnvMap * vWorldDirection.x, vWorldDirection.yz ) );
	#elif defined( ENVMAP_TYPE_CUBE_UV )
		vec4 texColor = textureCubeUV( envMap, backgroundRotation * vWorldDirection, backgroundBlurriness );
	#else
		vec4 texColor = vec4( 0.0, 0.0, 0.0, 1.0 );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,Dd=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,Fd=`uniform samplerCube tCube;
uniform float tFlip;
uniform float opacity;
varying vec3 vWorldDirection;
void main() {
	vec4 texColor = textureCube( tCube, vec3( tFlip * vWorldDirection.x, vWorldDirection.yz ) );
	gl_FragColor = texColor;
	gl_FragColor.a *= opacity;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,kd=`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
varying vec2 vHighPrecisionZW;
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vHighPrecisionZW = gl_Position.zw;
}`,Ud=`#if DEPTH_PACKING == 3200
	uniform float opacity;
#endif
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
varying vec2 vHighPrecisionZW;
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#if DEPTH_PACKING == 3200
		diffuseColor.a = opacity;
	#endif
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <logdepthbuf_fragment>
	float fragCoordZ = 0.5 * vHighPrecisionZW[0] / vHighPrecisionZW[1] + 0.5;
	#if DEPTH_PACKING == 3200
		gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );
	#elif DEPTH_PACKING == 3201
		gl_FragColor = packDepthToRGBA( fragCoordZ );
	#elif DEPTH_PACKING == 3202
		gl_FragColor = vec4( packDepthToRGB( fragCoordZ ), 1.0 );
	#elif DEPTH_PACKING == 3203
		gl_FragColor = vec4( packDepthToRG( fragCoordZ ), 0.0, 1.0 );
	#endif
}`,Bd=`#define DISTANCE
varying vec3 vWorldPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <worldpos_vertex>
	#include <clipping_planes_vertex>
	vWorldPosition = worldPosition.xyz;
}`,zd=`#define DISTANCE
uniform vec3 referencePosition;
uniform float nearDistance;
uniform float farDistance;
varying vec3 vWorldPosition;
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <clipping_planes_pars_fragment>
void main () {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	float dist = length( vWorldPosition - referencePosition );
	dist = ( dist - nearDistance ) / ( farDistance - nearDistance );
	dist = saturate( dist );
	gl_FragColor = packDepthToRGBA( dist );
}`,Vd=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
}`,Gd=`uniform sampler2D tEquirect;
varying vec3 vWorldDirection;
#include <common>
void main() {
	vec3 direction = normalize( vWorldDirection );
	vec2 sampleUV = equirectUv( direction );
	gl_FragColor = texture2D( tEquirect, sampleUV );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,Hd=`uniform float scale;
attribute float lineDistance;
varying float vLineDistance;
#include <common>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	vLineDistance = scale * lineDistance;
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,Wd=`uniform vec3 diffuse;
uniform float opacity;
uniform float dashSize;
uniform float totalSize;
varying float vLineDistance;
#include <common>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	if ( mod( vLineDistance, totalSize ) > dashSize ) {
		discard;
	}
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,Xd=`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#if defined ( USE_ENVMAP ) || defined ( USE_SKINNING )
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinbase_vertex>
		#include <skinnormal_vertex>
		#include <defaultnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <fog_vertex>
}`,qd=`uniform vec3 diffuse;
uniform float opacity;
#ifndef FLAT_SHADED
	varying vec3 vNormal;
#endif
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		reflectedLight.indirectDiffuse += lightMapTexel.rgb * lightMapIntensity * RECIPROCAL_PI;
	#else
		reflectedLight.indirectDiffuse += vec3( 1.0 );
	#endif
	#include <aomap_fragment>
	reflectedLight.indirectDiffuse *= diffuseColor.rgb;
	vec3 outgoingLight = reflectedLight.indirectDiffuse;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,Yd=`#define LAMBERT
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,jd=`#define LAMBERT
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_lambert_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_lambert_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,Kd=`#define MATCAP
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <displacementmap_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
	vViewPosition = - mvPosition.xyz;
}`,Zd=`#define MATCAP
uniform vec3 diffuse;
uniform float opacity;
uniform sampler2D matcap;
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	vec3 viewDir = normalize( vViewPosition );
	vec3 x = normalize( vec3( viewDir.z, 0.0, - viewDir.x ) );
	vec3 y = cross( viewDir, x );
	vec2 uv = vec2( dot( x, normal ), dot( y, normal ) ) * 0.495 + 0.5;
	#ifdef USE_MATCAP
		vec4 matcapColor = texture2D( matcap, uv );
	#else
		vec4 matcapColor = vec4( vec3( mix( 0.2, 0.8, uv.y ) ), 1.0 );
	#endif
	vec3 outgoingLight = diffuseColor.rgb * matcapColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,Jd=`#define NORMAL
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	vViewPosition = - mvPosition.xyz;
#endif
}`,$d=`#define NORMAL
uniform float opacity;
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <packing>
#include <uv_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 0.0, 0.0, 0.0, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	gl_FragColor = vec4( packNormalToRGB( normal ), diffuseColor.a );
	#ifdef OPAQUE
		gl_FragColor.a = 1.0;
	#endif
}`,Qd=`#define PHONG
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,ep=`#define PHONG
uniform vec3 diffuse;
uniform vec3 emissive;
uniform vec3 specular;
uniform float shininess;
uniform float opacity;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_phong_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_phong_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,tp=`#define STANDARD
varying vec3 vViewPosition;
#ifdef USE_TRANSMISSION
	varying vec3 vWorldPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
#ifdef USE_TRANSMISSION
	vWorldPosition = worldPosition.xyz;
#endif
}`,np=`#define STANDARD
#ifdef PHYSICAL
	#define IOR
	#define USE_SPECULAR
#endif
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float roughness;
uniform float metalness;
uniform float opacity;
#ifdef IOR
	uniform float ior;
#endif
#ifdef USE_SPECULAR
	uniform float specularIntensity;
	uniform vec3 specularColor;
	#ifdef USE_SPECULAR_COLORMAP
		uniform sampler2D specularColorMap;
	#endif
	#ifdef USE_SPECULAR_INTENSITYMAP
		uniform sampler2D specularIntensityMap;
	#endif
#endif
#ifdef USE_CLEARCOAT
	uniform float clearcoat;
	uniform float clearcoatRoughness;
#endif
#ifdef USE_DISPERSION
	uniform float dispersion;
#endif
#ifdef USE_IRIDESCENCE
	uniform float iridescence;
	uniform float iridescenceIOR;
	uniform float iridescenceThicknessMinimum;
	uniform float iridescenceThicknessMaximum;
#endif
#ifdef USE_SHEEN
	uniform vec3 sheenColor;
	uniform float sheenRoughness;
	#ifdef USE_SHEEN_COLORMAP
		uniform sampler2D sheenColorMap;
	#endif
	#ifdef USE_SHEEN_ROUGHNESSMAP
		uniform sampler2D sheenRoughnessMap;
	#endif
#endif
#ifdef USE_ANISOTROPY
	uniform vec2 anisotropyVector;
	#ifdef USE_ANISOTROPYMAP
		uniform sampler2D anisotropyMap;
	#endif
#endif
varying vec3 vViewPosition;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <iridescence_fragment>
#include <cube_uv_reflection_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_physical_pars_fragment>
#include <transmission_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <clearcoat_pars_fragment>
#include <iridescence_pars_fragment>
#include <roughnessmap_pars_fragment>
#include <metalnessmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <roughnessmap_fragment>
	#include <metalnessmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <clearcoat_normal_fragment_begin>
	#include <clearcoat_normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_physical_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
	vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
	#include <transmission_fragment>
	vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;
	#ifdef USE_SHEEN
		float sheenEnergyComp = 1.0 - 0.157 * max3( material.sheenColor );
		outgoingLight = outgoingLight * sheenEnergyComp + sheenSpecularDirect + sheenSpecularIndirect;
	#endif
	#ifdef USE_CLEARCOAT
		float dotNVcc = saturate( dot( geometryClearcoatNormal, geometryViewDir ) );
		vec3 Fcc = F_Schlick( material.clearcoatF0, material.clearcoatF90, dotNVcc );
		outgoingLight = outgoingLight * ( 1.0 - material.clearcoat * Fcc ) + ( clearcoatSpecularDirect + clearcoatSpecularIndirect ) * material.clearcoat;
	#endif
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,ip=`#define TOON
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,rp=`#define TOON
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <gradientmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_toon_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_toon_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,sp=`uniform float size;
uniform float scale;
#include <common>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
#ifdef USE_POINTS_UV
	varying vec2 vUv;
	uniform mat3 uvTransform;
#endif
void main() {
	#ifdef USE_POINTS_UV
		vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	#endif
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	gl_PointSize = size;
	#ifdef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) gl_PointSize *= ( scale / - mvPosition.z );
	#endif
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <fog_vertex>
}`,op=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <color_pars_fragment>
#include <map_particle_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_particle_fragment>
	#include <color_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,ap=`#include <common>
#include <batching_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <shadowmap_pars_vertex>
void main() {
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,cp=`uniform vec3 color;
uniform float opacity;
#include <common>
#include <packing>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <logdepthbuf_pars_fragment>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
void main() {
	#include <logdepthbuf_fragment>
	gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`,lp=`uniform float rotation;
uniform vec2 center;
#include <common>
#include <uv_pars_vertex>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	vec4 mvPosition = modelViewMatrix[ 3 ];
	vec2 scale = vec2( length( modelMatrix[ 0 ].xyz ), length( modelMatrix[ 1 ].xyz ) );
	#ifndef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) scale *= - mvPosition.z;
	#endif
	vec2 alignedPosition = ( position.xy - ( center - vec2( 0.5 ) ) ) * scale;
	vec2 rotatedPosition;
	rotatedPosition.x = cos( rotation ) * alignedPosition.x - sin( rotation ) * alignedPosition.y;
	rotatedPosition.y = sin( rotation ) * alignedPosition.x + cos( rotation ) * alignedPosition.y;
	mvPosition.xy += rotatedPosition;
	gl_Position = projectionMatrix * mvPosition;
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,up=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`,et={alphahash_fragment:Ph,alphahash_pars_fragment:Lh,alphamap_fragment:Nh,alphamap_pars_fragment:Oh,alphatest_fragment:Dh,alphatest_pars_fragment:Fh,aomap_fragment:kh,aomap_pars_fragment:Uh,batching_pars_vertex:Bh,batching_vertex:zh,begin_vertex:Vh,beginnormal_vertex:Gh,bsdfs:Hh,iridescence_fragment:Wh,bumpmap_pars_fragment:Xh,clipping_planes_fragment:qh,clipping_planes_pars_fragment:Yh,clipping_planes_pars_vertex:jh,clipping_planes_vertex:Kh,color_fragment:Zh,color_pars_fragment:Jh,color_pars_vertex:$h,color_vertex:Qh,common:ef,cube_uv_reflection_fragment:tf,defaultnormal_vertex:nf,displacementmap_pars_vertex:rf,displacementmap_vertex:sf,emissivemap_fragment:of,emissivemap_pars_fragment:af,colorspace_fragment:cf,colorspace_pars_fragment:lf,envmap_fragment:uf,envmap_common_pars_fragment:hf,envmap_pars_fragment:ff,envmap_pars_vertex:df,envmap_physical_pars_fragment:Ef,envmap_vertex:pf,fog_vertex:mf,fog_pars_vertex:gf,fog_fragment:yf,fog_pars_fragment:vf,gradientmap_pars_fragment:xf,lightmap_pars_fragment:_f,lights_lambert_fragment:bf,lights_lambert_pars_fragment:Af,lights_pars_begin:Tf,lights_toon_fragment:Sf,lights_toon_pars_fragment:Mf,lights_phong_fragment:wf,lights_phong_pars_fragment:Rf,lights_physical_fragment:Cf,lights_physical_pars_fragment:If,lights_fragment_begin:Pf,lights_fragment_maps:Lf,lights_fragment_end:Nf,logdepthbuf_fragment:Of,logdepthbuf_pars_fragment:Df,logdepthbuf_pars_vertex:Ff,logdepthbuf_vertex:kf,map_fragment:Uf,map_pars_fragment:Bf,map_particle_fragment:zf,map_particle_pars_fragment:Vf,metalnessmap_fragment:Gf,metalnessmap_pars_fragment:Hf,morphinstance_vertex:Wf,morphcolor_vertex:Xf,morphnormal_vertex:qf,morphtarget_pars_vertex:Yf,morphtarget_vertex:jf,normal_fragment_begin:Kf,normal_fragment_maps:Zf,normal_pars_fragment:Jf,normal_pars_vertex:$f,normal_vertex:Qf,normalmap_pars_fragment:ed,clearcoat_normal_fragment_begin:td,clearcoat_normal_fragment_maps:nd,clearcoat_pars_fragment:id,iridescence_pars_fragment:rd,opaque_fragment:sd,packing:od,premultiplied_alpha_fragment:ad,project_vertex:cd,dithering_fragment:ld,dithering_pars_fragment:ud,roughnessmap_fragment:hd,roughnessmap_pars_fragment:fd,shadowmap_pars_fragment:dd,shadowmap_pars_vertex:pd,shadowmap_vertex:md,shadowmask_pars_fragment:gd,skinbase_vertex:yd,skinning_pars_vertex:vd,skinning_vertex:xd,skinnormal_vertex:_d,specularmap_fragment:bd,specularmap_pars_fragment:Ad,tonemapping_fragment:Td,tonemapping_pars_fragment:Ed,transmission_fragment:Sd,transmission_pars_fragment:Md,uv_pars_fragment:wd,uv_pars_vertex:Rd,uv_vertex:Cd,worldpos_vertex:Id,background_vert:Pd,background_frag:Ld,backgroundCube_vert:Nd,backgroundCube_frag:Od,cube_vert:Dd,cube_frag:Fd,depth_vert:kd,depth_frag:Ud,distanceRGBA_vert:Bd,distanceRGBA_frag:zd,equirect_vert:Vd,equirect_frag:Gd,linedashed_vert:Hd,linedashed_frag:Wd,meshbasic_vert:Xd,meshbasic_frag:qd,meshlambert_vert:Yd,meshlambert_frag:jd,meshmatcap_vert:Kd,meshmatcap_frag:Zd,meshnormal_vert:Jd,meshnormal_frag:$d,meshphong_vert:Qd,meshphong_frag:ep,meshphysical_vert:tp,meshphysical_frag:np,meshtoon_vert:ip,meshtoon_frag:rp,points_vert:sp,points_frag:op,shadow_vert:ap,shadow_frag:cp,sprite_vert:lp,sprite_frag:up},Ee={common:{diffuse:{value:new _e(16777215)},opacity:{value:1},map:{value:null},mapTransform:{value:new qe},alphaMap:{value:null},alphaMapTransform:{value:new qe},alphaTest:{value:0}},specularmap:{specularMap:{value:null},specularMapTransform:{value:new qe}},envmap:{envMap:{value:null},envMapRotation:{value:new qe},flipEnvMap:{value:-1},reflectivity:{value:1},ior:{value:1.5},refractionRatio:{value:.98}},aomap:{aoMap:{value:null},aoMapIntensity:{value:1},aoMapTransform:{value:new qe}},lightmap:{lightMap:{value:null},lightMapIntensity:{value:1},lightMapTransform:{value:new qe}},bumpmap:{bumpMap:{value:null},bumpMapTransform:{value:new qe},bumpScale:{value:1}},normalmap:{normalMap:{value:null},normalMapTransform:{value:new qe},normalScale:{value:new ze(1,1)}},displacementmap:{displacementMap:{value:null},displacementMapTransform:{value:new qe},displacementScale:{value:1},displacementBias:{value:0}},emissivemap:{emissiveMap:{value:null},emissiveMapTransform:{value:new qe}},metalnessmap:{metalnessMap:{value:null},metalnessMapTransform:{value:new qe}},roughnessmap:{roughnessMap:{value:null},roughnessMapTransform:{value:new qe}},gradientmap:{gradientMap:{value:null}},fog:{fogDensity:{value:25e-5},fogNear:{value:1},fogFar:{value:2e3},fogColor:{value:new _e(16777215)}},lights:{ambientLightColor:{value:[]},lightProbe:{value:[]},directionalLights:{value:[],properties:{direction:{},color:{}}},directionalLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},directionalShadowMap:{value:[]},directionalShadowMatrix:{value:[]},spotLights:{value:[],properties:{color:{},position:{},direction:{},distance:{},coneCos:{},penumbraCos:{},decay:{}}},spotLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},spotLightMap:{value:[]},spotShadowMap:{value:[]},spotLightMatrix:{value:[]},pointLights:{value:[],properties:{color:{},position:{},decay:{},distance:{}}},pointLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{},shadowCameraNear:{},shadowCameraFar:{}}},pointShadowMap:{value:[]},pointShadowMatrix:{value:[]},hemisphereLights:{value:[],properties:{direction:{},skyColor:{},groundColor:{}}},rectAreaLights:{value:[],properties:{color:{},position:{},width:{},height:{}}},ltc_1:{value:null},ltc_2:{value:null}},points:{diffuse:{value:new _e(16777215)},opacity:{value:1},size:{value:1},scale:{value:1},map:{value:null},alphaMap:{value:null},alphaMapTransform:{value:new qe},alphaTest:{value:0},uvTransform:{value:new qe}},sprite:{diffuse:{value:new _e(16777215)},opacity:{value:1},center:{value:new ze(.5,.5)},rotation:{value:0},map:{value:null},mapTransform:{value:new qe},alphaMap:{value:null},alphaMapTransform:{value:new qe},alphaTest:{value:0}}},al={basic:{uniforms:$t([Ee.common,Ee.specularmap,Ee.envmap,Ee.aomap,Ee.lightmap,Ee.fog]),vertexShader:et.meshbasic_vert,fragmentShader:et.meshbasic_frag},lambert:{uniforms:$t([Ee.common,Ee.specularmap,Ee.envmap,Ee.aomap,Ee.lightmap,Ee.emissivemap,Ee.bumpmap,Ee.normalmap,Ee.displacementmap,Ee.fog,Ee.lights,{emissive:{value:new _e(0)}}]),vertexShader:et.meshlambert_vert,fragmentShader:et.meshlambert_frag},phong:{uniforms:$t([Ee.common,Ee.specularmap,Ee.envmap,Ee.aomap,Ee.lightmap,Ee.emissivemap,Ee.bumpmap,Ee.normalmap,Ee.displacementmap,Ee.fog,Ee.lights,{emissive:{value:new _e(0)},specular:{value:new _e(1118481)},shininess:{value:30}}]),vertexShader:et.meshphong_vert,fragmentShader:et.meshphong_frag},standard:{uniforms:$t([Ee.common,Ee.envmap,Ee.aomap,Ee.lightmap,Ee.emissivemap,Ee.bumpmap,Ee.normalmap,Ee.displacementmap,Ee.roughnessmap,Ee.metalnessmap,Ee.fog,Ee.lights,{emissive:{value:new _e(0)},roughness:{value:1},metalness:{value:0},envMapIntensity:{value:1}}]),vertexShader:et.meshphysical_vert,fragmentShader:et.meshphysical_frag},toon:{uniforms:$t([Ee.common,Ee.aomap,Ee.lightmap,Ee.emissivemap,Ee.bumpmap,Ee.normalmap,Ee.displacementmap,Ee.gradientmap,Ee.fog,Ee.lights,{emissive:{value:new _e(0)}}]),vertexShader:et.meshtoon_vert,fragmentShader:et.meshtoon_frag},matcap:{uniforms:$t([Ee.common,Ee.bumpmap,Ee.normalmap,Ee.displacementmap,Ee.fog,{matcap:{value:null}}]),vertexShader:et.meshmatcap_vert,fragmentShader:et.meshmatcap_frag},points:{uniforms:$t([Ee.points,Ee.fog]),vertexShader:et.points_vert,fragmentShader:et.points_frag},dashed:{uniforms:$t([Ee.common,Ee.fog,{scale:{value:1},dashSize:{value:1},totalSize:{value:2}}]),vertexShader:et.linedashed_vert,fragmentShader:et.linedashed_frag},depth:{uniforms:$t([Ee.common,Ee.displacementmap]),vertexShader:et.depth_vert,fragmentShader:et.depth_frag},normal:{uniforms:$t([Ee.common,Ee.bumpmap,Ee.normalmap,Ee.displacementmap,{opacity:{value:1}}]),vertexShader:et.meshnormal_vert,fragmentShader:et.meshnormal_frag},sprite:{uniforms:$t([Ee.sprite,Ee.fog]),vertexShader:et.sprite_vert,fragmentShader:et.sprite_frag},background:{uniforms:{uvTransform:{value:new qe},t2D:{value:null},backgroundIntensity:{value:1}},vertexShader:et.background_vert,fragmentShader:et.background_frag},backgroundCube:{uniforms:{envMap:{value:null},flipEnvMap:{value:-1},backgroundBlurriness:{value:0},backgroundIntensity:{value:1},backgroundRotation:{value:new qe}},vertexShader:et.backgroundCube_vert,fragmentShader:et.backgroundCube_frag},cube:{uniforms:{tCube:{value:null},tFlip:{value:-1},opacity:{value:1}},vertexShader:et.cube_vert,fragmentShader:et.cube_frag},equirect:{uniforms:{tEquirect:{value:null}},vertexShader:et.equirect_vert,fragmentShader:et.equirect_frag},distanceRGBA:{uniforms:$t([Ee.common,Ee.displacementmap,{referencePosition:{value:new H},nearDistance:{value:1},farDistance:{value:1e3}}]),vertexShader:et.distanceRGBA_vert,fragmentShader:et.distanceRGBA_frag},shadow:{uniforms:$t([Ee.lights,Ee.fog,{color:{value:new _e(0)},opacity:{value:1}}]),vertexShader:et.shadow_vert,fragmentShader:et.shadow_frag}};al.physical={uniforms:$t([al.standard.uniforms,{clearcoat:{value:0},clearcoatMap:{value:null},clearcoatMapTransform:{value:new qe},clearcoatNormalMap:{value:null},clearcoatNormalMapTransform:{value:new qe},clearcoatNormalScale:{value:new ze(1,1)},clearcoatRoughness:{value:0},clearcoatRoughnessMap:{value:null},clearcoatRoughnessMapTransform:{value:new qe},dispersion:{value:0},iridescence:{value:0},iridescenceMap:{value:null},iridescenceMapTransform:{value:new qe},iridescenceIOR:{value:1.3},iridescenceThicknessMinimum:{value:100},iridescenceThicknessMaximum:{value:400},iridescenceThicknessMap:{value:null},iridescenceThicknessMapTransform:{value:new qe},sheen:{value:0},sheenColor:{value:new _e(0)},sheenColorMap:{value:null},sheenColorMapTransform:{value:new qe},sheenRoughness:{value:1},sheenRoughnessMap:{value:null},sheenRoughnessMapTransform:{value:new qe},transmission:{value:0},transmissionMap:{value:null},transmissionMapTransform:{value:new qe},transmissionSamplerSize:{value:new ze},transmissionSamplerMap:{value:null},thickness:{value:0},thicknessMap:{value:null},thicknessMapTransform:{value:new qe},attenuationDistance:{value:0},attenuationColor:{value:new _e(0)},specularColor:{value:new _e(1,1,1)},specularColorMap:{value:null},specularColorMapTransform:{value:new qe},specularIntensity:{value:1},specularIntensityMap:{value:null},specularIntensityMapTransform:{value:new qe},anisotropyVector:{value:new ze},anisotropyMap:{value:null},anisotropyMapTransform:{value:new qe}}]),vertexShader:et.meshphysical_vert,fragmentShader:et.meshphysical_frag};var Si=class extends xs{constructor(e=-1,t=1,n=1,i=-1,r=.1,s=2e3){super(),this.isOrthographicCamera=!0,this.type="OrthographicCamera",this.zoom=1,this.view=null,this.left=e,this.right=t,this.top=n,this.bottom=i,this.near=r,this.far=s,this.updateProjectionMatrix()}copy(e,t){return super.copy(e,t),this.left=e.left,this.right=e.right,this.top=e.top,this.bottom=e.bottom,this.near=e.near,this.far=e.far,this.zoom=e.zoom,this.view=e.view===null?null:Object.assign({},e.view),this}setViewOffset(e,t,n,i,r,s){this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=e,this.view.fullHeight=t,this.view.offsetX=n,this.view.offsetY=i,this.view.width=r,this.view.height=s,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let e=(this.right-this.left)/(2*this.zoom),t=(this.top-this.bottom)/(2*this.zoom),n=(this.right+this.left)/2,i=(this.top+this.bottom)/2,r=n-e,s=n+e,c=i+t,l=i-t;if(this.view!==null&&this.view.enabled){let a=(this.right-this.left)/this.view.fullWidth/this.zoom,u=(this.top-this.bottom)/this.view.fullHeight/this.zoom;r+=a*this.view.offsetX,s=r+a*this.view.width,c-=u*this.view.offsetY,l=c-u*this.view.height}this.projectionMatrix.makeOrthographic(r,s,c,l,this.near,this.far,this.coordinateSystem),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(e){let t=super.toJSON(e);return t.object.zoom=this.zoom,t.object.left=this.left,t.object.right=this.right,t.object.top=this.top,t.object.bottom=this.bottom,t.object.near=this.near,t.object.far=this.far,this.view!==null&&(t.object.view=Object.assign({},this.view)),t}};var Ai=(1+Math.sqrt(5))/2,Yi=1/Ai,Wg=[new H(-Ai,Yi,0),new H(Ai,Yi,0),new H(-Yi,0,Ai),new H(Yi,0,Ai),new H(0,Ai,-Yi),new H(0,Ai,Yi),new H(-1,1,-1),new H(1,1,-1),new H(-1,1,1),new H(1,1,1)];var Xg=new Float32Array(16),qg=new Float32Array(9),Yg=new Float32Array(4);var jg={[Cc]:Ic,[Pc]:Oc,[Lc]:Dc,[ys]:Nc,[Ic]:Cc,[Oc]:Pc,[Dc]:Lc,[Nc]:ys};var _t=class extends mt{constructor(){super(),this.isGroup=!0,this.type="Group"}};var nr=class extends mt{constructor(){super(),this.isScene=!0,this.type="Scene",this.background=null,this.environment=null,this.fog=null,this.backgroundBlurriness=0,this.backgroundIntensity=1,this.backgroundRotation=new zt,this.environmentIntensity=1,this.environmentRotation=new zt,this.overrideMaterial=null,typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}copy(e,t){return super.copy(e,t),e.background!==null&&(this.background=e.background.clone()),e.environment!==null&&(this.environment=e.environment.clone()),e.fog!==null&&(this.fog=e.fog.clone()),this.backgroundBlurriness=e.backgroundBlurriness,this.backgroundIntensity=e.backgroundIntensity,this.backgroundRotation.copy(e.backgroundRotation),this.environmentIntensity=e.environmentIntensity,this.environmentRotation.copy(e.environmentRotation),e.overrideMaterial!==null&&(this.overrideMaterial=e.overrideMaterial.clone()),this.matrixAutoUpdate=e.matrixAutoUpdate,this}toJSON(e){let t=super.toJSON(e);return this.fog!==null&&(t.object.fog=this.fog.toJSON()),this.backgroundBlurriness>0&&(t.object.backgroundBlurriness=this.backgroundBlurriness),this.backgroundIntensity!==1&&(t.object.backgroundIntensity=this.backgroundIntensity),t.object.backgroundRotation=this.backgroundRotation.toArray(),this.environmentIntensity!==1&&(t.object.environmentIntensity=this.environmentIntensity),t.object.environmentRotation=this.environmentRotation.toArray(),t}},Ar=class{constructor(e,t){this.isInterleavedBuffer=!0,this.array=e,this.stride=t,this.count=e!==void 0?e.length/t:0,this.usage=Uo,this.updateRanges=[],this.version=0,this.uuid=Mn()}onUploadCallback(){}set needsUpdate(e){e===!0&&this.version++}setUsage(e){return this.usage=e,this}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}copy(e){return this.array=new e.array.constructor(e.array),this.count=e.count,this.stride=e.stride,this.usage=e.usage,this}copyAt(e,t,n){e*=this.stride,n*=t.stride;for(let i=0,r=this.stride;i<r;i++)this.array[e+i]=t.array[n+i];return this}set(e,t=0){return this.array.set(e,t),this}clone(e){e.arrayBuffers===void 0&&(e.arrayBuffers={}),this.array.buffer._uuid===void 0&&(this.array.buffer._uuid=Mn()),e.arrayBuffers[this.array.buffer._uuid]===void 0&&(e.arrayBuffers[this.array.buffer._uuid]=this.array.slice(0).buffer);let t=new this.array.constructor(e.arrayBuffers[this.array.buffer._uuid]),n=new this.constructor(t,this.stride);return n.setUsage(this.usage),n}onUpload(e){return this.onUploadCallback=e,this}toJSON(e){return e.arrayBuffers===void 0&&(e.arrayBuffers={}),this.array.buffer._uuid===void 0&&(this.array.buffer._uuid=Mn()),e.arrayBuffers[this.array.buffer._uuid]===void 0&&(e.arrayBuffers[this.array.buffer._uuid]=Array.from(new Uint32Array(this.array.buffer))),{uuid:this.uuid,buffer:this.array.buffer._uuid,type:this.array.constructor.name,stride:this.stride}}},jt=new H,Tr=class o{constructor(e,t,n,i=!1){this.isInterleavedBufferAttribute=!0,this.name="",this.data=e,this.itemSize=t,this.offset=n,this.normalized=i}get count(){return this.data.count}get array(){return this.data.array}set needsUpdate(e){this.data.needsUpdate=e}applyMatrix4(e){for(let t=0,n=this.data.count;t<n;t++)jt.fromBufferAttribute(this,t),jt.applyMatrix4(e),this.setXYZ(t,jt.x,jt.y,jt.z);return this}applyNormalMatrix(e){for(let t=0,n=this.count;t<n;t++)jt.fromBufferAttribute(this,t),jt.applyNormalMatrix(e),this.setXYZ(t,jt.x,jt.y,jt.z);return this}transformDirection(e){for(let t=0,n=this.count;t<n;t++)jt.fromBufferAttribute(this,t),jt.transformDirection(e),this.setXYZ(t,jt.x,jt.y,jt.z);return this}getComponent(e,t){let n=this.array[e*this.data.stride+this.offset+t];return this.normalized&&(n=Sn(n,this.array)),n}setComponent(e,t,n){return this.normalized&&(n=xt(n,this.array)),this.data.array[e*this.data.stride+this.offset+t]=n,this}setX(e,t){return this.normalized&&(t=xt(t,this.array)),this.data.array[e*this.data.stride+this.offset]=t,this}setY(e,t){return this.normalized&&(t=xt(t,this.array)),this.data.array[e*this.data.stride+this.offset+1]=t,this}setZ(e,t){return this.normalized&&(t=xt(t,this.array)),this.data.array[e*this.data.stride+this.offset+2]=t,this}setW(e,t){return this.normalized&&(t=xt(t,this.array)),this.data.array[e*this.data.stride+this.offset+3]=t,this}getX(e){let t=this.data.array[e*this.data.stride+this.offset];return this.normalized&&(t=Sn(t,this.array)),t}getY(e){let t=this.data.array[e*this.data.stride+this.offset+1];return this.normalized&&(t=Sn(t,this.array)),t}getZ(e){let t=this.data.array[e*this.data.stride+this.offset+2];return this.normalized&&(t=Sn(t,this.array)),t}getW(e){let t=this.data.array[e*this.data.stride+this.offset+3];return this.normalized&&(t=Sn(t,this.array)),t}setXY(e,t,n){return e=e*this.data.stride+this.offset,this.normalized&&(t=xt(t,this.array),n=xt(n,this.array)),this.data.array[e+0]=t,this.data.array[e+1]=n,this}setXYZ(e,t,n,i){return e=e*this.data.stride+this.offset,this.normalized&&(t=xt(t,this.array),n=xt(n,this.array),i=xt(i,this.array)),this.data.array[e+0]=t,this.data.array[e+1]=n,this.data.array[e+2]=i,this}setXYZW(e,t,n,i,r){return e=e*this.data.stride+this.offset,this.normalized&&(t=xt(t,this.array),n=xt(n,this.array),i=xt(i,this.array),r=xt(r,this.array)),this.data.array[e+0]=t,this.data.array[e+1]=n,this.data.array[e+2]=i,this.data.array[e+3]=r,this}clone(e){if(e===void 0){console.log("THREE.InterleavedBufferAttribute.clone(): Cloning an interleaved buffer attribute will de-interleave buffer data.");let t=[];for(let n=0;n<this.count;n++){let i=n*this.data.stride+this.offset;for(let r=0;r<this.itemSize;r++)t.push(this.data.array[i+r])}return new ft(new this.array.constructor(t),this.itemSize,this.normalized)}else return e.interleavedBuffers===void 0&&(e.interleavedBuffers={}),e.interleavedBuffers[this.data.uuid]===void 0&&(e.interleavedBuffers[this.data.uuid]=this.data.clone(e)),new o(e.interleavedBuffers[this.data.uuid],this.itemSize,this.offset,this.normalized)}toJSON(e){if(e===void 0){console.log("THREE.InterleavedBufferAttribute.toJSON(): Serializing an interleaved buffer attribute will de-interleave buffer data.");let t=[];for(let n=0;n<this.count;n++){let i=n*this.data.stride+this.offset;for(let r=0;r<this.itemSize;r++)t.push(this.data.array[i+r])}return{itemSize:this.itemSize,type:this.array.constructor.name,array:t,normalized:this.normalized}}else return e.interleavedBuffers===void 0&&(e.interleavedBuffers={}),e.interleavedBuffers[this.data.uuid]===void 0&&(e.interleavedBuffers[this.data.uuid]=this.data.toJSON(e)),{isInterleavedBufferAttribute:!0,itemSize:this.itemSize,data:this.data.uuid,offset:this.offset,normalized:this.normalized}}};var cl=new H,ll=new It,ul=new It,hp=new H,hl=new Ae,ss=new H,Po=new ln,fl=new Ae,Lo=new tr,ci=class extends lt{constructor(e,t){super(e,t),this.isSkinnedMesh=!0,this.type="SkinnedMesh",this.bindMode=Fc,this.bindMatrix=new Ae,this.bindMatrixInverse=new Ae,this.boundingBox=null,this.boundingSphere=null}computeBoundingBox(){let e=this.geometry;this.boundingBox===null&&(this.boundingBox=new pn),this.boundingBox.makeEmpty();let t=e.getAttribute("position");for(let n=0;n<t.count;n++)this.getVertexPosition(n,ss),this.boundingBox.expandByPoint(ss)}computeBoundingSphere(){let e=this.geometry;this.boundingSphere===null&&(this.boundingSphere=new ln),this.boundingSphere.makeEmpty();let t=e.getAttribute("position");for(let n=0;n<t.count;n++)this.getVertexPosition(n,ss),this.boundingSphere.expandByPoint(ss)}copy(e,t){return super.copy(e,t),this.bindMode=e.bindMode,this.bindMatrix.copy(e.bindMatrix),this.bindMatrixInverse.copy(e.bindMatrixInverse),this.skeleton=e.skeleton,e.boundingBox!==null&&(this.boundingBox=e.boundingBox.clone()),e.boundingSphere!==null&&(this.boundingSphere=e.boundingSphere.clone()),this}raycast(e,t){let n=this.material,i=this.matrixWorld;n!==void 0&&(this.boundingSphere===null&&this.computeBoundingSphere(),Po.copy(this.boundingSphere),Po.applyMatrix4(i),e.ray.intersectsSphere(Po)!==!1&&(fl.copy(i).invert(),Lo.copy(e.ray).applyMatrix4(fl),!(this.boundingBox!==null&&Lo.intersectsBox(this.boundingBox)===!1)&&this._computeIntersections(e,t,Lo)))}getVertexPosition(e,t){return super.getVertexPosition(e,t),this.applyBoneTransform(e,t),t}bind(e,t){this.skeleton=e,t===void 0&&(this.updateMatrixWorld(!0),this.skeleton.calculateInverses(),t=this.matrixWorld),this.bindMatrix.copy(t),this.bindMatrixInverse.copy(t).invert()}pose(){this.skeleton.pose()}normalizeSkinWeights(){let e=new It,t=this.geometry.attributes.skinWeight;for(let n=0,i=t.count;n<i;n++){e.fromBufferAttribute(t,n);let r=1/e.manhattanLength();r!==1/0?e.multiplyScalar(r):e.set(1,0,0,0),t.setXYZW(n,e.x,e.y,e.z,e.w)}}updateMatrixWorld(e){super.updateMatrixWorld(e),this.bindMode===Fc?this.bindMatrixInverse.copy(this.matrixWorld).invert():this.bindMode===Ku?this.bindMatrixInverse.copy(this.bindMatrix).invert():console.warn("THREE.SkinnedMesh: Unrecognized bindMode: "+this.bindMode)}applyBoneTransform(e,t){let n=this.skeleton,i=this.geometry;ll.fromBufferAttribute(i.attributes.skinIndex,e),ul.fromBufferAttribute(i.attributes.skinWeight,e),cl.copy(t).applyMatrix4(this.bindMatrix),t.set(0,0,0);for(let r=0;r<4;r++){let s=ul.getComponent(r);if(s!==0){let c=ll.getComponent(r);hl.multiplyMatrices(n.bones[c].matrixWorld,n.boneInverses[c]),t.addScaledVector(hp.copy(cl).applyMatrix4(hl),s)}}return t.applyMatrix4(this.bindMatrixInverse)}},Fn=class extends mt{constructor(){super(),this.isBone=!0,this.type="Bone"}},Mi=class extends cn{constructor(e=null,t=1,n=1,i,r,s,c,l,a=ai,u=ai,h,f){super(null,s,c,l,a,u,i,r,h,f),this.isDataTexture=!0,this.image={data:e,width:t,height:n},this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}},dl=new Ae,fp=new Ae,li=class o{constructor(e=[],t=[]){this.uuid=Mn(),this.bones=e.slice(0),this.boneInverses=t,this.boneMatrices=null,this.boneTexture=null,this.init()}init(){let e=this.bones,t=this.boneInverses;if(this.boneMatrices=new Float32Array(e.length*16),t.length===0)this.calculateInverses();else if(e.length!==t.length){console.warn("THREE.Skeleton: Number of inverse bone matrices does not match amount of bones."),this.boneInverses=[];for(let n=0,i=this.bones.length;n<i;n++)this.boneInverses.push(new Ae)}}calculateInverses(){this.boneInverses.length=0;for(let e=0,t=this.bones.length;e<t;e++){let n=new Ae;this.bones[e]&&n.copy(this.bones[e].matrixWorld).invert(),this.boneInverses.push(n)}}pose(){for(let e=0,t=this.bones.length;e<t;e++){let n=this.bones[e];n&&n.matrixWorld.copy(this.boneInverses[e]).invert()}for(let e=0,t=this.bones.length;e<t;e++){let n=this.bones[e];n&&(n.parent&&n.parent.isBone?(n.matrix.copy(n.parent.matrixWorld).invert(),n.matrix.multiply(n.matrixWorld)):n.matrix.copy(n.matrixWorld),n.matrix.decompose(n.position,n.quaternion,n.scale))}}update(){let e=this.bones,t=this.boneInverses,n=this.boneMatrices,i=this.boneTexture;for(let r=0,s=e.length;r<s;r++){let c=e[r]?e[r].matrixWorld:fp;dl.multiplyMatrices(c,t[r]),dl.toArray(n,r*16)}i!==null&&(i.needsUpdate=!0)}clone(){return new o(this.bones,this.boneInverses)}computeBoneTexture(){let e=Math.sqrt(this.bones.length*4);e=Math.ceil(e/4)*4,e=Math.max(e,4);let t=new Float32Array(e*e*4);t.set(this.boneMatrices);let n=new Mi(t,e,e,Fl,oa);return n.needsUpdate=!0,this.boneMatrices=t,this.boneTexture=n,this}getBoneByName(e){for(let t=0,n=this.bones.length;t<n;t++){let i=this.bones[t];if(i.name===e)return i}}dispose(){this.boneTexture!==null&&(this.boneTexture.dispose(),this.boneTexture=null)}fromJSON(e,t){this.uuid=e.uuid;for(let n=0,i=e.bones.length;n<i;n++){let r=e.bones[n],s=t[r];s===void 0&&(console.warn("THREE.Skeleton: No bone found with UUID:",r),s=new Fn),this.bones.push(s),this.boneInverses.push(new Ae().fromArray(e.boneInverses[n]))}return this.init(),this}toJSON(){let e={metadata:{version:4.6,type:"Skeleton",generator:"Skeleton.toJSON"},bones:[],boneInverses:[]};e.uuid=this.uuid;let t=this.bones,n=this.boneInverses;for(let i=0,r=t.length;i<r;i++){let s=t[i];e.bones.push(s.uuid);let c=n[i];e.boneInverses.push(c.toArray())}return e}},wi=class extends ft{constructor(e,t,n,i=1){super(e,t,n),this.isInstancedBufferAttribute=!0,this.meshPerAttribute=i}copy(e){return super.copy(e),this.meshPerAttribute=e.meshPerAttribute,this}toJSON(){let e=super.toJSON();return e.meshPerAttribute=this.meshPerAttribute,e.isInstancedBufferAttribute=!0,e}},ji=new Ae,pl=new Ae,os=[],ml=new pn,dp=new Ae,mr=new lt,gr=new ln,_s=class extends lt{constructor(e,t,n){super(e,t),this.isInstancedMesh=!0,this.instanceMatrix=new wi(new Float32Array(n*16),16),this.instanceColor=null,this.morphTexture=null,this.count=n,this.boundingBox=null,this.boundingSphere=null;for(let i=0;i<n;i++)this.setMatrixAt(i,dp)}computeBoundingBox(){let e=this.geometry,t=this.count;this.boundingBox===null&&(this.boundingBox=new pn),e.boundingBox===null&&e.computeBoundingBox(),this.boundingBox.makeEmpty();for(let n=0;n<t;n++)this.getMatrixAt(n,ji),ml.copy(e.boundingBox).applyMatrix4(ji),this.boundingBox.union(ml)}computeBoundingSphere(){let e=this.geometry,t=this.count;this.boundingSphere===null&&(this.boundingSphere=new ln),e.boundingSphere===null&&e.computeBoundingSphere(),this.boundingSphere.makeEmpty();for(let n=0;n<t;n++)this.getMatrixAt(n,ji),gr.copy(e.boundingSphere).applyMatrix4(ji),this.boundingSphere.union(gr)}copy(e,t){return super.copy(e,t),this.instanceMatrix.copy(e.instanceMatrix),e.morphTexture!==null&&(this.morphTexture=e.morphTexture.clone()),e.instanceColor!==null&&(this.instanceColor=e.instanceColor.clone()),this.count=e.count,e.boundingBox!==null&&(this.boundingBox=e.boundingBox.clone()),e.boundingSphere!==null&&(this.boundingSphere=e.boundingSphere.clone()),this}getColorAt(e,t){t.fromArray(this.instanceColor.array,e*3)}getMatrixAt(e,t){t.fromArray(this.instanceMatrix.array,e*16)}getMorphAt(e,t){let n=t.morphTargetInfluences,i=this.morphTexture.source.data.data,r=n.length+1,s=e*r+1;for(let c=0;c<n.length;c++)n[c]=i[s+c]}raycast(e,t){let n=this.matrixWorld,i=this.count;if(mr.geometry=this.geometry,mr.material=this.material,mr.material!==void 0&&(this.boundingSphere===null&&this.computeBoundingSphere(),gr.copy(this.boundingSphere),gr.applyMatrix4(n),e.ray.intersectsSphere(gr)!==!1))for(let r=0;r<i;r++){this.getMatrixAt(r,ji),pl.multiplyMatrices(n,ji),mr.matrixWorld=pl,mr.raycast(e,os);for(let s=0,c=os.length;s<c;s++){let l=os[s];l.instanceId=r,l.object=this,t.push(l)}os.length=0}}setColorAt(e,t){this.instanceColor===null&&(this.instanceColor=new wi(new Float32Array(this.instanceMatrix.count*3).fill(1),3)),t.toArray(this.instanceColor.array,e*3)}setMatrixAt(e,t){t.toArray(this.instanceMatrix.array,e*16)}setMorphAt(e,t){let n=t.morphTargetInfluences,i=n.length+1;this.morphTexture===null&&(this.morphTexture=new Mi(new Float32Array(i*this.count),i,this.count,Ju,oa));let r=this.morphTexture.source.data.data,s=0;for(let a=0;a<n.length;a++)s+=n[a];let c=this.geometry.morphTargetsRelative?1:1-s,l=i*e;r[l]=c,r.set(n,l+1)}updateMorphTargets(){}dispose(){return this.dispatchEvent({type:"dispose"}),this.morphTexture!==null&&(this.morphTexture.dispose(),this.morphTexture=null),this}};var qt=class extends Kt{static get type(){return"LineBasicMaterial"}constructor(e){super(),this.isLineBasicMaterial=!0,this.color=new _e(16777215),this.map=null,this.linewidth=1,this.linecap="round",this.linejoin="round",this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.linewidth=e.linewidth,this.linecap=e.linecap,this.linejoin=e.linejoin,this.fog=e.fog,this}},bs=new H,As=new H,gl=new Ae,yr=new tr,as=new ln,No=new H,yl=new H,kn=class extends mt{constructor(e=new Ve,t=new qt){super(),this.isLine=!0,this.type="Line",this.geometry=e,this.material=t,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this}computeLineDistances(){let e=this.geometry;if(e.index===null){let t=e.attributes.position,n=[0];for(let i=1,r=t.count;i<r;i++)bs.fromBufferAttribute(t,i-1),As.fromBufferAttribute(t,i),n[i]=n[i-1],n[i]+=bs.distanceTo(As);e.setAttribute("lineDistance",new ve(n,1))}else console.warn("THREE.Line.computeLineDistances(): Computation only possible with non-indexed BufferGeometry.");return this}raycast(e,t){let n=this.geometry,i=this.matrixWorld,r=e.params.Line.threshold,s=n.drawRange;if(n.boundingSphere===null&&n.computeBoundingSphere(),as.copy(n.boundingSphere),as.applyMatrix4(i),as.radius+=r,e.ray.intersectsSphere(as)===!1)return;gl.copy(i).invert(),yr.copy(e.ray).applyMatrix4(gl);let c=r/((this.scale.x+this.scale.y+this.scale.z)/3),l=c*c,a=this.isLineSegments?2:1,u=n.index,f=n.attributes.position;if(u!==null){let d=Math.max(0,s.start),p=Math.min(u.count,s.start+s.count);for(let g=d,m=p-1;g<m;g+=a){let y=u.getX(g),_=u.getX(g+1),x=cs(this,e,yr,l,y,_);x&&t.push(x)}if(this.isLineLoop){let g=u.getX(p-1),m=u.getX(d),y=cs(this,e,yr,l,g,m);y&&t.push(y)}}else{let d=Math.max(0,s.start),p=Math.min(f.count,s.start+s.count);for(let g=d,m=p-1;g<m;g+=a){let y=cs(this,e,yr,l,g,g+1);y&&t.push(y)}if(this.isLineLoop){let g=cs(this,e,yr,l,p-1,d);g&&t.push(g)}}}updateMorphTargets(){let t=this.geometry.morphAttributes,n=Object.keys(t);if(n.length>0){let i=t[n[0]];if(i!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,s=i.length;r<s;r++){let c=i[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[c]=r}}}}};function cs(o,e,t,n,i,r){let s=o.geometry.attributes.position;if(bs.fromBufferAttribute(s,i),As.fromBufferAttribute(s,r),t.distanceSqToSegment(bs,As,No,yl)>n)return;No.applyMatrix4(o.matrixWorld);let l=e.ray.origin.distanceTo(No);if(!(l<e.near||l>e.far))return{distance:l,point:yl.clone().applyMatrix4(o.matrixWorld),index:i,face:null,faceIndex:null,barycoord:null,object:o}}var vl=new H,xl=new H,Cn=class extends kn{constructor(e,t){super(e,t),this.isLineSegments=!0,this.type="LineSegments"}computeLineDistances(){let e=this.geometry;if(e.index===null){let t=e.attributes.position,n=[];for(let i=0,r=t.count;i<r;i+=2)vl.fromBufferAttribute(t,i),xl.fromBufferAttribute(t,i+1),n[i]=i===0?0:n[i-1],n[i+1]=n[i]+vl.distanceTo(xl);e.setAttribute("lineDistance",new ve(n,1))}else console.warn("THREE.LineSegments.computeLineDistances(): Computation only possible with non-indexed BufferGeometry.");return this}},Ts=class extends kn{constructor(e,t){super(e,t),this.isLineLoop=!0,this.type="LineLoop"}},Zt=class extends Kt{static get type(){return"PointsMaterial"}constructor(e){super(),this.isPointsMaterial=!0,this.color=new _e(16777215),this.map=null,this.alphaMap=null,this.size=1,this.sizeAttenuation=!0,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.alphaMap=e.alphaMap,this.size=e.size,this.sizeAttenuation=e.sizeAttenuation,this.fog=e.fog,this}},_l=new Ae,qo=new tr,ls=new ln,us=new H,Qt=class extends mt{constructor(e=new Ve,t=new Zt){super(),this.isPoints=!0,this.type="Points",this.geometry=e,this.material=t,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this}raycast(e,t){let n=this.geometry,i=this.matrixWorld,r=e.params.Points.threshold,s=n.drawRange;if(n.boundingSphere===null&&n.computeBoundingSphere(),ls.copy(n.boundingSphere),ls.applyMatrix4(i),ls.radius+=r,e.ray.intersectsSphere(ls)===!1)return;_l.copy(i).invert(),qo.copy(e.ray).applyMatrix4(_l);let c=r/((this.scale.x+this.scale.y+this.scale.z)/3),l=c*c,a=n.index,h=n.attributes.position;if(a!==null){let f=Math.max(0,s.start),d=Math.min(a.count,s.start+s.count);for(let p=f,g=d;p<g;p++){let m=a.getX(p);us.fromBufferAttribute(h,m),bl(us,m,l,i,e,t,this)}}else{let f=Math.max(0,s.start),d=Math.min(h.count,s.start+s.count);for(let p=f,g=d;p<g;p++)us.fromBufferAttribute(h,p),bl(us,p,l,i,e,t,this)}}updateMorphTargets(){let t=this.geometry.morphAttributes,n=Object.keys(t);if(n.length>0){let i=t[n[0]];if(i!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,s=i.length;r<s;r++){let c=i[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[c]=r}}}}};function bl(o,e,t,n,i,r,s){let c=qo.distanceSqToPoint(o);if(c<t){let l=new H;qo.closestPointToPoint(o,l),l.applyMatrix4(n);let a=i.ray.origin.distanceTo(l);if(a<i.near||a>i.far)return;r.push({distance:a,distanceToRay:Math.sqrt(c),point:l,index:e,face:null,faceIndex:null,barycoord:null,object:s})}}var Es=class extends cn{constructor(e,t,n,i,r,s,c,l,a){super(e,t,n,i,r,s,c,l,a),this.isCanvasTexture=!0,this.needsUpdate=!0}},Ss=class{constructor(){this.type="Curve",this.arcLengthDivisions=200}getPoint(){return console.warn("THREE.Curve: .getPoint() not implemented."),null}getPointAt(e,t){let n=this.getUtoTmapping(e);return this.getPoint(n,t)}getPoints(e=5){let t=[];for(let n=0;n<=e;n++)t.push(this.getPoint(n/e));return t}getSpacedPoints(e=5){let t=[];for(let n=0;n<=e;n++)t.push(this.getPointAt(n/e));return t}getLength(){let e=this.getLengths();return e[e.length-1]}getLengths(e=this.arcLengthDivisions){if(this.cacheArcLengths&&this.cacheArcLengths.length===e+1&&!this.needsUpdate)return this.cacheArcLengths;this.needsUpdate=!1;let t=[],n,i=this.getPoint(0),r=0;t.push(0);for(let s=1;s<=e;s++)n=this.getPoint(s/e),r+=n.distanceTo(i),t.push(r),i=n;return this.cacheArcLengths=t,t}updateArcLengths(){this.needsUpdate=!0,this.getLengths()}getUtoTmapping(e,t){let n=this.getLengths(),i=0,r=n.length,s;t?s=t:s=e*n[r-1];let c=0,l=r-1,a;for(;c<=l;)if(i=Math.floor(c+(l-c)/2),a=n[i]-s,a<0)c=i+1;else if(a>0)l=i-1;else{l=i;break}if(i=l,n[i]===s)return i/(r-1);let u=n[i],f=n[i+1]-u,d=(s-u)/f;return(i+d)/(r-1)}getTangent(e,t){let i=e-1e-4,r=e+1e-4;i<0&&(i=0),r>1&&(r=1);let s=this.getPoint(i),c=this.getPoint(r),l=t||(s.isVector2?new ze:new H);return l.copy(c).sub(s).normalize(),l}getTangentAt(e,t){let n=this.getUtoTmapping(e);return this.getTangent(n,t)}computeFrenetFrames(e,t){let n=new H,i=[],r=[],s=[],c=new H,l=new Ae;for(let d=0;d<=e;d++){let p=d/e;i[d]=this.getTangentAt(p,new H)}r[0]=new H,s[0]=new H;let a=Number.MAX_VALUE,u=Math.abs(i[0].x),h=Math.abs(i[0].y),f=Math.abs(i[0].z);u<=a&&(a=u,n.set(1,0,0)),h<=a&&(a=h,n.set(0,1,0)),f<=a&&n.set(0,0,1),c.crossVectors(i[0],n).normalize(),r[0].crossVectors(i[0],c),s[0].crossVectors(i[0],r[0]);for(let d=1;d<=e;d++){if(r[d]=r[d-1].clone(),s[d]=s[d-1].clone(),c.crossVectors(i[d-1],i[d]),c.length()>Number.EPSILON){c.normalize();let p=Math.acos(Bt(i[d-1].dot(i[d]),-1,1));r[d].applyMatrix4(l.makeRotationAxis(c,p))}s[d].crossVectors(i[d],r[d])}if(t===!0){let d=Math.acos(Bt(r[0].dot(r[e]),-1,1));d/=e,i[0].dot(c.crossVectors(r[0],r[e]))>0&&(d=-d);for(let p=1;p<=e;p++)r[p].applyMatrix4(l.makeRotationAxis(i[p],d*p)),s[p].crossVectors(i[p],r[p])}return{tangents:i,normals:r,binormals:s}}clone(){return new this.constructor().copy(this)}copy(e){return this.arcLengthDivisions=e.arcLengthDivisions,this}toJSON(){let e={metadata:{version:4.6,type:"Curve",generator:"Curve.toJSON"}};return e.arcLengthDivisions=this.arcLengthDivisions,e.type=this.type,e}fromJSON(e){return this.arcLengthDivisions=e.arcLengthDivisions,this}};var Er=class o extends Ve{constructor(e=1,t=1,n=1,i=32,r=1,s=!1,c=0,l=Math.PI*2){super(),this.type="CylinderGeometry",this.parameters={radiusTop:e,radiusBottom:t,height:n,radialSegments:i,heightSegments:r,openEnded:s,thetaStart:c,thetaLength:l};let a=this;i=Math.floor(i),r=Math.floor(r);let u=[],h=[],f=[],d=[],p=0,g=[],m=n/2,y=0;_(),s===!1&&(e>0&&x(!0),t>0&&x(!1)),this.setIndex(u),this.setAttribute("position",new ve(h,3)),this.setAttribute("normal",new ve(f,3)),this.setAttribute("uv",new ve(d,2));function _(){let v=new H,T=new H,I=0,S=(t-e)/n;for(let w=0;w<=r;w++){let E=[],D=w/r,N=D*(t-e)+e;for(let O=0;O<=i;O++){let B=O/i,k=B*l+c,Y=Math.sin(k),X=Math.cos(k);T.x=N*Y,T.y=-D*n+m,T.z=N*X,h.push(T.x,T.y,T.z),v.set(Y,S,X).normalize(),f.push(v.x,v.y,v.z),d.push(B,1-D),E.push(p++)}g.push(E)}for(let w=0;w<i;w++)for(let E=0;E<r;E++){let D=g[E][w],N=g[E+1][w],O=g[E+1][w+1],B=g[E][w+1];(e>0||E!==0)&&(u.push(D,N,B),I+=3),(t>0||E!==r-1)&&(u.push(N,O,B),I+=3)}a.addGroup(y,I,0),y+=I}function x(v){let T=p,I=new ze,S=new H,w=0,E=v===!0?e:t,D=v===!0?1:-1;for(let O=1;O<=i;O++)h.push(0,m*D,0),f.push(0,D,0),d.push(.5,.5),p++;let N=p;for(let O=0;O<=i;O++){let k=O/i*l+c,Y=Math.cos(k),X=Math.sin(k);S.x=E*X,S.y=m*D,S.z=E*Y,h.push(S.x,S.y,S.z),f.push(0,D,0),I.x=Y*.5+.5,I.y=X*.5*D+.5,d.push(I.x,I.y),p++}for(let O=0;O<i;O++){let B=T+O,k=N+O;v===!0?u.push(k,k+1,B):u.push(k+1,k,B),w+=3}a.addGroup(y,w,v===!0?1:2),y+=w}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new o(e.radiusTop,e.radiusBottom,e.height,e.radialSegments,e.heightSegments,e.openEnded,e.thetaStart,e.thetaLength)}},Ms=class o extends Er{constructor(e=1,t=1,n=32,i=1,r=!1,s=0,c=Math.PI*2){super(0,e,t,n,i,r,s,c),this.type="ConeGeometry",this.parameters={radius:e,height:t,radialSegments:n,heightSegments:i,openEnded:r,thetaStart:s,thetaLength:c}}static fromJSON(e){return new o(e.radius,e.height,e.radialSegments,e.heightSegments,e.openEnded,e.thetaStart,e.thetaLength)}};var hs=new H,fs=new H,Oo=new H,ds=new si,ws=class extends Ve{constructor(e=null,t=1){if(super(),this.type="EdgesGeometry",this.parameters={geometry:e,thresholdAngle:t},e!==null){let i=Math.pow(10,4),r=Math.cos(Zi*t),s=e.getIndex(),c=e.getAttribute("position"),l=s?s.count:c.count,a=[0,0,0],u=["a","b","c"],h=new Array(3),f={},d=[];for(let p=0;p<l;p+=3){s?(a[0]=s.getX(p),a[1]=s.getX(p+1),a[2]=s.getX(p+2)):(a[0]=p,a[1]=p+1,a[2]=p+2);let{a:g,b:m,c:y}=ds;if(g.fromBufferAttribute(c,a[0]),m.fromBufferAttribute(c,a[1]),y.fromBufferAttribute(c,a[2]),ds.getNormal(Oo),h[0]=`${Math.round(g.x*i)},${Math.round(g.y*i)},${Math.round(g.z*i)}`,h[1]=`${Math.round(m.x*i)},${Math.round(m.y*i)},${Math.round(m.z*i)}`,h[2]=`${Math.round(y.x*i)},${Math.round(y.y*i)},${Math.round(y.z*i)}`,!(h[0]===h[1]||h[1]===h[2]||h[2]===h[0]))for(let _=0;_<3;_++){let x=(_+1)%3,v=h[_],T=h[x],I=ds[u[_]],S=ds[u[x]],w=`${v}_${T}`,E=`${T}_${v}`;E in f&&f[E]?(Oo.dot(f[E].normal)<=r&&(d.push(I.x,I.y,I.z),d.push(S.x,S.y,S.z)),f[E]=null):w in f||(f[w]={index0:a[_],index1:a[x],normal:Oo.clone()})}}for(let p in f)if(f[p]){let{index0:g,index1:m}=f[p];hs.fromBufferAttribute(c,g),fs.fromBufferAttribute(c,m),d.push(hs.x,hs.y,hs.z),d.push(fs.x,fs.y,fs.z)}this.setAttribute("position",new ve(d,3))}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}};var pp={triangulate:function(o,e,t=2){let n=e&&e.length,i=n?e[0]*t:o.length,r=Vl(o,0,i,t,!0),s=[];if(!r||r.next===r.prev)return s;let c,l,a,u,h,f,d;if(n&&(r=xp(o,e,r,t)),o.length>80*t){c=a=o[0],l=u=o[1];for(let p=t;p<i;p+=t)h=o[p],f=o[p+1],h<c&&(c=h),f<l&&(l=f),h>a&&(a=h),f>u&&(u=f);d=Math.max(a-c,u-l),d=d!==0?32767/d:0}return Sr(r,s,t,c,l,d,0),s}};function Vl(o,e,t,n,i){let r,s;if(i===Ip(o,e,t,n)>0)for(r=e;r<t;r+=n)s=Al(r,o[r],o[r+1],s);else for(r=t-n;r>=e;r-=n)s=Al(r,o[r],o[r+1],s);return s&&Ns(s,s.next)&&(wr(s),s=s.next),s}function Ri(o,e){if(!o)return o;e||(e=o);let t=o,n;do if(n=!1,!t.steiner&&(Ns(t,t.next)||Pt(t.prev,t,t.next)===0)){if(wr(t),t=e=t.prev,t===t.next)break;n=!0}else t=t.next;while(n||t!==e);return e}function Sr(o,e,t,n,i,r,s){if(!o)return;!s&&r&&Ep(o,n,i,r);let c=o,l,a;for(;o.prev!==o.next;){if(l=o.prev,a=o.next,r?gp(o,n,i,r):mp(o)){e.push(l.i/t|0),e.push(o.i/t|0),e.push(a.i/t|0),wr(o),o=a.next,c=a.next;continue}if(o=a,o===c){s?s===1?(o=yp(Ri(o),e,t),Sr(o,e,t,n,i,r,2)):s===2&&vp(o,e,t,n,i,r):Sr(Ri(o),e,t,n,i,r,1);break}}}function mp(o){let e=o.prev,t=o,n=o.next;if(Pt(e,t,n)>=0)return!1;let i=e.x,r=t.x,s=n.x,c=e.y,l=t.y,a=n.y,u=i<r?i<s?i:s:r<s?r:s,h=c<l?c<a?c:a:l<a?l:a,f=i>r?i>s?i:s:r>s?r:s,d=c>l?c>a?c:a:l>a?l:a,p=n.next;for(;p!==e;){if(p.x>=u&&p.x<=f&&p.y>=h&&p.y<=d&&Ki(i,c,r,l,s,a,p.x,p.y)&&Pt(p.prev,p,p.next)>=0)return!1;p=p.next}return!0}function gp(o,e,t,n){let i=o.prev,r=o,s=o.next;if(Pt(i,r,s)>=0)return!1;let c=i.x,l=r.x,a=s.x,u=i.y,h=r.y,f=s.y,d=c<l?c<a?c:a:l<a?l:a,p=u<h?u<f?u:f:h<f?h:f,g=c>l?c>a?c:a:l>a?l:a,m=u>h?u>f?u:f:h>f?h:f,y=Yo(d,p,e,t,n),_=Yo(g,m,e,t,n),x=o.prevZ,v=o.nextZ;for(;x&&x.z>=y&&v&&v.z<=_;){if(x.x>=d&&x.x<=g&&x.y>=p&&x.y<=m&&x!==i&&x!==s&&Ki(c,u,l,h,a,f,x.x,x.y)&&Pt(x.prev,x,x.next)>=0||(x=x.prevZ,v.x>=d&&v.x<=g&&v.y>=p&&v.y<=m&&v!==i&&v!==s&&Ki(c,u,l,h,a,f,v.x,v.y)&&Pt(v.prev,v,v.next)>=0))return!1;v=v.nextZ}for(;x&&x.z>=y;){if(x.x>=d&&x.x<=g&&x.y>=p&&x.y<=m&&x!==i&&x!==s&&Ki(c,u,l,h,a,f,x.x,x.y)&&Pt(x.prev,x,x.next)>=0)return!1;x=x.prevZ}for(;v&&v.z<=_;){if(v.x>=d&&v.x<=g&&v.y>=p&&v.y<=m&&v!==i&&v!==s&&Ki(c,u,l,h,a,f,v.x,v.y)&&Pt(v.prev,v,v.next)>=0)return!1;v=v.nextZ}return!0}function yp(o,e,t){let n=o;do{let i=n.prev,r=n.next.next;!Ns(i,r)&&Gl(i,n,n.next,r)&&Mr(i,r)&&Mr(r,i)&&(e.push(i.i/t|0),e.push(n.i/t|0),e.push(r.i/t|0),wr(n),wr(n.next),n=o=r),n=n.next}while(n!==o);return Ri(n)}function vp(o,e,t,n,i,r){let s=o;do{let c=s.next.next;for(;c!==s.prev;){if(s.i!==c.i&&wp(s,c)){let l=Hl(s,c);s=Ri(s,s.next),l=Ri(l,l.next),Sr(s,e,t,n,i,r,0),Sr(l,e,t,n,i,r,0);return}c=c.next}s=s.next}while(s!==o)}function xp(o,e,t,n){let i=[],r,s,c,l,a;for(r=0,s=e.length;r<s;r++)c=e[r]*n,l=r<s-1?e[r+1]*n:o.length,a=Vl(o,c,l,n,!1),a===a.next&&(a.steiner=!0),i.push(Mp(a));for(i.sort(_p),r=0;r<i.length;r++)t=bp(i[r],t);return t}function _p(o,e){return o.x-e.x}function bp(o,e){let t=Ap(o,e);if(!t)return e;let n=Hl(t,o);return Ri(n,n.next),Ri(t,t.next)}function Ap(o,e){let t=e,n=-1/0,i,r=o.x,s=o.y;do{if(s<=t.y&&s>=t.next.y&&t.next.y!==t.y){let f=t.x+(s-t.y)*(t.next.x-t.x)/(t.next.y-t.y);if(f<=r&&f>n&&(n=f,i=t.x<t.next.x?t:t.next,f===r))return i}t=t.next}while(t!==e);if(!i)return null;let c=i,l=i.x,a=i.y,u=1/0,h;t=i;do r>=t.x&&t.x>=l&&r!==t.x&&Ki(s<a?r:n,s,l,a,s<a?n:r,s,t.x,t.y)&&(h=Math.abs(s-t.y)/(r-t.x),Mr(t,o)&&(h<u||h===u&&(t.x>i.x||t.x===i.x&&Tp(i,t)))&&(i=t,u=h)),t=t.next;while(t!==c);return i}function Tp(o,e){return Pt(o.prev,o,e.prev)<0&&Pt(e.next,o,o.next)<0}function Ep(o,e,t,n){let i=o;do i.z===0&&(i.z=Yo(i.x,i.y,e,t,n)),i.prevZ=i.prev,i.nextZ=i.next,i=i.next;while(i!==o);i.prevZ.nextZ=null,i.prevZ=null,Sp(i)}function Sp(o){let e,t,n,i,r,s,c,l,a=1;do{for(t=o,o=null,r=null,s=0;t;){for(s++,n=t,c=0,e=0;e<a&&(c++,n=n.nextZ,!!n);e++);for(l=a;c>0||l>0&&n;)c!==0&&(l===0||!n||t.z<=n.z)?(i=t,t=t.nextZ,c--):(i=n,n=n.nextZ,l--),r?r.nextZ=i:o=i,i.prevZ=r,r=i;t=n}r.nextZ=null,a*=2}while(s>1);return o}function Yo(o,e,t,n,i){return o=(o-t)*i|0,e=(e-n)*i|0,o=(o|o<<8)&16711935,o=(o|o<<4)&252645135,o=(o|o<<2)&858993459,o=(o|o<<1)&1431655765,e=(e|e<<8)&16711935,e=(e|e<<4)&252645135,e=(e|e<<2)&858993459,e=(e|e<<1)&1431655765,o|e<<1}function Mp(o){let e=o,t=o;do(e.x<t.x||e.x===t.x&&e.y<t.y)&&(t=e),e=e.next;while(e!==o);return t}function Ki(o,e,t,n,i,r,s,c){return(i-s)*(e-c)>=(o-s)*(r-c)&&(o-s)*(n-c)>=(t-s)*(e-c)&&(t-s)*(r-c)>=(i-s)*(n-c)}function wp(o,e){return o.next.i!==e.i&&o.prev.i!==e.i&&!Rp(o,e)&&(Mr(o,e)&&Mr(e,o)&&Cp(o,e)&&(Pt(o.prev,o,e.prev)||Pt(o,e.prev,e))||Ns(o,e)&&Pt(o.prev,o,o.next)>0&&Pt(e.prev,e,e.next)>0)}function Pt(o,e,t){return(e.y-o.y)*(t.x-e.x)-(e.x-o.x)*(t.y-e.y)}function Ns(o,e){return o.x===e.x&&o.y===e.y}function Gl(o,e,t,n){let i=ms(Pt(o,e,t)),r=ms(Pt(o,e,n)),s=ms(Pt(t,n,o)),c=ms(Pt(t,n,e));return!!(i!==r&&s!==c||i===0&&ps(o,t,e)||r===0&&ps(o,n,e)||s===0&&ps(t,o,n)||c===0&&ps(t,e,n))}function ps(o,e,t){return e.x<=Math.max(o.x,t.x)&&e.x>=Math.min(o.x,t.x)&&e.y<=Math.max(o.y,t.y)&&e.y>=Math.min(o.y,t.y)}function ms(o){return o>0?1:o<0?-1:0}function Rp(o,e){let t=o;do{if(t.i!==o.i&&t.next.i!==o.i&&t.i!==e.i&&t.next.i!==e.i&&Gl(t,t.next,o,e))return!0;t=t.next}while(t!==o);return!1}function Mr(o,e){return Pt(o.prev,o,o.next)<0?Pt(o,e,o.next)>=0&&Pt(o,o.prev,e)>=0:Pt(o,e,o.prev)<0||Pt(o,o.next,e)<0}function Cp(o,e){let t=o,n=!1,i=(o.x+e.x)/2,r=(o.y+e.y)/2;do t.y>r!=t.next.y>r&&t.next.y!==t.y&&i<(t.next.x-t.x)*(r-t.y)/(t.next.y-t.y)+t.x&&(n=!n),t=t.next;while(t!==o);return n}function Hl(o,e){let t=new jo(o.i,o.x,o.y),n=new jo(e.i,e.x,e.y),i=o.next,r=e.prev;return o.next=e,e.prev=o,t.next=i,i.prev=t,n.next=t,t.prev=n,r.next=n,n.prev=r,n}function Al(o,e,t,n){let i=new jo(o,e,t);return n?(i.next=n.next,i.prev=n,n.next.prev=i,n.next=i):(i.prev=i,i.next=i),i}function wr(o){o.next.prev=o.prev,o.prev.next=o.next,o.prevZ&&(o.prevZ.nextZ=o.nextZ),o.nextZ&&(o.nextZ.prevZ=o.prevZ)}function jo(o,e,t){this.i=o,this.x=e,this.y=t,this.prev=null,this.next=null,this.z=0,this.prevZ=null,this.nextZ=null,this.steiner=!1}function Ip(o,e,t,n){let i=0;for(let r=e,s=t-n;r<t;r+=n)i+=(o[s]-o[r])*(o[r+1]+o[s+1]),s=r;return i}var ui=class o{static area(e){let t=e.length,n=0;for(let i=t-1,r=0;r<t;i=r++)n+=e[i].x*e[r].y-e[r].x*e[i].y;return n*.5}static isClockWise(e){return o.area(e)<0}static triangulateShape(e,t){let n=[],i=[],r=[];Tl(e),El(n,e);let s=e.length;t.forEach(Tl);for(let l=0;l<t.length;l++)i.push(s),s+=t[l].length,El(n,t[l]);let c=pp.triangulate(n,i);for(let l=0;l<c.length;l+=3)r.push(c.slice(l,l+3));return r}};function Tl(o){let e=o.length;e>2&&o[e-1].equals(o[0])&&o.pop()}function El(o,e){for(let t=0;t<e.length;t++)o.push(e[t].x),o.push(e[t].y)}var ir=class o extends Ve{constructor(e=1,t=32,n=16,i=0,r=Math.PI*2,s=0,c=Math.PI){super(),this.type="SphereGeometry",this.parameters={radius:e,widthSegments:t,heightSegments:n,phiStart:i,phiLength:r,thetaStart:s,thetaLength:c},t=Math.max(3,Math.floor(t)),n=Math.max(2,Math.floor(n));let l=Math.min(s+c,Math.PI),a=0,u=[],h=new H,f=new H,d=[],p=[],g=[],m=[];for(let y=0;y<=n;y++){let _=[],x=y/n,v=0;y===0&&s===0?v=.5/t:y===n&&l===Math.PI&&(v=-.5/t);for(let T=0;T<=t;T++){let I=T/t;h.x=-e*Math.cos(i+I*r)*Math.sin(s+x*c),h.y=e*Math.cos(s+x*c),h.z=e*Math.sin(i+I*r)*Math.sin(s+x*c),p.push(h.x,h.y,h.z),f.copy(h).normalize(),g.push(f.x,f.y,f.z),m.push(I+v,1-x),_.push(a++)}u.push(_)}for(let y=0;y<n;y++)for(let _=0;_<t;_++){let x=u[y][_+1],v=u[y][_],T=u[y+1][_],I=u[y+1][_+1];(y!==0||s>0)&&d.push(x,v,I),(y!==n-1||l<Math.PI)&&d.push(v,T,I)}this.setIndex(d),this.setAttribute("position",new ve(p,3)),this.setAttribute("normal",new ve(g,3)),this.setAttribute("uv",new ve(m,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new o(e.radius,e.widthSegments,e.heightSegments,e.phiStart,e.phiLength,e.thetaStart,e.thetaLength)}};var mn=class extends Kt{static get type(){return"MeshStandardMaterial"}constructor(e){super(),this.isMeshStandardMaterial=!0,this.defines={STANDARD:""},this.color=new _e(16777215),this.roughness=1,this.metalness=0,this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new _e(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=aa,this.normalScale=new ze(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.roughnessMap=null,this.metalnessMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new zt,this.envMapIntensity=1,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.flatShading=!1,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.defines={STANDARD:""},this.color.copy(e.color),this.roughness=e.roughness,this.metalness=e.metalness,this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.emissive.copy(e.emissive),this.emissiveMap=e.emissiveMap,this.emissiveIntensity=e.emissiveIntensity,this.bumpMap=e.bumpMap,this.bumpScale=e.bumpScale,this.normalMap=e.normalMap,this.normalMapType=e.normalMapType,this.normalScale.copy(e.normalScale),this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.roughnessMap=e.roughnessMap,this.metalnessMap=e.metalnessMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.envMapIntensity=e.envMapIntensity,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.flatShading=e.flatShading,this.fog=e.fog,this}},un=class extends mn{static get type(){return"MeshPhysicalMaterial"}constructor(e){super(),this.isMeshPhysicalMaterial=!0,this.defines={STANDARD:"",PHYSICAL:""},this.anisotropyRotation=0,this.anisotropyMap=null,this.clearcoatMap=null,this.clearcoatRoughness=0,this.clearcoatRoughnessMap=null,this.clearcoatNormalScale=new ze(1,1),this.clearcoatNormalMap=null,this.ior=1.5,Object.defineProperty(this,"reflectivity",{get:function(){return Bt(2.5*(this.ior-1)/(this.ior+1),0,1)},set:function(t){this.ior=(1+.4*t)/(1-.4*t)}}),this.iridescenceMap=null,this.iridescenceIOR=1.3,this.iridescenceThicknessRange=[100,400],this.iridescenceThicknessMap=null,this.sheenColor=new _e(0),this.sheenColorMap=null,this.sheenRoughness=1,this.sheenRoughnessMap=null,this.transmissionMap=null,this.thickness=0,this.thicknessMap=null,this.attenuationDistance=1/0,this.attenuationColor=new _e(1,1,1),this.specularIntensity=1,this.specularIntensityMap=null,this.specularColor=new _e(1,1,1),this.specularColorMap=null,this._anisotropy=0,this._clearcoat=0,this._dispersion=0,this._iridescence=0,this._sheen=0,this._transmission=0,this.setValues(e)}get anisotropy(){return this._anisotropy}set anisotropy(e){this._anisotropy>0!=e>0&&this.version++,this._anisotropy=e}get clearcoat(){return this._clearcoat}set clearcoat(e){this._clearcoat>0!=e>0&&this.version++,this._clearcoat=e}get iridescence(){return this._iridescence}set iridescence(e){this._iridescence>0!=e>0&&this.version++,this._iridescence=e}get dispersion(){return this._dispersion}set dispersion(e){this._dispersion>0!=e>0&&this.version++,this._dispersion=e}get sheen(){return this._sheen}set sheen(e){this._sheen>0!=e>0&&this.version++,this._sheen=e}get transmission(){return this._transmission}set transmission(e){this._transmission>0!=e>0&&this.version++,this._transmission=e}copy(e){return super.copy(e),this.defines={STANDARD:"",PHYSICAL:""},this.anisotropy=e.anisotropy,this.anisotropyRotation=e.anisotropyRotation,this.anisotropyMap=e.anisotropyMap,this.clearcoat=e.clearcoat,this.clearcoatMap=e.clearcoatMap,this.clearcoatRoughness=e.clearcoatRoughness,this.clearcoatRoughnessMap=e.clearcoatRoughnessMap,this.clearcoatNormalMap=e.clearcoatNormalMap,this.clearcoatNormalScale.copy(e.clearcoatNormalScale),this.dispersion=e.dispersion,this.ior=e.ior,this.iridescence=e.iridescence,this.iridescenceMap=e.iridescenceMap,this.iridescenceIOR=e.iridescenceIOR,this.iridescenceThicknessRange=[...e.iridescenceThicknessRange],this.iridescenceThicknessMap=e.iridescenceThicknessMap,this.sheen=e.sheen,this.sheenColor.copy(e.sheenColor),this.sheenColorMap=e.sheenColorMap,this.sheenRoughness=e.sheenRoughness,this.sheenRoughnessMap=e.sheenRoughnessMap,this.transmission=e.transmission,this.transmissionMap=e.transmissionMap,this.thickness=e.thickness,this.thicknessMap=e.thicknessMap,this.attenuationDistance=e.attenuationDistance,this.attenuationColor.copy(e.attenuationColor),this.specularIntensity=e.specularIntensity,this.specularIntensityMap=e.specularIntensityMap,this.specularColor.copy(e.specularColor),this.specularColorMap=e.specularColorMap,this}},At=class extends Kt{static get type(){return"MeshPhongMaterial"}constructor(e){super(),this.isMeshPhongMaterial=!0,this.color=new _e(16777215),this.specular=new _e(1118481),this.shininess=30,this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new _e(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=aa,this.normalScale=new ze(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new zt,this.combine=sa,this.reflectivity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.flatShading=!1,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.specular.copy(e.specular),this.shininess=e.shininess,this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.emissive.copy(e.emissive),this.emissiveMap=e.emissiveMap,this.emissiveIntensity=e.emissiveIntensity,this.bumpMap=e.bumpMap,this.bumpScale=e.bumpScale,this.normalMap=e.normalMap,this.normalMapType=e.normalMapType,this.normalScale.copy(e.normalScale),this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.specularMap=e.specularMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.combine=e.combine,this.reflectivity=e.reflectivity,this.refractionRatio=e.refractionRatio,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.flatShading=e.flatShading,this.fog=e.fog,this}};var rr=class extends Kt{static get type(){return"MeshLambertMaterial"}constructor(e){super(),this.isMeshLambertMaterial=!0,this.color=new _e(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new _e(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=aa,this.normalScale=new ze(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new zt,this.combine=sa,this.reflectivity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.flatShading=!1,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.emissive.copy(e.emissive),this.emissiveMap=e.emissiveMap,this.emissiveIntensity=e.emissiveIntensity,this.bumpMap=e.bumpMap,this.bumpScale=e.bumpScale,this.normalMap=e.normalMap,this.normalMapType=e.normalMapType,this.normalScale.copy(e.normalScale),this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.specularMap=e.specularMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.combine=e.combine,this.reflectivity=e.reflectivity,this.refractionRatio=e.refractionRatio,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.flatShading=e.flatShading,this.fog=e.fog,this}};function gs(o,e,t){return!o||!t&&o.constructor===e?o:typeof e.BYTES_PER_ELEMENT=="number"?new e(o):Array.prototype.slice.call(o)}function Pp(o){return ArrayBuffer.isView(o)&&!(o instanceof DataView)}function Lp(o){function e(i,r){return o[i]-o[r]}let t=o.length,n=new Array(t);for(let i=0;i!==t;++i)n[i]=i;return n.sort(e),n}function Sl(o,e,t){let n=o.length,i=new o.constructor(n);for(let r=0,s=0;s!==n;++r){let c=t[r]*e;for(let l=0;l!==e;++l)i[s++]=o[c+l]}return i}function Wl(o,e,t,n){let i=1,r=o[0];for(;r!==void 0&&r[n]===void 0;)r=o[i++];if(r===void 0)return;let s=r[n];if(s!==void 0)if(Array.isArray(s))do s=r[n],s!==void 0&&(e.push(r.time),t.push.apply(t,s)),r=o[i++];while(r!==void 0);else if(s.toArray!==void 0)do s=r[n],s!==void 0&&(e.push(r.time),s.toArray(t,t.length)),r=o[i++];while(r!==void 0);else do s=r[n],s!==void 0&&(e.push(r.time),t.push(s)),r=o[i++];while(r!==void 0)}var hi=class{constructor(e,t,n,i){this.parameterPositions=e,this._cachedIndex=0,this.resultBuffer=i!==void 0?i:new t.constructor(n),this.sampleValues=t,this.valueSize=n,this.settings=null,this.DefaultSettings_={}}evaluate(e){let t=this.parameterPositions,n=this._cachedIndex,i=t[n],r=t[n-1];e:{t:{let s;n:{i:if(!(e<i)){for(let c=n+2;;){if(i===void 0){if(e<r)break i;return n=t.length,this._cachedIndex=n,this.copySampleValue_(n-1)}if(n===c)break;if(r=i,i=t[++n],e<i)break t}s=t.length;break n}if(!(e>=r)){let c=t[1];e<c&&(n=2,r=c);for(let l=n-2;;){if(r===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(n===l)break;if(i=r,r=t[--n-1],e>=r)break t}s=n,n=0;break n}break e}for(;n<s;){let c=n+s>>>1;e<t[c]?s=c:n=c+1}if(i=t[n],r=t[n-1],r===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(i===void 0)return n=t.length,this._cachedIndex=n,this.copySampleValue_(n-1)}this._cachedIndex=n,this.intervalChanged_(n,r,i)}return this.interpolate_(n,r,e,i)}getSettings_(){return this.settings||this.DefaultSettings_}copySampleValue_(e){let t=this.resultBuffer,n=this.sampleValues,i=this.valueSize,r=e*i;for(let s=0;s!==i;++s)t[s]=n[r+s];return t}interpolate_(){throw new Error("call to abstract method")}intervalChanged_(){}},Ko=class extends hi{constructor(e,t,n,i){super(e,t,n,i),this._weightPrev=-0,this._offsetPrev=-0,this._weightNext=-0,this._offsetNext=-0,this.DefaultSettings_={endingStart:kc,endingEnd:kc}}intervalChanged_(e,t,n){let i=this.parameterPositions,r=e-2,s=e+1,c=i[r],l=i[s];if(c===void 0)switch(this.getSettings_().endingStart){case Uc:r=e,c=2*t-n;break;case Bc:r=i.length-2,c=t+i[r]-i[r+1];break;default:r=e,c=n}if(l===void 0)switch(this.getSettings_().endingEnd){case Uc:s=e,l=2*n-t;break;case Bc:s=1,l=n+i[1]-i[0];break;default:s=e-1,l=t}let a=(n-t)*.5,u=this.valueSize;this._weightPrev=a/(t-c),this._weightNext=a/(l-n),this._offsetPrev=r*u,this._offsetNext=s*u}interpolate_(e,t,n,i){let r=this.resultBuffer,s=this.sampleValues,c=this.valueSize,l=e*c,a=l-c,u=this._offsetPrev,h=this._offsetNext,f=this._weightPrev,d=this._weightNext,p=(n-t)/(i-t),g=p*p,m=g*p,y=-f*m+2*f*g-f*p,_=(1+f)*m+(-1.5-2*f)*g+(-.5+f)*p+1,x=(-1-d)*m+(1.5+d)*g+.5*p,v=d*m-d*g;for(let T=0;T!==c;++T)r[T]=y*s[u+T]+_*s[a+T]+x*s[l+T]+v*s[h+T];return r}},Zo=class extends hi{constructor(e,t,n,i){super(e,t,n,i)}interpolate_(e,t,n,i){let r=this.resultBuffer,s=this.sampleValues,c=this.valueSize,l=e*c,a=l-c,u=(n-t)/(i-t),h=1-u;for(let f=0;f!==c;++f)r[f]=s[a+f]*h+s[l+f]*u;return r}},Jo=class extends hi{constructor(e,t,n,i){super(e,t,n,i)}interpolate_(e){return this.copySampleValue_(e-1)}},gn=class{constructor(e,t,n,i){if(e===void 0)throw new Error("THREE.KeyframeTrack: track name is undefined");if(t===void 0||t.length===0)throw new Error("THREE.KeyframeTrack: no keyframes in track named "+e);this.name=e,this.times=gs(t,this.TimeBufferType),this.values=gs(n,this.ValueBufferType),this.setInterpolation(i||this.DefaultInterpolation)}static toJSON(e){let t=e.constructor,n;if(t.toJSON!==this.toJSON)n=t.toJSON(e);else{n={name:e.name,times:gs(e.times,Array),values:gs(e.values,Array)};let i=e.getInterpolation();i!==e.DefaultInterpolation&&(n.interpolation=i)}return n.type=e.ValueTypeName,n}InterpolantFactoryMethodDiscrete(e){return new Jo(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodLinear(e){return new Zo(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodSmooth(e){return new Ko(this.times,this.values,this.getValueSize(),e)}setInterpolation(e){let t;switch(e){case $i:t=this.InterpolantFactoryMethodDiscrete;break;case Qi:t=this.InterpolantFactoryMethodLinear;break;case lo:t=this.InterpolantFactoryMethodSmooth;break}if(t===void 0){let n="unsupported interpolation for "+this.ValueTypeName+" keyframe track named "+this.name;if(this.createInterpolant===void 0)if(e!==this.DefaultInterpolation)this.setInterpolation(this.DefaultInterpolation);else throw new Error(n);return console.warn("THREE.KeyframeTrack:",n),this}return this.createInterpolant=t,this}getInterpolation(){switch(this.createInterpolant){case this.InterpolantFactoryMethodDiscrete:return $i;case this.InterpolantFactoryMethodLinear:return Qi;case this.InterpolantFactoryMethodSmooth:return lo}}getValueSize(){return this.values.length/this.times.length}shift(e){if(e!==0){let t=this.times;for(let n=0,i=t.length;n!==i;++n)t[n]+=e}return this}scale(e){if(e!==1){let t=this.times;for(let n=0,i=t.length;n!==i;++n)t[n]*=e}return this}trim(e,t){let n=this.times,i=n.length,r=0,s=i-1;for(;r!==i&&n[r]<e;)++r;for(;s!==-1&&n[s]>t;)--s;if(++s,r!==0||s!==i){r>=s&&(s=Math.max(s,1),r=s-1);let c=this.getValueSize();this.times=n.slice(r,s),this.values=this.values.slice(r*c,s*c)}return this}validate(){let e=!0,t=this.getValueSize();t-Math.floor(t)!==0&&(console.error("THREE.KeyframeTrack: Invalid value size in track.",this),e=!1);let n=this.times,i=this.values,r=n.length;r===0&&(console.error("THREE.KeyframeTrack: Track is empty.",this),e=!1);let s=null;for(let c=0;c!==r;c++){let l=n[c];if(typeof l=="number"&&isNaN(l)){console.error("THREE.KeyframeTrack: Time is not a valid number.",this,c,l),e=!1;break}if(s!==null&&s>l){console.error("THREE.KeyframeTrack: Out of order keys.",this,c,l,s),e=!1;break}s=l}if(i!==void 0&&Pp(i))for(let c=0,l=i.length;c!==l;++c){let a=i[c];if(isNaN(a)){console.error("THREE.KeyframeTrack: Value is not a valid number.",this,c,a),e=!1;break}}return e}optimize(){let e=this.times.slice(),t=this.values.slice(),n=this.getValueSize(),i=this.getInterpolation()===lo,r=e.length-1,s=1;for(let c=1;c<r;++c){let l=!1,a=e[c],u=e[c+1];if(a!==u&&(c!==1||a!==e[0]))if(i)l=!0;else{let h=c*n,f=h-n,d=h+n;for(let p=0;p!==n;++p){let g=t[h+p];if(g!==t[f+p]||g!==t[d+p]){l=!0;break}}}if(l){if(c!==s){e[s]=e[c];let h=c*n,f=s*n;for(let d=0;d!==n;++d)t[f+d]=t[h+d]}++s}}if(r>0){e[s]=e[r];for(let c=r*n,l=s*n,a=0;a!==n;++a)t[l+a]=t[c+a];++s}return s!==e.length?(this.times=e.slice(0,s),this.values=t.slice(0,s*n)):(this.times=e,this.values=t),this}clone(){let e=this.times.slice(),t=this.values.slice(),n=this.constructor,i=new n(this.name,e,t);return i.createInterpolant=this.createInterpolant,i}};gn.prototype.TimeBufferType=Float32Array;gn.prototype.ValueBufferType=Float32Array;gn.prototype.DefaultInterpolation=Qi;var fi=class extends gn{constructor(e,t,n){super(e,t,n)}};fi.prototype.ValueTypeName="bool";fi.prototype.ValueBufferType=Array;fi.prototype.DefaultInterpolation=$i;fi.prototype.InterpolantFactoryMethodLinear=void 0;fi.prototype.InterpolantFactoryMethodSmooth=void 0;var Rs=class extends gn{};Rs.prototype.ValueTypeName="color";var In=class extends gn{};In.prototype.ValueTypeName="number";var $o=class extends hi{constructor(e,t,n,i){super(e,t,n,i)}interpolate_(e,t,n,i){let r=this.resultBuffer,s=this.sampleValues,c=this.valueSize,l=(n-t)/(i-t),a=e*c;for(let u=a+c;a!==u;a+=4)Mt.slerpFlat(r,0,s,a-c,s,a,l);return r}},en=class extends gn{InterpolantFactoryMethodLinear(e){return new $o(this.times,this.values,this.getValueSize(),e)}};en.prototype.ValueTypeName="quaternion";en.prototype.InterpolantFactoryMethodSmooth=void 0;var di=class extends gn{constructor(e,t,n){super(e,t,n)}};di.prototype.ValueTypeName="string";di.prototype.ValueBufferType=Array;di.prototype.DefaultInterpolation=$i;di.prototype.InterpolantFactoryMethodLinear=void 0;di.prototype.InterpolantFactoryMethodSmooth=void 0;var tn=class extends gn{};tn.prototype.ValueTypeName="vector";var jn=class{constructor(e="",t=-1,n=[],i=$u){this.name=e,this.tracks=n,this.duration=t,this.blendMode=i,this.uuid=Mn(),this.duration<0&&this.resetDuration()}static parse(e){let t=[],n=e.tracks,i=1/(e.fps||1);for(let s=0,c=n.length;s!==c;++s)t.push(Op(n[s]).scale(i));let r=new this(e.name,e.duration,t,e.blendMode);return r.uuid=e.uuid,r}static toJSON(e){let t=[],n=e.tracks,i={name:e.name,duration:e.duration,tracks:t,uuid:e.uuid,blendMode:e.blendMode};for(let r=0,s=n.length;r!==s;++r)t.push(gn.toJSON(n[r]));return i}static CreateFromMorphTargetSequence(e,t,n,i){let r=t.length,s=[];for(let c=0;c<r;c++){let l=[],a=[];l.push((c+r-1)%r,c,(c+1)%r),a.push(0,1,0);let u=Lp(l);l=Sl(l,1,u),a=Sl(a,1,u),!i&&l[0]===0&&(l.push(r),a.push(a[0])),s.push(new In(".morphTargetInfluences["+t[c].name+"]",l,a).scale(1/n))}return new this(e,-1,s)}static findByName(e,t){let n=e;if(!Array.isArray(e)){let i=e;n=i.geometry&&i.geometry.animations||i.animations}for(let i=0;i<n.length;i++)if(n[i].name===t)return n[i];return null}static CreateClipsFromMorphTargetSequences(e,t,n){let i={},r=/^([\w-]*?)([\d]+)$/;for(let c=0,l=e.length;c<l;c++){let a=e[c],u=a.name.match(r);if(u&&u.length>1){let h=u[1],f=i[h];f||(i[h]=f=[]),f.push(a)}}let s=[];for(let c in i)s.push(this.CreateFromMorphTargetSequence(c,i[c],t,n));return s}static parseAnimation(e,t){if(!e)return console.error("THREE.AnimationClip: No animation in JSONLoader data."),null;let n=function(h,f,d,p,g){if(d.length!==0){let m=[],y=[];Wl(d,m,y,p),m.length!==0&&g.push(new h(f,m,y))}},i=[],r=e.name||"default",s=e.fps||30,c=e.blendMode,l=e.length||-1,a=e.hierarchy||[];for(let h=0;h<a.length;h++){let f=a[h].keys;if(!(!f||f.length===0))if(f[0].morphTargets){let d={},p;for(p=0;p<f.length;p++)if(f[p].morphTargets)for(let g=0;g<f[p].morphTargets.length;g++)d[f[p].morphTargets[g]]=-1;for(let g in d){let m=[],y=[];for(let _=0;_!==f[p].morphTargets.length;++_){let x=f[p];m.push(x.time),y.push(x.morphTarget===g?1:0)}i.push(new In(".morphTargetInfluence["+g+"]",m,y))}l=d.length*s}else{let d=".bones["+t[h].name+"]";n(tn,d+".position",f,"pos",i),n(en,d+".quaternion",f,"rot",i),n(tn,d+".scale",f,"scl",i)}}return i.length===0?null:new this(r,l,i,c)}resetDuration(){let e=this.tracks,t=0;for(let n=0,i=e.length;n!==i;++n){let r=this.tracks[n];t=Math.max(t,r.times[r.times.length-1])}return this.duration=t,this}trim(){for(let e=0;e<this.tracks.length;e++)this.tracks[e].trim(0,this.duration);return this}validate(){let e=!0;for(let t=0;t<this.tracks.length;t++)e=e&&this.tracks[t].validate();return e}optimize(){for(let e=0;e<this.tracks.length;e++)this.tracks[e].optimize();return this}clone(){let e=[];for(let t=0;t<this.tracks.length;t++)e.push(this.tracks[t].clone());return new this.constructor(this.name,this.duration,e,this.blendMode)}toJSON(){return this.constructor.toJSON(this)}};function Np(o){switch(o.toLowerCase()){case"scalar":case"double":case"float":case"number":case"integer":return In;case"vector":case"vector2":case"vector3":case"vector4":return tn;case"color":return Rs;case"quaternion":return en;case"bool":case"boolean":return fi;case"string":return di}throw new Error("THREE.KeyframeTrack: Unsupported typeName: "+o)}function Op(o){if(o.type===void 0)throw new Error("THREE.KeyframeTrack: track type undefined, can not parse");let e=Np(o.type);if(o.times===void 0){let t=[],n=[];Wl(o.keys,t,n,"value"),o.times=t,o.values=n}return e.parse!==void 0?e.parse(o):new e(o.name,o.times,o.values,o.interpolation)}var oi={enabled:!1,files:{},add:function(o,e){this.enabled!==!1&&(this.files[o]=e)},get:function(o){if(this.enabled!==!1)return this.files[o]},remove:function(o){delete this.files[o]},clear:function(){this.files={}}},Rr=class{constructor(e,t,n){let i=this,r=!1,s=0,c=0,l,a=[];this.onStart=void 0,this.onLoad=e,this.onProgress=t,this.onError=n,this.itemStart=function(u){c++,r===!1&&i.onStart!==void 0&&i.onStart(u,s,c),r=!0},this.itemEnd=function(u){s++,i.onProgress!==void 0&&i.onProgress(u,s,c),s===c&&(r=!1,i.onLoad!==void 0&&i.onLoad())},this.itemError=function(u){i.onError!==void 0&&i.onError(u)},this.resolveURL=function(u){return l?l(u):u},this.setURLModifier=function(u){return l=u,this},this.addHandler=function(u,h){return a.push(u,h),this},this.removeHandler=function(u){let h=a.indexOf(u);return h!==-1&&a.splice(h,2),this},this.getHandler=function(u){for(let h=0,f=a.length;h<f;h+=2){let d=a[h],p=a[h+1];if(d.global&&(d.lastIndex=0),d.test(u))return p}return null}}},la=new Rr,Je=class{constructor(e){this.manager=e!==void 0?e:la,this.crossOrigin="anonymous",this.withCredentials=!1,this.path="",this.resourcePath="",this.requestHeader={}}load(){}loadAsync(e,t){let n=this;return new Promise(function(i,r){n.load(e,i,t,r)})}parse(){}setCrossOrigin(e){return this.crossOrigin=e,this}setWithCredentials(e){return this.withCredentials=e,this}setPath(e){return this.path=e,this}setResourcePath(e){return this.resourcePath=e,this}setRequestHeader(e){return this.requestHeader=e,this}};Je.DEFAULT_MATERIAL_NAME="__DEFAULT";var qn={},Qo=class extends Error{constructor(e,t){super(e),this.response=t}},Tt=class extends Je{constructor(e){super(e)}load(e,t,n,i){e===void 0&&(e=""),this.path!==void 0&&(e=this.path+e),e=this.manager.resolveURL(e);let r=oi.get(e);if(r!==void 0)return this.manager.itemStart(e),setTimeout(()=>{t&&t(r),this.manager.itemEnd(e)},0),r;if(qn[e]!==void 0){qn[e].push({onLoad:t,onProgress:n,onError:i});return}qn[e]=[],qn[e].push({onLoad:t,onProgress:n,onError:i});let s=new Request(e,{headers:new Headers(this.requestHeader),credentials:this.withCredentials?"include":"same-origin"}),c=this.mimeType,l=this.responseType;fetch(s).then(a=>{if(a.status===200||a.status===0){if(a.status===0&&console.warn("THREE.FileLoader: HTTP Status 0 received."),typeof ReadableStream>"u"||a.body===void 0||a.body.getReader===void 0)return a;let u=qn[e],h=a.body.getReader(),f=a.headers.get("X-File-Size")||a.headers.get("Content-Length"),d=f?parseInt(f):0,p=d!==0,g=0,m=new ReadableStream({start(y){_();function _(){h.read().then(({done:x,value:v})=>{if(x)y.close();else{g+=v.byteLength;let T=new ProgressEvent("progress",{lengthComputable:p,loaded:g,total:d});for(let I=0,S=u.length;I<S;I++){let w=u[I];w.onProgress&&w.onProgress(T)}y.enqueue(v),_()}},x=>{y.error(x)})}}});return new Response(m)}else throw new Qo(`fetch for "${a.url}" responded with ${a.status}: ${a.statusText}`,a)}).then(a=>{switch(l){case"arraybuffer":return a.arrayBuffer();case"blob":return a.blob();case"document":return a.text().then(u=>new DOMParser().parseFromString(u,c));case"json":return a.json();default:if(c===void 0)return a.text();{let h=/charset="?([^;"\s]*)"?/i.exec(c),f=h&&h[1]?h[1].toLowerCase():void 0,d=new TextDecoder(f);return a.arrayBuffer().then(p=>d.decode(p))}}}).then(a=>{oi.add(e,a);let u=qn[e];delete qn[e];for(let h=0,f=u.length;h<f;h++){let d=u[h];d.onLoad&&d.onLoad(a)}}).catch(a=>{let u=qn[e];if(u===void 0)throw this.manager.itemError(e),a;delete qn[e];for(let h=0,f=u.length;h<f;h++){let d=u[h];d.onError&&d.onError(a)}this.manager.itemError(e)}).finally(()=>{this.manager.itemEnd(e)}),this.manager.itemStart(e)}setResponseType(e){return this.responseType=e,this}setMimeType(e){return this.mimeType=e,this}};var ea=class extends Je{constructor(e){super(e)}load(e,t,n,i){this.path!==void 0&&(e=this.path+e),e=this.manager.resolveURL(e);let r=this,s=oi.get(e);if(s!==void 0)return r.manager.itemStart(e),setTimeout(function(){t&&t(s),r.manager.itemEnd(e)},0),s;let c=zo("img");function l(){u(),oi.add(e,this),t&&t(this),r.manager.itemEnd(e)}function a(h){u(),i&&i(h),r.manager.itemError(e),r.manager.itemEnd(e)}function u(){c.removeEventListener("load",l,!1),c.removeEventListener("error",a,!1)}return c.addEventListener("load",l,!1),c.addEventListener("error",a,!1),e.slice(0,5)!=="data:"&&this.crossOrigin!==void 0&&(c.crossOrigin=this.crossOrigin),r.manager.itemStart(e),c.src=e,c}};var Cs=class extends Je{constructor(e){super(e)}load(e,t,n,i){let r=this,s=new Mi,c=new Tt(this.manager);return c.setResponseType("arraybuffer"),c.setRequestHeader(this.requestHeader),c.setPath(this.path),c.setWithCredentials(r.withCredentials),c.load(e,function(l){let a;try{a=r.parse(l)}catch(u){if(i!==void 0)i(u);else{console.error(u);return}}a.image!==void 0?s.image=a.image:a.data!==void 0&&(s.image.width=a.width,s.image.height=a.height,s.image.data=a.data),s.wrapS=a.wrapS!==void 0?a.wrapS:Lt,s.wrapT=a.wrapT!==void 0?a.wrapT:Lt,s.magFilter=a.magFilter!==void 0?a.magFilter:an,s.minFilter=a.minFilter!==void 0?a.minFilter:an,s.anisotropy=a.anisotropy!==void 0?a.anisotropy:1,a.colorSpace!==void 0&&(s.colorSpace=a.colorSpace),a.flipY!==void 0&&(s.flipY=a.flipY),a.format!==void 0&&(s.format=a.format),a.type!==void 0&&(s.type=a.type),a.mipmaps!==void 0&&(s.mipmaps=a.mipmaps,s.minFilter=Un),a.mipmapCount===1&&(s.minFilter=an),a.generateMipmaps!==void 0&&(s.generateMipmaps=a.generateMipmaps),s.needsUpdate=!0,t&&t(s,a)},n,i),s}},Yt=class extends Je{constructor(e){super(e)}load(e,t,n,i){let r=new cn,s=new ea(this.manager);return s.setCrossOrigin(this.crossOrigin),s.setPath(this.path),s.load(e,function(c){r.image=c,r.needsUpdate=!0,t!==void 0&&t(r)},n,i),r}},sr=class extends mt{constructor(e,t=1){super(),this.isLight=!0,this.type="Light",this.color=new _e(e),this.intensity=t}dispose(){}copy(e,t){return super.copy(e,t),this.color.copy(e.color),this.intensity=e.intensity,this}toJSON(e){let t=super.toJSON(e);return t.object.color=this.color.getHex(),t.object.intensity=this.intensity,this.groundColor!==void 0&&(t.object.groundColor=this.groundColor.getHex()),this.distance!==void 0&&(t.object.distance=this.distance),this.angle!==void 0&&(t.object.angle=this.angle),this.decay!==void 0&&(t.object.decay=this.decay),this.penumbra!==void 0&&(t.object.penumbra=this.penumbra),this.shadow!==void 0&&(t.object.shadow=this.shadow.toJSON()),this.target!==void 0&&(t.object.target=this.target.uuid),t}};var Do=new Ae,Ml=new H,wl=new H,Cr=class{constructor(e){this.camera=e,this.intensity=1,this.bias=0,this.normalBias=0,this.radius=1,this.blurSamples=8,this.mapSize=new ze(512,512),this.map=null,this.mapPass=null,this.matrix=new Ae,this.autoUpdate=!0,this.needsUpdate=!1,this._frustum=new Xo,this._frameExtents=new ze(1,1),this._viewportCount=1,this._viewports=[new It(0,0,1,1)]}getViewportCount(){return this._viewportCount}getFrustum(){return this._frustum}updateMatrices(e){let t=this.camera,n=this.matrix;Ml.setFromMatrixPosition(e.matrixWorld),t.position.copy(Ml),wl.setFromMatrixPosition(e.target.matrixWorld),t.lookAt(wl),t.updateMatrixWorld(),Do.multiplyMatrices(t.projectionMatrix,t.matrixWorldInverse),this._frustum.setFromProjectionMatrix(Do),n.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1),n.multiply(Do)}getViewport(e){return this._viewports[e]}getFrameExtents(){return this._frameExtents}dispose(){this.map&&this.map.dispose(),this.mapPass&&this.mapPass.dispose()}copy(e){return this.camera=e.camera.clone(),this.intensity=e.intensity,this.bias=e.bias,this.radius=e.radius,this.mapSize.copy(e.mapSize),this}clone(){return new this.constructor().copy(this)}toJSON(){let e={};return this.intensity!==1&&(e.intensity=this.intensity),this.bias!==0&&(e.bias=this.bias),this.normalBias!==0&&(e.normalBias=this.normalBias),this.radius!==1&&(e.radius=this.radius),(this.mapSize.x!==512||this.mapSize.y!==512)&&(e.mapSize=this.mapSize.toArray()),e.camera=this.camera.toJSON(!1).object,delete e.camera.matrix,e}},ta=class extends Cr{constructor(){super(new Rn(50,1,.5,500)),this.isSpotLightShadow=!0,this.focus=1}updateMatrices(e){let t=this.camera,n=_r*2*e.angle*this.focus,i=this.mapSize.width/this.mapSize.height,r=e.distance||t.far;(n!==t.fov||i!==t.aspect||r!==t.far)&&(t.fov=n,t.aspect=i,t.far=r,t.updateProjectionMatrix()),super.updateMatrices(e)}copy(e){return super.copy(e),this.focus=e.focus,this}},pi=class extends sr{constructor(e,t,n=0,i=Math.PI/3,r=0,s=2){super(e,t),this.isSpotLight=!0,this.type="SpotLight",this.position.copy(mt.DEFAULT_UP),this.updateMatrix(),this.target=new mt,this.distance=n,this.angle=i,this.penumbra=r,this.decay=s,this.map=null,this.shadow=new ta}get power(){return this.intensity*Math.PI}set power(e){this.intensity=e/Math.PI}dispose(){this.shadow.dispose()}copy(e,t){return super.copy(e,t),this.distance=e.distance,this.angle=e.angle,this.penumbra=e.penumbra,this.decay=e.decay,this.target=e.target.clone(),this.shadow=e.shadow.clone(),this}},Rl=new Ae,vr=new H,Fo=new H,na=class extends Cr{constructor(){super(new Rn(90,1,.5,500)),this.isPointLightShadow=!0,this._frameExtents=new ze(4,2),this._viewportCount=6,this._viewports=[new It(2,1,1,1),new It(0,1,1,1),new It(3,1,1,1),new It(1,1,1,1),new It(3,0,1,1),new It(1,0,1,1)],this._cubeDirections=[new H(1,0,0),new H(-1,0,0),new H(0,0,1),new H(0,0,-1),new H(0,1,0),new H(0,-1,0)],this._cubeUps=[new H(0,1,0),new H(0,1,0),new H(0,1,0),new H(0,1,0),new H(0,0,1),new H(0,0,-1)]}updateMatrices(e,t=0){let n=this.camera,i=this.matrix,r=e.distance||n.far;r!==n.far&&(n.far=r,n.updateProjectionMatrix()),vr.setFromMatrixPosition(e.matrixWorld),n.position.copy(vr),Fo.copy(n.position),Fo.add(this._cubeDirections[t]),n.up.copy(this._cubeUps[t]),n.lookAt(Fo),n.updateMatrixWorld(),i.makeTranslation(-vr.x,-vr.y,-vr.z),Rl.multiplyMatrices(n.projectionMatrix,n.matrixWorldInverse),this._frustum.setFromProjectionMatrix(Rl)}},Kn=class extends sr{constructor(e,t,n=0,i=2){super(e,t),this.isPointLight=!0,this.type="PointLight",this.distance=n,this.decay=i,this.shadow=new na}get power(){return this.intensity*4*Math.PI}set power(e){this.intensity=e/(4*Math.PI)}dispose(){this.shadow.dispose()}copy(e,t){return super.copy(e,t),this.distance=e.distance,this.decay=e.decay,this.shadow=e.shadow.clone(),this}},ia=class extends Cr{constructor(){super(new Si(-5,5,5,-5,.5,500)),this.isDirectionalLightShadow=!0}},mi=class extends sr{constructor(e,t){super(e,t),this.isDirectionalLight=!0,this.type="DirectionalLight",this.position.copy(mt.DEFAULT_UP),this.updateMatrix(),this.target=new mt,this.shadow=new ia}dispose(){this.shadow.dispose()}copy(e){return super.copy(e),this.target=e.target.clone(),this.shadow=e.shadow.clone(),this}},or=class extends sr{constructor(e,t){super(e,t),this.isAmbientLight=!0,this.type="AmbientLight"}};var Vt=class{static decodeText(e){if(console.warn("THREE.LoaderUtils: decodeText() has been deprecated with r165 and will be removed with r175. Use TextDecoder instead."),typeof TextDecoder<"u")return new TextDecoder().decode(e);let t="";for(let n=0,i=e.length;n<i;n++)t+=String.fromCharCode(e[n]);try{return decodeURIComponent(escape(t))}catch{return t}}static extractUrlBase(e){let t=e.lastIndexOf("/");return t===-1?"./":e.slice(0,t+1)}static resolveURL(e,t){return typeof e!="string"||e===""?"":(/^https?:\/\//i.test(t)&&/^\//.test(e)&&(t=t.replace(/(^https?:\/\/[^\/]+).*/i,"$1")),/^(https?:)?\/\//i.test(e)||/^data:.*,.*$/i.test(e)||/^blob:.*$/i.test(e)?e:t+e)}};var Is=class extends Je{constructor(e){super(e),this.isImageBitmapLoader=!0,typeof createImageBitmap>"u"&&console.warn("THREE.ImageBitmapLoader: createImageBitmap() not supported."),typeof fetch>"u"&&console.warn("THREE.ImageBitmapLoader: fetch() not supported."),this.options={premultiplyAlpha:"none"}}setOptions(e){return this.options=e,this}load(e,t,n,i){e===void 0&&(e=""),this.path!==void 0&&(e=this.path+e),e=this.manager.resolveURL(e);let r=this,s=oi.get(e);if(s!==void 0){if(r.manager.itemStart(e),s.then){s.then(a=>{t&&t(a),r.manager.itemEnd(e)}).catch(a=>{i&&i(a)});return}return setTimeout(function(){t&&t(s),r.manager.itemEnd(e)},0),s}let c={};c.credentials=this.crossOrigin==="anonymous"?"same-origin":"include",c.headers=this.requestHeader;let l=fetch(e,c).then(function(a){return a.blob()}).then(function(a){return createImageBitmap(a,Object.assign(r.options,{colorSpaceConversion:"none"}))}).then(function(a){return oi.add(e,a),t&&t(a),r.manager.itemEnd(e),a}).catch(function(a){i&&i(a),oi.remove(e),r.manager.itemError(e),r.manager.itemEnd(e)});oi.add(e,l),r.manager.itemStart(e)}};var ua="\\[\\]\\.:\\/",Dp=new RegExp("["+ua+"]","g"),ha="[^"+ua+"]",Fp="[^"+ua.replace("\\.","")+"]",kp=/((?:WC+[\/:])*)/.source.replace("WC",ha),Up=/(WCOD+)?/.source.replace("WCOD",Fp),Bp=/(?:\.(WC+)(?:\[(.+)\])?)?/.source.replace("WC",ha),zp=/\.(WC+)(?:\[(.+)\])?/.source.replace("WC",ha),Vp=new RegExp("^"+kp+Up+Bp+zp+"$"),Gp=["material","materials","bones","map"],ra=class{constructor(e,t,n){let i=n||ht.parseTrackName(t);this._targetGroup=e,this._bindings=e.subscribe_(t,i)}getValue(e,t){this.bind();let n=this._targetGroup.nCachedObjects_,i=this._bindings[n];i!==void 0&&i.getValue(e,t)}setValue(e,t){let n=this._bindings;for(let i=this._targetGroup.nCachedObjects_,r=n.length;i!==r;++i)n[i].setValue(e,t)}bind(){let e=this._bindings;for(let t=this._targetGroup.nCachedObjects_,n=e.length;t!==n;++t)e[t].bind()}unbind(){let e=this._bindings;for(let t=this._targetGroup.nCachedObjects_,n=e.length;t!==n;++t)e[t].unbind()}},ht=class o{constructor(e,t,n){this.path=t,this.parsedPath=n||o.parseTrackName(t),this.node=o.findNode(e,this.parsedPath.nodeName),this.rootNode=e,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}static create(e,t,n){return e&&e.isAnimationObjectGroup?new o.Composite(e,t,n):new o(e,t,n)}static sanitizeNodeName(e){return e.replace(/\s/g,"_").replace(Dp,"")}static parseTrackName(e){let t=Vp.exec(e);if(t===null)throw new Error("PropertyBinding: Cannot parse trackName: "+e);let n={nodeName:t[2],objectName:t[3],objectIndex:t[4],propertyName:t[5],propertyIndex:t[6]},i=n.nodeName&&n.nodeName.lastIndexOf(".");if(i!==void 0&&i!==-1){let r=n.nodeName.substring(i+1);Gp.indexOf(r)!==-1&&(n.nodeName=n.nodeName.substring(0,i),n.objectName=r)}if(n.propertyName===null||n.propertyName.length===0)throw new Error("PropertyBinding: can not parse propertyName from trackName: "+e);return n}static findNode(e,t){if(t===void 0||t===""||t==="."||t===-1||t===e.name||t===e.uuid)return e;if(e.skeleton){let n=e.skeleton.getBoneByName(t);if(n!==void 0)return n}if(e.children){let n=function(r){for(let s=0;s<r.length;s++){let c=r[s];if(c.name===t||c.uuid===t)return c;let l=n(c.children);if(l)return l}return null},i=n(e.children);if(i)return i}return null}_getValue_unavailable(){}_setValue_unavailable(){}_getValue_direct(e,t){e[t]=this.targetObject[this.propertyName]}_getValue_array(e,t){let n=this.resolvedProperty;for(let i=0,r=n.length;i!==r;++i)e[t++]=n[i]}_getValue_arrayElement(e,t){e[t]=this.resolvedProperty[this.propertyIndex]}_getValue_toArray(e,t){this.resolvedProperty.toArray(e,t)}_setValue_direct(e,t){this.targetObject[this.propertyName]=e[t]}_setValue_direct_setNeedsUpdate(e,t){this.targetObject[this.propertyName]=e[t],this.targetObject.needsUpdate=!0}_setValue_direct_setMatrixWorldNeedsUpdate(e,t){this.targetObject[this.propertyName]=e[t],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_array(e,t){let n=this.resolvedProperty;for(let i=0,r=n.length;i!==r;++i)n[i]=e[t++]}_setValue_array_setNeedsUpdate(e,t){let n=this.resolvedProperty;for(let i=0,r=n.length;i!==r;++i)n[i]=e[t++];this.targetObject.needsUpdate=!0}_setValue_array_setMatrixWorldNeedsUpdate(e,t){let n=this.resolvedProperty;for(let i=0,r=n.length;i!==r;++i)n[i]=e[t++];this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_arrayElement(e,t){this.resolvedProperty[this.propertyIndex]=e[t]}_setValue_arrayElement_setNeedsUpdate(e,t){this.resolvedProperty[this.propertyIndex]=e[t],this.targetObject.needsUpdate=!0}_setValue_arrayElement_setMatrixWorldNeedsUpdate(e,t){this.resolvedProperty[this.propertyIndex]=e[t],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_fromArray(e,t){this.resolvedProperty.fromArray(e,t)}_setValue_fromArray_setNeedsUpdate(e,t){this.resolvedProperty.fromArray(e,t),this.targetObject.needsUpdate=!0}_setValue_fromArray_setMatrixWorldNeedsUpdate(e,t){this.resolvedProperty.fromArray(e,t),this.targetObject.matrixWorldNeedsUpdate=!0}_getValue_unbound(e,t){this.bind(),this.getValue(e,t)}_setValue_unbound(e,t){this.bind(),this.setValue(e,t)}bind(){let e=this.node,t=this.parsedPath,n=t.objectName,i=t.propertyName,r=t.propertyIndex;if(e||(e=o.findNode(this.rootNode,t.nodeName),this.node=e),this.getValue=this._getValue_unavailable,this.setValue=this._setValue_unavailable,!e){console.warn("THREE.PropertyBinding: No target node found for track: "+this.path+".");return}if(n){let a=t.objectIndex;switch(n){case"materials":if(!e.material){console.error("THREE.PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!e.material.materials){console.error("THREE.PropertyBinding: Can not bind to material.materials as node.material does not have a materials array.",this);return}e=e.material.materials;break;case"bones":if(!e.skeleton){console.error("THREE.PropertyBinding: Can not bind to bones as node does not have a skeleton.",this);return}e=e.skeleton.bones;for(let u=0;u<e.length;u++)if(e[u].name===a){a=u;break}break;case"map":if("map"in e){e=e.map;break}if(!e.material){console.error("THREE.PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!e.material.map){console.error("THREE.PropertyBinding: Can not bind to material.map as node.material does not have a map.",this);return}e=e.material.map;break;default:if(e[n]===void 0){console.error("THREE.PropertyBinding: Can not bind to objectName of node undefined.",this);return}e=e[n]}if(a!==void 0){if(e[a]===void 0){console.error("THREE.PropertyBinding: Trying to bind to objectIndex of objectName, but is undefined.",this,e);return}e=e[a]}}let s=e[i];if(s===void 0){let a=t.nodeName;console.error("THREE.PropertyBinding: Trying to update property for track: "+a+"."+i+" but it wasn't found.",e);return}let c=this.Versioning.None;this.targetObject=e,e.needsUpdate!==void 0?c=this.Versioning.NeedsUpdate:e.matrixWorldNeedsUpdate!==void 0&&(c=this.Versioning.MatrixWorldNeedsUpdate);let l=this.BindingType.Direct;if(r!==void 0){if(i==="morphTargetInfluences"){if(!e.geometry){console.error("THREE.PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.",this);return}if(!e.geometry.morphAttributes){console.error("THREE.PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.morphAttributes.",this);return}e.morphTargetDictionary[r]!==void 0&&(r=e.morphTargetDictionary[r])}l=this.BindingType.ArrayElement,this.resolvedProperty=s,this.propertyIndex=r}else s.fromArray!==void 0&&s.toArray!==void 0?(l=this.BindingType.HasFromToArray,this.resolvedProperty=s):Array.isArray(s)?(l=this.BindingType.EntireArray,this.resolvedProperty=s):this.propertyName=i;this.getValue=this.GetterByBindingType[l],this.setValue=this.SetterByBindingTypeAndVersioning[l][c]}unbind(){this.node=null,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}};ht.Composite=ra;ht.prototype.BindingType={Direct:0,EntireArray:1,ArrayElement:2,HasFromToArray:3};ht.prototype.Versioning={None:0,NeedsUpdate:1,MatrixWorldNeedsUpdate:2};ht.prototype.GetterByBindingType=[ht.prototype._getValue_direct,ht.prototype._getValue_array,ht.prototype._getValue_arrayElement,ht.prototype._getValue_toArray];ht.prototype.SetterByBindingTypeAndVersioning=[[ht.prototype._setValue_direct,ht.prototype._setValue_direct_setNeedsUpdate,ht.prototype._setValue_direct_setMatrixWorldNeedsUpdate],[ht.prototype._setValue_array,ht.prototype._setValue_array_setNeedsUpdate,ht.prototype._setValue_array_setMatrixWorldNeedsUpdate],[ht.prototype._setValue_arrayElement,ht.prototype._setValue_arrayElement_setNeedsUpdate,ht.prototype._setValue_arrayElement_setMatrixWorldNeedsUpdate],[ht.prototype._setValue_fromArray,ht.prototype._setValue_fromArray_setNeedsUpdate,ht.prototype._setValue_fromArray_setMatrixWorldNeedsUpdate]];var Kg=new Float32Array(1);typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("register",{detail:{revision:Cl}}));typeof window<"u"&&(window.__THREE__?console.warn("WARNING: Multiple instances of Three.js being imported."):window.__THREE__=Cl);function fa(o,e){if(e===kl)return console.warn("THREE.BufferGeometryUtils.toTrianglesDrawMode(): Geometry already defined as triangles."),o;if(e===Ir||e===Ls){let t=o.getIndex();if(t===null){let s=[],c=o.getAttribute("position");if(c!==void 0){for(let l=0;l<c.count;l++)s.push(l);o.setIndex(s),t=o.getIndex()}else return console.error("THREE.BufferGeometryUtils.toTrianglesDrawMode(): Undefined position attribute. Processing not possible."),o}let n=t.count-2,i=[];if(e===Ir)for(let s=1;s<=n;s++)i.push(t.getX(0)),i.push(t.getX(s)),i.push(t.getX(s+1));else for(let s=0;s<n;s++)s%2===0?(i.push(t.getX(s)),i.push(t.getX(s+1)),i.push(t.getX(s+2))):(i.push(t.getX(s+2)),i.push(t.getX(s+1)),i.push(t.getX(s)));i.length/3!==n&&console.error("THREE.BufferGeometryUtils.toTrianglesDrawMode(): Unable to generate correct amount of triangles.");let r=o.clone();return r.setIndex(i),r.clearGroups(),r}else return console.error("THREE.BufferGeometryUtils.toTrianglesDrawMode(): Unknown draw mode:",e),o}var Os=class extends Je{constructor(e){super(e),this.dracoLoader=null,this.ktx2Loader=null,this.meshoptDecoder=null,this.pluginCallbacks=[],this.register(function(t){return new xa(t)}),this.register(function(t){return new _a(t)}),this.register(function(t){return new Ca(t)}),this.register(function(t){return new Ia(t)}),this.register(function(t){return new Pa(t)}),this.register(function(t){return new Aa(t)}),this.register(function(t){return new Ta(t)}),this.register(function(t){return new Ea(t)}),this.register(function(t){return new Sa(t)}),this.register(function(t){return new va(t)}),this.register(function(t){return new Ma(t)}),this.register(function(t){return new ba(t)}),this.register(function(t){return new Ra(t)}),this.register(function(t){return new wa(t)}),this.register(function(t){return new ga(t)}),this.register(function(t){return new La(t)}),this.register(function(t){return new Na(t)})}load(e,t,n,i){let r=this,s;if(this.resourcePath!=="")s=this.resourcePath;else if(this.path!==""){let a=Vt.extractUrlBase(e);s=Vt.resolveURL(a,this.path)}else s=Vt.extractUrlBase(e);this.manager.itemStart(e);let c=function(a){i?i(a):console.error(a),r.manager.itemError(e),r.manager.itemEnd(e)},l=new Tt(this.manager);l.setPath(this.path),l.setResponseType("arraybuffer"),l.setRequestHeader(this.requestHeader),l.setWithCredentials(this.withCredentials),l.load(e,function(a){try{r.parse(a,s,function(u){t(u),r.manager.itemEnd(e)},c)}catch(u){c(u)}},n,c)}setDRACOLoader(e){return this.dracoLoader=e,this}setKTX2Loader(e){return this.ktx2Loader=e,this}setMeshoptDecoder(e){return this.meshoptDecoder=e,this}register(e){return this.pluginCallbacks.indexOf(e)===-1&&this.pluginCallbacks.push(e),this}unregister(e){return this.pluginCallbacks.indexOf(e)!==-1&&this.pluginCallbacks.splice(this.pluginCallbacks.indexOf(e),1),this}parse(e,t,n,i){let r,s={},c={},l=new TextDecoder;if(typeof e=="string")r=JSON.parse(e);else if(e instanceof ArrayBuffer)if(l.decode(new Uint8Array(e,0,4))===Kl){try{s[$e.KHR_BINARY_GLTF]=new Oa(e)}catch(h){i&&i(h);return}r=JSON.parse(s[$e.KHR_BINARY_GLTF].content)}else r=JSON.parse(l.decode(e));else r=e;if(r.asset===void 0||r.asset.version[0]<2){i&&i(new Error("THREE.GLTFLoader: Unsupported asset. glTF versions >=2.0 are supported."));return}let a=new Va(r,{path:t||this.resourcePath||"",crossOrigin:this.crossOrigin,requestHeader:this.requestHeader,manager:this.manager,ktx2Loader:this.ktx2Loader,meshoptDecoder:this.meshoptDecoder});a.fileLoader.setRequestHeader(this.requestHeader);for(let u=0;u<this.pluginCallbacks.length;u++){let h=this.pluginCallbacks[u](a);h.name||console.error("THREE.GLTFLoader: Invalid plugin found: missing name"),c[h.name]=h,s[h.name]=!0}if(r.extensionsUsed)for(let u=0;u<r.extensionsUsed.length;++u){let h=r.extensionsUsed[u],f=r.extensionsRequired||[];switch(h){case $e.KHR_MATERIALS_UNLIT:s[h]=new ya;break;case $e.KHR_DRACO_MESH_COMPRESSION:s[h]=new Da(r,this.dracoLoader);break;case $e.KHR_TEXTURE_TRANSFORM:s[h]=new Fa;break;case $e.KHR_MESH_QUANTIZATION:s[h]=new ka;break;default:f.indexOf(h)>=0&&c[h]===void 0&&console.warn('THREE.GLTFLoader: Unknown extension "'+h+'".')}}a.setExtensions(s),a.setPlugins(c),a.parse(n,i)}parseAsync(e,t){let n=this;return new Promise(function(i,r){n.parse(e,t,i,r)})}};function Hp(){let o={};return{get:function(e){return o[e]},add:function(e,t){o[e]=t},remove:function(e){delete o[e]},removeAll:function(){o={}}}}var $e={KHR_BINARY_GLTF:"KHR_binary_glTF",KHR_DRACO_MESH_COMPRESSION:"KHR_draco_mesh_compression",KHR_LIGHTS_PUNCTUAL:"KHR_lights_punctual",KHR_MATERIALS_CLEARCOAT:"KHR_materials_clearcoat",KHR_MATERIALS_DISPERSION:"KHR_materials_dispersion",KHR_MATERIALS_IOR:"KHR_materials_ior",KHR_MATERIALS_SHEEN:"KHR_materials_sheen",KHR_MATERIALS_SPECULAR:"KHR_materials_specular",KHR_MATERIALS_TRANSMISSION:"KHR_materials_transmission",KHR_MATERIALS_IRIDESCENCE:"KHR_materials_iridescence",KHR_MATERIALS_ANISOTROPY:"KHR_materials_anisotropy",KHR_MATERIALS_UNLIT:"KHR_materials_unlit",KHR_MATERIALS_VOLUME:"KHR_materials_volume",KHR_TEXTURE_BASISU:"KHR_texture_basisu",KHR_TEXTURE_TRANSFORM:"KHR_texture_transform",KHR_MESH_QUANTIZATION:"KHR_mesh_quantization",KHR_MATERIALS_EMISSIVE_STRENGTH:"KHR_materials_emissive_strength",EXT_MATERIALS_BUMP:"EXT_materials_bump",EXT_TEXTURE_WEBP:"EXT_texture_webp",EXT_TEXTURE_AVIF:"EXT_texture_avif",EXT_MESHOPT_COMPRESSION:"EXT_meshopt_compression",EXT_MESH_GPU_INSTANCING:"EXT_mesh_gpu_instancing"},ga=class{constructor(e){this.parser=e,this.name=$e.KHR_LIGHTS_PUNCTUAL,this.cache={refs:{},uses:{}}}_markDefs(){let e=this.parser,t=this.parser.json.nodes||[];for(let n=0,i=t.length;n<i;n++){let r=t[n];r.extensions&&r.extensions[this.name]&&r.extensions[this.name].light!==void 0&&e._addNodeRef(this.cache,r.extensions[this.name].light)}}_loadLight(e){let t=this.parser,n="light:"+e,i=t.cache.get(n);if(i)return i;let r=t.json,l=((r.extensions&&r.extensions[this.name]||{}).lights||[])[e],a,u=new _e(16777215);l.color!==void 0&&u.setRGB(l.color[0],l.color[1],l.color[2],vn);let h=l.range!==void 0?l.range:0;switch(l.type){case"directional":a=new mi(u),a.target.position.set(0,0,-1),a.add(a.target);break;case"point":a=new Kn(u),a.distance=h;break;case"spot":a=new pi(u),a.distance=h,l.spot=l.spot||{},l.spot.innerConeAngle=l.spot.innerConeAngle!==void 0?l.spot.innerConeAngle:0,l.spot.outerConeAngle=l.spot.outerConeAngle!==void 0?l.spot.outerConeAngle:Math.PI/4,a.angle=l.spot.outerConeAngle,a.penumbra=1-l.spot.innerConeAngle/l.spot.outerConeAngle,a.target.position.set(0,0,-1),a.add(a.target);break;default:throw new Error("THREE.GLTFLoader: Unexpected light type: "+l.type)}return a.position.set(0,0,0),a.decay=2,Zn(a,l),l.intensity!==void 0&&(a.intensity=l.intensity),a.name=t.createUniqueName(l.name||"light_"+e),i=Promise.resolve(a),t.cache.add(n,i),i}getDependency(e,t){if(e==="light")return this._loadLight(t)}createNodeAttachment(e){let t=this,n=this.parser,r=n.json.nodes[e],c=(r.extensions&&r.extensions[this.name]||{}).light;return c===void 0?null:this._loadLight(c).then(function(l){return n._getNodeRef(t.cache,c,l)})}},ya=class{constructor(){this.name=$e.KHR_MATERIALS_UNLIT}getMaterialType(){return Gt}extendParams(e,t,n){let i=[];e.color=new _e(1,1,1),e.opacity=1;let r=t.pbrMetallicRoughness;if(r){if(Array.isArray(r.baseColorFactor)){let s=r.baseColorFactor;e.color.setRGB(s[0],s[1],s[2],vn),e.opacity=s[3]}r.baseColorTexture!==void 0&&i.push(n.assignTexture(e,"map",r.baseColorTexture,Me))}return Promise.all(i)}},va=class{constructor(e){this.parser=e,this.name=$e.KHR_MATERIALS_EMISSIVE_STRENGTH}extendMaterialParams(e,t){let i=this.parser.json.materials[e];if(!i.extensions||!i.extensions[this.name])return Promise.resolve();let r=i.extensions[this.name].emissiveStrength;return r!==void 0&&(t.emissiveIntensity=r),Promise.resolve()}},xa=class{constructor(e){this.parser=e,this.name=$e.KHR_MATERIALS_CLEARCOAT}getMaterialType(e){let n=this.parser.json.materials[e];return!n.extensions||!n.extensions[this.name]?null:un}extendMaterialParams(e,t){let n=this.parser,i=n.json.materials[e];if(!i.extensions||!i.extensions[this.name])return Promise.resolve();let r=[],s=i.extensions[this.name];if(s.clearcoatFactor!==void 0&&(t.clearcoat=s.clearcoatFactor),s.clearcoatTexture!==void 0&&r.push(n.assignTexture(t,"clearcoatMap",s.clearcoatTexture)),s.clearcoatRoughnessFactor!==void 0&&(t.clearcoatRoughness=s.clearcoatRoughnessFactor),s.clearcoatRoughnessTexture!==void 0&&r.push(n.assignTexture(t,"clearcoatRoughnessMap",s.clearcoatRoughnessTexture)),s.clearcoatNormalTexture!==void 0&&(r.push(n.assignTexture(t,"clearcoatNormalMap",s.clearcoatNormalTexture)),s.clearcoatNormalTexture.scale!==void 0)){let c=s.clearcoatNormalTexture.scale;t.clearcoatNormalScale=new ze(c,c)}return Promise.all(r)}},_a=class{constructor(e){this.parser=e,this.name=$e.KHR_MATERIALS_DISPERSION}getMaterialType(e){let n=this.parser.json.materials[e];return!n.extensions||!n.extensions[this.name]?null:un}extendMaterialParams(e,t){let i=this.parser.json.materials[e];if(!i.extensions||!i.extensions[this.name])return Promise.resolve();let r=i.extensions[this.name];return t.dispersion=r.dispersion!==void 0?r.dispersion:0,Promise.resolve()}},ba=class{constructor(e){this.parser=e,this.name=$e.KHR_MATERIALS_IRIDESCENCE}getMaterialType(e){let n=this.parser.json.materials[e];return!n.extensions||!n.extensions[this.name]?null:un}extendMaterialParams(e,t){let n=this.parser,i=n.json.materials[e];if(!i.extensions||!i.extensions[this.name])return Promise.resolve();let r=[],s=i.extensions[this.name];return s.iridescenceFactor!==void 0&&(t.iridescence=s.iridescenceFactor),s.iridescenceTexture!==void 0&&r.push(n.assignTexture(t,"iridescenceMap",s.iridescenceTexture)),s.iridescenceIor!==void 0&&(t.iridescenceIOR=s.iridescenceIor),t.iridescenceThicknessRange===void 0&&(t.iridescenceThicknessRange=[100,400]),s.iridescenceThicknessMinimum!==void 0&&(t.iridescenceThicknessRange[0]=s.iridescenceThicknessMinimum),s.iridescenceThicknessMaximum!==void 0&&(t.iridescenceThicknessRange[1]=s.iridescenceThicknessMaximum),s.iridescenceThicknessTexture!==void 0&&r.push(n.assignTexture(t,"iridescenceThicknessMap",s.iridescenceThicknessTexture)),Promise.all(r)}},Aa=class{constructor(e){this.parser=e,this.name=$e.KHR_MATERIALS_SHEEN}getMaterialType(e){let n=this.parser.json.materials[e];return!n.extensions||!n.extensions[this.name]?null:un}extendMaterialParams(e,t){let n=this.parser,i=n.json.materials[e];if(!i.extensions||!i.extensions[this.name])return Promise.resolve();let r=[];t.sheenColor=new _e(0,0,0),t.sheenRoughness=0,t.sheen=1;let s=i.extensions[this.name];if(s.sheenColorFactor!==void 0){let c=s.sheenColorFactor;t.sheenColor.setRGB(c[0],c[1],c[2],vn)}return s.sheenRoughnessFactor!==void 0&&(t.sheenRoughness=s.sheenRoughnessFactor),s.sheenColorTexture!==void 0&&r.push(n.assignTexture(t,"sheenColorMap",s.sheenColorTexture,Me)),s.sheenRoughnessTexture!==void 0&&r.push(n.assignTexture(t,"sheenRoughnessMap",s.sheenRoughnessTexture)),Promise.all(r)}},Ta=class{constructor(e){this.parser=e,this.name=$e.KHR_MATERIALS_TRANSMISSION}getMaterialType(e){let n=this.parser.json.materials[e];return!n.extensions||!n.extensions[this.name]?null:un}extendMaterialParams(e,t){let n=this.parser,i=n.json.materials[e];if(!i.extensions||!i.extensions[this.name])return Promise.resolve();let r=[],s=i.extensions[this.name];return s.transmissionFactor!==void 0&&(t.transmission=s.transmissionFactor),s.transmissionTexture!==void 0&&r.push(n.assignTexture(t,"transmissionMap",s.transmissionTexture)),Promise.all(r)}},Ea=class{constructor(e){this.parser=e,this.name=$e.KHR_MATERIALS_VOLUME}getMaterialType(e){let n=this.parser.json.materials[e];return!n.extensions||!n.extensions[this.name]?null:un}extendMaterialParams(e,t){let n=this.parser,i=n.json.materials[e];if(!i.extensions||!i.extensions[this.name])return Promise.resolve();let r=[],s=i.extensions[this.name];t.thickness=s.thicknessFactor!==void 0?s.thicknessFactor:0,s.thicknessTexture!==void 0&&r.push(n.assignTexture(t,"thicknessMap",s.thicknessTexture)),t.attenuationDistance=s.attenuationDistance||1/0;let c=s.attenuationColor||[1,1,1];return t.attenuationColor=new _e().setRGB(c[0],c[1],c[2],vn),Promise.all(r)}},Sa=class{constructor(e){this.parser=e,this.name=$e.KHR_MATERIALS_IOR}getMaterialType(e){let n=this.parser.json.materials[e];return!n.extensions||!n.extensions[this.name]?null:un}extendMaterialParams(e,t){let i=this.parser.json.materials[e];if(!i.extensions||!i.extensions[this.name])return Promise.resolve();let r=i.extensions[this.name];return t.ior=r.ior!==void 0?r.ior:1.5,Promise.resolve()}},Ma=class{constructor(e){this.parser=e,this.name=$e.KHR_MATERIALS_SPECULAR}getMaterialType(e){let n=this.parser.json.materials[e];return!n.extensions||!n.extensions[this.name]?null:un}extendMaterialParams(e,t){let n=this.parser,i=n.json.materials[e];if(!i.extensions||!i.extensions[this.name])return Promise.resolve();let r=[],s=i.extensions[this.name];t.specularIntensity=s.specularFactor!==void 0?s.specularFactor:1,s.specularTexture!==void 0&&r.push(n.assignTexture(t,"specularIntensityMap",s.specularTexture));let c=s.specularColorFactor||[1,1,1];return t.specularColor=new _e().setRGB(c[0],c[1],c[2],vn),s.specularColorTexture!==void 0&&r.push(n.assignTexture(t,"specularColorMap",s.specularColorTexture,Me)),Promise.all(r)}},wa=class{constructor(e){this.parser=e,this.name=$e.EXT_MATERIALS_BUMP}getMaterialType(e){let n=this.parser.json.materials[e];return!n.extensions||!n.extensions[this.name]?null:un}extendMaterialParams(e,t){let n=this.parser,i=n.json.materials[e];if(!i.extensions||!i.extensions[this.name])return Promise.resolve();let r=[],s=i.extensions[this.name];return t.bumpScale=s.bumpFactor!==void 0?s.bumpFactor:1,s.bumpTexture!==void 0&&r.push(n.assignTexture(t,"bumpMap",s.bumpTexture)),Promise.all(r)}},Ra=class{constructor(e){this.parser=e,this.name=$e.KHR_MATERIALS_ANISOTROPY}getMaterialType(e){let n=this.parser.json.materials[e];return!n.extensions||!n.extensions[this.name]?null:un}extendMaterialParams(e,t){let n=this.parser,i=n.json.materials[e];if(!i.extensions||!i.extensions[this.name])return Promise.resolve();let r=[],s=i.extensions[this.name];return s.anisotropyStrength!==void 0&&(t.anisotropy=s.anisotropyStrength),s.anisotropyRotation!==void 0&&(t.anisotropyRotation=s.anisotropyRotation),s.anisotropyTexture!==void 0&&r.push(n.assignTexture(t,"anisotropyMap",s.anisotropyTexture)),Promise.all(r)}},Ca=class{constructor(e){this.parser=e,this.name=$e.KHR_TEXTURE_BASISU}loadTexture(e){let t=this.parser,n=t.json,i=n.textures[e];if(!i.extensions||!i.extensions[this.name])return null;let r=i.extensions[this.name],s=t.options.ktx2Loader;if(!s){if(n.extensionsRequired&&n.extensionsRequired.indexOf(this.name)>=0)throw new Error("THREE.GLTFLoader: setKTX2Loader must be called before loading KTX2 textures");return null}return t.loadTextureImage(e,r.source,s)}},Ia=class{constructor(e){this.parser=e,this.name=$e.EXT_TEXTURE_WEBP,this.isSupported=null}loadTexture(e){let t=this.name,n=this.parser,i=n.json,r=i.textures[e];if(!r.extensions||!r.extensions[t])return null;let s=r.extensions[t],c=i.images[s.source],l=n.textureLoader;if(c.uri){let a=n.options.manager.getHandler(c.uri);a!==null&&(l=a)}return this.detectSupport().then(function(a){if(a)return n.loadTextureImage(e,s.source,l);if(i.extensionsRequired&&i.extensionsRequired.indexOf(t)>=0)throw new Error("THREE.GLTFLoader: WebP required by asset but unsupported.");return n.loadTexture(e)})}detectSupport(){return this.isSupported||(this.isSupported=new Promise(function(e){let t=new Image;t.src="data:image/webp;base64,UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA",t.onload=t.onerror=function(){e(t.height===1)}})),this.isSupported}},Pa=class{constructor(e){this.parser=e,this.name=$e.EXT_TEXTURE_AVIF,this.isSupported=null}loadTexture(e){let t=this.name,n=this.parser,i=n.json,r=i.textures[e];if(!r.extensions||!r.extensions[t])return null;let s=r.extensions[t],c=i.images[s.source],l=n.textureLoader;if(c.uri){let a=n.options.manager.getHandler(c.uri);a!==null&&(l=a)}return this.detectSupport().then(function(a){if(a)return n.loadTextureImage(e,s.source,l);if(i.extensionsRequired&&i.extensionsRequired.indexOf(t)>=0)throw new Error("THREE.GLTFLoader: AVIF required by asset but unsupported.");return n.loadTexture(e)})}detectSupport(){return this.isSupported||(this.isSupported=new Promise(function(e){let t=new Image;t.src="data:image/avif;base64,AAAAIGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZk1BMUIAAADybWV0YQAAAAAAAAAoaGRscgAAAAAAAAAAcGljdAAAAAAAAAAAAAAAAGxpYmF2aWYAAAAADnBpdG0AAAAAAAEAAAAeaWxvYwAAAABEAAABAAEAAAABAAABGgAAABcAAAAoaWluZgAAAAAAAQAAABppbmZlAgAAAAABAABhdjAxQ29sb3IAAAAAamlwcnAAAABLaXBjbwAAABRpc3BlAAAAAAAAAAEAAAABAAAAEHBpeGkAAAAAAwgICAAAAAxhdjFDgQAMAAAAABNjb2xybmNseAACAAIABoAAAAAXaXBtYQAAAAAAAAABAAEEAQKDBAAAAB9tZGF0EgAKCBgABogQEDQgMgkQAAAAB8dSLfI=",t.onload=t.onerror=function(){e(t.height===1)}})),this.isSupported}},La=class{constructor(e){this.name=$e.EXT_MESHOPT_COMPRESSION,this.parser=e}loadBufferView(e){let t=this.parser.json,n=t.bufferViews[e];if(n.extensions&&n.extensions[this.name]){let i=n.extensions[this.name],r=this.parser.getDependency("buffer",i.buffer),s=this.parser.options.meshoptDecoder;if(!s||!s.supported){if(t.extensionsRequired&&t.extensionsRequired.indexOf(this.name)>=0)throw new Error("THREE.GLTFLoader: setMeshoptDecoder must be called before loading compressed files");return null}return r.then(function(c){let l=i.byteOffset||0,a=i.byteLength||0,u=i.count,h=i.byteStride,f=new Uint8Array(c,l,a);return s.decodeGltfBufferAsync?s.decodeGltfBufferAsync(u,h,f,i.mode,i.filter).then(function(d){return d.buffer}):s.ready.then(function(){let d=new ArrayBuffer(u*h);return s.decodeGltfBuffer(new Uint8Array(d),u,h,f,i.mode,i.filter),d})})}else return null}},Na=class{constructor(e){this.name=$e.EXT_MESH_GPU_INSTANCING,this.parser=e}createNodeMesh(e){let t=this.parser.json,n=t.nodes[e];if(!n.extensions||!n.extensions[this.name]||n.mesh===void 0)return null;let i=t.meshes[n.mesh];for(let a of i.primitives)if(a.mode!==xn.TRIANGLES&&a.mode!==xn.TRIANGLE_STRIP&&a.mode!==xn.TRIANGLE_FAN&&a.mode!==void 0)return null;let s=n.extensions[this.name].attributes,c=[],l={};for(let a in s)c.push(this.parser.getDependency("accessor",s[a]).then(u=>(l[a]=u,l[a])));return c.length<1?null:(c.push(this.parser.createNodeMesh(e)),Promise.all(c).then(a=>{let u=a.pop(),h=u.isGroup?u.children:[u],f=a[0].count,d=[];for(let p of h){let g=new Ae,m=new H,y=new Mt,_=new H(1,1,1),x=new _s(p.geometry,p.material,f);for(let v=0;v<f;v++)l.TRANSLATION&&m.fromBufferAttribute(l.TRANSLATION,v),l.ROTATION&&y.fromBufferAttribute(l.ROTATION,v),l.SCALE&&_.fromBufferAttribute(l.SCALE,v),x.setMatrixAt(v,g.compose(m,y,_));for(let v in l)if(v==="_COLOR_0"){let T=l[v];x.instanceColor=new wi(T.array,T.itemSize,T.normalized)}else v!=="TRANSLATION"&&v!=="ROTATION"&&v!=="SCALE"&&p.geometry.setAttribute(v,l[v]);mt.prototype.copy.call(x,p),this.parser.assignFinalMaterial(x),d.push(x)}return u.isGroup?(u.clear(),u.add(...d),u):d[0]}))}},Kl="glTF",Pr=12,Xl={JSON:1313821514,BIN:5130562},Oa=class{constructor(e){this.name=$e.KHR_BINARY_GLTF,this.content=null,this.body=null;let t=new DataView(e,0,Pr),n=new TextDecoder;if(this.header={magic:n.decode(new Uint8Array(e.slice(0,4))),version:t.getUint32(4,!0),length:t.getUint32(8,!0)},this.header.magic!==Kl)throw new Error("THREE.GLTFLoader: Unsupported glTF-Binary header.");if(this.header.version<2)throw new Error("THREE.GLTFLoader: Legacy binary file detected.");let i=this.header.length-Pr,r=new DataView(e,Pr),s=0;for(;s<i;){let c=r.getUint32(s,!0);s+=4;let l=r.getUint32(s,!0);if(s+=4,l===Xl.JSON){let a=new Uint8Array(e,Pr+s,c);this.content=n.decode(a)}else if(l===Xl.BIN){let a=Pr+s;this.body=e.slice(a,a+c)}s+=c}if(this.content===null)throw new Error("THREE.GLTFLoader: JSON content not found.")}},Da=class{constructor(e,t){if(!t)throw new Error("THREE.GLTFLoader: No DRACOLoader instance provided.");this.name=$e.KHR_DRACO_MESH_COMPRESSION,this.json=e,this.dracoLoader=t,this.dracoLoader.preload()}decodePrimitive(e,t){let n=this.json,i=this.dracoLoader,r=e.extensions[this.name].bufferView,s=e.extensions[this.name].attributes,c={},l={},a={};for(let u in s){let h=Ba[u]||u.toLowerCase();c[h]=s[u]}for(let u in e.attributes){let h=Ba[u]||u.toLowerCase();if(s[u]!==void 0){let f=n.accessors[e.attributes[u]],d=ar[f.componentType];a[h]=d.name,l[h]=f.normalized===!0}}return t.getDependency("bufferView",r).then(function(u){return new Promise(function(h,f){i.decodeDracoFile(u,function(d){for(let p in d.attributes){let g=d.attributes[p],m=l[p];m!==void 0&&(g.normalized=m)}h(d)},c,a,vn,f)})})}},Fa=class{constructor(){this.name=$e.KHR_TEXTURE_TRANSFORM}extendTexture(e,t){return(t.texCoord===void 0||t.texCoord===e.channel)&&t.offset===void 0&&t.rotation===void 0&&t.scale===void 0||(e=e.clone(),t.texCoord!==void 0&&(e.channel=t.texCoord),t.offset!==void 0&&e.offset.fromArray(t.offset),t.rotation!==void 0&&(e.rotation=t.rotation),t.scale!==void 0&&e.repeat.fromArray(t.scale),e.needsUpdate=!0),e}},ka=class{constructor(){this.name=$e.KHR_MESH_QUANTIZATION}},Ds=class extends hi{constructor(e,t,n,i){super(e,t,n,i)}copySampleValue_(e){let t=this.resultBuffer,n=this.sampleValues,i=this.valueSize,r=e*i*3+i;for(let s=0;s!==i;s++)t[s]=n[r+s];return t}interpolate_(e,t,n,i){let r=this.resultBuffer,s=this.sampleValues,c=this.valueSize,l=c*2,a=c*3,u=i-t,h=(n-t)/u,f=h*h,d=f*h,p=e*a,g=p-a,m=-2*d+3*f,y=d-f,_=1-m,x=y-f+h;for(let v=0;v!==c;v++){let T=s[g+v+c],I=s[g+v+l]*u,S=s[p+v+c],w=s[p+v]*u;r[v]=_*T+x*I+m*S+y*w}return r}},Wp=new Mt,Ua=class extends Ds{interpolate_(e,t,n,i){let r=super.interpolate_(e,t,n,i);return Wp.fromArray(r).normalize().toArray(r),r}},xn={FLOAT:5126,FLOAT_MAT3:35675,FLOAT_MAT4:35676,FLOAT_VEC2:35664,FLOAT_VEC3:35665,FLOAT_VEC4:35666,LINEAR:9729,REPEAT:10497,SAMPLER_2D:35678,POINTS:0,LINES:1,LINE_LOOP:2,LINE_STRIP:3,TRIANGLES:4,TRIANGLE_STRIP:5,TRIANGLE_FAN:6,UNSIGNED_BYTE:5121,UNSIGNED_SHORT:5123},ar={5120:Int8Array,5121:Uint8Array,5122:Int16Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array},ql={9728:ai,9729:an,9984:Nl,9985:Dl,9986:Ol,9987:Un},Yl={33071:Lt,33648:Ei,10497:bt},da={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT2:4,MAT3:9,MAT4:16},Ba={POSITION:"position",NORMAL:"normal",TANGENT:"tangent",TEXCOORD_0:"uv",TEXCOORD_1:"uv1",TEXCOORD_2:"uv2",TEXCOORD_3:"uv3",COLOR_0:"color",WEIGHTS_0:"skinWeight",JOINTS_0:"skinIndex"},gi={scale:"scale",translation:"position",rotation:"quaternion",weights:"morphTargetInfluences"},Xp={CUBICSPLINE:void 0,LINEAR:Qi,STEP:$i},pa={OPAQUE:"OPAQUE",MASK:"MASK",BLEND:"BLEND"};function qp(o){return o.DefaultMaterial===void 0&&(o.DefaultMaterial=new mn({color:16777215,emissive:0,metalness:1,roughness:1,transparent:!1,depthTest:!0,side:wn})),o.DefaultMaterial}function Ci(o,e,t){for(let n in t.extensions)o[n]===void 0&&(e.userData.gltfExtensions=e.userData.gltfExtensions||{},e.userData.gltfExtensions[n]=t.extensions[n])}function Zn(o,e){e.extras!==void 0&&(typeof e.extras=="object"?Object.assign(o.userData,e.extras):console.warn("THREE.GLTFLoader: Ignoring primitive type .extras, "+e.extras))}function Yp(o,e,t){let n=!1,i=!1,r=!1;for(let a=0,u=e.length;a<u;a++){let h=e[a];if(h.POSITION!==void 0&&(n=!0),h.NORMAL!==void 0&&(i=!0),h.COLOR_0!==void 0&&(r=!0),n&&i&&r)break}if(!n&&!i&&!r)return Promise.resolve(o);let s=[],c=[],l=[];for(let a=0,u=e.length;a<u;a++){let h=e[a];if(n){let f=h.POSITION!==void 0?t.getDependency("accessor",h.POSITION):o.attributes.position;s.push(f)}if(i){let f=h.NORMAL!==void 0?t.getDependency("accessor",h.NORMAL):o.attributes.normal;c.push(f)}if(r){let f=h.COLOR_0!==void 0?t.getDependency("accessor",h.COLOR_0):o.attributes.color;l.push(f)}}return Promise.all([Promise.all(s),Promise.all(c),Promise.all(l)]).then(function(a){let u=a[0],h=a[1],f=a[2];return n&&(o.morphAttributes.position=u),i&&(o.morphAttributes.normal=h),r&&(o.morphAttributes.color=f),o.morphTargetsRelative=!0,o})}function jp(o,e){if(o.updateMorphTargets(),e.weights!==void 0)for(let t=0,n=e.weights.length;t<n;t++)o.morphTargetInfluences[t]=e.weights[t];if(e.extras&&Array.isArray(e.extras.targetNames)){let t=e.extras.targetNames;if(o.morphTargetInfluences.length===t.length){o.morphTargetDictionary={};for(let n=0,i=t.length;n<i;n++)o.morphTargetDictionary[t[n]]=n}else console.warn("THREE.GLTFLoader: Invalid extras.targetNames length. Ignoring names.")}}function Kp(o){let e,t=o.extensions&&o.extensions[$e.KHR_DRACO_MESH_COMPRESSION];if(t?e="draco:"+t.bufferView+":"+t.indices+":"+ma(t.attributes):e=o.indices+":"+ma(o.attributes)+":"+o.mode,o.targets!==void 0)for(let n=0,i=o.targets.length;n<i;n++)e+=":"+ma(o.targets[n]);return e}function ma(o){let e="",t=Object.keys(o).sort();for(let n=0,i=t.length;n<i;n++)e+=t[n]+":"+o[t[n]]+";";return e}function za(o){switch(o){case Int8Array:return 1/127;case Uint8Array:return 1/255;case Int16Array:return 1/32767;case Uint16Array:return 1/65535;default:throw new Error("THREE.GLTFLoader: Unsupported normalized accessor component type.")}}function Zp(o){return o.search(/\.jpe?g($|\?)/i)>0||o.search(/^data\:image\/jpeg/)===0?"image/jpeg":o.search(/\.webp($|\?)/i)>0||o.search(/^data\:image\/webp/)===0?"image/webp":o.search(/\.ktx2($|\?)/i)>0||o.search(/^data\:image\/ktx2/)===0?"image/ktx2":"image/png"}var Jp=new Ae,Va=class{constructor(e={},t={}){this.json=e,this.extensions={},this.plugins={},this.options=t,this.cache=new Hp,this.associations=new Map,this.primitiveCache={},this.nodeCache={},this.meshCache={refs:{},uses:{}},this.cameraCache={refs:{},uses:{}},this.lightCache={refs:{},uses:{}},this.sourceCache={},this.textureCache={},this.nodeNamesUsed={};let n=!1,i=-1,r=!1,s=-1;if(typeof navigator<"u"){let c=navigator.userAgent;n=/^((?!chrome|android).)*safari/i.test(c)===!0;let l=c.match(/Version\/(\d+)/);i=n&&l?parseInt(l[1],10):-1,r=c.indexOf("Firefox")>-1,s=r?c.match(/Firefox\/([0-9]+)\./)[1]:-1}typeof createImageBitmap>"u"||n&&i<17||r&&s<98?this.textureLoader=new Yt(this.options.manager):this.textureLoader=new Is(this.options.manager),this.textureLoader.setCrossOrigin(this.options.crossOrigin),this.textureLoader.setRequestHeader(this.options.requestHeader),this.fileLoader=new Tt(this.options.manager),this.fileLoader.setResponseType("arraybuffer"),this.options.crossOrigin==="use-credentials"&&this.fileLoader.setWithCredentials(!0)}setExtensions(e){this.extensions=e}setPlugins(e){this.plugins=e}parse(e,t){let n=this,i=this.json,r=this.extensions;this.cache.removeAll(),this.nodeCache={},this._invokeAll(function(s){return s._markDefs&&s._markDefs()}),Promise.all(this._invokeAll(function(s){return s.beforeRoot&&s.beforeRoot()})).then(function(){return Promise.all([n.getDependencies("scene"),n.getDependencies("animation"),n.getDependencies("camera")])}).then(function(s){let c={scene:s[0][i.scene||0],scenes:s[0],animations:s[1],cameras:s[2],asset:i.asset,parser:n,userData:{}};return Ci(r,c,i),Zn(c,i),Promise.all(n._invokeAll(function(l){return l.afterRoot&&l.afterRoot(c)})).then(function(){for(let l of c.scenes)l.updateMatrixWorld();e(c)})}).catch(t)}_markDefs(){let e=this.json.nodes||[],t=this.json.skins||[],n=this.json.meshes||[];for(let i=0,r=t.length;i<r;i++){let s=t[i].joints;for(let c=0,l=s.length;c<l;c++)e[s[c]].isBone=!0}for(let i=0,r=e.length;i<r;i++){let s=e[i];s.mesh!==void 0&&(this._addNodeRef(this.meshCache,s.mesh),s.skin!==void 0&&(n[s.mesh].isSkinnedMesh=!0)),s.camera!==void 0&&this._addNodeRef(this.cameraCache,s.camera)}}_addNodeRef(e,t){t!==void 0&&(e.refs[t]===void 0&&(e.refs[t]=e.uses[t]=0),e.refs[t]++)}_getNodeRef(e,t,n){if(e.refs[t]<=1)return n;let i=n.clone(),r=(s,c)=>{let l=this.associations.get(s);l!=null&&this.associations.set(c,l);for(let[a,u]of s.children.entries())r(u,c.children[a])};return r(n,i),i.name+="_instance_"+e.uses[t]++,i}_invokeOne(e){let t=Object.values(this.plugins);t.push(this);for(let n=0;n<t.length;n++){let i=e(t[n]);if(i)return i}return null}_invokeAll(e){let t=Object.values(this.plugins);t.unshift(this);let n=[];for(let i=0;i<t.length;i++){let r=e(t[i]);r&&n.push(r)}return n}getDependency(e,t){let n=e+":"+t,i=this.cache.get(n);if(!i){switch(e){case"scene":i=this.loadScene(t);break;case"node":i=this._invokeOne(function(r){return r.loadNode&&r.loadNode(t)});break;case"mesh":i=this._invokeOne(function(r){return r.loadMesh&&r.loadMesh(t)});break;case"accessor":i=this.loadAccessor(t);break;case"bufferView":i=this._invokeOne(function(r){return r.loadBufferView&&r.loadBufferView(t)});break;case"buffer":i=this.loadBuffer(t);break;case"material":i=this._invokeOne(function(r){return r.loadMaterial&&r.loadMaterial(t)});break;case"texture":i=this._invokeOne(function(r){return r.loadTexture&&r.loadTexture(t)});break;case"skin":i=this.loadSkin(t);break;case"animation":i=this._invokeOne(function(r){return r.loadAnimation&&r.loadAnimation(t)});break;case"camera":i=this.loadCamera(t);break;default:if(i=this._invokeOne(function(r){return r!=this&&r.getDependency&&r.getDependency(e,t)}),!i)throw new Error("Unknown type: "+e);break}this.cache.add(n,i)}return i}getDependencies(e){let t=this.cache.get(e);if(!t){let n=this,i=this.json[e+(e==="mesh"?"es":"s")]||[];t=Promise.all(i.map(function(r,s){return n.getDependency(e,s)})),this.cache.add(e,t)}return t}loadBuffer(e){let t=this.json.buffers[e],n=this.fileLoader;if(t.type&&t.type!=="arraybuffer")throw new Error("THREE.GLTFLoader: "+t.type+" buffer type is not supported.");if(t.uri===void 0&&e===0)return Promise.resolve(this.extensions[$e.KHR_BINARY_GLTF].body);let i=this.options;return new Promise(function(r,s){n.load(Vt.resolveURL(t.uri,i.path),r,void 0,function(){s(new Error('THREE.GLTFLoader: Failed to load buffer "'+t.uri+'".'))})})}loadBufferView(e){let t=this.json.bufferViews[e];return this.getDependency("buffer",t.buffer).then(function(n){let i=t.byteLength||0,r=t.byteOffset||0;return n.slice(r,r+i)})}loadAccessor(e){let t=this,n=this.json,i=this.json.accessors[e];if(i.bufferView===void 0&&i.sparse===void 0){let s=da[i.type],c=ar[i.componentType],l=i.normalized===!0,a=new c(i.count*s);return Promise.resolve(new ft(a,s,l))}let r=[];return i.bufferView!==void 0?r.push(this.getDependency("bufferView",i.bufferView)):r.push(null),i.sparse!==void 0&&(r.push(this.getDependency("bufferView",i.sparse.indices.bufferView)),r.push(this.getDependency("bufferView",i.sparse.values.bufferView))),Promise.all(r).then(function(s){let c=s[0],l=da[i.type],a=ar[i.componentType],u=a.BYTES_PER_ELEMENT,h=u*l,f=i.byteOffset||0,d=i.bufferView!==void 0?n.bufferViews[i.bufferView].byteStride:void 0,p=i.normalized===!0,g,m;if(d&&d!==h){let y=Math.floor(f/d),_="InterleavedBuffer:"+i.bufferView+":"+i.componentType+":"+y+":"+i.count,x=t.cache.get(_);x||(g=new a(c,y*d,i.count*d/u),x=new Ar(g,d/u),t.cache.add(_,x)),m=new Tr(x,l,f%d/u,p)}else c===null?g=new a(i.count*l):g=new a(c,f,i.count*l),m=new ft(g,l,p);if(i.sparse!==void 0){let y=da.SCALAR,_=ar[i.sparse.indices.componentType],x=i.sparse.indices.byteOffset||0,v=i.sparse.values.byteOffset||0,T=new _(s[1],x,i.sparse.count*y),I=new a(s[2],v,i.sparse.count*l);c!==null&&(m=new ft(m.array.slice(),m.itemSize,m.normalized)),m.normalized=!1;for(let S=0,w=T.length;S<w;S++){let E=T[S];if(m.setX(E,I[S*l]),l>=2&&m.setY(E,I[S*l+1]),l>=3&&m.setZ(E,I[S*l+2]),l>=4&&m.setW(E,I[S*l+3]),l>=5)throw new Error("THREE.GLTFLoader: Unsupported itemSize in sparse BufferAttribute.")}m.normalized=p}return m})}loadTexture(e){let t=this.json,n=this.options,r=t.textures[e].source,s=t.images[r],c=this.textureLoader;if(s.uri){let l=n.manager.getHandler(s.uri);l!==null&&(c=l)}return this.loadTextureImage(e,r,c)}loadTextureImage(e,t,n){let i=this,r=this.json,s=r.textures[e],c=r.images[t],l=(c.uri||c.bufferView)+":"+s.sampler;if(this.textureCache[l])return this.textureCache[l];let a=this.loadImageSource(t,n).then(function(u){u.flipY=!1,u.name=s.name||c.name||"",u.name===""&&typeof c.uri=="string"&&c.uri.startsWith("data:image/")===!1&&(u.name=c.uri);let f=(r.samplers||{})[s.sampler]||{};return u.magFilter=ql[f.magFilter]||an,u.minFilter=ql[f.minFilter]||Un,u.wrapS=Yl[f.wrapS]||bt,u.wrapT=Yl[f.wrapT]||bt,u.generateMipmaps=!u.isCompressedTexture&&u.minFilter!==ai&&u.minFilter!==an,i.associations.set(u,{textures:e}),u}).catch(function(){return null});return this.textureCache[l]=a,a}loadImageSource(e,t){let n=this,i=this.json,r=this.options;if(this.sourceCache[e]!==void 0)return this.sourceCache[e].then(h=>h.clone());let s=i.images[e],c=self.URL||self.webkitURL,l=s.uri||"",a=!1;if(s.bufferView!==void 0)l=n.getDependency("bufferView",s.bufferView).then(function(h){a=!0;let f=new Blob([h],{type:s.mimeType});return l=c.createObjectURL(f),l});else if(s.uri===void 0)throw new Error("THREE.GLTFLoader: Image "+e+" is missing URI and bufferView");let u=Promise.resolve(l).then(function(h){return new Promise(function(f,d){let p=f;t.isImageBitmapLoader===!0&&(p=function(g){let m=new cn(g);m.needsUpdate=!0,f(m)}),t.load(Vt.resolveURL(h,r.path),p,void 0,d)})}).then(function(h){return a===!0&&c.revokeObjectURL(l),Zn(h,s),h.userData.mimeType=s.mimeType||Zp(s.uri),h}).catch(function(h){throw console.error("THREE.GLTFLoader: Couldn't load texture",l),h});return this.sourceCache[e]=u,u}assignTexture(e,t,n,i){let r=this;return this.getDependency("texture",n.index).then(function(s){if(!s)return null;if(n.texCoord!==void 0&&n.texCoord>0&&(s=s.clone(),s.channel=n.texCoord),r.extensions[$e.KHR_TEXTURE_TRANSFORM]){let c=n.extensions!==void 0?n.extensions[$e.KHR_TEXTURE_TRANSFORM]:void 0;if(c){let l=r.associations.get(s);s=r.extensions[$e.KHR_TEXTURE_TRANSFORM].extendTexture(s,c),r.associations.set(s,l)}}return i!==void 0&&(s.colorSpace=i),e[t]=s,s})}assignFinalMaterial(e){let t=e.geometry,n=e.material,i=t.attributes.tangent===void 0,r=t.attributes.color!==void 0,s=t.attributes.normal===void 0;if(e.isPoints){let c="PointsMaterial:"+n.uuid,l=this.cache.get(c);l||(l=new Zt,Kt.prototype.copy.call(l,n),l.color.copy(n.color),l.map=n.map,l.sizeAttenuation=!1,this.cache.add(c,l)),n=l}else if(e.isLine){let c="LineBasicMaterial:"+n.uuid,l=this.cache.get(c);l||(l=new qt,Kt.prototype.copy.call(l,n),l.color.copy(n.color),l.map=n.map,this.cache.add(c,l)),n=l}if(i||r||s){let c="ClonedMaterial:"+n.uuid+":";i&&(c+="derivative-tangents:"),r&&(c+="vertex-colors:"),s&&(c+="flat-shading:");let l=this.cache.get(c);l||(l=n.clone(),r&&(l.vertexColors=!0),s&&(l.flatShading=!0),i&&(l.normalScale&&(l.normalScale.y*=-1),l.clearcoatNormalScale&&(l.clearcoatNormalScale.y*=-1)),this.cache.add(c,l),this.associations.set(l,this.associations.get(n))),n=l}e.material=n}getMaterialType(){return mn}loadMaterial(e){let t=this,n=this.json,i=this.extensions,r=n.materials[e],s,c={},l=r.extensions||{},a=[];if(l[$e.KHR_MATERIALS_UNLIT]){let h=i[$e.KHR_MATERIALS_UNLIT];s=h.getMaterialType(),a.push(h.extendParams(c,r,t))}else{let h=r.pbrMetallicRoughness||{};if(c.color=new _e(1,1,1),c.opacity=1,Array.isArray(h.baseColorFactor)){let f=h.baseColorFactor;c.color.setRGB(f[0],f[1],f[2],vn),c.opacity=f[3]}h.baseColorTexture!==void 0&&a.push(t.assignTexture(c,"map",h.baseColorTexture,Me)),c.metalness=h.metallicFactor!==void 0?h.metallicFactor:1,c.roughness=h.roughnessFactor!==void 0?h.roughnessFactor:1,h.metallicRoughnessTexture!==void 0&&(a.push(t.assignTexture(c,"metalnessMap",h.metallicRoughnessTexture)),a.push(t.assignTexture(c,"roughnessMap",h.metallicRoughnessTexture))),s=this._invokeOne(function(f){return f.getMaterialType&&f.getMaterialType(e)}),a.push(Promise.all(this._invokeAll(function(f){return f.extendMaterialParams&&f.extendMaterialParams(e,c)})))}r.doubleSided===!0&&(c.side=yn);let u=r.alphaMode||pa.OPAQUE;if(u===pa.BLEND?(c.transparent=!0,c.depthWrite=!1):(c.transparent=!1,u===pa.MASK&&(c.alphaTest=r.alphaCutoff!==void 0?r.alphaCutoff:.5)),r.normalTexture!==void 0&&s!==Gt&&(a.push(t.assignTexture(c,"normalMap",r.normalTexture)),c.normalScale=new ze(1,1),r.normalTexture.scale!==void 0)){let h=r.normalTexture.scale;c.normalScale.set(h,h)}if(r.occlusionTexture!==void 0&&s!==Gt&&(a.push(t.assignTexture(c,"aoMap",r.occlusionTexture)),r.occlusionTexture.strength!==void 0&&(c.aoMapIntensity=r.occlusionTexture.strength)),r.emissiveFactor!==void 0&&s!==Gt){let h=r.emissiveFactor;c.emissive=new _e().setRGB(h[0],h[1],h[2],vn)}return r.emissiveTexture!==void 0&&s!==Gt&&a.push(t.assignTexture(c,"emissiveMap",r.emissiveTexture,Me)),Promise.all(a).then(function(){let h=new s(c);return r.name&&(h.name=r.name),Zn(h,r),t.associations.set(h,{materials:e}),r.extensions&&Ci(i,h,r),h})}createUniqueName(e){let t=ht.sanitizeNodeName(e||"");return t in this.nodeNamesUsed?t+"_"+ ++this.nodeNamesUsed[t]:(this.nodeNamesUsed[t]=0,t)}loadGeometries(e){let t=this,n=this.extensions,i=this.primitiveCache;function r(c){return n[$e.KHR_DRACO_MESH_COMPRESSION].decodePrimitive(c,t).then(function(l){return jl(l,c,t)})}let s=[];for(let c=0,l=e.length;c<l;c++){let a=e[c],u=Kp(a),h=i[u];if(h)s.push(h.promise);else{let f;a.extensions&&a.extensions[$e.KHR_DRACO_MESH_COMPRESSION]?f=r(a):f=jl(new Ve,a,t),i[u]={primitive:a,promise:f},s.push(f)}}return Promise.all(s)}loadMesh(e){let t=this,n=this.json,i=this.extensions,r=n.meshes[e],s=r.primitives,c=[];for(let l=0,a=s.length;l<a;l++){let u=s[l].material===void 0?qp(this.cache):this.getDependency("material",s[l].material);c.push(u)}return c.push(t.loadGeometries(s)),Promise.all(c).then(function(l){let a=l.slice(0,l.length-1),u=l[l.length-1],h=[];for(let d=0,p=u.length;d<p;d++){let g=u[d],m=s[d],y,_=a[d];if(m.mode===xn.TRIANGLES||m.mode===xn.TRIANGLE_STRIP||m.mode===xn.TRIANGLE_FAN||m.mode===void 0)y=r.isSkinnedMesh===!0?new ci(g,_):new lt(g,_),y.isSkinnedMesh===!0&&y.normalizeSkinWeights(),m.mode===xn.TRIANGLE_STRIP?y.geometry=fa(y.geometry,Ls):m.mode===xn.TRIANGLE_FAN&&(y.geometry=fa(y.geometry,Ir));else if(m.mode===xn.LINES)y=new Cn(g,_);else if(m.mode===xn.LINE_STRIP)y=new kn(g,_);else if(m.mode===xn.LINE_LOOP)y=new Ts(g,_);else if(m.mode===xn.POINTS)y=new Qt(g,_);else throw new Error("THREE.GLTFLoader: Primitive mode unsupported: "+m.mode);Object.keys(y.geometry.morphAttributes).length>0&&jp(y,r),y.name=t.createUniqueName(r.name||"mesh_"+e),Zn(y,r),m.extensions&&Ci(i,y,m),t.assignFinalMaterial(y),h.push(y)}for(let d=0,p=h.length;d<p;d++)t.associations.set(h[d],{meshes:e,primitives:d});if(h.length===1)return r.extensions&&Ci(i,h[0],r),h[0];let f=new _t;r.extensions&&Ci(i,f,r),t.associations.set(f,{meshes:e});for(let d=0,p=h.length;d<p;d++)f.add(h[d]);return f})}loadCamera(e){let t,n=this.json.cameras[e],i=n[n.type];if(!i){console.warn("THREE.GLTFLoader: Missing camera parameters.");return}return n.type==="perspective"?t=new Rn(wt.radToDeg(i.yfov),i.aspectRatio||1,i.znear||1,i.zfar||2e6):n.type==="orthographic"&&(t=new Si(-i.xmag,i.xmag,i.ymag,-i.ymag,i.znear,i.zfar)),n.name&&(t.name=this.createUniqueName(n.name)),Zn(t,n),Promise.resolve(t)}loadSkin(e){let t=this.json.skins[e],n=[];for(let i=0,r=t.joints.length;i<r;i++)n.push(this._loadNodeShallow(t.joints[i]));return t.inverseBindMatrices!==void 0?n.push(this.getDependency("accessor",t.inverseBindMatrices)):n.push(null),Promise.all(n).then(function(i){let r=i.pop(),s=i,c=[],l=[];for(let a=0,u=s.length;a<u;a++){let h=s[a];if(h){c.push(h);let f=new Ae;r!==null&&f.fromArray(r.array,a*16),l.push(f)}else console.warn('THREE.GLTFLoader: Joint "%s" could not be found.',t.joints[a])}return new li(c,l)})}loadAnimation(e){let t=this.json,n=this,i=t.animations[e],r=i.name?i.name:"animation_"+e,s=[],c=[],l=[],a=[],u=[];for(let h=0,f=i.channels.length;h<f;h++){let d=i.channels[h],p=i.samplers[d.sampler],g=d.target,m=g.node,y=i.parameters!==void 0?i.parameters[p.input]:p.input,_=i.parameters!==void 0?i.parameters[p.output]:p.output;g.node!==void 0&&(s.push(this.getDependency("node",m)),c.push(this.getDependency("accessor",y)),l.push(this.getDependency("accessor",_)),a.push(p),u.push(g))}return Promise.all([Promise.all(s),Promise.all(c),Promise.all(l),Promise.all(a),Promise.all(u)]).then(function(h){let f=h[0],d=h[1],p=h[2],g=h[3],m=h[4],y=[];for(let _=0,x=f.length;_<x;_++){let v=f[_],T=d[_],I=p[_],S=g[_],w=m[_];if(v===void 0)continue;v.updateMatrix&&v.updateMatrix();let E=n._createAnimationTracks(v,T,I,S,w);if(E)for(let D=0;D<E.length;D++)y.push(E[D])}return new jn(r,void 0,y)})}createNodeMesh(e){let t=this.json,n=this,i=t.nodes[e];return i.mesh===void 0?null:n.getDependency("mesh",i.mesh).then(function(r){let s=n._getNodeRef(n.meshCache,i.mesh,r);return i.weights!==void 0&&s.traverse(function(c){if(c.isMesh)for(let l=0,a=i.weights.length;l<a;l++)c.morphTargetInfluences[l]=i.weights[l]}),s})}loadNode(e){let t=this.json,n=this,i=t.nodes[e],r=n._loadNodeShallow(e),s=[],c=i.children||[];for(let a=0,u=c.length;a<u;a++)s.push(n.getDependency("node",c[a]));let l=i.skin===void 0?Promise.resolve(null):n.getDependency("skin",i.skin);return Promise.all([r,Promise.all(s),l]).then(function(a){let u=a[0],h=a[1],f=a[2];f!==null&&u.traverse(function(d){d.isSkinnedMesh&&d.bind(f,Jp)});for(let d=0,p=h.length;d<p;d++)u.add(h[d]);return u})}_loadNodeShallow(e){let t=this.json,n=this.extensions,i=this;if(this.nodeCache[e]!==void 0)return this.nodeCache[e];let r=t.nodes[e],s=r.name?i.createUniqueName(r.name):"",c=[],l=i._invokeOne(function(a){return a.createNodeMesh&&a.createNodeMesh(e)});return l&&c.push(l),r.camera!==void 0&&c.push(i.getDependency("camera",r.camera).then(function(a){return i._getNodeRef(i.cameraCache,r.camera,a)})),i._invokeAll(function(a){return a.createNodeAttachment&&a.createNodeAttachment(e)}).forEach(function(a){c.push(a)}),this.nodeCache[e]=Promise.all(c).then(function(a){let u;if(r.isBone===!0?u=new Fn:a.length>1?u=new _t:a.length===1?u=a[0]:u=new mt,u!==a[0])for(let h=0,f=a.length;h<f;h++)u.add(a[h]);if(r.name&&(u.userData.name=r.name,u.name=s),Zn(u,r),r.extensions&&Ci(n,u,r),r.matrix!==void 0){let h=new Ae;h.fromArray(r.matrix),u.applyMatrix4(h)}else r.translation!==void 0&&u.position.fromArray(r.translation),r.rotation!==void 0&&u.quaternion.fromArray(r.rotation),r.scale!==void 0&&u.scale.fromArray(r.scale);return i.associations.has(u)||i.associations.set(u,{}),i.associations.get(u).nodes=e,u}),this.nodeCache[e]}loadScene(e){let t=this.extensions,n=this.json.scenes[e],i=this,r=new _t;n.name&&(r.name=i.createUniqueName(n.name)),Zn(r,n),n.extensions&&Ci(t,r,n);let s=n.nodes||[],c=[];for(let l=0,a=s.length;l<a;l++)c.push(i.getDependency("node",s[l]));return Promise.all(c).then(function(l){for(let u=0,h=l.length;u<h;u++)r.add(l[u]);let a=u=>{let h=new Map;for(let[f,d]of i.associations)(f instanceof Kt||f instanceof cn)&&h.set(f,d);return u.traverse(f=>{let d=i.associations.get(f);d!=null&&h.set(f,d)}),h};return i.associations=a(r),r})}_createAnimationTracks(e,t,n,i,r){let s=[],c=e.name?e.name:e.uuid,l=[];gi[r.path]===gi.weights?e.traverse(function(f){f.morphTargetInfluences&&l.push(f.name?f.name:f.uuid)}):l.push(c);let a;switch(gi[r.path]){case gi.weights:a=In;break;case gi.rotation:a=en;break;case gi.position:case gi.scale:a=tn;break;default:switch(n.itemSize){case 1:a=In;break;case 2:case 3:default:a=tn;break}break}let u=i.interpolation!==void 0?Xp[i.interpolation]:Qi,h=this._getArrayFromAccessor(n);for(let f=0,d=l.length;f<d;f++){let p=new a(l[f]+"."+gi[r.path],t.array,h,u);i.interpolation==="CUBICSPLINE"&&this._createCubicSplineTrackInterpolant(p),s.push(p)}return s}_getArrayFromAccessor(e){let t=e.array;if(e.normalized){let n=za(t.constructor),i=new Float32Array(t.length);for(let r=0,s=t.length;r<s;r++)i[r]=t[r]*n;t=i}return t}_createCubicSplineTrackInterpolant(e){e.createInterpolant=function(n){let i=this instanceof en?Ua:Ds;return new i(this.times,this.values,this.getValueSize()/3,n)},e.createInterpolant.isInterpolantFactoryMethodGLTFCubicSpline=!0}};function $p(o,e,t){let n=e.attributes,i=new pn;if(n.POSITION!==void 0){let c=t.json.accessors[n.POSITION],l=c.min,a=c.max;if(l!==void 0&&a!==void 0){if(i.set(new H(l[0],l[1],l[2]),new H(a[0],a[1],a[2])),c.normalized){let u=za(ar[c.componentType]);i.min.multiplyScalar(u),i.max.multiplyScalar(u)}}else{console.warn("THREE.GLTFLoader: Missing min/max properties for accessor POSITION.");return}}else return;let r=e.targets;if(r!==void 0){let c=new H,l=new H;for(let a=0,u=r.length;a<u;a++){let h=r[a];if(h.POSITION!==void 0){let f=t.json.accessors[h.POSITION],d=f.min,p=f.max;if(d!==void 0&&p!==void 0){if(l.setX(Math.max(Math.abs(d[0]),Math.abs(p[0]))),l.setY(Math.max(Math.abs(d[1]),Math.abs(p[1]))),l.setZ(Math.max(Math.abs(d[2]),Math.abs(p[2]))),f.normalized){let g=za(ar[f.componentType]);l.multiplyScalar(g)}c.max(l)}else console.warn("THREE.GLTFLoader: Missing min/max properties for accessor POSITION.")}}i.expandByVector(c)}o.boundingBox=i;let s=new ln;i.getCenter(s.center),s.radius=i.min.distanceTo(i.max)/2,o.boundingSphere=s}function jl(o,e,t){let n=e.attributes,i=[];function r(s,c){return t.getDependency("accessor",s).then(function(l){o.setAttribute(c,l)})}for(let s in n){let c=Ba[s]||s.toLowerCase();c in o.attributes||i.push(r(n[s],c))}if(e.indices!==void 0&&!o.index){let s=t.getDependency("accessor",e.indices).then(function(c){o.setIndex(c)});i.push(s)}return tt.workingColorSpace!==vn&&"COLOR_0"in n&&console.warn(`THREE.GLTFLoader: Converting vertex colors from "srgb-linear" to "${tt.workingColorSpace}" not supported.`),Zn(o,e),$p(o,e,t),Promise.all(i).then(function(){return e.targets!==void 0?Yp(o,e.targets,t):o})}/*! chevrotain - v9.0.1 */var Xe=(o,e)=>()=>(e||(e={exports:{}},o(e.exports,e)),e.exports),Zl=Xe(o=>{"use strict";Object.defineProperty(o,"__esModule",{value:!0}),o.VERSION=void 0,o.VERSION="9.0.1"}),dt=Xe((exports,module)=>{"use strict";var __spreadArray=exports&&exports.__spreadArray||function(o,e){for(var t=0,n=e.length,i=o.length;t<n;t++,i++)o[i]=e[t];return o};Object.defineProperty(exports,"__esModule",{value:!0}),exports.toFastProperties=exports.timer=exports.peek=exports.isES2015MapSupported=exports.PRINT_WARNING=exports.PRINT_ERROR=exports.packArray=exports.IDENTITY=exports.NOOP=exports.merge=exports.groupBy=exports.defaults=exports.assignNoOverwrite=exports.assign=exports.zipObject=exports.sortBy=exports.indexOf=exports.some=exports.difference=exports.every=exports.isObject=exports.isRegExp=exports.isArray=exports.partial=exports.uniq=exports.compact=exports.reduce=exports.findAll=exports.find=exports.cloneObj=exports.cloneArr=exports.contains=exports.has=exports.pick=exports.reject=exports.filter=exports.dropRight=exports.drop=exports.isFunction=exports.isUndefined=exports.isString=exports.forEach=exports.last=exports.first=exports.flatten=exports.map=exports.mapValues=exports.values=exports.keys=exports.isEmpty=void 0;function isEmpty(o){return o&&o.length===0}exports.isEmpty=isEmpty;function keys(o){return o==null?[]:Object.keys(o)}exports.keys=keys;function values(o){for(var e=[],t=Object.keys(o),n=0;n<t.length;n++)e.push(o[t[n]]);return e}exports.values=values;function mapValues(o,e){for(var t=[],n=keys(o),i=0;i<n.length;i++){var r=n[i];t.push(e.call(null,o[r],r))}return t}exports.mapValues=mapValues;function map(o,e){for(var t=[],n=0;n<o.length;n++)t.push(e.call(null,o[n],n));return t}exports.map=map;function flatten(o){for(var e=[],t=0;t<o.length;t++){var n=o[t];Array.isArray(n)?e=e.concat(flatten(n)):e.push(n)}return e}exports.flatten=flatten;function first(o){return isEmpty(o)?void 0:o[0]}exports.first=first;function last(o){var e=o&&o.length;return e?o[e-1]:void 0}exports.last=last;function forEach(o,e){if(Array.isArray(o))for(var t=0;t<o.length;t++)e.call(null,o[t],t);else if(isObject(o))for(var n=keys(o),t=0;t<n.length;t++){var i=n[t],r=o[i];e.call(null,r,i)}else throw Error("non exhaustive match")}exports.forEach=forEach;function isString(o){return typeof o=="string"}exports.isString=isString;function isUndefined(o){return o===void 0}exports.isUndefined=isUndefined;function isFunction(o){return o instanceof Function}exports.isFunction=isFunction;function drop(o,e){return e===void 0&&(e=1),o.slice(e,o.length)}exports.drop=drop;function dropRight(o,e){return e===void 0&&(e=1),o.slice(0,o.length-e)}exports.dropRight=dropRight;function filter(o,e){var t=[];if(Array.isArray(o))for(var n=0;n<o.length;n++){var i=o[n];e.call(null,i)&&t.push(i)}return t}exports.filter=filter;function reject(o,e){return filter(o,function(t){return!e(t)})}exports.reject=reject;function pick(o,e){for(var t=Object.keys(o),n={},i=0;i<t.length;i++){var r=t[i],s=o[r];e(s)&&(n[r]=s)}return n}exports.pick=pick;function has(o,e){return isObject(o)?o.hasOwnProperty(e):!1}exports.has=has;function contains(o,e){return find(o,function(t){return t===e})!==void 0}exports.contains=contains;function cloneArr(o){for(var e=[],t=0;t<o.length;t++)e.push(o[t]);return e}exports.cloneArr=cloneArr;function cloneObj(o){var e={};for(var t in o)Object.prototype.hasOwnProperty.call(o,t)&&(e[t]=o[t]);return e}exports.cloneObj=cloneObj;function find(o,e){for(var t=0;t<o.length;t++){var n=o[t];if(e.call(null,n))return n}}exports.find=find;function findAll(o,e){for(var t=[],n=0;n<o.length;n++){var i=o[n];e.call(null,i)&&t.push(i)}return t}exports.findAll=findAll;function reduce(o,e,t){for(var n=Array.isArray(o),i=n?o:values(o),r=n?[]:keys(o),s=t,c=0;c<i.length;c++)s=e.call(null,s,i[c],n?c:r[c]);return s}exports.reduce=reduce;function compact(o){return reject(o,function(e){return e==null})}exports.compact=compact;function uniq(o,e){e===void 0&&(e=function(n){return n});var t=[];return reduce(o,function(n,i){var r=e(i);return contains(t,r)?n:(t.push(r),n.concat(i))},[])}exports.uniq=uniq;function partial(o){for(var e=[],t=1;t<arguments.length;t++)e[t-1]=arguments[t];var n=[null],i=n.concat(e);return Function.bind.apply(o,i)}exports.partial=partial;function isArray(o){return Array.isArray(o)}exports.isArray=isArray;function isRegExp(o){return o instanceof RegExp}exports.isRegExp=isRegExp;function isObject(o){return o instanceof Object}exports.isObject=isObject;function every(o,e){for(var t=0;t<o.length;t++)if(!e(o[t],t))return!1;return!0}exports.every=every;function difference(o,e){return reject(o,function(t){return contains(e,t)})}exports.difference=difference;function some(o,e){for(var t=0;t<o.length;t++)if(e(o[t]))return!0;return!1}exports.some=some;function indexOf(o,e){for(var t=0;t<o.length;t++)if(o[t]===e)return t;return-1}exports.indexOf=indexOf;function sortBy(o,e){var t=cloneArr(o);return t.sort(function(n,i){return e(n)-e(i)}),t}exports.sortBy=sortBy;function zipObject(o,e){if(o.length!==e.length)throw Error("can't zipObject with different number of keys and values!");for(var t={},n=0;n<o.length;n++)t[o[n]]=e[n];return t}exports.zipObject=zipObject;function assign(o){for(var e=[],t=1;t<arguments.length;t++)e[t-1]=arguments[t];for(var n=0;n<e.length;n++)for(var i=e[n],r=keys(i),s=0;s<r.length;s++){var c=r[s];o[c]=i[c]}return o}exports.assign=assign;function assignNoOverwrite(o){for(var e=[],t=1;t<arguments.length;t++)e[t-1]=arguments[t];for(var n=0;n<e.length;n++)for(var i=e[n],r=keys(i),s=0;s<r.length;s++){var c=r[s];has(o,c)||(o[c]=i[c])}return o}exports.assignNoOverwrite=assignNoOverwrite;function defaults(){for(var o=[],e=0;e<arguments.length;e++)o[e]=arguments[e];return assignNoOverwrite.apply(void 0,__spreadArray([{}],o))}exports.defaults=defaults;function groupBy(o,e){var t={};return forEach(o,function(n){var i=e(n),r=t[i];r?r.push(n):t[i]=[n]}),t}exports.groupBy=groupBy;function merge(o,e){for(var t=cloneObj(o),n=keys(e),i=0;i<n.length;i++){var r=n[i],s=e[r];t[r]=s}return t}exports.merge=merge;function NOOP(){}exports.NOOP=NOOP;function IDENTITY(o){return o}exports.IDENTITY=IDENTITY;function packArray(o){for(var e=[],t=0;t<o.length;t++){var n=o[t];e.push(n!==void 0?n:void 0)}return e}exports.packArray=packArray;function PRINT_ERROR(o){console&&console.error&&console.error("Error: "+o)}exports.PRINT_ERROR=PRINT_ERROR;function PRINT_WARNING(o){console&&console.warn&&console.warn("Warning: "+o)}exports.PRINT_WARNING=PRINT_WARNING;function isES2015MapSupported(){return typeof Map=="function"}exports.isES2015MapSupported=isES2015MapSupported;function peek(o){return o[o.length-1]}exports.peek=peek;function timer(o){var e=new Date().getTime(),t=o(),n=new Date().getTime(),i=n-e;return{time:i,value:t}}exports.timer=timer;function toFastProperties(toBecomeFast){function FakeConstructor(){}FakeConstructor.prototype=toBecomeFast;var fakeInstance=new FakeConstructor;function fakeAccess(){return typeof fakeInstance.bar}return fakeAccess(),fakeAccess(),toBecomeFast}exports.toFastProperties=toFastProperties}),Ga=Xe((o,e)=>{(function(t,n){typeof define=="function"&&define.amd?define([],n):typeof e=="object"&&e.exports?e.exports=n():t.regexpToAst=n()})(typeof self<"u"?self:o,function(){function t(){}t.prototype.saveState=function(){return{idx:this.idx,input:this.input,groupIdx:this.groupIdx}},t.prototype.restoreState=function(m){this.idx=m.idx,this.input=m.input,this.groupIdx=m.groupIdx},t.prototype.pattern=function(m){this.idx=0,this.input=m,this.groupIdx=0,this.consumeChar("/");var y=this.disjunction();this.consumeChar("/");for(var _={type:"Flags",loc:{begin:this.idx,end:m.length},global:!1,ignoreCase:!1,multiLine:!1,unicode:!1,sticky:!1};this.isRegExpFlag();)switch(this.popChar()){case"g":l(_,"global");break;case"i":l(_,"ignoreCase");break;case"m":l(_,"multiLine");break;case"u":l(_,"unicode");break;case"y":l(_,"sticky");break}if(this.idx!==this.input.length)throw Error("Redundant input: "+this.input.substring(this.idx));return{type:"Pattern",flags:_,value:y,loc:this.loc(0)}},t.prototype.disjunction=function(){var m=[],y=this.idx;for(m.push(this.alternative());this.peekChar()==="|";)this.consumeChar("|"),m.push(this.alternative());return{type:"Disjunction",value:m,loc:this.loc(y)}},t.prototype.alternative=function(){for(var m=[],y=this.idx;this.isTerm();)m.push(this.term());return{type:"Alternative",value:m,loc:this.loc(y)}},t.prototype.term=function(){return this.isAssertion()?this.assertion():this.atom()},t.prototype.assertion=function(){var m=this.idx;switch(this.popChar()){case"^":return{type:"StartAnchor",loc:this.loc(m)};case"$":return{type:"EndAnchor",loc:this.loc(m)};case"\\":switch(this.popChar()){case"b":return{type:"WordBoundary",loc:this.loc(m)};case"B":return{type:"NonWordBoundary",loc:this.loc(m)}}throw Error("Invalid Assertion Escape");case"(":this.consumeChar("?");var y;switch(this.popChar()){case"=":y="Lookahead";break;case"!":y="NegativeLookahead";break}a(y);var _=this.disjunction();return this.consumeChar(")"),{type:y,value:_,loc:this.loc(m)}}u()},t.prototype.quantifier=function(m){var y,_=this.idx;switch(this.popChar()){case"*":y={atLeast:0,atMost:1/0};break;case"+":y={atLeast:1,atMost:1/0};break;case"?":y={atLeast:0,atMost:1};break;case"{":var x=this.integerIncludingZero();switch(this.popChar()){case"}":y={atLeast:x,atMost:x};break;case",":var v;this.isDigit()?(v=this.integerIncludingZero(),y={atLeast:x,atMost:v}):y={atLeast:x,atMost:1/0},this.consumeChar("}");break}if(m===!0&&y===void 0)return;a(y);break}if(!(m===!0&&y===void 0))return a(y),this.peekChar(0)==="?"?(this.consumeChar("?"),y.greedy=!1):y.greedy=!0,y.type="Quantifier",y.loc=this.loc(_),y},t.prototype.atom=function(){var m,y=this.idx;switch(this.peekChar()){case".":m=this.dotAll();break;case"\\":m=this.atomEscape();break;case"[":m=this.characterClass();break;case"(":m=this.group();break}return m===void 0&&this.isPatternCharacter()&&(m=this.patternCharacter()),a(m),m.loc=this.loc(y),this.isQuantifier()&&(m.quantifier=this.quantifier()),m},t.prototype.dotAll=function(){return this.consumeChar("."),{type:"Set",complement:!0,value:[s(`
`),s("\r"),s("\u2028"),s("\u2029")]}},t.prototype.atomEscape=function(){switch(this.consumeChar("\\"),this.peekChar()){case"1":case"2":case"3":case"4":case"5":case"6":case"7":case"8":case"9":return this.decimalEscapeAtom();case"d":case"D":case"s":case"S":case"w":case"W":return this.characterClassEscape();case"f":case"n":case"r":case"t":case"v":return this.controlEscapeAtom();case"c":return this.controlLetterEscapeAtom();case"0":return this.nulCharacterAtom();case"x":return this.hexEscapeSequenceAtom();case"u":return this.regExpUnicodeEscapeSequenceAtom();default:return this.identityEscapeAtom()}},t.prototype.decimalEscapeAtom=function(){var m=this.positiveInteger();return{type:"GroupBackReference",value:m}},t.prototype.characterClassEscape=function(){var m,y=!1;switch(this.popChar()){case"d":m=f;break;case"D":m=f,y=!0;break;case"s":m=p;break;case"S":m=p,y=!0;break;case"w":m=d;break;case"W":m=d,y=!0;break}return a(m),{type:"Set",value:m,complement:y}},t.prototype.controlEscapeAtom=function(){var m;switch(this.popChar()){case"f":m=s("\f");break;case"n":m=s(`
`);break;case"r":m=s("\r");break;case"t":m=s("	");break;case"v":m=s("\v");break}return a(m),{type:"Character",value:m}},t.prototype.controlLetterEscapeAtom=function(){this.consumeChar("c");var m=this.popChar();if(/[a-zA-Z]/.test(m)===!1)throw Error("Invalid ");var y=m.toUpperCase().charCodeAt(0)-64;return{type:"Character",value:y}},t.prototype.nulCharacterAtom=function(){return this.consumeChar("0"),{type:"Character",value:s("\0")}},t.prototype.hexEscapeSequenceAtom=function(){return this.consumeChar("x"),this.parseHexDigits(2)},t.prototype.regExpUnicodeEscapeSequenceAtom=function(){return this.consumeChar("u"),this.parseHexDigits(4)},t.prototype.identityEscapeAtom=function(){var m=this.popChar();return{type:"Character",value:s(m)}},t.prototype.classPatternCharacterAtom=function(){switch(this.peekChar()){case`
`:case"\r":case"\u2028":case"\u2029":case"\\":case"]":throw Error("TBD");default:var m=this.popChar();return{type:"Character",value:s(m)}}},t.prototype.characterClass=function(){var m=[],y=!1;for(this.consumeChar("["),this.peekChar(0)==="^"&&(this.consumeChar("^"),y=!0);this.isClassAtom();){var _=this.classAtom(),x=_.type==="Character";if(x&&this.isRangeDash()){this.consumeChar("-");var v=this.classAtom(),T=v.type==="Character";if(T){if(v.value<_.value)throw Error("Range out of order in character class");m.push({from:_.value,to:v.value})}else c(_.value,m),m.push(s("-")),c(v.value,m)}else c(_.value,m)}return this.consumeChar("]"),{type:"Set",complement:y,value:m}},t.prototype.classAtom=function(){switch(this.peekChar()){case"]":case`
`:case"\r":case"\u2028":case"\u2029":throw Error("TBD");case"\\":return this.classEscape();default:return this.classPatternCharacterAtom()}},t.prototype.classEscape=function(){switch(this.consumeChar("\\"),this.peekChar()){case"b":return this.consumeChar("b"),{type:"Character",value:s("\b")};case"d":case"D":case"s":case"S":case"w":case"W":return this.characterClassEscape();case"f":case"n":case"r":case"t":case"v":return this.controlEscapeAtom();case"c":return this.controlLetterEscapeAtom();case"0":return this.nulCharacterAtom();case"x":return this.hexEscapeSequenceAtom();case"u":return this.regExpUnicodeEscapeSequenceAtom();default:return this.identityEscapeAtom()}},t.prototype.group=function(){var m=!0;switch(this.consumeChar("("),this.peekChar(0)){case"?":this.consumeChar("?"),this.consumeChar(":"),m=!1;break;default:this.groupIdx++;break}var y=this.disjunction();this.consumeChar(")");var _={type:"Group",capturing:m,value:y};return m&&(_.idx=this.groupIdx),_},t.prototype.positiveInteger=function(){var m=this.popChar();if(r.test(m)===!1)throw Error("Expecting a positive integer");for(;i.test(this.peekChar(0));)m+=this.popChar();return parseInt(m,10)},t.prototype.integerIncludingZero=function(){var m=this.popChar();if(i.test(m)===!1)throw Error("Expecting an integer");for(;i.test(this.peekChar(0));)m+=this.popChar();return parseInt(m,10)},t.prototype.patternCharacter=function(){var m=this.popChar();switch(m){case`
`:case"\r":case"\u2028":case"\u2029":case"^":case"$":case"\\":case".":case"*":case"+":case"?":case"(":case")":case"[":case"|":throw Error("TBD");default:return{type:"Character",value:s(m)}}},t.prototype.isRegExpFlag=function(){switch(this.peekChar(0)){case"g":case"i":case"m":case"u":case"y":return!0;default:return!1}},t.prototype.isRangeDash=function(){return this.peekChar()==="-"&&this.isClassAtom(1)},t.prototype.isDigit=function(){return i.test(this.peekChar(0))},t.prototype.isClassAtom=function(m){switch(m===void 0&&(m=0),this.peekChar(m)){case"]":case`
`:case"\r":case"\u2028":case"\u2029":return!1;default:return!0}},t.prototype.isTerm=function(){return this.isAtom()||this.isAssertion()},t.prototype.isAtom=function(){if(this.isPatternCharacter())return!0;switch(this.peekChar(0)){case".":case"\\":case"[":case"(":return!0;default:return!1}},t.prototype.isAssertion=function(){switch(this.peekChar(0)){case"^":case"$":return!0;case"\\":switch(this.peekChar(1)){case"b":case"B":return!0;default:return!1}case"(":return this.peekChar(1)==="?"&&(this.peekChar(2)==="="||this.peekChar(2)==="!");default:return!1}},t.prototype.isQuantifier=function(){var m=this.saveState();try{return this.quantifier(!0)!==void 0}catch{return!1}finally{this.restoreState(m)}},t.prototype.isPatternCharacter=function(){switch(this.peekChar()){case"^":case"$":case"\\":case".":case"*":case"+":case"?":case"(":case")":case"[":case"|":case"/":case`
`:case"\r":case"\u2028":case"\u2029":return!1;default:return!0}},t.prototype.parseHexDigits=function(m){for(var y="",_=0;_<m;_++){var x=this.popChar();if(n.test(x)===!1)throw Error("Expecting a HexDecimal digits");y+=x}var v=parseInt(y,16);return{type:"Character",value:v}},t.prototype.peekChar=function(m){return m===void 0&&(m=0),this.input[this.idx+m]},t.prototype.popChar=function(){var m=this.peekChar(0);return this.consumeChar(),m},t.prototype.consumeChar=function(m){if(m!==void 0&&this.input[this.idx]!==m)throw Error("Expected: '"+m+"' but found: '"+this.input[this.idx]+"' at offset: "+this.idx);if(this.idx>=this.input.length)throw Error("Unexpected end of input");this.idx++},t.prototype.loc=function(m){return{begin:m,end:this.idx}};var n=/[0-9a-fA-F]/,i=/[0-9]/,r=/[1-9]/;function s(m){return m.charCodeAt(0)}function c(m,y){m.length!==void 0?m.forEach(function(_){y.push(_)}):y.push(m)}function l(m,y){if(m[y]===!0)throw"duplicate flag "+y;m[y]=!0}function a(m){if(m===void 0)throw Error("Internal Error - Should never get here!")}function u(){throw Error("Internal Error - Should never get here!")}var h,f=[];for(h=s("0");h<=s("9");h++)f.push(h);var d=[s("_")].concat(f);for(h=s("a");h<=s("z");h++)d.push(h);for(h=s("A");h<=s("Z");h++)d.push(h);var p=[s(" "),s("\f"),s(`
`),s("\r"),s("	"),s("\v"),s("	"),s(" "),s(" "),s(" "),s(" "),s(" "),s(" "),s(" "),s(" "),s(" "),s(" "),s(" "),s(" "),s(" "),s("\u2028"),s("\u2029"),s(" "),s(" "),s("　"),s("\uFEFF")];function g(){}return g.prototype.visitChildren=function(m){for(var y in m){var _=m[y];m.hasOwnProperty(y)&&(_.type!==void 0?this.visit(_):Array.isArray(_)&&_.forEach(function(x){this.visit(x)},this))}},g.prototype.visit=function(m){switch(m.type){case"Pattern":this.visitPattern(m);break;case"Flags":this.visitFlags(m);break;case"Disjunction":this.visitDisjunction(m);break;case"Alternative":this.visitAlternative(m);break;case"StartAnchor":this.visitStartAnchor(m);break;case"EndAnchor":this.visitEndAnchor(m);break;case"WordBoundary":this.visitWordBoundary(m);break;case"NonWordBoundary":this.visitNonWordBoundary(m);break;case"Lookahead":this.visitLookahead(m);break;case"NegativeLookahead":this.visitNegativeLookahead(m);break;case"Character":this.visitCharacter(m);break;case"Set":this.visitSet(m);break;case"Group":this.visitGroup(m);break;case"GroupBackReference":this.visitGroupBackReference(m);break;case"Quantifier":this.visitQuantifier(m);break}this.visitChildren(m)},g.prototype.visitPattern=function(m){},g.prototype.visitFlags=function(m){},g.prototype.visitDisjunction=function(m){},g.prototype.visitAlternative=function(m){},g.prototype.visitStartAnchor=function(m){},g.prototype.visitEndAnchor=function(m){},g.prototype.visitWordBoundary=function(m){},g.prototype.visitNonWordBoundary=function(m){},g.prototype.visitLookahead=function(m){},g.prototype.visitNegativeLookahead=function(m){},g.prototype.visitCharacter=function(m){},g.prototype.visitSet=function(m){},g.prototype.visitGroup=function(m){},g.prototype.visitGroupBackReference=function(m){},g.prototype.visitQuantifier=function(m){},{RegExpParser:t,BaseRegExpVisitor:g,VERSION:"0.5.0"}})}),Ha=Xe(o=>{"use strict";Object.defineProperty(o,"__esModule",{value:!0}),o.clearRegExpParserCache=o.getRegExpAst=void 0;var e=Ga(),t={},n=new e.RegExpParser;function i(s){var c=s.toString();if(t.hasOwnProperty(c))return t[c];var l=n.pattern(c);return t[c]=l,l}o.getRegExpAst=i;function r(){t={}}o.clearRegExpParserCache=r}),Qp=Xe(o=>{"use strict";var e=o&&o.__extends||function(){var g=function(m,y){return g=Object.setPrototypeOf||{__proto__:[]}instanceof Array&&function(_,x){_.__proto__=x}||function(_,x){for(var v in x)Object.prototype.hasOwnProperty.call(x,v)&&(_[v]=x[v])},g(m,y)};return function(m,y){if(typeof y!="function"&&y!==null)throw new TypeError("Class extends value "+String(y)+" is not a constructor or null");g(m,y);function _(){this.constructor=m}m.prototype=y===null?Object.create(y):(_.prototype=y.prototype,new _)}}();Object.defineProperty(o,"__esModule",{value:!0}),o.canMatchCharCode=o.firstCharOptimizedIndices=o.getOptimizedStartCodesIndices=o.failedOptimizationPrefixMsg=void 0;var t=Ga(),n=dt(),i=Ha(),r=Jl(),s="Complement Sets are not supported for first char optimization";o.failedOptimizationPrefixMsg=`Unable to use "first char" lexer optimizations:
`;function c(g,m){m===void 0&&(m=!1);try{var y=i.getRegExpAst(g),_=l(y.value,{},y.flags.ignoreCase);return _}catch(v){if(v.message===s)m&&n.PRINT_WARNING(""+o.failedOptimizationPrefixMsg+("	Unable to optimize: < "+g.toString()+` >
`)+`	Complement Sets cannot be automatically optimized.
	This will disable the lexer's first char optimizations.
	See: https://chevrotain.io/docs/guide/resolving_lexer_errors.html#COMPLEMENT for details.`);else{var x="";m&&(x=`
	This will disable the lexer's first char optimizations.
	See: https://chevrotain.io/docs/guide/resolving_lexer_errors.html#REGEXP_PARSING for details.`),n.PRINT_ERROR(o.failedOptimizationPrefixMsg+`
`+("	Failed parsing: < "+g.toString()+` >
`)+("	Using the regexp-to-ast library version: "+t.VERSION+`
`)+"	Please open an issue at: https://github.com/bd82/regexp-to-ast/issues"+x)}}return[]}o.getOptimizedStartCodesIndices=c;function l(g,m,y){switch(g.type){case"Disjunction":for(var _=0;_<g.value.length;_++)l(g.value[_],m,y);break;case"Alternative":for(var x=g.value,_=0;_<x.length;_++){var v=x[_];switch(v.type){case"EndAnchor":case"GroupBackReference":case"Lookahead":case"NegativeLookahead":case"StartAnchor":case"WordBoundary":case"NonWordBoundary":continue}var T=v;switch(T.type){case"Character":a(T.value,m,y);break;case"Set":if(T.complement===!0)throw Error(s);n.forEach(T.value,function(w){if(typeof w=="number")a(w,m,y);else{var E=w;if(y===!0)for(var D=E.from;D<=E.to;D++)a(D,m,y);else{for(var D=E.from;D<=E.to&&D<r.minOptimizationVal;D++)a(D,m,y);if(E.to>=r.minOptimizationVal)for(var N=E.from>=r.minOptimizationVal?E.from:r.minOptimizationVal,O=E.to,B=r.charCodeToOptimizedIndex(N),k=r.charCodeToOptimizedIndex(O),Y=B;Y<=k;Y++)m[Y]=Y}}});break;case"Group":l(T.value,m,y);break;default:throw Error("Non Exhaustive Match")}var I=T.quantifier!==void 0&&T.quantifier.atLeast===0;if(T.type==="Group"&&f(T)===!1||T.type!=="Group"&&I===!1)break}break;default:throw Error("non exhaustive match!")}return n.values(m)}o.firstCharOptimizedIndices=l;function a(g,m,y){var _=r.charCodeToOptimizedIndex(g);m[_]=_,y===!0&&u(g,m)}function u(g,m){var y=String.fromCharCode(g),_=y.toUpperCase();if(_!==y){var x=r.charCodeToOptimizedIndex(_.charCodeAt(0));m[x]=x}else{var v=y.toLowerCase();if(v!==y){var x=r.charCodeToOptimizedIndex(v.charCodeAt(0));m[x]=x}}}function h(g,m){return n.find(g.value,function(y){if(typeof y=="number")return n.contains(m,y);var _=y;return n.find(m,function(x){return _.from<=x&&x<=_.to})!==void 0})}function f(g){return g.quantifier&&g.quantifier.atLeast===0?!0:g.value?n.isArray(g.value)?n.every(g.value,f):f(g.value):!1}var d=function(g){e(m,g);function m(y){var _=g.call(this)||this;return _.targetCharCodes=y,_.found=!1,_}return m.prototype.visitChildren=function(y){if(this.found!==!0){switch(y.type){case"Lookahead":this.visitLookahead(y);return;case"NegativeLookahead":this.visitNegativeLookahead(y);return}g.prototype.visitChildren.call(this,y)}},m.prototype.visitCharacter=function(y){n.contains(this.targetCharCodes,y.value)&&(this.found=!0)},m.prototype.visitSet=function(y){y.complement?h(y,this.targetCharCodes)===void 0&&(this.found=!0):h(y,this.targetCharCodes)!==void 0&&(this.found=!0)},m}(t.BaseRegExpVisitor);function p(g,m){if(m instanceof RegExp){var y=i.getRegExpAst(m),_=new d(g);return _.visit(y),_.found}else return n.find(m,function(x){return n.contains(g,x.charCodeAt(0))})!==void 0}o.canMatchCharCode=p}),Jl=Xe(o=>{"use strict";var e=o&&o.__extends||function(){var W=function(R,P){return W=Object.setPrototypeOf||{__proto__:[]}instanceof Array&&function(V,q){V.__proto__=q}||function(V,q){for(var $ in q)Object.prototype.hasOwnProperty.call(q,$)&&(V[$]=q[$])},W(R,P)};return function(R,P){if(typeof P!="function"&&P!==null)throw new TypeError("Class extends value "+String(P)+" is not a constructor or null");W(R,P);function V(){this.constructor=R}R.prototype=P===null?Object.create(P):(V.prototype=P.prototype,new V)}}();Object.defineProperty(o,"__esModule",{value:!0}),o.charCodeToOptimizedIndex=o.minOptimizationVal=o.buildLineBreakIssueMessage=o.LineTerminatorOptimizedTester=o.isShortPattern=o.isCustomPattern=o.cloneEmptyGroups=o.performWarningRuntimeChecks=o.performRuntimeChecks=o.addStickyFlag=o.addStartOfInput=o.findUnreachablePatterns=o.findModesThatDoNotExist=o.findInvalidGroupType=o.findDuplicatePatterns=o.findUnsupportedFlags=o.findStartOfInputAnchor=o.findEmptyMatchRegExps=o.findEndOfInputAnchor=o.findInvalidPatterns=o.findMissingPatterns=o.validatePatterns=o.analyzeTokenTypes=o.enableSticky=o.disableSticky=o.SUPPORT_STICKY=o.MODES=o.DEFAULT_MODE=void 0;var t=Ga(),n=Fs(),i=dt(),r=Qp(),s=Ha(),c="PATTERN";o.DEFAULT_MODE="defaultMode",o.MODES="modes",o.SUPPORT_STICKY=typeof new RegExp("(?:)").sticky=="boolean";function l(){o.SUPPORT_STICKY=!1}o.disableSticky=l;function a(){o.SUPPORT_STICKY=!0}o.enableSticky=a;function u(W,R){R=i.defaults(R,{useSticky:o.SUPPORT_STICKY,debug:!1,safeMode:!1,positionTracking:"full",lineTerminatorCharacters:["\r",`
`],tracer:function(z,F){return F()}});var P=R.tracer;P("initCharCodeToOptimizedIndexMap",function(){he()});var V;P("Reject Lexer.NA",function(){V=i.reject(W,function(z){return z[c]===n.Lexer.NA})});var q=!1,$;P("Transform Patterns",function(){q=!1,$=i.map(V,function(z){var F=z[c];if(i.isRegExp(F)){var U=F.source;return U.length===1&&U!=="^"&&U!=="$"&&U!=="."&&!F.ignoreCase?U:U.length===2&&U[0]==="\\"&&!i.contains(["d","D","s","S","t","r","n","t","0","c","b","B","f","v","w","W"],U[1])?U[1]:R.useSticky?O(F):N(F)}else{if(i.isFunction(F))return q=!0,{exec:F};if(i.has(F,"exec"))return q=!0,F;if(typeof F=="string"){if(F.length===1)return F;var Z=F.replace(/[\\^$.*+?()[\]{}|]/g,"\\$&"),G=new RegExp(Z);return R.useSticky?O(G):N(G)}else throw Error("non exhaustive match")}})});var ie,ae,de,fe,xe;P("misc mapping",function(){ie=i.map(V,function(z){return z.tokenTypeIdx}),ae=i.map(V,function(z){var F=z.GROUP;if(F!==n.Lexer.SKIPPED){if(i.isString(F))return F;if(i.isUndefined(F))return!1;throw Error("non exhaustive match")}}),de=i.map(V,function(z){var F=z.LONGER_ALT;if(F){var U=i.indexOf(V,F);return U}}),fe=i.map(V,function(z){return z.PUSH_MODE}),xe=i.map(V,function(z){return i.has(z,"POP_MODE")})});var Ce;P("Line Terminator Handling",function(){var z=re(R.lineTerminatorCharacters);Ce=i.map(V,function(F){return!1}),R.positionTracking!=="onlyOffset"&&(Ce=i.map(V,function(F){if(i.has(F,"LINE_BREAKS"))return F.LINE_BREAKS;if(J(F,z)===!1)return r.canMatchCharCode(z,F.PATTERN)}))});var ge,st,Ke,nt;P("Misc Mapping #2",function(){ge=i.map(V,X),st=i.map($,j),Ke=i.reduce(V,function(z,F){var U=F.GROUP;return i.isString(U)&&U!==n.Lexer.SKIPPED&&(z[U]=[]),z},{}),nt=i.map($,function(z,F){return{pattern:$[F],longerAlt:de[F],canLineTerminator:Ce[F],isCustom:ge[F],short:st[F],group:ae[F],push:fe[F],pop:xe[F],tokenTypeIdx:ie[F],tokenType:V[F]}})});var Ze=!0,Ge=[];return R.safeMode||P("First Char Optimization",function(){Ge=i.reduce(V,function(z,F,U){if(typeof F.PATTERN=="string"){var Z=F.PATTERN.charCodeAt(0),G=te(Z);se(z,G,nt[U])}else if(i.isArray(F.START_CHARS_HINT)){var ee;i.forEach(F.START_CHARS_HINT,function(ne){var ce=typeof ne=="string"?ne.charCodeAt(0):ne,pe=te(ce);ee!==pe&&(ee=pe,se(z,pe,nt[U]))})}else if(i.isRegExp(F.PATTERN))if(F.PATTERN.unicode)Ze=!1,R.ensureOptimizations&&i.PRINT_ERROR(""+r.failedOptimizationPrefixMsg+("	Unable to analyze < "+F.PATTERN.toString()+` > pattern.
`)+`	The regexp unicode flag is not currently supported by the regexp-to-ast library.
	This will disable the lexer's first char optimizations.
	For details See: https://chevrotain.io/docs/guide/resolving_lexer_errors.html#UNICODE_OPTIMIZE`);else{var Q=r.getOptimizedStartCodesIndices(F.PATTERN,R.ensureOptimizations);i.isEmpty(Q)&&(Ze=!1),i.forEach(Q,function(ne){se(z,ne,nt[U])})}else R.ensureOptimizations&&i.PRINT_ERROR(""+r.failedOptimizationPrefixMsg+("	TokenType: <"+F.name+`> is using a custom token pattern without providing <start_chars_hint> parameter.
`)+`	This will disable the lexer's first char optimizations.
	For details See: https://chevrotain.io/docs/guide/resolving_lexer_errors.html#CUSTOM_OPTIMIZE`),Ze=!1;return z},[])}),P("ArrayPacking",function(){Ge=i.packArray(Ge)}),{emptyGroups:Ke,patternIdxToConfig:nt,charCodeToPatternIdxToConfig:Ge,hasCustom:q,canBeOptimized:Ze}}o.analyzeTokenTypes=u;function h(W,R){var P=[],V=d(W);P=P.concat(V.errors);var q=p(V.valid),$=q.valid;return P=P.concat(q.errors),P=P.concat(f($)),P=P.concat(I($)),P=P.concat(S($,R)),P=P.concat(w($)),P}o.validatePatterns=h;function f(W){var R=[],P=i.filter(W,function(V){return i.isRegExp(V[c])});return R=R.concat(m(P)),R=R.concat(x(P)),R=R.concat(v(P)),R=R.concat(T(P)),R=R.concat(y(P)),R}function d(W){var R=i.filter(W,function(q){return!i.has(q,c)}),P=i.map(R,function(q){return{message:"Token Type: ->"+q.name+"<- missing static 'PATTERN' property",type:n.LexerDefinitionErrorType.MISSING_PATTERN,tokenTypes:[q]}}),V=i.difference(W,R);return{errors:P,valid:V}}o.findMissingPatterns=d;function p(W){var R=i.filter(W,function(q){var $=q[c];return!i.isRegExp($)&&!i.isFunction($)&&!i.has($,"exec")&&!i.isString($)}),P=i.map(R,function(q){return{message:"Token Type: ->"+q.name+"<- static 'PATTERN' can only be a RegExp, a Function matching the {CustomPatternMatcherFunc} type or an Object matching the {ICustomPattern} interface.",type:n.LexerDefinitionErrorType.INVALID_PATTERN,tokenTypes:[q]}}),V=i.difference(W,R);return{errors:P,valid:V}}o.findInvalidPatterns=p;var g=/[^\\][\$]/;function m(W){var R=function(q){e($,q);function $(){var ie=q!==null&&q.apply(this,arguments)||this;return ie.found=!1,ie}return $.prototype.visitEndAnchor=function(ie){this.found=!0},$}(t.BaseRegExpVisitor),P=i.filter(W,function(q){var $=q[c];try{var ie=s.getRegExpAst($),ae=new R;return ae.visit(ie),ae.found}catch{return g.test($.source)}}),V=i.map(P,function(q){return{message:`Unexpected RegExp Anchor Error:
	Token Type: ->`+q.name+`<- static 'PATTERN' cannot contain end of input anchor '$'
	See chevrotain.io/docs/guide/resolving_lexer_errors.html#ANCHORS	for details.`,type:n.LexerDefinitionErrorType.EOI_ANCHOR_FOUND,tokenTypes:[q]}});return V}o.findEndOfInputAnchor=m;function y(W){var R=i.filter(W,function(V){var q=V[c];return q.test("")}),P=i.map(R,function(V){return{message:"Token Type: ->"+V.name+"<- static 'PATTERN' must not match an empty string",type:n.LexerDefinitionErrorType.EMPTY_MATCH_PATTERN,tokenTypes:[V]}});return P}o.findEmptyMatchRegExps=y;var _=/[^\\[][\^]|^\^/;function x(W){var R=function(q){e($,q);function $(){var ie=q!==null&&q.apply(this,arguments)||this;return ie.found=!1,ie}return $.prototype.visitStartAnchor=function(ie){this.found=!0},$}(t.BaseRegExpVisitor),P=i.filter(W,function(q){var $=q[c];try{var ie=s.getRegExpAst($),ae=new R;return ae.visit(ie),ae.found}catch{return _.test($.source)}}),V=i.map(P,function(q){return{message:`Unexpected RegExp Anchor Error:
	Token Type: ->`+q.name+`<- static 'PATTERN' cannot contain start of input anchor '^'
	See https://chevrotain.io/docs/guide/resolving_lexer_errors.html#ANCHORS	for details.`,type:n.LexerDefinitionErrorType.SOI_ANCHOR_FOUND,tokenTypes:[q]}});return V}o.findStartOfInputAnchor=x;function v(W){var R=i.filter(W,function(V){var q=V[c];return q instanceof RegExp&&(q.multiline||q.global)}),P=i.map(R,function(V){return{message:"Token Type: ->"+V.name+"<- static 'PATTERN' may NOT contain global('g') or multiline('m')",type:n.LexerDefinitionErrorType.UNSUPPORTED_FLAGS_FOUND,tokenTypes:[V]}});return P}o.findUnsupportedFlags=v;function T(W){var R=[],P=i.map(W,function($){return i.reduce(W,function(ie,ae){return $.PATTERN.source===ae.PATTERN.source&&!i.contains(R,ae)&&ae.PATTERN!==n.Lexer.NA&&(R.push(ae),ie.push(ae)),ie},[])});P=i.compact(P);var V=i.filter(P,function($){return $.length>1}),q=i.map(V,function($){var ie=i.map($,function(de){return de.name}),ae=i.first($).PATTERN;return{message:"The same RegExp pattern ->"+ae+"<-"+("has been used in all of the following Token Types: "+ie.join(", ")+" <-"),type:n.LexerDefinitionErrorType.DUPLICATE_PATTERNS_FOUND,tokenTypes:$}});return q}o.findDuplicatePatterns=T;function I(W){var R=i.filter(W,function(V){if(!i.has(V,"GROUP"))return!1;var q=V.GROUP;return q!==n.Lexer.SKIPPED&&q!==n.Lexer.NA&&!i.isString(q)}),P=i.map(R,function(V){return{message:"Token Type: ->"+V.name+"<- static 'GROUP' can only be Lexer.SKIPPED/Lexer.NA/A String",type:n.LexerDefinitionErrorType.INVALID_GROUP_TYPE_FOUND,tokenTypes:[V]}});return P}o.findInvalidGroupType=I;function S(W,R){var P=i.filter(W,function(q){return q.PUSH_MODE!==void 0&&!i.contains(R,q.PUSH_MODE)}),V=i.map(P,function(q){var $="Token Type: ->"+q.name+"<- static 'PUSH_MODE' value cannot refer to a Lexer Mode ->"+q.PUSH_MODE+"<-which does not exist";return{message:$,type:n.LexerDefinitionErrorType.PUSH_MODE_DOES_NOT_EXIST,tokenTypes:[q]}});return V}o.findModesThatDoNotExist=S;function w(W){var R=[],P=i.reduce(W,function(V,q,$){var ie=q.PATTERN;return ie===n.Lexer.NA||(i.isString(ie)?V.push({str:ie,idx:$,tokenType:q}):i.isRegExp(ie)&&D(ie)&&V.push({str:ie.source,idx:$,tokenType:q})),V},[]);return i.forEach(W,function(V,q){i.forEach(P,function($){var ie=$.str,ae=$.idx,de=$.tokenType;if(q<ae&&E(ie,V.PATTERN)){var fe="Token: ->"+de.name+`<- can never be matched.
`+("Because it appears AFTER the Token Type ->"+V.name+"<-")+`in the lexer's definition.
See https://chevrotain.io/docs/guide/resolving_lexer_errors.html#UNREACHABLE`;R.push({message:fe,type:n.LexerDefinitionErrorType.UNREACHABLE_PATTERN,tokenTypes:[V,de]})}})}),R}o.findUnreachablePatterns=w;function E(W,R){if(i.isRegExp(R)){var P=R.exec(W);return P!==null&&P.index===0}else{if(i.isFunction(R))return R(W,0,[],{});if(i.has(R,"exec"))return R.exec(W,0,[],{});if(typeof R=="string")return R===W;throw Error("non exhaustive match")}}function D(W){var R=[".","\\","[","]","|","^","$","(",")","?","*","+","{"];return i.find(R,function(P){return W.source.indexOf(P)!==-1})===void 0}function N(W){var R=W.ignoreCase?"i":"";return new RegExp("^(?:"+W.source+")",R)}o.addStartOfInput=N;function O(W){var R=W.ignoreCase?"iy":"y";return new RegExp(""+W.source,R)}o.addStickyFlag=O;function B(W,R,P){var V=[];return i.has(W,o.DEFAULT_MODE)||V.push({message:"A MultiMode Lexer cannot be initialized without a <"+o.DEFAULT_MODE+`> property in its definition
`,type:n.LexerDefinitionErrorType.MULTI_MODE_LEXER_WITHOUT_DEFAULT_MODE}),i.has(W,o.MODES)||V.push({message:"A MultiMode Lexer cannot be initialized without a <"+o.MODES+`> property in its definition
`,type:n.LexerDefinitionErrorType.MULTI_MODE_LEXER_WITHOUT_MODES_PROPERTY}),i.has(W,o.MODES)&&i.has(W,o.DEFAULT_MODE)&&!i.has(W.modes,W.defaultMode)&&V.push({message:"A MultiMode Lexer cannot be initialized with a "+o.DEFAULT_MODE+": <"+W.defaultMode+`>which does not exist
`,type:n.LexerDefinitionErrorType.MULTI_MODE_LEXER_DEFAULT_MODE_VALUE_DOES_NOT_EXIST}),i.has(W,o.MODES)&&i.forEach(W.modes,function(q,$){i.forEach(q,function(ie,ae){i.isUndefined(ie)&&V.push({message:"A Lexer cannot be initialized using an undefined Token Type. Mode:"+("<"+$+"> at index: <"+ae+`>
`),type:n.LexerDefinitionErrorType.LEXER_DEFINITION_CANNOT_CONTAIN_UNDEFINED})})}),V}o.performRuntimeChecks=B;function k(W,R,P){var V=[],q=!1,$=i.compact(i.flatten(i.mapValues(W.modes,function(de){return de}))),ie=i.reject($,function(de){return de[c]===n.Lexer.NA}),ae=re(P);return R&&i.forEach(ie,function(de){var fe=J(de,ae);if(fe!==!1){var xe=K(de,fe),Ce={message:xe,type:fe.issue,tokenType:de};V.push(Ce)}else i.has(de,"LINE_BREAKS")?de.LINE_BREAKS===!0&&(q=!0):r.canMatchCharCode(ae,de.PATTERN)&&(q=!0)}),R&&!q&&V.push({message:`Warning: No LINE_BREAKS Found.
	This Lexer has been defined to track line and column information,
	But none of the Token Types can be identified as matching a line terminator.
	See https://chevrotain.io/docs/guide/resolving_lexer_errors.html#LINE_BREAKS
	for details.`,type:n.LexerDefinitionErrorType.NO_LINE_BREAKS_FLAGS}),V}o.performWarningRuntimeChecks=k;function Y(W){var R={},P=i.keys(W);return i.forEach(P,function(V){var q=W[V];if(i.isArray(q))R[V]=[];else throw Error("non exhaustive match")}),R}o.cloneEmptyGroups=Y;function X(W){var R=W.PATTERN;if(i.isRegExp(R))return!1;if(i.isFunction(R)||i.has(R,"exec"))return!0;if(i.isString(R))return!1;throw Error("non exhaustive match")}o.isCustomPattern=X;function j(W){return i.isString(W)&&W.length===1?W.charCodeAt(0):!1}o.isShortPattern=j,o.LineTerminatorOptimizedTester={test:function(W){for(var R=W.length,P=this.lastIndex;P<R;P++){var V=W.charCodeAt(P);if(V===10)return this.lastIndex=P+1,!0;if(V===13)return W.charCodeAt(P+1)===10?this.lastIndex=P+2:this.lastIndex=P+1,!0}return!1},lastIndex:0};function J(W,R){if(i.has(W,"LINE_BREAKS"))return!1;if(i.isRegExp(W.PATTERN)){try{r.canMatchCharCode(R,W.PATTERN)}catch(P){return{issue:n.LexerDefinitionErrorType.IDENTIFY_TERMINATOR,errMsg:P.message}}return!1}else{if(i.isString(W.PATTERN))return!1;if(X(W))return{issue:n.LexerDefinitionErrorType.CUSTOM_LINE_BREAK};throw Error("non exhaustive match")}}function K(W,R){if(R.issue===n.LexerDefinitionErrorType.IDENTIFY_TERMINATOR)return`Warning: unable to identify line terminator usage in pattern.
`+("	The problem is in the <"+W.name+`> Token Type
`)+("	 Root cause: "+R.errMsg+`.
`)+"	For details See: https://chevrotain.io/docs/guide/resolving_lexer_errors.html#IDENTIFY_TERMINATOR";if(R.issue===n.LexerDefinitionErrorType.CUSTOM_LINE_BREAK)return`Warning: A Custom Token Pattern should specify the <line_breaks> option.
`+("	The problem is in the <"+W.name+`> Token Type
`)+"	For details See: https://chevrotain.io/docs/guide/resolving_lexer_errors.html#CUSTOM_LINE_BREAK";throw Error("non exhaustive match")}o.buildLineBreakIssueMessage=K;function re(W){var R=i.map(W,function(P){return i.isString(P)&&P.length>0?P.charCodeAt(0):P});return R}function se(W,R,P){W[R]===void 0?W[R]=[P]:W[R].push(P)}o.minOptimizationVal=256;var le=[];function te(W){return W<o.minOptimizationVal?W:le[W]}o.charCodeToOptimizedIndex=te;function he(){if(i.isEmpty(le)){le=new Array(65536);for(var W=0;W<65536;W++)le[W]=W>255?255+~~(W/255):W}}}),Lr=Xe(o=>{"use strict";Object.defineProperty(o,"__esModule",{value:!0}),o.isTokenType=o.hasExtendingTokensTypesMapProperty=o.hasExtendingTokensTypesProperty=o.hasCategoriesProperty=o.hasShortKeyProperty=o.singleAssignCategoriesToksMap=o.assignCategoriesMapProp=o.assignCategoriesTokensProp=o.assignTokenDefaultProps=o.expandCategories=o.augmentTokenTypes=o.tokenIdxToClass=o.tokenShortNameIdx=o.tokenStructuredMatcherNoCategories=o.tokenStructuredMatcher=void 0;var e=dt();function t(g,m){var y=g.tokenTypeIdx;return y===m.tokenTypeIdx?!0:m.isParent===!0&&m.categoryMatchesMap[y]===!0}o.tokenStructuredMatcher=t;function n(g,m){return g.tokenTypeIdx===m.tokenTypeIdx}o.tokenStructuredMatcherNoCategories=n,o.tokenShortNameIdx=1,o.tokenIdxToClass={};function i(g){var m=r(g);s(m),l(m),c(m),e.forEach(m,function(y){y.isParent=y.categoryMatches.length>0})}o.augmentTokenTypes=i;function r(g){for(var m=e.cloneArr(g),y=g,_=!0;_;){y=e.compact(e.flatten(e.map(y,function(v){return v.CATEGORIES})));var x=e.difference(y,m);m=m.concat(x),e.isEmpty(x)?_=!1:y=x}return m}o.expandCategories=r;function s(g){e.forEach(g,function(m){u(m)||(o.tokenIdxToClass[o.tokenShortNameIdx]=m,m.tokenTypeIdx=o.tokenShortNameIdx++),h(m)&&!e.isArray(m.CATEGORIES)&&(m.CATEGORIES=[m.CATEGORIES]),h(m)||(m.CATEGORIES=[]),f(m)||(m.categoryMatches=[]),d(m)||(m.categoryMatchesMap={})})}o.assignTokenDefaultProps=s;function c(g){e.forEach(g,function(m){m.categoryMatches=[],e.forEach(m.categoryMatchesMap,function(y,_){m.categoryMatches.push(o.tokenIdxToClass[_].tokenTypeIdx)})})}o.assignCategoriesTokensProp=c;function l(g){e.forEach(g,function(m){a([],m)})}o.assignCategoriesMapProp=l;function a(g,m){e.forEach(g,function(y){m.categoryMatchesMap[y.tokenTypeIdx]=!0}),e.forEach(m.CATEGORIES,function(y){var _=g.concat(m);e.contains(_,y)||a(_,y)})}o.singleAssignCategoriesToksMap=a;function u(g){return e.has(g,"tokenTypeIdx")}o.hasShortKeyProperty=u;function h(g){return e.has(g,"CATEGORIES")}o.hasCategoriesProperty=h;function f(g){return e.has(g,"categoryMatches")}o.hasExtendingTokensTypesProperty=f;function d(g){return e.has(g,"categoryMatchesMap")}o.hasExtendingTokensTypesMapProperty=d;function p(g){return e.has(g,"tokenTypeIdx")}o.isTokenType=p}),$l=Xe(o=>{"use strict";Object.defineProperty(o,"__esModule",{value:!0}),o.defaultLexerErrorProvider=void 0,o.defaultLexerErrorProvider={buildUnableToPopLexerModeMessage:function(e){return"Unable to pop Lexer Mode after encountering Token ->"+e.image+"<- The Mode Stack is empty"},buildUnexpectedCharactersMessage:function(e,t,n,i,r){return"unexpected character: ->"+e.charAt(t)+"<- at offset: "+t+","+(" skipped "+n+" characters.")}}}),Fs=Xe(o=>{"use strict";Object.defineProperty(o,"__esModule",{value:!0}),o.Lexer=o.LexerDefinitionErrorType=void 0;var e=Jl(),t=dt(),n=Lr(),i=$l(),r=Ha(),s;(function(a){a[a.MISSING_PATTERN=0]="MISSING_PATTERN",a[a.INVALID_PATTERN=1]="INVALID_PATTERN",a[a.EOI_ANCHOR_FOUND=2]="EOI_ANCHOR_FOUND",a[a.UNSUPPORTED_FLAGS_FOUND=3]="UNSUPPORTED_FLAGS_FOUND",a[a.DUPLICATE_PATTERNS_FOUND=4]="DUPLICATE_PATTERNS_FOUND",a[a.INVALID_GROUP_TYPE_FOUND=5]="INVALID_GROUP_TYPE_FOUND",a[a.PUSH_MODE_DOES_NOT_EXIST=6]="PUSH_MODE_DOES_NOT_EXIST",a[a.MULTI_MODE_LEXER_WITHOUT_DEFAULT_MODE=7]="MULTI_MODE_LEXER_WITHOUT_DEFAULT_MODE",a[a.MULTI_MODE_LEXER_WITHOUT_MODES_PROPERTY=8]="MULTI_MODE_LEXER_WITHOUT_MODES_PROPERTY",a[a.MULTI_MODE_LEXER_DEFAULT_MODE_VALUE_DOES_NOT_EXIST=9]="MULTI_MODE_LEXER_DEFAULT_MODE_VALUE_DOES_NOT_EXIST",a[a.LEXER_DEFINITION_CANNOT_CONTAIN_UNDEFINED=10]="LEXER_DEFINITION_CANNOT_CONTAIN_UNDEFINED",a[a.SOI_ANCHOR_FOUND=11]="SOI_ANCHOR_FOUND",a[a.EMPTY_MATCH_PATTERN=12]="EMPTY_MATCH_PATTERN",a[a.NO_LINE_BREAKS_FLAGS=13]="NO_LINE_BREAKS_FLAGS",a[a.UNREACHABLE_PATTERN=14]="UNREACHABLE_PATTERN",a[a.IDENTIFY_TERMINATOR=15]="IDENTIFY_TERMINATOR",a[a.CUSTOM_LINE_BREAK=16]="CUSTOM_LINE_BREAK"})(s=o.LexerDefinitionErrorType||(o.LexerDefinitionErrorType={}));var c={deferDefinitionErrorsHandling:!1,positionTracking:"full",lineTerminatorsPattern:/\n|\r\n?/g,lineTerminatorCharacters:[`
`,"\r"],ensureOptimizations:!1,safeMode:!1,errorMessageProvider:i.defaultLexerErrorProvider,traceInitPerf:!1,skipValidations:!1};Object.freeze(c);var l=function(){function a(u,h){var f=this;if(h===void 0&&(h=c),this.lexerDefinition=u,this.lexerDefinitionErrors=[],this.lexerDefinitionWarning=[],this.patternIdxToConfig={},this.charCodeToPatternIdxToConfig={},this.modes=[],this.emptyGroups={},this.config=void 0,this.trackStartLines=!0,this.trackEndLines=!0,this.hasCustom=!1,this.canModeBeOptimized={},typeof h=="boolean")throw Error(`The second argument to the Lexer constructor is now an ILexerConfig Object.
a boolean 2nd argument is no longer supported`);this.config=t.merge(c,h);var d=this.config.traceInitPerf;d===!0?(this.traceInitMaxIdent=1/0,this.traceInitPerf=!0):typeof d=="number"&&(this.traceInitMaxIdent=d,this.traceInitPerf=!0),this.traceInitIndent=-1,this.TRACE_INIT("Lexer Constructor",function(){var p,g=!0;f.TRACE_INIT("Lexer Config handling",function(){if(f.config.lineTerminatorsPattern===c.lineTerminatorsPattern)f.config.lineTerminatorsPattern=e.LineTerminatorOptimizedTester;else if(f.config.lineTerminatorCharacters===c.lineTerminatorCharacters)throw Error(`Error: Missing <lineTerminatorCharacters> property on the Lexer config.
	For details See: https://chevrotain.io/docs/guide/resolving_lexer_errors.html#MISSING_LINE_TERM_CHARS`);if(h.safeMode&&h.ensureOptimizations)throw Error('"safeMode" and "ensureOptimizations" flags are mutually exclusive.');f.trackStartLines=/full|onlyStart/i.test(f.config.positionTracking),f.trackEndLines=/full/i.test(f.config.positionTracking),t.isArray(u)?(p={modes:{}},p.modes[e.DEFAULT_MODE]=t.cloneArr(u),p[e.DEFAULT_MODE]=e.DEFAULT_MODE):(g=!1,p=t.cloneObj(u))}),f.config.skipValidations===!1&&(f.TRACE_INIT("performRuntimeChecks",function(){f.lexerDefinitionErrors=f.lexerDefinitionErrors.concat(e.performRuntimeChecks(p,f.trackStartLines,f.config.lineTerminatorCharacters))}),f.TRACE_INIT("performWarningRuntimeChecks",function(){f.lexerDefinitionWarning=f.lexerDefinitionWarning.concat(e.performWarningRuntimeChecks(p,f.trackStartLines,f.config.lineTerminatorCharacters))})),p.modes=p.modes?p.modes:{},t.forEach(p.modes,function(x,v){p.modes[v]=t.reject(x,function(T){return t.isUndefined(T)})});var m=t.keys(p.modes);if(t.forEach(p.modes,function(x,v){f.TRACE_INIT("Mode: <"+v+"> processing",function(){if(f.modes.push(v),f.config.skipValidations===!1&&f.TRACE_INIT("validatePatterns",function(){f.lexerDefinitionErrors=f.lexerDefinitionErrors.concat(e.validatePatterns(x,m))}),t.isEmpty(f.lexerDefinitionErrors)){n.augmentTokenTypes(x);var T;f.TRACE_INIT("analyzeTokenTypes",function(){T=e.analyzeTokenTypes(x,{lineTerminatorCharacters:f.config.lineTerminatorCharacters,positionTracking:h.positionTracking,ensureOptimizations:h.ensureOptimizations,safeMode:h.safeMode,tracer:f.TRACE_INIT.bind(f)})}),f.patternIdxToConfig[v]=T.patternIdxToConfig,f.charCodeToPatternIdxToConfig[v]=T.charCodeToPatternIdxToConfig,f.emptyGroups=t.merge(f.emptyGroups,T.emptyGroups),f.hasCustom=T.hasCustom||f.hasCustom,f.canModeBeOptimized[v]=T.canBeOptimized}})}),f.defaultMode=p.defaultMode,!t.isEmpty(f.lexerDefinitionErrors)&&!f.config.deferDefinitionErrorsHandling){var y=t.map(f.lexerDefinitionErrors,function(x){return x.message}),_=y.join(`-----------------------
`);throw new Error(`Errors detected in definition of Lexer:
`+_)}t.forEach(f.lexerDefinitionWarning,function(x){t.PRINT_WARNING(x.message)}),f.TRACE_INIT("Choosing sub-methods implementations",function(){if(e.SUPPORT_STICKY?(f.chopInput=t.IDENTITY,f.match=f.matchWithTest):(f.updateLastIndex=t.NOOP,f.match=f.matchWithExec),g&&(f.handleModes=t.NOOP),f.trackStartLines===!1&&(f.computeNewColumn=t.IDENTITY),f.trackEndLines===!1&&(f.updateTokenEndLineColumnLocation=t.NOOP),/full/i.test(f.config.positionTracking))f.createTokenInstance=f.createFullToken;else if(/onlyStart/i.test(f.config.positionTracking))f.createTokenInstance=f.createStartOnlyToken;else if(/onlyOffset/i.test(f.config.positionTracking))f.createTokenInstance=f.createOffsetOnlyToken;else throw Error('Invalid <positionTracking> config option: "'+f.config.positionTracking+'"');f.hasCustom?(f.addToken=f.addTokenUsingPush,f.handlePayload=f.handlePayloadWithCustom):(f.addToken=f.addTokenUsingMemberAccess,f.handlePayload=f.handlePayloadNoCustom)}),f.TRACE_INIT("Failed Optimization Warnings",function(){var x=t.reduce(f.canModeBeOptimized,function(v,T,I){return T===!1&&v.push(I),v},[]);if(h.ensureOptimizations&&!t.isEmpty(x))throw Error("Lexer Modes: < "+x.join(", ")+` > cannot be optimized.
	 Disable the "ensureOptimizations" lexer config flag to silently ignore this and run the lexer in an un-optimized mode.
	 Or inspect the console log for details on how to resolve these issues.`)}),f.TRACE_INIT("clearRegExpParserCache",function(){r.clearRegExpParserCache()}),f.TRACE_INIT("toFastProperties",function(){t.toFastProperties(f)})})}return a.prototype.tokenize=function(u,h){if(h===void 0&&(h=this.defaultMode),!t.isEmpty(this.lexerDefinitionErrors)){var f=t.map(this.lexerDefinitionErrors,function(g){return g.message}),d=f.join(`-----------------------
`);throw new Error(`Unable to Tokenize because Errors detected in definition of Lexer:
`+d)}var p=this.tokenizeInternal(u,h);return p},a.prototype.tokenizeInternal=function(u,h){var f=this,d,p,g,m,y,_,x,v,T,I,S,w,E,D,N,O=u,B=O.length,k=0,Y=0,X=this.hasCustom?0:Math.floor(u.length/10),j=new Array(X),J=[],K=this.trackStartLines?1:void 0,re=this.trackStartLines?1:void 0,se=e.cloneEmptyGroups(this.emptyGroups),le=this.trackStartLines,te=this.config.lineTerminatorsPattern,he=0,W=[],R=[],P=[],V=[];Object.freeze(V);var q=void 0;function $(){return W}function ie(ne){var ce=e.charCodeToOptimizedIndex(ne),pe=R[ce];return pe===void 0?V:pe}var ae=function(ne){if(P.length===1&&ne.tokenType.PUSH_MODE===void 0){var ce=f.config.errorMessageProvider.buildUnableToPopLexerModeMessage(ne);J.push({offset:ne.startOffset,line:ne.startLine!==void 0?ne.startLine:void 0,column:ne.startColumn!==void 0?ne.startColumn:void 0,length:ne.image.length,message:ce})}else{P.pop();var pe=t.last(P);W=f.patternIdxToConfig[pe],R=f.charCodeToPatternIdxToConfig[pe],he=W.length;var ye=f.canModeBeOptimized[pe]&&f.config.safeMode===!1;R&&ye?q=ie:q=$}};function de(ne){P.push(ne),R=this.charCodeToPatternIdxToConfig[ne],W=this.patternIdxToConfig[ne],he=W.length,he=W.length;var ce=this.canModeBeOptimized[ne]&&this.config.safeMode===!1;R&&ce?q=ie:q=$}de.call(this,h);for(var fe;k<B;){y=null;var xe=O.charCodeAt(k),Ce=q(xe),ge=Ce.length;for(d=0;d<ge;d++){fe=Ce[d];var st=fe.pattern;_=null;var Ke=fe.short;if(Ke!==!1?xe===Ke&&(y=st):fe.isCustom===!0?(N=st.exec(O,k,j,se),N!==null?(y=N[0],N.payload!==void 0&&(_=N.payload)):y=null):(this.updateLastIndex(st,k),y=this.match(st,u,k)),y!==null){if(m=fe.longerAlt,m!==void 0){var nt=W[m],Ze=nt.pattern;x=null,nt.isCustom===!0?(N=Ze.exec(O,k,j,se),N!==null?(g=N[0],N.payload!==void 0&&(x=N.payload)):g=null):(this.updateLastIndex(Ze,k),g=this.match(Ze,u,k)),g&&g.length>y.length&&(y=g,_=x,fe=nt)}break}}if(y!==null){if(v=y.length,T=fe.group,T!==void 0&&(I=fe.tokenTypeIdx,S=this.createTokenInstance(y,k,I,fe.tokenType,K,re,v),this.handlePayload(S,_),T===!1?Y=this.addToken(j,Y,S):se[T].push(S)),u=this.chopInput(u,v),k=k+v,re=this.computeNewColumn(re,v),le===!0&&fe.canLineTerminator===!0){var Ge=0,z=void 0,F=void 0;te.lastIndex=0;do z=te.test(y),z===!0&&(F=te.lastIndex-1,Ge++);while(z===!0);Ge!==0&&(K=K+Ge,re=v-F,this.updateTokenEndLineColumnLocation(S,T,F,Ge,K,re,v))}this.handleModes(fe,ae,de,S)}else{for(var U=k,Z=K,G=re,ee=!1;!ee&&k<B;)for(E=O.charCodeAt(k),u=this.chopInput(u,1),k++,p=0;p<he;p++){var Q=W[p],st=Q.pattern,Ke=Q.short;if(Ke!==!1?O.charCodeAt(k)===Ke&&(ee=!0):Q.isCustom===!0?ee=st.exec(O,k,j,se)!==null:(this.updateLastIndex(st,k),ee=st.exec(u)!==null),ee===!0)break}w=k-U,D=this.config.errorMessageProvider.buildUnexpectedCharactersMessage(O,U,w,Z,G),J.push({offset:U,line:Z,column:G,length:w,message:D})}}return this.hasCustom||(j.length=Y),{tokens:j,groups:se,errors:J}},a.prototype.handleModes=function(u,h,f,d){if(u.pop===!0){var p=u.push;h(d),p!==void 0&&f.call(this,p)}else u.push!==void 0&&f.call(this,u.push)},a.prototype.chopInput=function(u,h){return u.substring(h)},a.prototype.updateLastIndex=function(u,h){u.lastIndex=h},a.prototype.updateTokenEndLineColumnLocation=function(u,h,f,d,p,g,m){var y,_;h!==void 0&&(y=f===m-1,_=y?-1:0,d===1&&y===!0||(u.endLine=p+_,u.endColumn=g-1+-_))},a.prototype.computeNewColumn=function(u,h){return u+h},a.prototype.createTokenInstance=function(){for(var u=[],h=0;h<arguments.length;h++)u[h]=arguments[h];return null},a.prototype.createOffsetOnlyToken=function(u,h,f,d){return{image:u,startOffset:h,tokenTypeIdx:f,tokenType:d}},a.prototype.createStartOnlyToken=function(u,h,f,d,p,g){return{image:u,startOffset:h,startLine:p,startColumn:g,tokenTypeIdx:f,tokenType:d}},a.prototype.createFullToken=function(u,h,f,d,p,g,m){return{image:u,startOffset:h,endOffset:h+m-1,startLine:p,endLine:p,startColumn:g,endColumn:g+m-1,tokenTypeIdx:f,tokenType:d}},a.prototype.addToken=function(u,h,f){return 666},a.prototype.addTokenUsingPush=function(u,h,f){return u.push(f),h},a.prototype.addTokenUsingMemberAccess=function(u,h,f){return u[h]=f,h++,h},a.prototype.handlePayload=function(u,h){},a.prototype.handlePayloadNoCustom=function(u,h){},a.prototype.handlePayloadWithCustom=function(u,h){h!==null&&(u.payload=h)},a.prototype.match=function(u,h,f){return null},a.prototype.matchWithTest=function(u,h,f){var d=u.test(h);return d===!0?h.substring(f,u.lastIndex):null},a.prototype.matchWithExec=function(u,h){var f=u.exec(h);return f!==null?f[0]:f},a.prototype.TRACE_INIT=function(u,h){if(this.traceInitPerf===!0){this.traceInitIndent++;var f=new Array(this.traceInitIndent+1).join("	");this.traceInitIndent<this.traceInitMaxIdent&&console.log(f+"--> <"+u+">");var d=t.timer(h),p=d.time,g=d.value,m=p>10?console.warn:console.log;return this.traceInitIndent<this.traceInitMaxIdent&&m(f+"<-- <"+u+"> time: "+p+"ms"),this.traceInitIndent--,g}else return h()},a.SKIPPED="This marks a skipped Token pattern, this means each token identified by it willbe consumed and then thrown into oblivion, this can be used to for example to completely ignore whitespace.",a.NA=/NOT_APPLICABLE/,a}();o.Lexer=l}),Ii=Xe(o=>{"use strict";Object.defineProperty(o,"__esModule",{value:!0}),o.tokenMatcher=o.createTokenInstance=o.EOF=o.createToken=o.hasTokenLabel=o.tokenName=o.tokenLabel=void 0;var e=dt(),t=Fs(),n=Lr();function i(v){return s(v)?v.LABEL:v.name}o.tokenLabel=i;function r(v){return v.name}o.tokenName=r;function s(v){return e.isString(v.LABEL)&&v.LABEL!==""}o.hasTokenLabel=s;var c="parent",l="categories",a="label",u="group",h="push_mode",f="pop_mode",d="longer_alt",p="line_breaks",g="start_chars_hint";function m(v){return y(v)}o.createToken=m;function y(v){var T=v.pattern,I={};if(I.name=v.name,e.isUndefined(T)||(I.PATTERN=T),e.has(v,c))throw`The parent property is no longer supported.
See: https://github.com/chevrotain/chevrotain/issues/564#issuecomment-349062346 for details.`;return e.has(v,l)&&(I.CATEGORIES=v[l]),n.augmentTokenTypes([I]),e.has(v,a)&&(I.LABEL=v[a]),e.has(v,u)&&(I.GROUP=v[u]),e.has(v,f)&&(I.POP_MODE=v[f]),e.has(v,h)&&(I.PUSH_MODE=v[h]),e.has(v,d)&&(I.LONGER_ALT=v[d]),e.has(v,p)&&(I.LINE_BREAKS=v[p]),e.has(v,g)&&(I.START_CHARS_HINT=v[g]),I}o.EOF=m({name:"EOF",pattern:t.Lexer.NA}),n.augmentTokenTypes([o.EOF]);function _(v,T,I,S,w,E,D,N){return{image:T,startOffset:I,endOffset:S,startLine:w,endLine:E,startColumn:D,endColumn:N,tokenTypeIdx:v.tokenTypeIdx,tokenType:v}}o.createTokenInstance=_;function x(v,T){return n.tokenStructuredMatcher(v,T)}o.tokenMatcher=x}),hn=Xe(o=>{"use strict";var e=o&&o.__extends||function(){var y=function(_,x){return y=Object.setPrototypeOf||{__proto__:[]}instanceof Array&&function(v,T){v.__proto__=T}||function(v,T){for(var I in T)Object.prototype.hasOwnProperty.call(T,I)&&(v[I]=T[I])},y(_,x)};return function(_,x){if(typeof x!="function"&&x!==null)throw new TypeError("Class extends value "+String(x)+" is not a constructor or null");y(_,x);function v(){this.constructor=_}_.prototype=x===null?Object.create(x):(v.prototype=x.prototype,new v)}}();Object.defineProperty(o,"__esModule",{value:!0}),o.serializeProduction=o.serializeGrammar=o.Terminal=o.Alternation=o.RepetitionWithSeparator=o.Repetition=o.RepetitionMandatoryWithSeparator=o.RepetitionMandatory=o.Option=o.Alternative=o.Rule=o.NonTerminal=o.AbstractProduction=void 0;var t=dt(),n=Ii(),i=function(){function y(_){this._definition=_}return Object.defineProperty(y.prototype,"definition",{get:function(){return this._definition},set:function(_){this._definition=_},enumerable:!1,configurable:!0}),y.prototype.accept=function(_){_.visit(this),t.forEach(this.definition,function(x){x.accept(_)})},y}();o.AbstractProduction=i;var r=function(y){e(_,y);function _(x){var v=y.call(this,[])||this;return v.idx=1,t.assign(v,t.pick(x,function(T){return T!==void 0})),v}return Object.defineProperty(_.prototype,"definition",{get:function(){return this.referencedRule!==void 0?this.referencedRule.definition:[]},set:function(x){},enumerable:!1,configurable:!0}),_.prototype.accept=function(x){x.visit(this)},_}(i);o.NonTerminal=r;var s=function(y){e(_,y);function _(x){var v=y.call(this,x.definition)||this;return v.orgText="",t.assign(v,t.pick(x,function(T){return T!==void 0})),v}return _}(i);o.Rule=s;var c=function(y){e(_,y);function _(x){var v=y.call(this,x.definition)||this;return v.ignoreAmbiguities=!1,t.assign(v,t.pick(x,function(T){return T!==void 0})),v}return _}(i);o.Alternative=c;var l=function(y){e(_,y);function _(x){var v=y.call(this,x.definition)||this;return v.idx=1,t.assign(v,t.pick(x,function(T){return T!==void 0})),v}return _}(i);o.Option=l;var a=function(y){e(_,y);function _(x){var v=y.call(this,x.definition)||this;return v.idx=1,t.assign(v,t.pick(x,function(T){return T!==void 0})),v}return _}(i);o.RepetitionMandatory=a;var u=function(y){e(_,y);function _(x){var v=y.call(this,x.definition)||this;return v.idx=1,t.assign(v,t.pick(x,function(T){return T!==void 0})),v}return _}(i);o.RepetitionMandatoryWithSeparator=u;var h=function(y){e(_,y);function _(x){var v=y.call(this,x.definition)||this;return v.idx=1,t.assign(v,t.pick(x,function(T){return T!==void 0})),v}return _}(i);o.Repetition=h;var f=function(y){e(_,y);function _(x){var v=y.call(this,x.definition)||this;return v.idx=1,t.assign(v,t.pick(x,function(T){return T!==void 0})),v}return _}(i);o.RepetitionWithSeparator=f;var d=function(y){e(_,y);function _(x){var v=y.call(this,x.definition)||this;return v.idx=1,v.ignoreAmbiguities=!1,v.hasPredicates=!1,t.assign(v,t.pick(x,function(T){return T!==void 0})),v}return Object.defineProperty(_.prototype,"definition",{get:function(){return this._definition},set:function(x){this._definition=x},enumerable:!1,configurable:!0}),_}(i);o.Alternation=d;var p=function(){function y(_){this.idx=1,t.assign(this,t.pick(_,function(x){return x!==void 0}))}return y.prototype.accept=function(_){_.visit(this)},y}();o.Terminal=p;function g(y){return t.map(y,m)}o.serializeGrammar=g;function m(y){function _(T){return t.map(T,m)}if(y instanceof r)return{type:"NonTerminal",name:y.nonTerminalName,idx:y.idx};if(y instanceof c)return{type:"Alternative",definition:_(y.definition)};if(y instanceof l)return{type:"Option",idx:y.idx,definition:_(y.definition)};if(y instanceof a)return{type:"RepetitionMandatory",idx:y.idx,definition:_(y.definition)};if(y instanceof u)return{type:"RepetitionMandatoryWithSeparator",idx:y.idx,separator:m(new p({terminalType:y.separator})),definition:_(y.definition)};if(y instanceof f)return{type:"RepetitionWithSeparator",idx:y.idx,separator:m(new p({terminalType:y.separator})),definition:_(y.definition)};if(y instanceof h)return{type:"Repetition",idx:y.idx,definition:_(y.definition)};if(y instanceof d)return{type:"Alternation",idx:y.idx,definition:_(y.definition)};if(y instanceof p){var x={type:"Terminal",name:y.terminalType.name,label:n.tokenLabel(y.terminalType),idx:y.idx},v=y.terminalType.PATTERN;return y.terminalType.PATTERN&&(x.pattern=t.isRegExp(v)?v.source:v),x}else{if(y instanceof s)return{type:"Rule",name:y.name,orgText:y.orgText,definition:_(y.definition)};throw Error("non exhaustive match")}}o.serializeProduction=m}),Wa=Xe(o=>{"use strict";Object.defineProperty(o,"__esModule",{value:!0}),o.RestWalker=void 0;var e=dt(),t=hn(),n=function(){function r(){}return r.prototype.walk=function(s,c){var l=this;c===void 0&&(c=[]),e.forEach(s.definition,function(a,u){var h=e.drop(s.definition,u+1);if(a instanceof t.NonTerminal)l.walkProdRef(a,h,c);else if(a instanceof t.Terminal)l.walkTerminal(a,h,c);else if(a instanceof t.Alternative)l.walkFlat(a,h,c);else if(a instanceof t.Option)l.walkOption(a,h,c);else if(a instanceof t.RepetitionMandatory)l.walkAtLeastOne(a,h,c);else if(a instanceof t.RepetitionMandatoryWithSeparator)l.walkAtLeastOneSep(a,h,c);else if(a instanceof t.RepetitionWithSeparator)l.walkManySep(a,h,c);else if(a instanceof t.Repetition)l.walkMany(a,h,c);else if(a instanceof t.Alternation)l.walkOr(a,h,c);else throw Error("non exhaustive match")})},r.prototype.walkTerminal=function(s,c,l){},r.prototype.walkProdRef=function(s,c,l){},r.prototype.walkFlat=function(s,c,l){var a=c.concat(l);this.walk(s,a)},r.prototype.walkOption=function(s,c,l){var a=c.concat(l);this.walk(s,a)},r.prototype.walkAtLeastOne=function(s,c,l){var a=[new t.Option({definition:s.definition})].concat(c,l);this.walk(s,a)},r.prototype.walkAtLeastOneSep=function(s,c,l){var a=i(s,c,l);this.walk(s,a)},r.prototype.walkMany=function(s,c,l){var a=[new t.Option({definition:s.definition})].concat(c,l);this.walk(s,a)},r.prototype.walkManySep=function(s,c,l){var a=i(s,c,l);this.walk(s,a)},r.prototype.walkOr=function(s,c,l){var a=this,u=c.concat(l);e.forEach(s.definition,function(h){var f=new t.Alternative({definition:[h]});a.walk(f,u)})},r}();o.RestWalker=n;function i(r,s,c){var l=[new t.Option({definition:[new t.Terminal({terminalType:r.separator})].concat(r.definition)})],a=l.concat(s,c);return a}}),Nr=Xe(o=>{"use strict";Object.defineProperty(o,"__esModule",{value:!0}),o.GAstVisitor=void 0;var e=hn(),t=function(){function n(){}return n.prototype.visit=function(i){var r=i;switch(r.constructor){case e.NonTerminal:return this.visitNonTerminal(r);case e.Alternative:return this.visitAlternative(r);case e.Option:return this.visitOption(r);case e.RepetitionMandatory:return this.visitRepetitionMandatory(r);case e.RepetitionMandatoryWithSeparator:return this.visitRepetitionMandatoryWithSeparator(r);case e.RepetitionWithSeparator:return this.visitRepetitionWithSeparator(r);case e.Repetition:return this.visitRepetition(r);case e.Alternation:return this.visitAlternation(r);case e.Terminal:return this.visitTerminal(r);case e.Rule:return this.visitRule(r);default:throw Error("non exhaustive match")}},n.prototype.visitNonTerminal=function(i){},n.prototype.visitAlternative=function(i){},n.prototype.visitOption=function(i){},n.prototype.visitRepetition=function(i){},n.prototype.visitRepetitionMandatory=function(i){},n.prototype.visitRepetitionMandatoryWithSeparator=function(i){},n.prototype.visitRepetitionWithSeparator=function(i){},n.prototype.visitAlternation=function(i){},n.prototype.visitTerminal=function(i){},n.prototype.visitRule=function(i){},n}();o.GAstVisitor=t}),ks=Xe(o=>{"use strict";var e=o&&o.__extends||function(){var f=function(d,p){return f=Object.setPrototypeOf||{__proto__:[]}instanceof Array&&function(g,m){g.__proto__=m}||function(g,m){for(var y in m)Object.prototype.hasOwnProperty.call(m,y)&&(g[y]=m[y])},f(d,p)};return function(d,p){if(typeof p!="function"&&p!==null)throw new TypeError("Class extends value "+String(p)+" is not a constructor or null");f(d,p);function g(){this.constructor=d}d.prototype=p===null?Object.create(p):(g.prototype=p.prototype,new g)}}();Object.defineProperty(o,"__esModule",{value:!0}),o.collectMethods=o.DslMethodsCollectorVisitor=o.getProductionDslName=o.isBranchingProd=o.isOptionalProd=o.isSequenceProd=void 0;var t=dt(),n=hn(),i=Nr();function r(f){return f instanceof n.Alternative||f instanceof n.Option||f instanceof n.Repetition||f instanceof n.RepetitionMandatory||f instanceof n.RepetitionMandatoryWithSeparator||f instanceof n.RepetitionWithSeparator||f instanceof n.Terminal||f instanceof n.Rule}o.isSequenceProd=r;function s(f,d){d===void 0&&(d=[]);var p=f instanceof n.Option||f instanceof n.Repetition||f instanceof n.RepetitionWithSeparator;return p?!0:f instanceof n.Alternation?t.some(f.definition,function(g){return s(g,d)}):f instanceof n.NonTerminal&&t.contains(d,f)?!1:f instanceof n.AbstractProduction?(f instanceof n.NonTerminal&&d.push(f),t.every(f.definition,function(g){return s(g,d)})):!1}o.isOptionalProd=s;function c(f){return f instanceof n.Alternation}o.isBranchingProd=c;function l(f){if(f instanceof n.NonTerminal)return"SUBRULE";if(f instanceof n.Option)return"OPTION";if(f instanceof n.Alternation)return"OR";if(f instanceof n.RepetitionMandatory)return"AT_LEAST_ONE";if(f instanceof n.RepetitionMandatoryWithSeparator)return"AT_LEAST_ONE_SEP";if(f instanceof n.RepetitionWithSeparator)return"MANY_SEP";if(f instanceof n.Repetition)return"MANY";if(f instanceof n.Terminal)return"CONSUME";throw Error("non exhaustive match")}o.getProductionDslName=l;var a=function(f){e(d,f);function d(){var p=f!==null&&f.apply(this,arguments)||this;return p.separator="-",p.dslMethods={option:[],alternation:[],repetition:[],repetitionWithSeparator:[],repetitionMandatory:[],repetitionMandatoryWithSeparator:[]},p}return d.prototype.reset=function(){this.dslMethods={option:[],alternation:[],repetition:[],repetitionWithSeparator:[],repetitionMandatory:[],repetitionMandatoryWithSeparator:[]}},d.prototype.visitTerminal=function(p){var g=p.terminalType.name+this.separator+"Terminal";t.has(this.dslMethods,g)||(this.dslMethods[g]=[]),this.dslMethods[g].push(p)},d.prototype.visitNonTerminal=function(p){var g=p.nonTerminalName+this.separator+"Terminal";t.has(this.dslMethods,g)||(this.dslMethods[g]=[]),this.dslMethods[g].push(p)},d.prototype.visitOption=function(p){this.dslMethods.option.push(p)},d.prototype.visitRepetitionWithSeparator=function(p){this.dslMethods.repetitionWithSeparator.push(p)},d.prototype.visitRepetitionMandatory=function(p){this.dslMethods.repetitionMandatory.push(p)},d.prototype.visitRepetitionMandatoryWithSeparator=function(p){this.dslMethods.repetitionMandatoryWithSeparator.push(p)},d.prototype.visitRepetition=function(p){this.dslMethods.repetition.push(p)},d.prototype.visitAlternation=function(p){this.dslMethods.alternation.push(p)},d}(i.GAstVisitor);o.DslMethodsCollectorVisitor=a;var u=new a;function h(f){u.reset(),f.accept(u);var d=u.dslMethods;return u.reset(),d}o.collectMethods=h}),Ql=Xe(o=>{"use strict";Object.defineProperty(o,"__esModule",{value:!0}),o.firstForTerminal=o.firstForBranching=o.firstForSequence=o.first=void 0;var e=dt(),t=hn(),n=ks();function i(l){if(l instanceof t.NonTerminal)return i(l.referencedRule);if(l instanceof t.Terminal)return c(l);if(n.isSequenceProd(l))return r(l);if(n.isBranchingProd(l))return s(l);throw Error("non exhaustive match")}o.first=i;function r(l){for(var a=[],u=l.definition,h=0,f=u.length>h,d,p=!0;f&&p;)d=u[h],p=n.isOptionalProd(d),a=a.concat(i(d)),h=h+1,f=u.length>h;return e.uniq(a)}o.firstForSequence=r;function s(l){var a=e.map(l.definition,function(u){return i(u)});return e.uniq(e.flatten(a))}o.firstForBranching=s;function c(l){return[l.terminalType]}o.firstForTerminal=c}),eu=Xe(o=>{"use strict";Object.defineProperty(o,"__esModule",{value:!0}),o.IN=void 0,o.IN="_~IN~_"}),em=Xe(o=>{"use strict";var e=o&&o.__extends||function(){var h=function(f,d){return h=Object.setPrototypeOf||{__proto__:[]}instanceof Array&&function(p,g){p.__proto__=g}||function(p,g){for(var m in g)Object.prototype.hasOwnProperty.call(g,m)&&(p[m]=g[m])},h(f,d)};return function(f,d){if(typeof d!="function"&&d!==null)throw new TypeError("Class extends value "+String(d)+" is not a constructor or null");h(f,d);function p(){this.constructor=f}f.prototype=d===null?Object.create(d):(p.prototype=d.prototype,new p)}}();Object.defineProperty(o,"__esModule",{value:!0}),o.buildInProdFollowPrefix=o.buildBetweenProdsFollowPrefix=o.computeAllProdsFollows=o.ResyncFollowsWalker=void 0;var t=Wa(),n=Ql(),i=dt(),r=eu(),s=hn(),c=function(h){e(f,h);function f(d){var p=h.call(this)||this;return p.topProd=d,p.follows={},p}return f.prototype.startWalking=function(){return this.walk(this.topProd),this.follows},f.prototype.walkTerminal=function(d,p,g){},f.prototype.walkProdRef=function(d,p,g){var m=a(d.referencedRule,d.idx)+this.topProd.name,y=p.concat(g),_=new s.Alternative({definition:y}),x=n.first(_);this.follows[m]=x},f}(t.RestWalker);o.ResyncFollowsWalker=c;function l(h){var f={};return i.forEach(h,function(d){var p=new c(d).startWalking();i.assign(f,p)}),f}o.computeAllProdsFollows=l;function a(h,f){return h.name+f+r.IN}o.buildBetweenProdsFollowPrefix=a;function u(h){var f=h.terminalType.name;return f+h.idx+r.IN}o.buildInProdFollowPrefix=u}),Us=Xe(o=>{"use strict";Object.defineProperty(o,"__esModule",{value:!0}),o.defaultGrammarValidatorErrorProvider=o.defaultGrammarResolverErrorProvider=o.defaultParserErrorProvider=void 0;var e=Ii(),t=dt(),n=dt(),i=hn(),r=ks();o.defaultParserErrorProvider={buildMismatchTokenMessage:function(s){var c=s.expected,l=s.actual,a=s.previous,u=s.ruleName,h=e.hasTokenLabel(c),f=h?"--> "+e.tokenLabel(c)+" <--":"token of type --> "+c.name+" <--",d="Expecting "+f+" but found --> '"+l.image+"' <--";return d},buildNotAllInputParsedMessage:function(s){var c=s.firstRedundant,l=s.ruleName;return"Redundant input, expecting EOF but found: "+c.image},buildNoViableAltMessage:function(s){var c=s.expectedPathsPerAlt,l=s.actual,a=s.previous,u=s.customUserDescription,h=s.ruleName,f="Expecting: ",d=n.first(l).image,p=`
but found: '`+d+"'";if(u)return f+u+p;var g=n.reduce(c,function(x,v){return x.concat(v)},[]),m=n.map(g,function(x){return"["+n.map(x,function(v){return e.tokenLabel(v)}).join(", ")+"]"}),y=n.map(m,function(x,v){return"  "+(v+1)+". "+x}),_=`one of these possible Token sequences:
`+y.join(`
`);return f+_+p},buildEarlyExitMessage:function(s){var c=s.expectedIterationPaths,l=s.actual,a=s.customUserDescription,u=s.ruleName,h="Expecting: ",f=n.first(l).image,d=`
but found: '`+f+"'";if(a)return h+a+d;var p=n.map(c,function(m){return"["+n.map(m,function(y){return e.tokenLabel(y)}).join(",")+"]"}),g=`expecting at least one iteration which starts with one of these possible Token sequences::
  `+("<"+p.join(" ,")+">");return h+g+d}},Object.freeze(o.defaultParserErrorProvider),o.defaultGrammarResolverErrorProvider={buildRuleNotFoundError:function(s,c){var l="Invalid grammar, reference to a rule which is not defined: ->"+c.nonTerminalName+`<-
inside top level rule: ->`+s.name+"<-";return l}},o.defaultGrammarValidatorErrorProvider={buildDuplicateFoundError:function(s,c){function l(m){return m instanceof i.Terminal?m.terminalType.name:m instanceof i.NonTerminal?m.nonTerminalName:""}var a=s.name,u=n.first(c),h=u.idx,f=r.getProductionDslName(u),d=l(u),p=h>0,g="->"+f+(p?h:"")+"<- "+(d?"with argument: ->"+d+"<-":"")+`
                  appears more than once (`+c.length+" times) in the top level rule: ->"+a+`<-.
                  For further details see: https://chevrotain.io/docs/FAQ.html#NUMERICAL_SUFFIXES
                  `;return g=g.replace(/[ \t]+/g," "),g=g.replace(/\s\s+/g,`
`),g},buildNamespaceConflictError:function(s){var c=`Namespace conflict found in grammar.
`+("The grammar has both a Terminal(Token) and a Non-Terminal(Rule) named: <"+s.name+`>.
`)+`To resolve this make sure each Terminal and Non-Terminal names are unique
This is easy to accomplish by using the convention that Terminal names start with an uppercase letter
and Non-Terminal names start with a lower case letter.`;return c},buildAlternationPrefixAmbiguityError:function(s){var c=n.map(s.prefixPath,function(u){return e.tokenLabel(u)}).join(", "),l=s.alternation.idx===0?"":s.alternation.idx,a="Ambiguous alternatives: <"+s.ambiguityIndices.join(" ,")+`> due to common lookahead prefix
`+("in <OR"+l+"> inside <"+s.topLevelRule.name+`> Rule,
`)+("<"+c+`> may appears as a prefix path in all these alternatives.
`)+`See: https://chevrotain.io/docs/guide/resolving_grammar_errors.html#COMMON_PREFIX
For Further details.`;return a},buildAlternationAmbiguityError:function(s){var c=n.map(s.prefixPath,function(u){return e.tokenLabel(u)}).join(", "),l=s.alternation.idx===0?"":s.alternation.idx,a="Ambiguous Alternatives Detected: <"+s.ambiguityIndices.join(" ,")+"> in <OR"+l+">"+(" inside <"+s.topLevelRule.name+`> Rule,
`)+("<"+c+`> may appears as a prefix path in all these alternatives.
`);return a=a+`See: https://chevrotain.io/docs/guide/resolving_grammar_errors.html#AMBIGUOUS_ALTERNATIVES
For Further details.`,a},buildEmptyRepetitionError:function(s){var c=r.getProductionDslName(s.repetition);s.repetition.idx!==0&&(c+=s.repetition.idx);var l="The repetition <"+c+"> within Rule <"+s.topLevelRule.name+`> can never consume any tokens.
This could lead to an infinite loop.`;return l},buildTokenNameError:function(s){return"deprecated"},buildEmptyAlternationError:function(s){var c="Ambiguous empty alternative: <"+(s.emptyChoiceIdx+1)+">"+(" in <OR"+s.alternation.idx+"> inside <"+s.topLevelRule.name+`> Rule.
`)+"Only the last alternative may be an empty alternative.";return c},buildTooManyAlternativesError:function(s){var c=`An Alternation cannot have more than 256 alternatives:
`+("<OR"+s.alternation.idx+"> inside <"+s.topLevelRule.name+`> Rule.
 has `+(s.alternation.definition.length+1)+" alternatives.");return c},buildLeftRecursionError:function(s){var c=s.topLevelRule.name,l=t.map(s.leftRecursionPath,function(h){return h.name}),a=c+" --> "+l.concat([c]).join(" --> "),u=`Left Recursion found in grammar.
`+("rule: <"+c+`> can be invoked from itself (directly or indirectly)
`)+(`without consuming any Tokens. The grammar path that causes this is:
 `+a+`
`)+` To fix this refactor your grammar to remove the left recursion.
see: https://en.wikipedia.org/wiki/LL_parser#Left_Factoring.`;return u},buildInvalidRuleNameError:function(s){return"deprecated"},buildDuplicateRuleNameError:function(s){var c;s.topLevelRule instanceof i.Rule?c=s.topLevelRule.name:c=s.topLevelRule;var l="Duplicate definition, rule: ->"+c+"<- is already defined in the grammar: ->"+s.grammarName+"<-";return l}}}),tm=Xe(o=>{"use strict";var e=o&&o.__extends||function(){var c=function(l,a){return c=Object.setPrototypeOf||{__proto__:[]}instanceof Array&&function(u,h){u.__proto__=h}||function(u,h){for(var f in h)Object.prototype.hasOwnProperty.call(h,f)&&(u[f]=h[f])},c(l,a)};return function(l,a){if(typeof a!="function"&&a!==null)throw new TypeError("Class extends value "+String(a)+" is not a constructor or null");c(l,a);function u(){this.constructor=l}l.prototype=a===null?Object.create(a):(u.prototype=a.prototype,new u)}}();Object.defineProperty(o,"__esModule",{value:!0}),o.GastRefResolverVisitor=o.resolveGrammar=void 0;var t=_n(),n=dt(),i=Nr();function r(c,l){var a=new s(c,l);return a.resolveRefs(),a.errors}o.resolveGrammar=r;var s=function(c){e(l,c);function l(a,u){var h=c.call(this)||this;return h.nameToTopRule=a,h.errMsgProvider=u,h.errors=[],h}return l.prototype.resolveRefs=function(){var a=this;n.forEach(n.values(this.nameToTopRule),function(u){a.currTopLevel=u,u.accept(a)})},l.prototype.visitNonTerminal=function(a){var u=this.nameToTopRule[a.nonTerminalName];if(u)a.referencedRule=u;else{var h=this.errMsgProvider.buildRuleNotFoundError(this.currTopLevel,a);this.errors.push({message:h,type:t.ParserDefinitionErrorType.UNRESOLVED_SUBRULE_REF,ruleName:this.currTopLevel.name,unresolvedRefName:a.nonTerminalName})}},l}(i.GAstVisitor);o.GastRefResolverVisitor=s}),Bs=Xe(o=>{"use strict";var e=o&&o.__extends||function(){var m=function(y,_){return m=Object.setPrototypeOf||{__proto__:[]}instanceof Array&&function(x,v){x.__proto__=v}||function(x,v){for(var T in v)Object.prototype.hasOwnProperty.call(v,T)&&(x[T]=v[T])},m(y,_)};return function(y,_){if(typeof _!="function"&&_!==null)throw new TypeError("Class extends value "+String(_)+" is not a constructor or null");m(y,_);function x(){this.constructor=y}y.prototype=_===null?Object.create(_):(x.prototype=_.prototype,new x)}}();Object.defineProperty(o,"__esModule",{value:!0}),o.nextPossibleTokensAfter=o.possiblePathsFrom=o.NextTerminalAfterAtLeastOneSepWalker=o.NextTerminalAfterAtLeastOneWalker=o.NextTerminalAfterManySepWalker=o.NextTerminalAfterManyWalker=o.AbstractNextTerminalAfterProductionWalker=o.NextAfterTokenWalker=o.AbstractNextPossibleTokensWalker=void 0;var t=Wa(),n=dt(),i=Ql(),r=hn(),s=function(m){e(y,m);function y(_,x){var v=m.call(this)||this;return v.topProd=_,v.path=x,v.possibleTokTypes=[],v.nextProductionName="",v.nextProductionOccurrence=0,v.found=!1,v.isAtEndOfPath=!1,v}return y.prototype.startWalking=function(){if(this.found=!1,this.path.ruleStack[0]!==this.topProd.name)throw Error("The path does not start with the walker's top Rule!");return this.ruleStack=n.cloneArr(this.path.ruleStack).reverse(),this.occurrenceStack=n.cloneArr(this.path.occurrenceStack).reverse(),this.ruleStack.pop(),this.occurrenceStack.pop(),this.updateExpectedNext(),this.walk(this.topProd),this.possibleTokTypes},y.prototype.walk=function(_,x){x===void 0&&(x=[]),this.found||m.prototype.walk.call(this,_,x)},y.prototype.walkProdRef=function(_,x,v){if(_.referencedRule.name===this.nextProductionName&&_.idx===this.nextProductionOccurrence){var T=x.concat(v);this.updateExpectedNext(),this.walk(_.referencedRule,T)}},y.prototype.updateExpectedNext=function(){n.isEmpty(this.ruleStack)?(this.nextProductionName="",this.nextProductionOccurrence=0,this.isAtEndOfPath=!0):(this.nextProductionName=this.ruleStack.pop(),this.nextProductionOccurrence=this.occurrenceStack.pop())},y}(t.RestWalker);o.AbstractNextPossibleTokensWalker=s;var c=function(m){e(y,m);function y(_,x){var v=m.call(this,_,x)||this;return v.path=x,v.nextTerminalName="",v.nextTerminalOccurrence=0,v.nextTerminalName=v.path.lastTok.name,v.nextTerminalOccurrence=v.path.lastTokOccurrence,v}return y.prototype.walkTerminal=function(_,x,v){if(this.isAtEndOfPath&&_.terminalType.name===this.nextTerminalName&&_.idx===this.nextTerminalOccurrence&&!this.found){var T=x.concat(v),I=new r.Alternative({definition:T});this.possibleTokTypes=i.first(I),this.found=!0}},y}(s);o.NextAfterTokenWalker=c;var l=function(m){e(y,m);function y(_,x){var v=m.call(this)||this;return v.topRule=_,v.occurrence=x,v.result={token:void 0,occurrence:void 0,isEndOfRule:void 0},v}return y.prototype.startWalking=function(){return this.walk(this.topRule),this.result},y}(t.RestWalker);o.AbstractNextTerminalAfterProductionWalker=l;var a=function(m){e(y,m);function y(){return m!==null&&m.apply(this,arguments)||this}return y.prototype.walkMany=function(_,x,v){if(_.idx===this.occurrence){var T=n.first(x.concat(v));this.result.isEndOfRule=T===void 0,T instanceof r.Terminal&&(this.result.token=T.terminalType,this.result.occurrence=T.idx)}else m.prototype.walkMany.call(this,_,x,v)},y}(l);o.NextTerminalAfterManyWalker=a;var u=function(m){e(y,m);function y(){return m!==null&&m.apply(this,arguments)||this}return y.prototype.walkManySep=function(_,x,v){if(_.idx===this.occurrence){var T=n.first(x.concat(v));this.result.isEndOfRule=T===void 0,T instanceof r.Terminal&&(this.result.token=T.terminalType,this.result.occurrence=T.idx)}else m.prototype.walkManySep.call(this,_,x,v)},y}(l);o.NextTerminalAfterManySepWalker=u;var h=function(m){e(y,m);function y(){return m!==null&&m.apply(this,arguments)||this}return y.prototype.walkAtLeastOne=function(_,x,v){if(_.idx===this.occurrence){var T=n.first(x.concat(v));this.result.isEndOfRule=T===void 0,T instanceof r.Terminal&&(this.result.token=T.terminalType,this.result.occurrence=T.idx)}else m.prototype.walkAtLeastOne.call(this,_,x,v)},y}(l);o.NextTerminalAfterAtLeastOneWalker=h;var f=function(m){e(y,m);function y(){return m!==null&&m.apply(this,arguments)||this}return y.prototype.walkAtLeastOneSep=function(_,x,v){if(_.idx===this.occurrence){var T=n.first(x.concat(v));this.result.isEndOfRule=T===void 0,T instanceof r.Terminal&&(this.result.token=T.terminalType,this.result.occurrence=T.idx)}else m.prototype.walkAtLeastOneSep.call(this,_,x,v)},y}(l);o.NextTerminalAfterAtLeastOneSepWalker=f;function d(m,y,_){_===void 0&&(_=[]),_=n.cloneArr(_);var x=[],v=0;function T(E){return E.concat(n.drop(m,v+1))}function I(E){var D=d(T(E),y,_);return x.concat(D)}for(;_.length<y&&v<m.length;){var S=m[v];if(S instanceof r.Alternative||S instanceof r.NonTerminal)return I(S.definition);if(S instanceof r.Option)x=I(S.definition);else if(S instanceof r.RepetitionMandatory){var w=S.definition.concat([new r.Repetition({definition:S.definition})]);return I(w)}else if(S instanceof r.RepetitionMandatoryWithSeparator){var w=[new r.Alternative({definition:S.definition}),new r.Repetition({definition:[new r.Terminal({terminalType:S.separator})].concat(S.definition)})];return I(w)}else if(S instanceof r.RepetitionWithSeparator){var w=S.definition.concat([new r.Repetition({definition:[new r.Terminal({terminalType:S.separator})].concat(S.definition)})]);x=I(w)}else if(S instanceof r.Repetition){var w=S.definition.concat([new r.Repetition({definition:S.definition})]);x=I(w)}else{if(S instanceof r.Alternation)return n.forEach(S.definition,function(E){n.isEmpty(E.definition)===!1&&(x=I(E.definition))}),x;if(S instanceof r.Terminal)_.push(S.terminalType);else throw Error("non exhaustive match")}v++}return x.push({partialPath:_,suffixDef:n.drop(m,v)}),x}o.possiblePathsFrom=d;function p(m,y,_,x){var v="EXIT_NONE_TERMINAL",T=[v],I="EXIT_ALTERNATIVE",S=!1,w=y.length,E=w-x-1,D=[],N=[];for(N.push({idx:-1,def:m,ruleStack:[],occurrenceStack:[]});!n.isEmpty(N);){var O=N.pop();if(O===I){S&&n.last(N).idx<=E&&N.pop();continue}var B=O.def,k=O.idx,Y=O.ruleStack,X=O.occurrenceStack;if(!n.isEmpty(B)){var j=B[0];if(j===v){var J={idx:k,def:n.drop(B),ruleStack:n.dropRight(Y),occurrenceStack:n.dropRight(X)};N.push(J)}else if(j instanceof r.Terminal)if(k<w-1){var K=k+1,re=y[K];if(_(re,j.terminalType)){var J={idx:K,def:n.drop(B),ruleStack:Y,occurrenceStack:X};N.push(J)}}else if(k===w-1)D.push({nextTokenType:j.terminalType,nextTokenOccurrence:j.idx,ruleStack:Y,occurrenceStack:X}),S=!0;else throw Error("non exhaustive match");else if(j instanceof r.NonTerminal){var se=n.cloneArr(Y);se.push(j.nonTerminalName);var le=n.cloneArr(X);le.push(j.idx);var J={idx:k,def:j.definition.concat(T,n.drop(B)),ruleStack:se,occurrenceStack:le};N.push(J)}else if(j instanceof r.Option){var te={idx:k,def:n.drop(B),ruleStack:Y,occurrenceStack:X};N.push(te),N.push(I);var he={idx:k,def:j.definition.concat(n.drop(B)),ruleStack:Y,occurrenceStack:X};N.push(he)}else if(j instanceof r.RepetitionMandatory){var W=new r.Repetition({definition:j.definition,idx:j.idx}),R=j.definition.concat([W],n.drop(B)),J={idx:k,def:R,ruleStack:Y,occurrenceStack:X};N.push(J)}else if(j instanceof r.RepetitionMandatoryWithSeparator){var P=new r.Terminal({terminalType:j.separator}),W=new r.Repetition({definition:[P].concat(j.definition),idx:j.idx}),R=j.definition.concat([W],n.drop(B)),J={idx:k,def:R,ruleStack:Y,occurrenceStack:X};N.push(J)}else if(j instanceof r.RepetitionWithSeparator){var te={idx:k,def:n.drop(B),ruleStack:Y,occurrenceStack:X};N.push(te),N.push(I);var P=new r.Terminal({terminalType:j.separator}),V=new r.Repetition({definition:[P].concat(j.definition),idx:j.idx}),R=j.definition.concat([V],n.drop(B)),he={idx:k,def:R,ruleStack:Y,occurrenceStack:X};N.push(he)}else if(j instanceof r.Repetition){var te={idx:k,def:n.drop(B),ruleStack:Y,occurrenceStack:X};N.push(te),N.push(I);var V=new r.Repetition({definition:j.definition,idx:j.idx}),R=j.definition.concat([V],n.drop(B)),he={idx:k,def:R,ruleStack:Y,occurrenceStack:X};N.push(he)}else if(j instanceof r.Alternation)for(var q=j.definition.length-1;q>=0;q--){var $=j.definition[q],ie={idx:k,def:$.definition.concat(n.drop(B)),ruleStack:Y,occurrenceStack:X};N.push(ie),N.push(I)}else if(j instanceof r.Alternative)N.push({idx:k,def:j.definition.concat(n.drop(B)),ruleStack:Y,occurrenceStack:X});else if(j instanceof r.Rule)N.push(g(j,k,Y,X));else throw Error("non exhaustive match")}}return D}o.nextPossibleTokensAfter=p;function g(m,y,_,x){var v=n.cloneArr(_);v.push(m.name);var T=n.cloneArr(x);return T.push(1),{idx:y,def:m.definition,ruleStack:v,occurrenceStack:T}}}),zs=Xe(o=>{"use strict";var e=o&&o.__extends||function(){var E=function(D,N){return E=Object.setPrototypeOf||{__proto__:[]}instanceof Array&&function(O,B){O.__proto__=B}||function(O,B){for(var k in B)Object.prototype.hasOwnProperty.call(B,k)&&(O[k]=B[k])},E(D,N)};return function(D,N){if(typeof N!="function"&&N!==null)throw new TypeError("Class extends value "+String(N)+" is not a constructor or null");E(D,N);function O(){this.constructor=D}D.prototype=N===null?Object.create(N):(O.prototype=N.prototype,new O)}}();Object.defineProperty(o,"__esModule",{value:!0}),o.areTokenCategoriesNotUsed=o.isStrictPrefixOfPath=o.containsPath=o.getLookaheadPathsForOptionalProd=o.getLookaheadPathsForOr=o.lookAheadSequenceFromAlternatives=o.buildSingleAlternativeLookaheadFunction=o.buildAlternativesLookAheadFunc=o.buildLookaheadFuncForOptionalProd=o.buildLookaheadFuncForOr=o.getProdType=o.PROD_TYPE=void 0;var t=dt(),n=Bs(),i=Wa(),r=Lr(),s=hn(),c=Nr(),l;(function(E){E[E.OPTION=0]="OPTION",E[E.REPETITION=1]="REPETITION",E[E.REPETITION_MANDATORY=2]="REPETITION_MANDATORY",E[E.REPETITION_MANDATORY_WITH_SEPARATOR=3]="REPETITION_MANDATORY_WITH_SEPARATOR",E[E.REPETITION_WITH_SEPARATOR=4]="REPETITION_WITH_SEPARATOR",E[E.ALTERNATION=5]="ALTERNATION"})(l=o.PROD_TYPE||(o.PROD_TYPE={}));function a(E){if(E instanceof s.Option)return l.OPTION;if(E instanceof s.Repetition)return l.REPETITION;if(E instanceof s.RepetitionMandatory)return l.REPETITION_MANDATORY;if(E instanceof s.RepetitionMandatoryWithSeparator)return l.REPETITION_MANDATORY_WITH_SEPARATOR;if(E instanceof s.RepetitionWithSeparator)return l.REPETITION_WITH_SEPARATOR;if(E instanceof s.Alternation)return l.ALTERNATION;throw Error("non exhaustive match")}o.getProdType=a;function u(E,D,N,O,B,k){var Y=v(E,D,N),X=w(Y)?r.tokenStructuredMatcherNoCategories:r.tokenStructuredMatcher;return k(Y,O,X,B)}o.buildLookaheadFuncForOr=u;function h(E,D,N,O,B,k){var Y=T(E,D,B,N),X=w(Y)?r.tokenStructuredMatcherNoCategories:r.tokenStructuredMatcher;return k(Y[0],X,O)}o.buildLookaheadFuncForOptionalProd=h;function f(E,D,N,O){var B=E.length,k=t.every(E,function(j){return t.every(j,function(J){return J.length===1})});if(D)return function(j){for(var J=t.map(j,function(V){return V.GATE}),K=0;K<B;K++){var re=E[K],se=re.length,le=J[K];if(!(le!==void 0&&le.call(this)===!1))e:for(var te=0;te<se;te++){for(var he=re[te],W=he.length,R=0;R<W;R++){var P=this.LA(R+1);if(N(P,he[R])===!1)continue e}return K}}};if(k&&!O){var Y=t.map(E,function(j){return t.flatten(j)}),X=t.reduce(Y,function(j,J,K){return t.forEach(J,function(re){t.has(j,re.tokenTypeIdx)||(j[re.tokenTypeIdx]=K),t.forEach(re.categoryMatches,function(se){t.has(j,se)||(j[se]=K)})}),j},[]);return function(){var j=this.LA(1);return X[j.tokenTypeIdx]}}else return function(){for(var j=0;j<B;j++){var J=E[j],K=J.length;e:for(var re=0;re<K;re++){for(var se=J[re],le=se.length,te=0;te<le;te++){var he=this.LA(te+1);if(N(he,se[te])===!1)continue e}return j}}}}o.buildAlternativesLookAheadFunc=f;function d(E,D,N){var O=t.every(E,function(J){return J.length===1}),B=E.length;if(O&&!N){var k=t.flatten(E);if(k.length===1&&t.isEmpty(k[0].categoryMatches)){var Y=k[0],X=Y.tokenTypeIdx;return function(){return this.LA(1).tokenTypeIdx===X}}else{var j=t.reduce(k,function(J,K,re){return J[K.tokenTypeIdx]=!0,t.forEach(K.categoryMatches,function(se){J[se]=!0}),J},[]);return function(){var J=this.LA(1);return j[J.tokenTypeIdx]===!0}}}else return function(){e:for(var J=0;J<B;J++){for(var K=E[J],re=K.length,se=0;se<re;se++){var le=this.LA(se+1);if(D(le,K[se])===!1)continue e}return!0}return!1}}o.buildSingleAlternativeLookaheadFunction=d;var p=function(E){e(D,E);function D(N,O,B){var k=E.call(this)||this;return k.topProd=N,k.targetOccurrence=O,k.targetProdType=B,k}return D.prototype.startWalking=function(){return this.walk(this.topProd),this.restDef},D.prototype.checkIsTarget=function(N,O,B,k){return N.idx===this.targetOccurrence&&this.targetProdType===O?(this.restDef=B.concat(k),!0):!1},D.prototype.walkOption=function(N,O,B){this.checkIsTarget(N,l.OPTION,O,B)||E.prototype.walkOption.call(this,N,O,B)},D.prototype.walkAtLeastOne=function(N,O,B){this.checkIsTarget(N,l.REPETITION_MANDATORY,O,B)||E.prototype.walkOption.call(this,N,O,B)},D.prototype.walkAtLeastOneSep=function(N,O,B){this.checkIsTarget(N,l.REPETITION_MANDATORY_WITH_SEPARATOR,O,B)||E.prototype.walkOption.call(this,N,O,B)},D.prototype.walkMany=function(N,O,B){this.checkIsTarget(N,l.REPETITION,O,B)||E.prototype.walkOption.call(this,N,O,B)},D.prototype.walkManySep=function(N,O,B){this.checkIsTarget(N,l.REPETITION_WITH_SEPARATOR,O,B)||E.prototype.walkOption.call(this,N,O,B)},D}(i.RestWalker),g=function(E){e(D,E);function D(N,O,B){var k=E.call(this)||this;return k.targetOccurrence=N,k.targetProdType=O,k.targetRef=B,k.result=[],k}return D.prototype.checkIsTarget=function(N,O){N.idx===this.targetOccurrence&&this.targetProdType===O&&(this.targetRef===void 0||N===this.targetRef)&&(this.result=N.definition)},D.prototype.visitOption=function(N){this.checkIsTarget(N,l.OPTION)},D.prototype.visitRepetition=function(N){this.checkIsTarget(N,l.REPETITION)},D.prototype.visitRepetitionMandatory=function(N){this.checkIsTarget(N,l.REPETITION_MANDATORY)},D.prototype.visitRepetitionMandatoryWithSeparator=function(N){this.checkIsTarget(N,l.REPETITION_MANDATORY_WITH_SEPARATOR)},D.prototype.visitRepetitionWithSeparator=function(N){this.checkIsTarget(N,l.REPETITION_WITH_SEPARATOR)},D.prototype.visitAlternation=function(N){this.checkIsTarget(N,l.ALTERNATION)},D}(c.GAstVisitor);function m(E){for(var D=new Array(E),N=0;N<E;N++)D[N]=[];return D}function y(E){for(var D=[""],N=0;N<E.length;N++){for(var O=E[N],B=[],k=0;k<D.length;k++){var Y=D[k];B.push(Y+"_"+O.tokenTypeIdx);for(var X=0;X<O.categoryMatches.length;X++){var j="_"+O.categoryMatches[X];B.push(Y+j)}}D=B}return D}function _(E,D,N){for(var O=0;O<E.length;O++)if(O!==N)for(var B=E[O],k=0;k<D.length;k++){var Y=D[k];if(B[Y]===!0)return!1}return!0}function x(E,D){for(var N=t.map(E,function(K){return n.possiblePathsFrom([K],1)}),O=m(N.length),B=t.map(N,function(K){var re={};return t.forEach(K,function(se){var le=y(se.partialPath);t.forEach(le,function(te){re[te]=!0})}),re}),k=N,Y=1;Y<=D;Y++){var X=k;k=m(X.length);for(var j=function(K){for(var re=X[K],se=0;se<re.length;se++){var le=re[se].partialPath,te=re[se].suffixDef,he=y(le),W=_(B,he,K);if(W||t.isEmpty(te)||le.length===D){var R=O[K];if(I(R,le)===!1){R.push(le);for(var P=0;P<he.length;P++){var V=he[P];B[K][V]=!0}}}else{var q=n.possiblePathsFrom(te,Y+1,le);k[K]=k[K].concat(q),t.forEach(q,function($){var ie=y($.partialPath);t.forEach(ie,function(ae){B[K][ae]=!0})})}}},J=0;J<X.length;J++)j(J)}return O}o.lookAheadSequenceFromAlternatives=x;function v(E,D,N,O){var B=new g(E,l.ALTERNATION,O);return D.accept(B),x(B.result,N)}o.getLookaheadPathsForOr=v;function T(E,D,N,O){var B=new g(E,N);D.accept(B);var k=B.result,Y=new p(D,E,N),X=Y.startWalking(),j=new s.Alternative({definition:k}),J=new s.Alternative({definition:X});return x([j,J],O)}o.getLookaheadPathsForOptionalProd=T;function I(E,D){e:for(var N=0;N<E.length;N++){var O=E[N];if(O.length===D.length){for(var B=0;B<O.length;B++){var k=D[B],Y=O[B],X=k===Y||Y.categoryMatchesMap[k.tokenTypeIdx]!==void 0;if(X===!1)continue e}return!0}}return!1}o.containsPath=I;function S(E,D){return E.length<D.length&&t.every(E,function(N,O){var B=D[O];return N===B||B.categoryMatchesMap[N.tokenTypeIdx]})}o.isStrictPrefixOfPath=S;function w(E){return t.every(E,function(D){return t.every(D,function(N){return t.every(N,function(O){return t.isEmpty(O.categoryMatches)})})})}o.areTokenCategoriesNotUsed=w}),tu=Xe(o=>{"use strict";var e=o&&o.__extends||function(){var O=function(B,k){return O=Object.setPrototypeOf||{__proto__:[]}instanceof Array&&function(Y,X){Y.__proto__=X}||function(Y,X){for(var j in X)Object.prototype.hasOwnProperty.call(X,j)&&(Y[j]=X[j])},O(B,k)};return function(B,k){if(typeof k!="function"&&k!==null)throw new TypeError("Class extends value "+String(k)+" is not a constructor or null");O(B,k);function Y(){this.constructor=B}B.prototype=k===null?Object.create(k):(Y.prototype=k.prototype,new Y)}}();Object.defineProperty(o,"__esModule",{value:!0}),o.checkPrefixAlternativesAmbiguities=o.validateSomeNonEmptyLookaheadPath=o.validateTooManyAlts=o.RepetionCollector=o.validateAmbiguousAlternationAlternatives=o.validateEmptyOrAlternative=o.getFirstNoneTerminal=o.validateNoLeftRecursion=o.validateRuleIsOverridden=o.validateRuleDoesNotAlreadyExist=o.OccurrenceValidationCollector=o.identifyProductionForDuplicates=o.validateGrammar=void 0;var t=dt(),n=dt(),i=_n(),r=ks(),s=zs(),c=Bs(),l=hn(),a=Nr();function u(O,B,k,Y,X){var j=t.map(O,function(W){return h(W,Y)}),J=t.map(O,function(W){return y(W,W,Y)}),K=[],re=[],se=[];n.every(J,n.isEmpty)&&(K=n.map(O,function(W){return v(W,Y)}),re=n.map(O,function(W){return T(W,B,Y)}),se=w(O,B,Y));var le=N(O,k,Y),te=n.map(O,function(W){return S(W,Y)}),he=n.map(O,function(W){return g(W,O,X,Y)});return t.flatten(j.concat(se,J,K,re,le,te,he))}o.validateGrammar=u;function h(O,B){var k=new p;O.accept(k);var Y=k.allProductions,X=t.groupBy(Y,f),j=t.pick(X,function(K){return K.length>1}),J=t.map(t.values(j),function(K){var re=t.first(K),se=B.buildDuplicateFoundError(O,K),le=r.getProductionDslName(re),te={message:se,type:i.ParserDefinitionErrorType.DUPLICATE_PRODUCTIONS,ruleName:O.name,dslName:le,occurrence:re.idx},he=d(re);return he&&(te.parameter=he),te});return J}function f(O){return r.getProductionDslName(O)+"_#_"+O.idx+"_#_"+d(O)}o.identifyProductionForDuplicates=f;function d(O){return O instanceof l.Terminal?O.terminalType.name:O instanceof l.NonTerminal?O.nonTerminalName:""}var p=function(O){e(B,O);function B(){var k=O!==null&&O.apply(this,arguments)||this;return k.allProductions=[],k}return B.prototype.visitNonTerminal=function(k){this.allProductions.push(k)},B.prototype.visitOption=function(k){this.allProductions.push(k)},B.prototype.visitRepetitionWithSeparator=function(k){this.allProductions.push(k)},B.prototype.visitRepetitionMandatory=function(k){this.allProductions.push(k)},B.prototype.visitRepetitionMandatoryWithSeparator=function(k){this.allProductions.push(k)},B.prototype.visitRepetition=function(k){this.allProductions.push(k)},B.prototype.visitAlternation=function(k){this.allProductions.push(k)},B.prototype.visitTerminal=function(k){this.allProductions.push(k)},B}(a.GAstVisitor);o.OccurrenceValidationCollector=p;function g(O,B,k,Y){var X=[],j=n.reduce(B,function(K,re){return re.name===O.name?K+1:K},0);if(j>1){var J=Y.buildDuplicateRuleNameError({topLevelRule:O,grammarName:k});X.push({message:J,type:i.ParserDefinitionErrorType.DUPLICATE_RULE_NAME,ruleName:O.name})}return X}o.validateRuleDoesNotAlreadyExist=g;function m(O,B,k){var Y=[],X;return t.contains(B,O)||(X="Invalid rule override, rule: ->"+O+"<- cannot be overridden in the grammar: ->"+k+"<-as it is not defined in any of the super grammars ",Y.push({message:X,type:i.ParserDefinitionErrorType.INVALID_RULE_OVERRIDE,ruleName:O})),Y}o.validateRuleIsOverridden=m;function y(O,B,k,Y){Y===void 0&&(Y=[]);var X=[],j=_(B.definition);if(t.isEmpty(j))return[];var J=O.name,K=t.contains(j,O);K&&X.push({message:k.buildLeftRecursionError({topLevelRule:O,leftRecursionPath:Y}),type:i.ParserDefinitionErrorType.LEFT_RECURSION,ruleName:J});var re=t.difference(j,Y.concat([O])),se=t.map(re,function(le){var te=t.cloneArr(Y);return te.push(le),y(O,le,k,te)});return X.concat(t.flatten(se))}o.validateNoLeftRecursion=y;function _(O){var B=[];if(t.isEmpty(O))return B;var k=t.first(O);if(k instanceof l.NonTerminal)B.push(k.referencedRule);else if(k instanceof l.Alternative||k instanceof l.Option||k instanceof l.RepetitionMandatory||k instanceof l.RepetitionMandatoryWithSeparator||k instanceof l.RepetitionWithSeparator||k instanceof l.Repetition)B=B.concat(_(k.definition));else if(k instanceof l.Alternation)B=t.flatten(t.map(k.definition,function(J){return _(J.definition)}));else if(!(k instanceof l.Terminal))throw Error("non exhaustive match");var Y=r.isOptionalProd(k),X=O.length>1;if(Y&&X){var j=t.drop(O);return B.concat(_(j))}else return B}o.getFirstNoneTerminal=_;var x=function(O){e(B,O);function B(){var k=O!==null&&O.apply(this,arguments)||this;return k.alternations=[],k}return B.prototype.visitAlternation=function(k){this.alternations.push(k)},B}(a.GAstVisitor);function v(O,B){var k=new x;O.accept(k);var Y=k.alternations,X=t.reduce(Y,function(j,J){var K=t.dropRight(J.definition),re=t.map(K,function(se,le){var te=c.nextPossibleTokensAfter([se],[],null,1);return t.isEmpty(te)?{message:B.buildEmptyAlternationError({topLevelRule:O,alternation:J,emptyChoiceIdx:le}),type:i.ParserDefinitionErrorType.NONE_LAST_EMPTY_ALT,ruleName:O.name,occurrence:J.idx,alternative:le+1}:null});return j.concat(t.compact(re))},[]);return X}o.validateEmptyOrAlternative=v;function T(O,B,k){var Y=new x;O.accept(Y);var X=Y.alternations;X=n.reject(X,function(J){return J.ignoreAmbiguities===!0});var j=t.reduce(X,function(J,K){var re=K.idx,se=K.maxLookahead||B,le=s.getLookaheadPathsForOr(re,O,se,K),te=E(le,K,O,k),he=D(le,K,O,k);return J.concat(te,he)},[]);return j}o.validateAmbiguousAlternationAlternatives=T;var I=function(O){e(B,O);function B(){var k=O!==null&&O.apply(this,arguments)||this;return k.allProductions=[],k}return B.prototype.visitRepetitionWithSeparator=function(k){this.allProductions.push(k)},B.prototype.visitRepetitionMandatory=function(k){this.allProductions.push(k)},B.prototype.visitRepetitionMandatoryWithSeparator=function(k){this.allProductions.push(k)},B.prototype.visitRepetition=function(k){this.allProductions.push(k)},B}(a.GAstVisitor);o.RepetionCollector=I;function S(O,B){var k=new x;O.accept(k);var Y=k.alternations,X=t.reduce(Y,function(j,J){return J.definition.length>255&&j.push({message:B.buildTooManyAlternativesError({topLevelRule:O,alternation:J}),type:i.ParserDefinitionErrorType.TOO_MANY_ALTS,ruleName:O.name,occurrence:J.idx}),j},[]);return X}o.validateTooManyAlts=S;function w(O,B,k){var Y=[];return n.forEach(O,function(X){var j=new I;X.accept(j);var J=j.allProductions;n.forEach(J,function(K){var re=s.getProdType(K),se=K.maxLookahead||B,le=K.idx,te=s.getLookaheadPathsForOptionalProd(le,X,re,se),he=te[0];if(n.isEmpty(n.flatten(he))){var W=k.buildEmptyRepetitionError({topLevelRule:X,repetition:K});Y.push({message:W,type:i.ParserDefinitionErrorType.NO_NON_EMPTY_LOOKAHEAD,ruleName:X.name})}})}),Y}o.validateSomeNonEmptyLookaheadPath=w;function E(O,B,k,Y){var X=[],j=n.reduce(O,function(K,re,se){return B.definition[se].ignoreAmbiguities===!0||n.forEach(re,function(le){var te=[se];n.forEach(O,function(he,W){se!==W&&s.containsPath(he,le)&&B.definition[W].ignoreAmbiguities!==!0&&te.push(W)}),te.length>1&&!s.containsPath(X,le)&&(X.push(le),K.push({alts:te,path:le}))}),K},[]),J=t.map(j,function(K){var re=n.map(K.alts,function(le){return le+1}),se=Y.buildAlternationAmbiguityError({topLevelRule:k,alternation:B,ambiguityIndices:re,prefixPath:K.path});return{message:se,type:i.ParserDefinitionErrorType.AMBIGUOUS_ALTS,ruleName:k.name,occurrence:B.idx,alternatives:[K.alts]}});return J}function D(O,B,k,Y){var X=[],j=n.reduce(O,function(J,K,re){var se=n.map(K,function(le){return{idx:re,path:le}});return J.concat(se)},[]);return n.forEach(j,function(J){var K=B.definition[J.idx];if(K.ignoreAmbiguities!==!0){var re=J.idx,se=J.path,le=n.findAll(j,function(he){return B.definition[he.idx].ignoreAmbiguities!==!0&&he.idx<re&&s.isStrictPrefixOfPath(he.path,se)}),te=n.map(le,function(he){var W=[he.idx+1,re+1],R=B.idx===0?"":B.idx,P=Y.buildAlternationPrefixAmbiguityError({topLevelRule:k,alternation:B,ambiguityIndices:W,prefixPath:he.path});return{message:P,type:i.ParserDefinitionErrorType.AMBIGUOUS_PREFIX_ALTS,ruleName:k.name,occurrence:R,alternatives:W}});X=X.concat(te)}}),X}o.checkPrefixAlternativesAmbiguities=D;function N(O,B,k){var Y=[],X=n.map(B,function(j){return j.name});return n.forEach(O,function(j){var J=j.name;if(n.contains(X,J)){var K=k.buildNamespaceConflictError(j);Y.push({message:K,type:i.ParserDefinitionErrorType.CONFLICT_TOKENS_RULES_NAMESPACE,ruleName:J})}}),Y}}),nm=Xe(o=>{"use strict";Object.defineProperty(o,"__esModule",{value:!0}),o.validateGrammar=o.resolveGrammar=void 0;var e=dt(),t=tm(),n=tu(),i=Us();function r(c){c=e.defaults(c,{errMsgProvider:i.defaultGrammarResolverErrorProvider});var l={};return e.forEach(c.rules,function(a){l[a.name]=a}),t.resolveGrammar(l,c.errMsgProvider)}o.resolveGrammar=r;function s(c){return c=e.defaults(c,{errMsgProvider:i.defaultGrammarValidatorErrorProvider}),n.validateGrammar(c.rules,c.maxLookahead,c.tokenTypes,c.errMsgProvider,c.grammarName)}o.validateGrammar=s}),Or=Xe(o=>{"use strict";var e=o&&o.__extends||function(){var p=function(g,m){return p=Object.setPrototypeOf||{__proto__:[]}instanceof Array&&function(y,_){y.__proto__=_}||function(y,_){for(var x in _)Object.prototype.hasOwnProperty.call(_,x)&&(y[x]=_[x])},p(g,m)};return function(g,m){if(typeof m!="function"&&m!==null)throw new TypeError("Class extends value "+String(m)+" is not a constructor or null");p(g,m);function y(){this.constructor=g}g.prototype=m===null?Object.create(m):(y.prototype=m.prototype,new y)}}();Object.defineProperty(o,"__esModule",{value:!0}),o.EarlyExitException=o.NotAllInputParsedException=o.NoViableAltException=o.MismatchedTokenException=o.isRecognitionException=void 0;var t=dt(),n="MismatchedTokenException",i="NoViableAltException",r="EarlyExitException",s="NotAllInputParsedException",c=[n,i,r,s];Object.freeze(c);function l(p){return t.contains(c,p.name)}o.isRecognitionException=l;var a=function(p){e(g,p);function g(m,y){var _=this.constructor,x=p.call(this,m)||this;return x.token=y,x.resyncedTokens=[],Object.setPrototypeOf(x,_.prototype),Error.captureStackTrace&&Error.captureStackTrace(x,x.constructor),x}return g}(Error),u=function(p){e(g,p);function g(m,y,_){var x=p.call(this,m,y)||this;return x.previousToken=_,x.name=n,x}return g}(a);o.MismatchedTokenException=u;var h=function(p){e(g,p);function g(m,y,_){var x=p.call(this,m,y)||this;return x.previousToken=_,x.name=i,x}return g}(a);o.NoViableAltException=h;var f=function(p){e(g,p);function g(m,y){var _=p.call(this,m,y)||this;return _.name=s,_}return g}(a);o.NotAllInputParsedException=f;var d=function(p){e(g,p);function g(m,y,_){var x=p.call(this,m,y)||this;return x.previousToken=_,x.name=r,x}return g}(a);o.EarlyExitException=d}),nu=Xe(o=>{"use strict";Object.defineProperty(o,"__esModule",{value:!0}),o.attemptInRepetitionRecovery=o.Recoverable=o.InRuleRecoveryException=o.IN_RULE_RECOVERY_EXCEPTION=o.EOF_FOLLOW_KEY=void 0;var e=Ii(),t=dt(),n=Or(),i=eu(),r=_n();o.EOF_FOLLOW_KEY={},o.IN_RULE_RECOVERY_EXCEPTION="InRuleRecoveryException";function s(a){this.name=o.IN_RULE_RECOVERY_EXCEPTION,this.message=a}o.InRuleRecoveryException=s,s.prototype=Error.prototype;var c=function(){function a(){}return a.prototype.initRecoverable=function(u){this.firstAfterRepMap={},this.resyncFollows={},this.recoveryEnabled=t.has(u,"recoveryEnabled")?u.recoveryEnabled:r.DEFAULT_PARSER_CONFIG.recoveryEnabled,this.recoveryEnabled&&(this.attemptInRepetitionRecovery=l)},a.prototype.getTokenToInsert=function(u){var h=e.createTokenInstance(u,"",NaN,NaN,NaN,NaN,NaN,NaN);return h.isInsertedInRecovery=!0,h},a.prototype.canTokenTypeBeInsertedInRecovery=function(u){return!0},a.prototype.tryInRepetitionRecovery=function(u,h,f,d){for(var p=this,g=this.findReSyncTokenType(),m=this.exportLexerState(),y=[],_=!1,x=this.LA(1),v=this.LA(1),T=function(){var I=p.LA(0),S=p.errorMessageProvider.buildMismatchTokenMessage({expected:d,actual:x,previous:I,ruleName:p.getCurrRuleFullName()}),w=new n.MismatchedTokenException(S,x,p.LA(0));w.resyncedTokens=t.dropRight(y),p.SAVE_ERROR(w)};!_;)if(this.tokenMatcher(v,d)){T();return}else if(f.call(this)){T(),u.apply(this,h);return}else this.tokenMatcher(v,g)?_=!0:(v=this.SKIP_TOKEN(),this.addToResyncTokens(v,y));this.importLexerState(m)},a.prototype.shouldInRepetitionRecoveryBeTried=function(u,h,f){return!(f===!1||u===void 0||h===void 0||this.tokenMatcher(this.LA(1),u)||this.isBackTracking()||this.canPerformInRuleRecovery(u,this.getFollowsForInRuleRecovery(u,h)))},a.prototype.getFollowsForInRuleRecovery=function(u,h){var f=this.getCurrentGrammarPath(u,h),d=this.getNextPossibleTokenTypes(f);return d},a.prototype.tryInRuleRecovery=function(u,h){if(this.canRecoverWithSingleTokenInsertion(u,h)){var f=this.getTokenToInsert(u);return f}if(this.canRecoverWithSingleTokenDeletion(u)){var d=this.SKIP_TOKEN();return this.consumeToken(),d}throw new s("sad sad panda")},a.prototype.canPerformInRuleRecovery=function(u,h){return this.canRecoverWithSingleTokenInsertion(u,h)||this.canRecoverWithSingleTokenDeletion(u)},a.prototype.canRecoverWithSingleTokenInsertion=function(u,h){var f=this;if(!this.canTokenTypeBeInsertedInRecovery(u)||t.isEmpty(h))return!1;var d=this.LA(1),p=t.find(h,function(g){return f.tokenMatcher(d,g)})!==void 0;return p},a.prototype.canRecoverWithSingleTokenDeletion=function(u){var h=this.tokenMatcher(this.LA(2),u);return h},a.prototype.isInCurrentRuleReSyncSet=function(u){var h=this.getCurrFollowKey(),f=this.getFollowSetFromFollowKey(h);return t.contains(f,u)},a.prototype.findReSyncTokenType=function(){for(var u=this.flattenFollowSet(),h=this.LA(1),f=2;;){var d=h.tokenType;if(t.contains(u,d))return d;h=this.LA(f),f++}},a.prototype.getCurrFollowKey=function(){if(this.RULE_STACK.length===1)return o.EOF_FOLLOW_KEY;var u=this.getLastExplicitRuleShortName(),h=this.getLastExplicitRuleOccurrenceIndex(),f=this.getPreviousExplicitRuleShortName();return{ruleName:this.shortRuleNameToFullName(u),idxInCallingRule:h,inRule:this.shortRuleNameToFullName(f)}},a.prototype.buildFullFollowKeyStack=function(){var u=this,h=this.RULE_STACK,f=this.RULE_OCCURRENCE_STACK;return t.map(h,function(d,p){return p===0?o.EOF_FOLLOW_KEY:{ruleName:u.shortRuleNameToFullName(d),idxInCallingRule:f[p],inRule:u.shortRuleNameToFullName(h[p-1])}})},a.prototype.flattenFollowSet=function(){var u=this,h=t.map(this.buildFullFollowKeyStack(),function(f){return u.getFollowSetFromFollowKey(f)});return t.flatten(h)},a.prototype.getFollowSetFromFollowKey=function(u){if(u===o.EOF_FOLLOW_KEY)return[e.EOF];var h=u.ruleName+u.idxInCallingRule+i.IN+u.inRule;return this.resyncFollows[h]},a.prototype.addToResyncTokens=function(u,h){return this.tokenMatcher(u,e.EOF)||h.push(u),h},a.prototype.reSyncTo=function(u){for(var h=[],f=this.LA(1);this.tokenMatcher(f,u)===!1;)f=this.SKIP_TOKEN(),this.addToResyncTokens(f,h);return t.dropRight(h)},a.prototype.attemptInRepetitionRecovery=function(u,h,f,d,p,g,m){},a.prototype.getCurrentGrammarPath=function(u,h){var f=this.getHumanReadableRuleStack(),d=t.cloneArr(this.RULE_OCCURRENCE_STACK),p={ruleStack:f,occurrenceStack:d,lastTok:u,lastTokOccurrence:h};return p},a.prototype.getHumanReadableRuleStack=function(){var u=this;return t.map(this.RULE_STACK,function(h){return u.shortRuleNameToFullName(h)})},a}();o.Recoverable=c;function l(a,u,h,f,d,p,g){var m=this.getKeyForAutomaticLookahead(f,d),y=this.firstAfterRepMap[m];if(y===void 0){var _=this.getCurrRuleFullName(),x=this.getGAstProductions()[_],v=new p(x,d);y=v.startWalking(),this.firstAfterRepMap[m]=y}var T=y.token,I=y.occurrence,S=y.isEndOfRule;this.RULE_STACK.length===1&&S&&T===void 0&&(T=e.EOF,I=1),this.shouldInRepetitionRecoveryBeTried(T,I,g)&&this.tryInRepetitionRecovery(a,u,h,T)}o.attemptInRepetitionRecovery=l}),Xa=Xe(o=>{"use strict";Object.defineProperty(o,"__esModule",{value:!0}),o.getKeyForAutomaticLookahead=o.AT_LEAST_ONE_SEP_IDX=o.MANY_SEP_IDX=o.AT_LEAST_ONE_IDX=o.MANY_IDX=o.OPTION_IDX=o.OR_IDX=o.BITS_FOR_ALT_IDX=o.BITS_FOR_RULE_IDX=o.BITS_FOR_OCCURRENCE_IDX=o.BITS_FOR_METHOD_TYPE=void 0,o.BITS_FOR_METHOD_TYPE=4,o.BITS_FOR_OCCURRENCE_IDX=8,o.BITS_FOR_RULE_IDX=12,o.BITS_FOR_ALT_IDX=8,o.OR_IDX=1<<o.BITS_FOR_OCCURRENCE_IDX,o.OPTION_IDX=2<<o.BITS_FOR_OCCURRENCE_IDX,o.MANY_IDX=3<<o.BITS_FOR_OCCURRENCE_IDX,o.AT_LEAST_ONE_IDX=4<<o.BITS_FOR_OCCURRENCE_IDX,o.MANY_SEP_IDX=5<<o.BITS_FOR_OCCURRENCE_IDX,o.AT_LEAST_ONE_SEP_IDX=6<<o.BITS_FOR_OCCURRENCE_IDX;function e(n,i,r){return r|i|n}o.getKeyForAutomaticLookahead=e;var t=32-o.BITS_FOR_ALT_IDX}),im=Xe(o=>{"use strict";Object.defineProperty(o,"__esModule",{value:!0}),o.LooksAhead=void 0;var e=zs(),t=dt(),n=_n(),i=Xa(),r=ks(),s=function(){function c(){}return c.prototype.initLooksAhead=function(l){this.dynamicTokensEnabled=t.has(l,"dynamicTokensEnabled")?l.dynamicTokensEnabled:n.DEFAULT_PARSER_CONFIG.dynamicTokensEnabled,this.maxLookahead=t.has(l,"maxLookahead")?l.maxLookahead:n.DEFAULT_PARSER_CONFIG.maxLookahead,this.lookAheadFuncsCache=t.isES2015MapSupported()?new Map:[],t.isES2015MapSupported()?(this.getLaFuncFromCache=this.getLaFuncFromMap,this.setLaFuncCache=this.setLaFuncCacheUsingMap):(this.getLaFuncFromCache=this.getLaFuncFromObj,this.setLaFuncCache=this.setLaFuncUsingObj)},c.prototype.preComputeLookaheadFunctions=function(l){var a=this;t.forEach(l,function(u){a.TRACE_INIT(u.name+" Rule Lookahead",function(){var h=r.collectMethods(u),f=h.alternation,d=h.repetition,p=h.option,g=h.repetitionMandatory,m=h.repetitionMandatoryWithSeparator,y=h.repetitionWithSeparator;t.forEach(f,function(_){var x=_.idx===0?"":_.idx;a.TRACE_INIT(""+r.getProductionDslName(_)+x,function(){var v=e.buildLookaheadFuncForOr(_.idx,u,_.maxLookahead||a.maxLookahead,_.hasPredicates,a.dynamicTokensEnabled,a.lookAheadBuilderForAlternatives),T=i.getKeyForAutomaticLookahead(a.fullRuleNameToShort[u.name],i.OR_IDX,_.idx);a.setLaFuncCache(T,v)})}),t.forEach(d,function(_){a.computeLookaheadFunc(u,_.idx,i.MANY_IDX,e.PROD_TYPE.REPETITION,_.maxLookahead,r.getProductionDslName(_))}),t.forEach(p,function(_){a.computeLookaheadFunc(u,_.idx,i.OPTION_IDX,e.PROD_TYPE.OPTION,_.maxLookahead,r.getProductionDslName(_))}),t.forEach(g,function(_){a.computeLookaheadFunc(u,_.idx,i.AT_LEAST_ONE_IDX,e.PROD_TYPE.REPETITION_MANDATORY,_.maxLookahead,r.getProductionDslName(_))}),t.forEach(m,function(_){a.computeLookaheadFunc(u,_.idx,i.AT_LEAST_ONE_SEP_IDX,e.PROD_TYPE.REPETITION_MANDATORY_WITH_SEPARATOR,_.maxLookahead,r.getProductionDslName(_))}),t.forEach(y,function(_){a.computeLookaheadFunc(u,_.idx,i.MANY_SEP_IDX,e.PROD_TYPE.REPETITION_WITH_SEPARATOR,_.maxLookahead,r.getProductionDslName(_))})})})},c.prototype.computeLookaheadFunc=function(l,a,u,h,f,d){var p=this;this.TRACE_INIT(""+d+(a===0?"":a),function(){var g=e.buildLookaheadFuncForOptionalProd(a,l,f||p.maxLookahead,p.dynamicTokensEnabled,h,p.lookAheadBuilderForOptional),m=i.getKeyForAutomaticLookahead(p.fullRuleNameToShort[l.name],u,a);p.setLaFuncCache(m,g)})},c.prototype.lookAheadBuilderForOptional=function(l,a,u){return e.buildSingleAlternativeLookaheadFunction(l,a,u)},c.prototype.lookAheadBuilderForAlternatives=function(l,a,u,h){return e.buildAlternativesLookAheadFunc(l,a,u,h)},c.prototype.getKeyForAutomaticLookahead=function(l,a){var u=this.getLastExplicitRuleShortName();return i.getKeyForAutomaticLookahead(u,l,a)},c.prototype.getLaFuncFromCache=function(l){},c.prototype.getLaFuncFromMap=function(l){return this.lookAheadFuncsCache.get(l)},c.prototype.getLaFuncFromObj=function(l){return this.lookAheadFuncsCache[l]},c.prototype.setLaFuncCache=function(l,a){},c.prototype.setLaFuncCacheUsingMap=function(l,a){this.lookAheadFuncsCache.set(l,a)},c.prototype.setLaFuncUsingObj=function(l,a){this.lookAheadFuncsCache[l]=a},c}();o.LooksAhead=s}),rm=Xe(o=>{"use strict";Object.defineProperty(o,"__esModule",{value:!0}),o.addNoneTerminalToCst=o.addTerminalToCst=o.setNodeLocationFull=o.setNodeLocationOnlyOffset=void 0;function e(r,s){isNaN(r.startOffset)===!0?(r.startOffset=s.startOffset,r.endOffset=s.endOffset):r.endOffset<s.endOffset&&(r.endOffset=s.endOffset)}o.setNodeLocationOnlyOffset=e;function t(r,s){isNaN(r.startOffset)===!0?(r.startOffset=s.startOffset,r.startColumn=s.startColumn,r.startLine=s.startLine,r.endOffset=s.endOffset,r.endColumn=s.endColumn,r.endLine=s.endLine):r.endOffset<s.endOffset&&(r.endOffset=s.endOffset,r.endColumn=s.endColumn,r.endLine=s.endLine)}o.setNodeLocationFull=t;function n(r,s,c){r.children[c]===void 0?r.children[c]=[s]:r.children[c].push(s)}o.addTerminalToCst=n;function i(r,s,c){r.children[s]===void 0?r.children[s]=[c]:r.children[s].push(c)}o.addNoneTerminalToCst=i}),iu=Xe(o=>{"use strict";Object.defineProperty(o,"__esModule",{value:!0}),o.defineNameProp=o.functionName=o.classNameFromInstance=void 0;var e=dt();function t(s){return i(s.constructor)}o.classNameFromInstance=t;var n="name";function i(s){var c=s.name;return c||"anonymous"}o.functionName=i;function r(s,c){var l=Object.getOwnPropertyDescriptor(s,n);return e.isUndefined(l)||l.configurable?(Object.defineProperty(s,n,{enumerable:!1,configurable:!0,writable:!1,value:c}),!0):!1}o.defineNameProp=r}),sm=Xe(o=>{"use strict";Object.defineProperty(o,"__esModule",{value:!0}),o.validateRedundantMethods=o.validateMissingCstMethods=o.validateVisitor=o.CstVisitorDefinitionError=o.createBaseVisitorConstructorWithDefaults=o.createBaseSemanticVisitorConstructor=o.defaultVisit=void 0;var e=dt(),t=iu();function n(h,f){for(var d=e.keys(h),p=d.length,g=0;g<p;g++)for(var m=d[g],y=h[m],_=y.length,x=0;x<_;x++){var v=y[x];v.tokenTypeIdx===void 0&&this[v.name](v.children,f)}}o.defaultVisit=n;function i(h,f){var d=function(){};t.defineNameProp(d,h+"BaseSemantics");var p={visit:function(g,m){if(e.isArray(g)&&(g=g[0]),!e.isUndefined(g))return this[g.name](g.children,m)},validateVisitor:function(){var g=c(this,f);if(!e.isEmpty(g)){var m=e.map(g,function(y){return y.msg});throw Error("Errors Detected in CST Visitor <"+t.functionName(this.constructor)+`>:
	`+(""+m.join(`

`).replace(/\n/g,`
	`)))}}};return d.prototype=p,d.prototype.constructor=d,d._RULE_NAMES=f,d}o.createBaseSemanticVisitorConstructor=i;function r(h,f,d){var p=function(){};t.defineNameProp(p,h+"BaseSemanticsWithDefaults");var g=Object.create(d.prototype);return e.forEach(f,function(m){g[m]=n}),p.prototype=g,p.prototype.constructor=p,p}o.createBaseVisitorConstructorWithDefaults=r;var s;(function(h){h[h.REDUNDANT_METHOD=0]="REDUNDANT_METHOD",h[h.MISSING_METHOD=1]="MISSING_METHOD"})(s=o.CstVisitorDefinitionError||(o.CstVisitorDefinitionError={}));function c(h,f){var d=l(h,f),p=u(h,f);return d.concat(p)}o.validateVisitor=c;function l(h,f){var d=e.map(f,function(p){if(!e.isFunction(h[p]))return{msg:"Missing visitor method: <"+p+"> on "+t.functionName(h.constructor)+" CST Visitor.",type:s.MISSING_METHOD,methodName:p}});return e.compact(d)}o.validateMissingCstMethods=l;var a=["constructor","visit","validateVisitor"];function u(h,f){var d=[];for(var p in h)e.isFunction(h[p])&&!e.contains(a,p)&&!e.contains(f,p)&&d.push({msg:"Redundant visitor method: <"+p+"> on "+t.functionName(h.constructor)+` CST Visitor
There is no Grammar Rule corresponding to this method's name.
`,type:s.REDUNDANT_METHOD,methodName:p});return d}o.validateRedundantMethods=u}),om=Xe(o=>{"use strict";Object.defineProperty(o,"__esModule",{value:!0}),o.TreeBuilder=void 0;var e=rm(),t=dt(),n=sm(),i=_n(),r=function(){function s(){}return s.prototype.initTreeBuilder=function(c){if(this.CST_STACK=[],this.outputCst=c.outputCst,this.nodeLocationTracking=t.has(c,"nodeLocationTracking")?c.nodeLocationTracking:i.DEFAULT_PARSER_CONFIG.nodeLocationTracking,!this.outputCst)this.cstInvocationStateUpdate=t.NOOP,this.cstFinallyStateUpdate=t.NOOP,this.cstPostTerminal=t.NOOP,this.cstPostNonTerminal=t.NOOP,this.cstPostRule=t.NOOP;else if(/full/i.test(this.nodeLocationTracking))this.recoveryEnabled?(this.setNodeLocationFromToken=e.setNodeLocationFull,this.setNodeLocationFromNode=e.setNodeLocationFull,this.cstPostRule=t.NOOP,this.setInitialNodeLocation=this.setInitialNodeLocationFullRecovery):(this.setNodeLocationFromToken=t.NOOP,this.setNodeLocationFromNode=t.NOOP,this.cstPostRule=this.cstPostRuleFull,this.setInitialNodeLocation=this.setInitialNodeLocationFullRegular);else if(/onlyOffset/i.test(this.nodeLocationTracking))this.recoveryEnabled?(this.setNodeLocationFromToken=e.setNodeLocationOnlyOffset,this.setNodeLocationFromNode=e.setNodeLocationOnlyOffset,this.cstPostRule=t.NOOP,this.setInitialNodeLocation=this.setInitialNodeLocationOnlyOffsetRecovery):(this.setNodeLocationFromToken=t.NOOP,this.setNodeLocationFromNode=t.NOOP,this.cstPostRule=this.cstPostRuleOnlyOffset,this.setInitialNodeLocation=this.setInitialNodeLocationOnlyOffsetRegular);else if(/none/i.test(this.nodeLocationTracking))this.setNodeLocationFromToken=t.NOOP,this.setNodeLocationFromNode=t.NOOP,this.cstPostRule=t.NOOP,this.setInitialNodeLocation=t.NOOP;else throw Error('Invalid <nodeLocationTracking> config option: "'+c.nodeLocationTracking+'"')},s.prototype.setInitialNodeLocationOnlyOffsetRecovery=function(c){c.location={startOffset:NaN,endOffset:NaN}},s.prototype.setInitialNodeLocationOnlyOffsetRegular=function(c){c.location={startOffset:this.LA(1).startOffset,endOffset:NaN}},s.prototype.setInitialNodeLocationFullRecovery=function(c){c.location={startOffset:NaN,startLine:NaN,startColumn:NaN,endOffset:NaN,endLine:NaN,endColumn:NaN}},s.prototype.setInitialNodeLocationFullRegular=function(c){var l=this.LA(1);c.location={startOffset:l.startOffset,startLine:l.startLine,startColumn:l.startColumn,endOffset:NaN,endLine:NaN,endColumn:NaN}},s.prototype.cstInvocationStateUpdate=function(c,l){var a={name:c,children:{}};this.setInitialNodeLocation(a),this.CST_STACK.push(a)},s.prototype.cstFinallyStateUpdate=function(){this.CST_STACK.pop()},s.prototype.cstPostRuleFull=function(c){var l=this.LA(0),a=c.location;a.startOffset<=l.startOffset?(a.endOffset=l.endOffset,a.endLine=l.endLine,a.endColumn=l.endColumn):(a.startOffset=NaN,a.startLine=NaN,a.startColumn=NaN)},s.prototype.cstPostRuleOnlyOffset=function(c){var l=this.LA(0),a=c.location;a.startOffset<=l.startOffset?a.endOffset=l.endOffset:a.startOffset=NaN},s.prototype.cstPostTerminal=function(c,l){var a=this.CST_STACK[this.CST_STACK.length-1];e.addTerminalToCst(a,l,c),this.setNodeLocationFromToken(a.location,l)},s.prototype.cstPostNonTerminal=function(c,l){var a=this.CST_STACK[this.CST_STACK.length-1];e.addNoneTerminalToCst(a,l,c),this.setNodeLocationFromNode(a.location,c.location)},s.prototype.getBaseCstVisitorConstructor=function(){if(t.isUndefined(this.baseCstVisitorConstructor)){var c=n.createBaseSemanticVisitorConstructor(this.className,t.keys(this.gastProductionsCache));return this.baseCstVisitorConstructor=c,c}return this.baseCstVisitorConstructor},s.prototype.getBaseCstVisitorConstructorWithDefaults=function(){if(t.isUndefined(this.baseCstVisitorWithDefaultsConstructor)){var c=n.createBaseVisitorConstructorWithDefaults(this.className,t.keys(this.gastProductionsCache),this.getBaseCstVisitorConstructor());return this.baseCstVisitorWithDefaultsConstructor=c,c}return this.baseCstVisitorWithDefaultsConstructor},s.prototype.getLastExplicitRuleShortName=function(){var c=this.RULE_STACK;return c[c.length-1]},s.prototype.getPreviousExplicitRuleShortName=function(){var c=this.RULE_STACK;return c[c.length-2]},s.prototype.getLastExplicitRuleOccurrenceIndex=function(){var c=this.RULE_OCCURRENCE_STACK;return c[c.length-1]},s}();o.TreeBuilder=r}),am=Xe(o=>{"use strict";Object.defineProperty(o,"__esModule",{value:!0}),o.LexerAdapter=void 0;var e=_n(),t=function(){function n(){}return n.prototype.initLexerAdapter=function(){this.tokVector=[],this.tokVectorLength=0,this.currIdx=-1},Object.defineProperty(n.prototype,"input",{get:function(){return this.tokVector},set:function(i){if(this.selfAnalysisDone!==!0)throw Error("Missing <performSelfAnalysis> invocation at the end of the Parser's constructor.");this.reset(),this.tokVector=i,this.tokVectorLength=i.length},enumerable:!1,configurable:!0}),n.prototype.SKIP_TOKEN=function(){return this.currIdx<=this.tokVector.length-2?(this.consumeToken(),this.LA(1)):e.END_OF_FILE},n.prototype.LA=function(i){var r=this.currIdx+i;return r<0||this.tokVectorLength<=r?e.END_OF_FILE:this.tokVector[r]},n.prototype.consumeToken=function(){this.currIdx++},n.prototype.exportLexerState=function(){return this.currIdx},n.prototype.importLexerState=function(i){this.currIdx=i},n.prototype.resetLexerState=function(){this.currIdx=-1},n.prototype.moveToTerminatedState=function(){this.currIdx=this.tokVector.length-1},n.prototype.getLexerPosition=function(){return this.exportLexerState()},n}();o.LexerAdapter=t}),cm=Xe(o=>{"use strict";Object.defineProperty(o,"__esModule",{value:!0}),o.RecognizerApi=void 0;var e=dt(),t=Or(),n=_n(),i=Us(),r=tu(),s=hn(),c=function(){function l(){}return l.prototype.ACTION=function(a){return a.call(this)},l.prototype.consume=function(a,u,h){return this.consumeInternal(u,a,h)},l.prototype.subrule=function(a,u,h){return this.subruleInternal(u,a,h)},l.prototype.option=function(a,u){return this.optionInternal(u,a)},l.prototype.or=function(a,u){return this.orInternal(u,a)},l.prototype.many=function(a,u){return this.manyInternal(a,u)},l.prototype.atLeastOne=function(a,u){return this.atLeastOneInternal(a,u)},l.prototype.CONSUME=function(a,u){return this.consumeInternal(a,0,u)},l.prototype.CONSUME1=function(a,u){return this.consumeInternal(a,1,u)},l.prototype.CONSUME2=function(a,u){return this.consumeInternal(a,2,u)},l.prototype.CONSUME3=function(a,u){return this.consumeInternal(a,3,u)},l.prototype.CONSUME4=function(a,u){return this.consumeInternal(a,4,u)},l.prototype.CONSUME5=function(a,u){return this.consumeInternal(a,5,u)},l.prototype.CONSUME6=function(a,u){return this.consumeInternal(a,6,u)},l.prototype.CONSUME7=function(a,u){return this.consumeInternal(a,7,u)},l.prototype.CONSUME8=function(a,u){return this.consumeInternal(a,8,u)},l.prototype.CONSUME9=function(a,u){return this.consumeInternal(a,9,u)},l.prototype.SUBRULE=function(a,u){return this.subruleInternal(a,0,u)},l.prototype.SUBRULE1=function(a,u){return this.subruleInternal(a,1,u)},l.prototype.SUBRULE2=function(a,u){return this.subruleInternal(a,2,u)},l.prototype.SUBRULE3=function(a,u){return this.subruleInternal(a,3,u)},l.prototype.SUBRULE4=function(a,u){return this.subruleInternal(a,4,u)},l.prototype.SUBRULE5=function(a,u){return this.subruleInternal(a,5,u)},l.prototype.SUBRULE6=function(a,u){return this.subruleInternal(a,6,u)},l.prototype.SUBRULE7=function(a,u){return this.subruleInternal(a,7,u)},l.prototype.SUBRULE8=function(a,u){return this.subruleInternal(a,8,u)},l.prototype.SUBRULE9=function(a,u){return this.subruleInternal(a,9,u)},l.prototype.OPTION=function(a){return this.optionInternal(a,0)},l.prototype.OPTION1=function(a){return this.optionInternal(a,1)},l.prototype.OPTION2=function(a){return this.optionInternal(a,2)},l.prototype.OPTION3=function(a){return this.optionInternal(a,3)},l.prototype.OPTION4=function(a){return this.optionInternal(a,4)},l.prototype.OPTION5=function(a){return this.optionInternal(a,5)},l.prototype.OPTION6=function(a){return this.optionInternal(a,6)},l.prototype.OPTION7=function(a){return this.optionInternal(a,7)},l.prototype.OPTION8=function(a){return this.optionInternal(a,8)},l.prototype.OPTION9=function(a){return this.optionInternal(a,9)},l.prototype.OR=function(a){return this.orInternal(a,0)},l.prototype.OR1=function(a){return this.orInternal(a,1)},l.prototype.OR2=function(a){return this.orInternal(a,2)},l.prototype.OR3=function(a){return this.orInternal(a,3)},l.prototype.OR4=function(a){return this.orInternal(a,4)},l.prototype.OR5=function(a){return this.orInternal(a,5)},l.prototype.OR6=function(a){return this.orInternal(a,6)},l.prototype.OR7=function(a){return this.orInternal(a,7)},l.prototype.OR8=function(a){return this.orInternal(a,8)},l.prototype.OR9=function(a){return this.orInternal(a,9)},l.prototype.MANY=function(a){this.manyInternal(0,a)},l.prototype.MANY1=function(a){this.manyInternal(1,a)},l.prototype.MANY2=function(a){this.manyInternal(2,a)},l.prototype.MANY3=function(a){this.manyInternal(3,a)},l.prototype.MANY4=function(a){this.manyInternal(4,a)},l.prototype.MANY5=function(a){this.manyInternal(5,a)},l.prototype.MANY6=function(a){this.manyInternal(6,a)},l.prototype.MANY7=function(a){this.manyInternal(7,a)},l.prototype.MANY8=function(a){this.manyInternal(8,a)},l.prototype.MANY9=function(a){this.manyInternal(9,a)},l.prototype.MANY_SEP=function(a){this.manySepFirstInternal(0,a)},l.prototype.MANY_SEP1=function(a){this.manySepFirstInternal(1,a)},l.prototype.MANY_SEP2=function(a){this.manySepFirstInternal(2,a)},l.prototype.MANY_SEP3=function(a){this.manySepFirstInternal(3,a)},l.prototype.MANY_SEP4=function(a){this.manySepFirstInternal(4,a)},l.prototype.MANY_SEP5=function(a){this.manySepFirstInternal(5,a)},l.prototype.MANY_SEP6=function(a){this.manySepFirstInternal(6,a)},l.prototype.MANY_SEP7=function(a){this.manySepFirstInternal(7,a)},l.prototype.MANY_SEP8=function(a){this.manySepFirstInternal(8,a)},l.prototype.MANY_SEP9=function(a){this.manySepFirstInternal(9,a)},l.prototype.AT_LEAST_ONE=function(a){this.atLeastOneInternal(0,a)},l.prototype.AT_LEAST_ONE1=function(a){return this.atLeastOneInternal(1,a)},l.prototype.AT_LEAST_ONE2=function(a){this.atLeastOneInternal(2,a)},l.prototype.AT_LEAST_ONE3=function(a){this.atLeastOneInternal(3,a)},l.prototype.AT_LEAST_ONE4=function(a){this.atLeastOneInternal(4,a)},l.prototype.AT_LEAST_ONE5=function(a){this.atLeastOneInternal(5,a)},l.prototype.AT_LEAST_ONE6=function(a){this.atLeastOneInternal(6,a)},l.prototype.AT_LEAST_ONE7=function(a){this.atLeastOneInternal(7,a)},l.prototype.AT_LEAST_ONE8=function(a){this.atLeastOneInternal(8,a)},l.prototype.AT_LEAST_ONE9=function(a){this.atLeastOneInternal(9,a)},l.prototype.AT_LEAST_ONE_SEP=function(a){this.atLeastOneSepFirstInternal(0,a)},l.prototype.AT_LEAST_ONE_SEP1=function(a){this.atLeastOneSepFirstInternal(1,a)},l.prototype.AT_LEAST_ONE_SEP2=function(a){this.atLeastOneSepFirstInternal(2,a)},l.prototype.AT_LEAST_ONE_SEP3=function(a){this.atLeastOneSepFirstInternal(3,a)},l.prototype.AT_LEAST_ONE_SEP4=function(a){this.atLeastOneSepFirstInternal(4,a)},l.prototype.AT_LEAST_ONE_SEP5=function(a){this.atLeastOneSepFirstInternal(5,a)},l.prototype.AT_LEAST_ONE_SEP6=function(a){this.atLeastOneSepFirstInternal(6,a)},l.prototype.AT_LEAST_ONE_SEP7=function(a){this.atLeastOneSepFirstInternal(7,a)},l.prototype.AT_LEAST_ONE_SEP8=function(a){this.atLeastOneSepFirstInternal(8,a)},l.prototype.AT_LEAST_ONE_SEP9=function(a){this.atLeastOneSepFirstInternal(9,a)},l.prototype.RULE=function(a,u,h){if(h===void 0&&(h=n.DEFAULT_RULE_CONFIG),e.contains(this.definedRulesNames,a)){var f=i.defaultGrammarValidatorErrorProvider.buildDuplicateRuleNameError({topLevelRule:a,grammarName:this.className}),d={message:f,type:n.ParserDefinitionErrorType.DUPLICATE_RULE_NAME,ruleName:a};this.definitionErrors.push(d)}this.definedRulesNames.push(a);var p=this.defineRule(a,u,h);return this[a]=p,p},l.prototype.OVERRIDE_RULE=function(a,u,h){h===void 0&&(h=n.DEFAULT_RULE_CONFIG);var f=[];f=f.concat(r.validateRuleIsOverridden(a,this.definedRulesNames,this.className)),this.definitionErrors=this.definitionErrors.concat(f);var d=this.defineRule(a,u,h);return this[a]=d,d},l.prototype.BACKTRACK=function(a,u){return function(){this.isBackTrackingStack.push(1);var h=this.saveRecogState();try{return a.apply(this,u),!0}catch(f){if(t.isRecognitionException(f))return!1;throw f}finally{this.reloadRecogState(h),this.isBackTrackingStack.pop()}}},l.prototype.getGAstProductions=function(){return this.gastProductionsCache},l.prototype.getSerializedGastProductions=function(){return s.serializeGrammar(e.values(this.gastProductionsCache))},l}();o.RecognizerApi=c}),lm=Xe(o=>{"use strict";Object.defineProperty(o,"__esModule",{value:!0}),o.RecognizerEngine=void 0;var e=dt(),t=Xa(),n=Or(),i=zs(),r=Bs(),s=_n(),c=nu(),l=Ii(),a=Lr(),u=iu(),h=function(){function f(){}return f.prototype.initRecognizerEngine=function(d,p){if(this.className=u.classNameFromInstance(this),this.shortRuleNameToFull={},this.fullRuleNameToShort={},this.ruleShortNameIdx=256,this.tokenMatcher=a.tokenStructuredMatcherNoCategories,this.definedRulesNames=[],this.tokensMap={},this.isBackTrackingStack=[],this.RULE_STACK=[],this.RULE_OCCURRENCE_STACK=[],this.gastProductionsCache={},e.has(p,"serializedGrammar"))throw Error(`The Parser's configuration can no longer contain a <serializedGrammar> property.
	See: https://chevrotain.io/docs/changes/BREAKING_CHANGES.html#_6-0-0
	For Further details.`);if(e.isArray(d)){if(e.isEmpty(d))throw Error(`A Token Vocabulary cannot be empty.
	Note that the first argument for the parser constructor
	is no longer a Token vector (since v4.0).`);if(typeof d[0].startOffset=="number")throw Error(`The Parser constructor no longer accepts a token vector as the first argument.
	See: https://chevrotain.io/docs/changes/BREAKING_CHANGES.html#_4-0-0
	For Further details.`)}if(e.isArray(d))this.tokensMap=e.reduce(d,function(_,x){return _[x.name]=x,_},{});else if(e.has(d,"modes")&&e.every(e.flatten(e.values(d.modes)),a.isTokenType)){var g=e.flatten(e.values(d.modes)),m=e.uniq(g);this.tokensMap=e.reduce(m,function(_,x){return _[x.name]=x,_},{})}else if(e.isObject(d))this.tokensMap=e.cloneObj(d);else throw new Error("<tokensDictionary> argument must be An Array of Token constructors, A dictionary of Token constructors or an IMultiModeLexerDefinition");this.tokensMap.EOF=l.EOF;var y=e.every(e.values(d),function(_){return e.isEmpty(_.categoryMatches)});this.tokenMatcher=y?a.tokenStructuredMatcherNoCategories:a.tokenStructuredMatcher,a.augmentTokenTypes(e.values(this.tokensMap))},f.prototype.defineRule=function(d,p,g){if(this.selfAnalysisDone)throw Error("Grammar rule <"+d+`> may not be defined after the 'performSelfAnalysis' method has been called'
Make sure that all grammar rule definitions are done before 'performSelfAnalysis' is called.`);var m=e.has(g,"resyncEnabled")?g.resyncEnabled:s.DEFAULT_RULE_CONFIG.resyncEnabled,y=e.has(g,"recoveryValueFunc")?g.recoveryValueFunc:s.DEFAULT_RULE_CONFIG.recoveryValueFunc,_=this.ruleShortNameIdx<<t.BITS_FOR_METHOD_TYPE+t.BITS_FOR_OCCURRENCE_IDX;this.ruleShortNameIdx++,this.shortRuleNameToFull[_]=d,this.fullRuleNameToShort[d]=_;function x(I){try{if(this.outputCst===!0){p.apply(this,I);var S=this.CST_STACK[this.CST_STACK.length-1];return this.cstPostRule(S),S}else return p.apply(this,I)}catch(w){return this.invokeRuleCatch(w,m,y)}finally{this.ruleFinallyStateUpdate()}}var v=function(I,S){return I===void 0&&(I=0),this.ruleInvocationStateUpdate(_,d,I),x.call(this,S)},T="ruleName";return v[T]=d,v.originalGrammarAction=p,v},f.prototype.invokeRuleCatch=function(d,p,g){var m=this.RULE_STACK.length===1,y=p&&!this.isBackTracking()&&this.recoveryEnabled;if(n.isRecognitionException(d)){var _=d;if(y){var x=this.findReSyncTokenType();if(this.isInCurrentRuleReSyncSet(x))if(_.resyncedTokens=this.reSyncTo(x),this.outputCst){var v=this.CST_STACK[this.CST_STACK.length-1];return v.recoveredNode=!0,v}else return g();else{if(this.outputCst){var v=this.CST_STACK[this.CST_STACK.length-1];v.recoveredNode=!0,_.partialCstResult=v}throw _}}else{if(m)return this.moveToTerminatedState(),g();throw _}}else throw d},f.prototype.optionInternal=function(d,p){var g=this.getKeyForAutomaticLookahead(t.OPTION_IDX,p);return this.optionInternalLogic(d,p,g)},f.prototype.optionInternalLogic=function(d,p,g){var m=this,y=this.getLaFuncFromCache(g),_,x;if(d.DEF!==void 0){if(_=d.DEF,x=d.GATE,x!==void 0){var v=y;y=function(){return x.call(m)&&v.call(m)}}}else _=d;if(y.call(this)===!0)return _.call(this)},f.prototype.atLeastOneInternal=function(d,p){var g=this.getKeyForAutomaticLookahead(t.AT_LEAST_ONE_IDX,d);return this.atLeastOneInternalLogic(d,p,g)},f.prototype.atLeastOneInternalLogic=function(d,p,g){var m=this,y=this.getLaFuncFromCache(g),_,x;if(p.DEF!==void 0){if(_=p.DEF,x=p.GATE,x!==void 0){var v=y;y=function(){return x.call(m)&&v.call(m)}}}else _=p;if(y.call(this)===!0)for(var T=this.doSingleRepetition(_);y.call(this)===!0&&T===!0;)T=this.doSingleRepetition(_);else throw this.raiseEarlyExitException(d,i.PROD_TYPE.REPETITION_MANDATORY,p.ERR_MSG);this.attemptInRepetitionRecovery(this.atLeastOneInternal,[d,p],y,t.AT_LEAST_ONE_IDX,d,r.NextTerminalAfterAtLeastOneWalker)},f.prototype.atLeastOneSepFirstInternal=function(d,p){var g=this.getKeyForAutomaticLookahead(t.AT_LEAST_ONE_SEP_IDX,d);this.atLeastOneSepFirstInternalLogic(d,p,g)},f.prototype.atLeastOneSepFirstInternalLogic=function(d,p,g){var m=this,y=p.DEF,_=p.SEP,x=this.getLaFuncFromCache(g);if(x.call(this)===!0){y.call(this);for(var v=function(){return m.tokenMatcher(m.LA(1),_)};this.tokenMatcher(this.LA(1),_)===!0;)this.CONSUME(_),y.call(this);this.attemptInRepetitionRecovery(this.repetitionSepSecondInternal,[d,_,v,y,r.NextTerminalAfterAtLeastOneSepWalker],v,t.AT_LEAST_ONE_SEP_IDX,d,r.NextTerminalAfterAtLeastOneSepWalker)}else throw this.raiseEarlyExitException(d,i.PROD_TYPE.REPETITION_MANDATORY_WITH_SEPARATOR,p.ERR_MSG)},f.prototype.manyInternal=function(d,p){var g=this.getKeyForAutomaticLookahead(t.MANY_IDX,d);return this.manyInternalLogic(d,p,g)},f.prototype.manyInternalLogic=function(d,p,g){var m=this,y=this.getLaFuncFromCache(g),_,x;if(p.DEF!==void 0){if(_=p.DEF,x=p.GATE,x!==void 0){var v=y;y=function(){return x.call(m)&&v.call(m)}}}else _=p;for(var T=!0;y.call(this)===!0&&T===!0;)T=this.doSingleRepetition(_);this.attemptInRepetitionRecovery(this.manyInternal,[d,p],y,t.MANY_IDX,d,r.NextTerminalAfterManyWalker,T)},f.prototype.manySepFirstInternal=function(d,p){var g=this.getKeyForAutomaticLookahead(t.MANY_SEP_IDX,d);this.manySepFirstInternalLogic(d,p,g)},f.prototype.manySepFirstInternalLogic=function(d,p,g){var m=this,y=p.DEF,_=p.SEP,x=this.getLaFuncFromCache(g);if(x.call(this)===!0){y.call(this);for(var v=function(){return m.tokenMatcher(m.LA(1),_)};this.tokenMatcher(this.LA(1),_)===!0;)this.CONSUME(_),y.call(this);this.attemptInRepetitionRecovery(this.repetitionSepSecondInternal,[d,_,v,y,r.NextTerminalAfterManySepWalker],v,t.MANY_SEP_IDX,d,r.NextTerminalAfterManySepWalker)}},f.prototype.repetitionSepSecondInternal=function(d,p,g,m,y){for(;g();)this.CONSUME(p),m.call(this);this.attemptInRepetitionRecovery(this.repetitionSepSecondInternal,[d,p,g,m,y],g,t.AT_LEAST_ONE_SEP_IDX,d,y)},f.prototype.doSingleRepetition=function(d){var p=this.getLexerPosition();d.call(this);var g=this.getLexerPosition();return g>p},f.prototype.orInternal=function(d,p){var g=this.getKeyForAutomaticLookahead(t.OR_IDX,p),m=e.isArray(d)?d:d.DEF,y=this.getLaFuncFromCache(g),_=y.call(this,m);if(_!==void 0){var x=m[_];return x.ALT.call(this)}this.raiseNoAltException(p,d.ERR_MSG)},f.prototype.ruleFinallyStateUpdate=function(){if(this.RULE_STACK.pop(),this.RULE_OCCURRENCE_STACK.pop(),this.cstFinallyStateUpdate(),this.RULE_STACK.length===0&&this.isAtEndOfInput()===!1){var d=this.LA(1),p=this.errorMessageProvider.buildNotAllInputParsedMessage({firstRedundant:d,ruleName:this.getCurrRuleFullName()});this.SAVE_ERROR(new n.NotAllInputParsedException(p,d))}},f.prototype.subruleInternal=function(d,p,g){var m;try{var y=g!==void 0?g.ARGS:void 0;return m=d.call(this,p,y),this.cstPostNonTerminal(m,g!==void 0&&g.LABEL!==void 0?g.LABEL:d.ruleName),m}catch(_){this.subruleInternalError(_,g,d.ruleName)}},f.prototype.subruleInternalError=function(d,p,g){throw n.isRecognitionException(d)&&d.partialCstResult!==void 0&&(this.cstPostNonTerminal(d.partialCstResult,p!==void 0&&p.LABEL!==void 0?p.LABEL:g),delete d.partialCstResult),d},f.prototype.consumeInternal=function(d,p,g){var m;try{var y=this.LA(1);this.tokenMatcher(y,d)===!0?(this.consumeToken(),m=y):this.consumeInternalError(d,y,g)}catch(_){m=this.consumeInternalRecovery(d,p,_)}return this.cstPostTerminal(g!==void 0&&g.LABEL!==void 0?g.LABEL:d.name,m),m},f.prototype.consumeInternalError=function(d,p,g){var m,y=this.LA(0);throw g!==void 0&&g.ERR_MSG?m=g.ERR_MSG:m=this.errorMessageProvider.buildMismatchTokenMessage({expected:d,actual:p,previous:y,ruleName:this.getCurrRuleFullName()}),this.SAVE_ERROR(new n.MismatchedTokenException(m,p,y))},f.prototype.consumeInternalRecovery=function(d,p,g){if(this.recoveryEnabled&&g.name==="MismatchedTokenException"&&!this.isBackTracking()){var m=this.getFollowsForInRuleRecovery(d,p);try{return this.tryInRuleRecovery(d,m)}catch(y){throw y.name===c.IN_RULE_RECOVERY_EXCEPTION?g:y}}else throw g},f.prototype.saveRecogState=function(){var d=this.errors,p=e.cloneArr(this.RULE_STACK);return{errors:d,lexerState:this.exportLexerState(),RULE_STACK:p,CST_STACK:this.CST_STACK}},f.prototype.reloadRecogState=function(d){this.errors=d.errors,this.importLexerState(d.lexerState),this.RULE_STACK=d.RULE_STACK},f.prototype.ruleInvocationStateUpdate=function(d,p,g){this.RULE_OCCURRENCE_STACK.push(g),this.RULE_STACK.push(d),this.cstInvocationStateUpdate(p,d)},f.prototype.isBackTracking=function(){return this.isBackTrackingStack.length!==0},f.prototype.getCurrRuleFullName=function(){var d=this.getLastExplicitRuleShortName();return this.shortRuleNameToFull[d]},f.prototype.shortRuleNameToFullName=function(d){return this.shortRuleNameToFull[d]},f.prototype.isAtEndOfInput=function(){return this.tokenMatcher(this.LA(1),l.EOF)},f.prototype.reset=function(){this.resetLexerState(),this.isBackTrackingStack=[],this.errors=[],this.RULE_STACK=[],this.CST_STACK=[],this.RULE_OCCURRENCE_STACK=[]},f}();o.RecognizerEngine=h}),um=Xe(o=>{"use strict";Object.defineProperty(o,"__esModule",{value:!0}),o.ErrorHandler=void 0;var e=Or(),t=dt(),n=zs(),i=_n(),r=function(){function s(){}return s.prototype.initErrorHandler=function(c){this._errors=[],this.errorMessageProvider=t.has(c,"errorMessageProvider")?c.errorMessageProvider:i.DEFAULT_PARSER_CONFIG.errorMessageProvider},s.prototype.SAVE_ERROR=function(c){if(e.isRecognitionException(c))return c.context={ruleStack:this.getHumanReadableRuleStack(),ruleOccurrenceStack:t.cloneArr(this.RULE_OCCURRENCE_STACK)},this._errors.push(c),c;throw Error("Trying to save an Error which is not a RecognitionException")},Object.defineProperty(s.prototype,"errors",{get:function(){return t.cloneArr(this._errors)},set:function(c){this._errors=c},enumerable:!1,configurable:!0}),s.prototype.raiseEarlyExitException=function(c,l,a){for(var u=this.getCurrRuleFullName(),h=this.getGAstProductions()[u],f=n.getLookaheadPathsForOptionalProd(c,h,l,this.maxLookahead),d=f[0],p=[],g=1;g<=this.maxLookahead;g++)p.push(this.LA(g));var m=this.errorMessageProvider.buildEarlyExitMessage({expectedIterationPaths:d,actual:p,previous:this.LA(0),customUserDescription:a,ruleName:u});throw this.SAVE_ERROR(new e.EarlyExitException(m,this.LA(1),this.LA(0)))},s.prototype.raiseNoAltException=function(c,l){for(var a=this.getCurrRuleFullName(),u=this.getGAstProductions()[a],h=n.getLookaheadPathsForOr(c,u,this.maxLookahead),f=[],d=1;d<=this.maxLookahead;d++)f.push(this.LA(d));var p=this.LA(0),g=this.errorMessageProvider.buildNoViableAltMessage({expectedPathsPerAlt:h,actual:f,previous:p,customUserDescription:l,ruleName:this.getCurrRuleFullName()});throw this.SAVE_ERROR(new e.NoViableAltException(g,this.LA(1),p))},s}();o.ErrorHandler=r}),hm=Xe(o=>{"use strict";Object.defineProperty(o,"__esModule",{value:!0}),o.ContentAssist=void 0;var e=Bs(),t=dt(),n=function(){function i(){}return i.prototype.initContentAssist=function(){},i.prototype.computeContentAssist=function(r,s){var c=this.gastProductionsCache[r];if(t.isUndefined(c))throw Error("Rule ->"+r+"<- does not exist in this grammar.");return e.nextPossibleTokensAfter([c],s,this.tokenMatcher,this.maxLookahead)},i.prototype.getNextPossibleTokenTypes=function(r){var s=t.first(r.ruleStack),c=this.getGAstProductions(),l=c[s],a=new e.NextAfterTokenWalker(l,r).startWalking();return a},i}();o.ContentAssist=n}),fm=Xe(o=>{"use strict";Object.defineProperty(o,"__esModule",{value:!0}),o.GastRecorder=void 0;var e=dt(),t=hn(),n=Fs(),i=Lr(),r=Ii(),s=_n(),c=Xa(),l={description:"This Object indicates the Parser is during Recording Phase"};Object.freeze(l);var a=!0,u=Math.pow(2,c.BITS_FOR_OCCURRENCE_IDX)-1,h=r.createToken({name:"RECORDING_PHASE_TOKEN",pattern:n.Lexer.NA});i.augmentTokenTypes([h]);var f=r.createTokenInstance(h,`This IToken indicates the Parser is in Recording Phase
	See: https://chevrotain.io/docs/guide/internals.html#grammar-recording for details`,-1,-1,-1,-1,-1,-1);Object.freeze(f);var d={name:`This CSTNode indicates the Parser is in Recording Phase
	See: https://chevrotain.io/docs/guide/internals.html#grammar-recording for details`,children:{}},p=function(){function x(){}return x.prototype.initGastRecorder=function(v){this.recordingProdStack=[],this.RECORDING_PHASE=!1},x.prototype.enableRecording=function(){var v=this;this.RECORDING_PHASE=!0,this.TRACE_INIT("Enable Recording",function(){for(var T=function(S){var w=S>0?S:"";v["CONSUME"+w]=function(E,D){return this.consumeInternalRecord(E,S,D)},v["SUBRULE"+w]=function(E,D){return this.subruleInternalRecord(E,S,D)},v["OPTION"+w]=function(E){return this.optionInternalRecord(E,S)},v["OR"+w]=function(E){return this.orInternalRecord(E,S)},v["MANY"+w]=function(E){this.manyInternalRecord(S,E)},v["MANY_SEP"+w]=function(E){this.manySepFirstInternalRecord(S,E)},v["AT_LEAST_ONE"+w]=function(E){this.atLeastOneInternalRecord(S,E)},v["AT_LEAST_ONE_SEP"+w]=function(E){this.atLeastOneSepFirstInternalRecord(S,E)}},I=0;I<10;I++)T(I);v.consume=function(S,w,E){return this.consumeInternalRecord(w,S,E)},v.subrule=function(S,w,E){return this.subruleInternalRecord(w,S,E)},v.option=function(S,w){return this.optionInternalRecord(w,S)},v.or=function(S,w){return this.orInternalRecord(w,S)},v.many=function(S,w){this.manyInternalRecord(S,w)},v.atLeastOne=function(S,w){this.atLeastOneInternalRecord(S,w)},v.ACTION=v.ACTION_RECORD,v.BACKTRACK=v.BACKTRACK_RECORD,v.LA=v.LA_RECORD})},x.prototype.disableRecording=function(){var v=this;this.RECORDING_PHASE=!1,this.TRACE_INIT("Deleting Recording methods",function(){for(var T=0;T<10;T++){var I=T>0?T:"";delete v["CONSUME"+I],delete v["SUBRULE"+I],delete v["OPTION"+I],delete v["OR"+I],delete v["MANY"+I],delete v["MANY_SEP"+I],delete v["AT_LEAST_ONE"+I],delete v["AT_LEAST_ONE_SEP"+I]}delete v.consume,delete v.subrule,delete v.option,delete v.or,delete v.many,delete v.atLeastOne,delete v.ACTION,delete v.BACKTRACK,delete v.LA})},x.prototype.ACTION_RECORD=function(v){},x.prototype.BACKTRACK_RECORD=function(v,T){return function(){return!0}},x.prototype.LA_RECORD=function(v){return s.END_OF_FILE},x.prototype.topLevelRuleRecord=function(v,T){try{var I=new t.Rule({definition:[],name:v});return I.name=v,this.recordingProdStack.push(I),T.call(this),this.recordingProdStack.pop(),I}catch(S){if(S.KNOWN_RECORDER_ERROR!==!0)try{S.message=S.message+`
	 This error was thrown during the "grammar recording phase" For more info see:
	https://chevrotain.io/docs/guide/internals.html#grammar-recording`}catch{throw S}throw S}},x.prototype.optionInternalRecord=function(v,T){return g.call(this,t.Option,v,T)},x.prototype.atLeastOneInternalRecord=function(v,T){g.call(this,t.RepetitionMandatory,T,v)},x.prototype.atLeastOneSepFirstInternalRecord=function(v,T){g.call(this,t.RepetitionMandatoryWithSeparator,T,v,a)},x.prototype.manyInternalRecord=function(v,T){g.call(this,t.Repetition,T,v)},x.prototype.manySepFirstInternalRecord=function(v,T){g.call(this,t.RepetitionWithSeparator,T,v,a)},x.prototype.orInternalRecord=function(v,T){return m.call(this,v,T)},x.prototype.subruleInternalRecord=function(v,T,I){if(_(T),!v||e.has(v,"ruleName")===!1){var S=new Error("<SUBRULE"+y(T)+"> argument is invalid"+(" expecting a Parser method reference but got: <"+JSON.stringify(v)+">")+(`
 inside top level rule: <`+this.recordingProdStack[0].name+">"));throw S.KNOWN_RECORDER_ERROR=!0,S}var w=e.peek(this.recordingProdStack),E=v.ruleName,D=new t.NonTerminal({idx:T,nonTerminalName:E,referencedRule:void 0});return w.definition.push(D),this.outputCst?d:l},x.prototype.consumeInternalRecord=function(v,T,I){if(_(T),!i.hasShortKeyProperty(v)){var S=new Error("<CONSUME"+y(T)+"> argument is invalid"+(" expecting a TokenType reference but got: <"+JSON.stringify(v)+">")+(`
 inside top level rule: <`+this.recordingProdStack[0].name+">"));throw S.KNOWN_RECORDER_ERROR=!0,S}var w=e.peek(this.recordingProdStack),E=new t.Terminal({idx:T,terminalType:v});return w.definition.push(E),f},x}();o.GastRecorder=p;function g(x,v,T,I){I===void 0&&(I=!1),_(T);var S=e.peek(this.recordingProdStack),w=e.isFunction(v)?v:v.DEF,E=new x({definition:[],idx:T});return I&&(E.separator=v.SEP),e.has(v,"MAX_LOOKAHEAD")&&(E.maxLookahead=v.MAX_LOOKAHEAD),this.recordingProdStack.push(E),w.call(this),S.definition.push(E),this.recordingProdStack.pop(),l}function m(x,v){var T=this;_(v);var I=e.peek(this.recordingProdStack),S=e.isArray(x)===!1,w=S===!1?x:x.DEF,E=new t.Alternation({definition:[],idx:v,ignoreAmbiguities:S&&x.IGNORE_AMBIGUITIES===!0});e.has(x,"MAX_LOOKAHEAD")&&(E.maxLookahead=x.MAX_LOOKAHEAD);var D=e.some(w,function(N){return e.isFunction(N.GATE)});return E.hasPredicates=D,I.definition.push(E),e.forEach(w,function(N){var O=new t.Alternative({definition:[]});E.definition.push(O),e.has(N,"IGNORE_AMBIGUITIES")?O.ignoreAmbiguities=N.IGNORE_AMBIGUITIES:e.has(N,"GATE")&&(O.ignoreAmbiguities=!0),T.recordingProdStack.push(O),N.ALT.call(T),T.recordingProdStack.pop()}),l}function y(x){return x===0?"":""+x}function _(x){if(x<0||x>u){var v=new Error("Invalid DSL Method idx value: <"+x+`>
	`+("Idx value must be a none negative value smaller than "+(u+1)));throw v.KNOWN_RECORDER_ERROR=!0,v}}}),dm=Xe(o=>{"use strict";Object.defineProperty(o,"__esModule",{value:!0}),o.PerformanceTracer=void 0;var e=dt(),t=_n(),n=function(){function i(){}return i.prototype.initPerformanceTracer=function(r){if(e.has(r,"traceInitPerf")){var s=r.traceInitPerf,c=typeof s=="number";this.traceInitMaxIdent=c?s:1/0,this.traceInitPerf=c?s>0:s}else this.traceInitMaxIdent=0,this.traceInitPerf=t.DEFAULT_PARSER_CONFIG.traceInitPerf;this.traceInitIndent=-1},i.prototype.TRACE_INIT=function(r,s){if(this.traceInitPerf===!0){this.traceInitIndent++;var c=new Array(this.traceInitIndent+1).join("	");this.traceInitIndent<this.traceInitMaxIdent&&console.log(c+"--> <"+r+">");var l=e.timer(s),a=l.time,u=l.value,h=a>10?console.warn:console.log;return this.traceInitIndent<this.traceInitMaxIdent&&h(c+"<-- <"+r+"> time: "+a+"ms"),this.traceInitIndent--,u}else return s()},i}();o.PerformanceTracer=n}),pm=Xe(o=>{"use strict";Object.defineProperty(o,"__esModule",{value:!0}),o.applyMixins=void 0;function e(t,n){n.forEach(function(i){var r=i.prototype;Object.getOwnPropertyNames(r).forEach(function(s){if(s!=="constructor"){var c=Object.getOwnPropertyDescriptor(r,s);c&&(c.get||c.set)?Object.defineProperty(t.prototype,s,c):t.prototype[s]=i.prototype[s]}})})}o.applyMixins=e}),_n=Xe(o=>{"use strict";var e=o&&o.__extends||function(){var S=function(w,E){return S=Object.setPrototypeOf||{__proto__:[]}instanceof Array&&function(D,N){D.__proto__=N}||function(D,N){for(var O in N)Object.prototype.hasOwnProperty.call(N,O)&&(D[O]=N[O])},S(w,E)};return function(w,E){if(typeof E!="function"&&E!==null)throw new TypeError("Class extends value "+String(E)+" is not a constructor or null");S(w,E);function D(){this.constructor=w}w.prototype=E===null?Object.create(E):(D.prototype=E.prototype,new D)}}();Object.defineProperty(o,"__esModule",{value:!0}),o.EmbeddedActionsParser=o.CstParser=o.Parser=o.EMPTY_ALT=o.ParserDefinitionErrorType=o.DEFAULT_RULE_CONFIG=o.DEFAULT_PARSER_CONFIG=o.END_OF_FILE=void 0;var t=dt(),n=em(),i=Ii(),r=Us(),s=nm(),c=nu(),l=im(),a=om(),u=am(),h=cm(),f=lm(),d=um(),p=hm(),g=fm(),m=dm(),y=pm();o.END_OF_FILE=i.createTokenInstance(i.EOF,"",NaN,NaN,NaN,NaN,NaN,NaN),Object.freeze(o.END_OF_FILE),o.DEFAULT_PARSER_CONFIG=Object.freeze({recoveryEnabled:!1,maxLookahead:3,dynamicTokensEnabled:!1,outputCst:!0,errorMessageProvider:r.defaultParserErrorProvider,nodeLocationTracking:"none",traceInitPerf:!1,skipValidations:!1}),o.DEFAULT_RULE_CONFIG=Object.freeze({recoveryValueFunc:function(){},resyncEnabled:!0});var _;(function(S){S[S.INVALID_RULE_NAME=0]="INVALID_RULE_NAME",S[S.DUPLICATE_RULE_NAME=1]="DUPLICATE_RULE_NAME",S[S.INVALID_RULE_OVERRIDE=2]="INVALID_RULE_OVERRIDE",S[S.DUPLICATE_PRODUCTIONS=3]="DUPLICATE_PRODUCTIONS",S[S.UNRESOLVED_SUBRULE_REF=4]="UNRESOLVED_SUBRULE_REF",S[S.LEFT_RECURSION=5]="LEFT_RECURSION",S[S.NONE_LAST_EMPTY_ALT=6]="NONE_LAST_EMPTY_ALT",S[S.AMBIGUOUS_ALTS=7]="AMBIGUOUS_ALTS",S[S.CONFLICT_TOKENS_RULES_NAMESPACE=8]="CONFLICT_TOKENS_RULES_NAMESPACE",S[S.INVALID_TOKEN_NAME=9]="INVALID_TOKEN_NAME",S[S.NO_NON_EMPTY_LOOKAHEAD=10]="NO_NON_EMPTY_LOOKAHEAD",S[S.AMBIGUOUS_PREFIX_ALTS=11]="AMBIGUOUS_PREFIX_ALTS",S[S.TOO_MANY_ALTS=12]="TOO_MANY_ALTS"})(_=o.ParserDefinitionErrorType||(o.ParserDefinitionErrorType={}));function x(S){return S===void 0&&(S=void 0),function(){return S}}o.EMPTY_ALT=x;var v=function(){function S(w,E){this.definitionErrors=[],this.selfAnalysisDone=!1;var D=this;if(D.initErrorHandler(E),D.initLexerAdapter(),D.initLooksAhead(E),D.initRecognizerEngine(w,E),D.initRecoverable(E),D.initTreeBuilder(E),D.initContentAssist(),D.initGastRecorder(E),D.initPerformanceTracer(E),t.has(E,"ignoredIssues"))throw new Error(`The <ignoredIssues> IParserConfig property has been deprecated.
	Please use the <IGNORE_AMBIGUITIES> flag on the relevant DSL method instead.
	See: https://chevrotain.io/docs/guide/resolving_grammar_errors.html#IGNORING_AMBIGUITIES
	For further details.`);this.skipValidations=t.has(E,"skipValidations")?E.skipValidations:o.DEFAULT_PARSER_CONFIG.skipValidations}return S.performSelfAnalysis=function(w){throw Error("The **static** `performSelfAnalysis` method has been deprecated.	\nUse the **instance** method with the same name instead.")},S.prototype.performSelfAnalysis=function(){var w=this;this.TRACE_INIT("performSelfAnalysis",function(){var E;w.selfAnalysisDone=!0;var D=w.className;w.TRACE_INIT("toFastProps",function(){t.toFastProperties(w)}),w.TRACE_INIT("Grammar Recording",function(){try{w.enableRecording(),t.forEach(w.definedRulesNames,function(O){var B=w[O],k=B.originalGrammarAction,Y=void 0;w.TRACE_INIT(O+" Rule",function(){Y=w.topLevelRuleRecord(O,k)}),w.gastProductionsCache[O]=Y})}finally{w.disableRecording()}});var N=[];if(w.TRACE_INIT("Grammar Resolving",function(){N=s.resolveGrammar({rules:t.values(w.gastProductionsCache)}),w.definitionErrors=w.definitionErrors.concat(N)}),w.TRACE_INIT("Grammar Validations",function(){if(t.isEmpty(N)&&w.skipValidations===!1){var O=s.validateGrammar({rules:t.values(w.gastProductionsCache),maxLookahead:w.maxLookahead,tokenTypes:t.values(w.tokensMap),errMsgProvider:r.defaultGrammarValidatorErrorProvider,grammarName:D});w.definitionErrors=w.definitionErrors.concat(O)}}),t.isEmpty(w.definitionErrors)&&(w.recoveryEnabled&&w.TRACE_INIT("computeAllProdsFollows",function(){var O=n.computeAllProdsFollows(t.values(w.gastProductionsCache));w.resyncFollows=O}),w.TRACE_INIT("ComputeLookaheadFunctions",function(){w.preComputeLookaheadFunctions(t.values(w.gastProductionsCache))})),!S.DEFER_DEFINITION_ERRORS_HANDLING&&!t.isEmpty(w.definitionErrors))throw E=t.map(w.definitionErrors,function(O){return O.message}),new Error(`Parser Definition Errors detected:
 `+E.join(`
-------------------------------
`))})},S.DEFER_DEFINITION_ERRORS_HANDLING=!1,S}();o.Parser=v,y.applyMixins(v,[c.Recoverable,l.LooksAhead,a.TreeBuilder,u.LexerAdapter,f.RecognizerEngine,h.RecognizerApi,d.ErrorHandler,p.ContentAssist,g.GastRecorder,m.PerformanceTracer]);var T=function(S){e(w,S);function w(E,D){D===void 0&&(D=o.DEFAULT_PARSER_CONFIG);var N=this,O=t.cloneObj(D);return O.outputCst=!0,N=S.call(this,E,O)||this,N}return w}(v);o.CstParser=T;var I=function(S){e(w,S);function w(E,D){D===void 0&&(D=o.DEFAULT_PARSER_CONFIG);var N=this,O=t.cloneObj(D);return O.outputCst=!1,N=S.call(this,E,O)||this,N}return w}(v);o.EmbeddedActionsParser=I}),mm=Xe(o=>{"use strict";Object.defineProperty(o,"__esModule",{value:!0}),o.createSyntaxDiagramsCode=void 0;var e=Zl();function t(n,i){var r=i===void 0?{}:i,s=r.resourceBase,c=s===void 0?"https://unpkg.com/chevrotain@"+e.VERSION+"/diagrams/":s,l=r.css,a=l===void 0?"https://unpkg.com/chevrotain@"+e.VERSION+"/diagrams/diagrams.css":l,u=`
<!-- This is a generated file -->
<!DOCTYPE html>
<meta charset="utf-8">
<style>
  body {
    background-color: hsl(30, 20%, 95%)
  }
</style>

`,h=`
<link rel='stylesheet' href='`+a+`'>
`,f=`
<script src='`+c+`vendor/railroad-diagrams.js'><\/script>
<script src='`+c+`src/diagrams_builder.js'><\/script>
<script src='`+c+`src/diagrams_behavior.js'><\/script>
<script src='`+c+`src/main.js'><\/script>
`,d=`
<div id="diagrams" align="center"></div>
`,p=`
<script>
    window.serializedGrammar = `+JSON.stringify(n,null,"  ")+`;
<\/script>
`,g=`
<script>
    var diagramsDiv = document.getElementById("diagrams");
    main.drawDiagramsFromSerializedGrammar(serializedGrammar, diagramsDiv);
<\/script>
`;return u+h+f+d+p+g}o.createSyntaxDiagramsCode=t}),gm=Xe(o=>{"use strict";Object.defineProperty(o,"__esModule",{value:!0}),o.Parser=o.createSyntaxDiagramsCode=o.clearCache=o.GAstVisitor=o.serializeProduction=o.serializeGrammar=o.Terminal=o.Rule=o.RepetitionWithSeparator=o.RepetitionMandatoryWithSeparator=o.RepetitionMandatory=o.Repetition=o.Option=o.NonTerminal=o.Alternative=o.Alternation=o.defaultLexerErrorProvider=o.NoViableAltException=o.NotAllInputParsedException=o.MismatchedTokenException=o.isRecognitionException=o.EarlyExitException=o.defaultParserErrorProvider=o.tokenName=o.tokenMatcher=o.tokenLabel=o.EOF=o.createTokenInstance=o.createToken=o.LexerDefinitionErrorType=o.Lexer=o.EMPTY_ALT=o.ParserDefinitionErrorType=o.EmbeddedActionsParser=o.CstParser=o.VERSION=void 0;var e=Zl();Object.defineProperty(o,"VERSION",{enumerable:!0,get:function(){return e.VERSION}});var t=_n();Object.defineProperty(o,"CstParser",{enumerable:!0,get:function(){return t.CstParser}}),Object.defineProperty(o,"EmbeddedActionsParser",{enumerable:!0,get:function(){return t.EmbeddedActionsParser}}),Object.defineProperty(o,"ParserDefinitionErrorType",{enumerable:!0,get:function(){return t.ParserDefinitionErrorType}}),Object.defineProperty(o,"EMPTY_ALT",{enumerable:!0,get:function(){return t.EMPTY_ALT}});var n=Fs();Object.defineProperty(o,"Lexer",{enumerable:!0,get:function(){return n.Lexer}}),Object.defineProperty(o,"LexerDefinitionErrorType",{enumerable:!0,get:function(){return n.LexerDefinitionErrorType}});var i=Ii();Object.defineProperty(o,"createToken",{enumerable:!0,get:function(){return i.createToken}}),Object.defineProperty(o,"createTokenInstance",{enumerable:!0,get:function(){return i.createTokenInstance}}),Object.defineProperty(o,"EOF",{enumerable:!0,get:function(){return i.EOF}}),Object.defineProperty(o,"tokenLabel",{enumerable:!0,get:function(){return i.tokenLabel}}),Object.defineProperty(o,"tokenMatcher",{enumerable:!0,get:function(){return i.tokenMatcher}}),Object.defineProperty(o,"tokenName",{enumerable:!0,get:function(){return i.tokenName}});var r=Us();Object.defineProperty(o,"defaultParserErrorProvider",{enumerable:!0,get:function(){return r.defaultParserErrorProvider}});var s=Or();Object.defineProperty(o,"EarlyExitException",{enumerable:!0,get:function(){return s.EarlyExitException}}),Object.defineProperty(o,"isRecognitionException",{enumerable:!0,get:function(){return s.isRecognitionException}}),Object.defineProperty(o,"MismatchedTokenException",{enumerable:!0,get:function(){return s.MismatchedTokenException}}),Object.defineProperty(o,"NotAllInputParsedException",{enumerable:!0,get:function(){return s.NotAllInputParsedException}}),Object.defineProperty(o,"NoViableAltException",{enumerable:!0,get:function(){return s.NoViableAltException}});var c=$l();Object.defineProperty(o,"defaultLexerErrorProvider",{enumerable:!0,get:function(){return c.defaultLexerErrorProvider}});var l=hn();Object.defineProperty(o,"Alternation",{enumerable:!0,get:function(){return l.Alternation}}),Object.defineProperty(o,"Alternative",{enumerable:!0,get:function(){return l.Alternative}}),Object.defineProperty(o,"NonTerminal",{enumerable:!0,get:function(){return l.NonTerminal}}),Object.defineProperty(o,"Option",{enumerable:!0,get:function(){return l.Option}}),Object.defineProperty(o,"Repetition",{enumerable:!0,get:function(){return l.Repetition}}),Object.defineProperty(o,"RepetitionMandatory",{enumerable:!0,get:function(){return l.RepetitionMandatory}}),Object.defineProperty(o,"RepetitionMandatoryWithSeparator",{enumerable:!0,get:function(){return l.RepetitionMandatoryWithSeparator}}),Object.defineProperty(o,"RepetitionWithSeparator",{enumerable:!0,get:function(){return l.RepetitionWithSeparator}}),Object.defineProperty(o,"Rule",{enumerable:!0,get:function(){return l.Rule}}),Object.defineProperty(o,"Terminal",{enumerable:!0,get:function(){return l.Terminal}});var a=hn();Object.defineProperty(o,"serializeGrammar",{enumerable:!0,get:function(){return a.serializeGrammar}}),Object.defineProperty(o,"serializeProduction",{enumerable:!0,get:function(){return a.serializeProduction}});var u=Nr();Object.defineProperty(o,"GAstVisitor",{enumerable:!0,get:function(){return u.GAstVisitor}});function h(){console.warn(`The clearCache function was 'soft' removed from the Chevrotain API.
	 It performs no action other than printing this message.
	 Please avoid using it as it will be completely removed in the future`)}o.clearCache=h;var f=mm();Object.defineProperty(o,"createSyntaxDiagramsCode",{enumerable:!0,get:function(){return f.createSyntaxDiagramsCode}});var d=function(){function p(){throw new Error(`The Parser class has been deprecated, use CstParser or EmbeddedActionsParser instead.
See: https://chevrotain.io/docs/changes/BREAKING_CHANGES.html#_7-0-0`)}return p}();o.Parser=d}),cr=gm();var Vs=class extends Je{constructor(e){super(e)}load(e,t,n,i){let r=this,s=r.path===""?Vt.extractUrlBase(e):r.path,c=new Tt(r.manager);c.setPath(r.path),c.setRequestHeader(r.requestHeader),c.setWithCredentials(r.withCredentials),c.load(e,function(l){try{t(r.parse(l,s))}catch(a){i?i(a):console.error(a),r.manager.itemError(e)}},n,i)}parse(e,t){let n={};function i(z){let F=r(),U=new qa(F.tokens),Z=new Ya(F.tokenVocabulary),G=s(Z.getBaseCstVisitorConstructor()),ee=U.lex(z);Z.input=ee.tokens;let Q=Z.vrml();if(Z.errors.length>0)throw console.error(Z.errors),Error("THREE.VRMLLoader: Parsing errors detected.");return G.visit(Q)}function r(){let z=cr.createToken,F=z({name:"RouteIdentifier",pattern:/[^\x30-\x39\0-\x20\x22\x27\x23\x2b\x2c\x2d\x2e\x5b\x5d\x5c\x7b\x7d][^\0-\x20\x22\x27\x23\x2b\x2c\x2d\x2e\x5b\x5d\x5c\x7b\x7d]*[\.][^\x30-\x39\0-\x20\x22\x27\x23\x2b\x2c\x2d\x2e\x5b\x5d\x5c\x7b\x7d][^\0-\x20\x22\x27\x23\x2b\x2c\x2d\x2e\x5b\x5d\x5c\x7b\x7d]*/}),U=z({name:"Identifier",pattern:/[^\x30-\x39\0-\x20\x22\x27\x23\x2b\x2c\x2d\x2e\x5b\x5d\x5c\x7b\x7d]([^\0-\x20\x22\x27\x23\x2b\x2c\x2e\x5b\x5d\x5c\x7b\x7d])*/,longer_alt:F}),Z=["Anchor","Billboard","Collision","Group","Transform","Inline","LOD","Switch","AudioClip","DirectionalLight","PointLight","Script","Shape","Sound","SpotLight","WorldInfo","CylinderSensor","PlaneSensor","ProximitySensor","SphereSensor","TimeSensor","TouchSensor","VisibilitySensor","Box","Cone","Cylinder","ElevationGrid","Extrusion","IndexedFaceSet","IndexedLineSet","PointSet","Sphere","Color","Coordinate","Normal","TextureCoordinate","Appearance","FontStyle","ImageTexture","Material","MovieTexture","PixelTexture","TextureTransform","ColorInterpolator","CoordinateInterpolator","NormalInterpolator","OrientationInterpolator","PositionInterpolator","ScalarInterpolator","Background","Fog","NavigationInfo","Viewpoint","Text"],G=z({name:"Version",pattern:/#VRML.*/,longer_alt:U}),ee=z({name:"NodeName",pattern:new RegExp(Z.join("|")),longer_alt:U}),Q=z({name:"DEF",pattern:/DEF/,longer_alt:U}),ne=z({name:"USE",pattern:/USE/,longer_alt:U}),ce=z({name:"ROUTE",pattern:/ROUTE/,longer_alt:U}),pe=z({name:"TO",pattern:/TO/,longer_alt:U}),ye=z({name:"StringLiteral",pattern:/"(?:[^\\"\n\r]|\\[bfnrtv"\\/]|\\u[0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F])*"/}),ke=z({name:"HexLiteral",pattern:/0[xX][0-9a-fA-F]+/}),rt=z({name:"NumberLiteral",pattern:/[-+]?[0-9]*\.?[0-9]+([eE][-+]?[0-9]+)?/}),Rt=z({name:"TrueLiteral",pattern:/TRUE/}),ot=z({name:"FalseLiteral",pattern:/FALSE/}),He=z({name:"NullLiteral",pattern:/NULL/}),We=z({name:"LSquare",pattern:/\[/}),ut=z({name:"RSquare",pattern:/]/}),gt=z({name:"LCurly",pattern:/{/}),it=z({name:"RCurly",pattern:/}/}),St=z({name:"Comment",pattern:/#.*/,group:cr.Lexer.SKIPPED}),Dt=[z({name:"WhiteSpace",pattern:/[ ,\s]/,group:cr.Lexer.SKIPPED}),ee,Q,ne,ce,pe,Rt,ot,He,G,U,F,ye,ke,rt,We,ut,gt,it,St],Ft={};for(let Qe=0,Se=Dt.length;Qe<Se;Qe++){let Pe=Dt[Qe];Ft[Pe.name]=Pe}return{tokens:Dt,tokenVocabulary:Ft}}function s(z){class F extends z{constructor(){super(),this.validateVisitor()}vrml(G){let ee={version:this.visit(G.version),nodes:[],routes:[]};for(let Q=0,ne=G.node.length;Q<ne;Q++){let ce=G.node[Q];ee.nodes.push(this.visit(ce))}if(G.route)for(let Q=0,ne=G.route.length;Q<ne;Q++){let ce=G.route[Q];ee.routes.push(this.visit(ce))}return ee}version(G){return G.Version[0].image}node(G){let ee={name:G.NodeName[0].image,fields:[]};if(G.field)for(let Q=0,ne=G.field.length;Q<ne;Q++){let ce=G.field[Q];ee.fields.push(this.visit(ce))}return G.def&&(ee.DEF=this.visit(G.def[0])),ee}field(G){let ee={name:G.Identifier[0].image,type:null,values:null},Q;return G.singleFieldValue&&(Q=this.visit(G.singleFieldValue[0])),G.multiFieldValue&&(Q=this.visit(G.multiFieldValue[0])),ee.type=Q.type,ee.values=Q.values,ee}def(G){return(G.Identifier||G.NodeName)[0].image}use(G){return{USE:(G.Identifier||G.NodeName)[0].image}}singleFieldValue(G){return U(this,G)}multiFieldValue(G){return U(this,G)}route(G){return{FROM:G.RouteIdentifier[0].image,TO:G.RouteIdentifier[1].image}}}function U(Z,G){let ee={type:null,values:[]};if(G.node){ee.type="node";for(let Q=0,ne=G.node.length;Q<ne;Q++){let ce=G.node[Q];ee.values.push(Z.visit(ce))}}if(G.use){ee.type="use";for(let Q=0,ne=G.use.length;Q<ne;Q++){let ce=G.use[Q];ee.values.push(Z.visit(ce))}}if(G.StringLiteral){ee.type="string";for(let Q=0,ne=G.StringLiteral.length;Q<ne;Q++){let ce=G.StringLiteral[Q];ee.values.push(ce.image.replace(/'|"/g,""))}}if(G.NumberLiteral){ee.type="number";for(let Q=0,ne=G.NumberLiteral.length;Q<ne;Q++){let ce=G.NumberLiteral[Q];ee.values.push(parseFloat(ce.image))}}if(G.HexLiteral){ee.type="hex";for(let Q=0,ne=G.HexLiteral.length;Q<ne;Q++){let ce=G.HexLiteral[Q];ee.values.push(ce.image)}}if(G.TrueLiteral){ee.type="boolean";for(let Q=0,ne=G.TrueLiteral.length;Q<ne;Q++)G.TrueLiteral[Q].image==="TRUE"&&ee.values.push(!0)}if(G.FalseLiteral){ee.type="boolean";for(let Q=0,ne=G.FalseLiteral.length;Q<ne;Q++)G.FalseLiteral[Q].image==="FALSE"&&ee.values.push(!1)}return G.NullLiteral&&(ee.type="null",G.NullLiteral.forEach(function(){ee.values.push(null)})),ee}return new F}function c(z){let F=z.nodes,U=new nr;for(let Z=0,G=F.length;Z<G;Z++){let ee=F[Z];l(ee)}for(let Z=0,G=F.length;Z<G;Z++){let ee=F[Z],Q=a(ee);Q instanceof mt&&U.add(Q),ee.name==="WorldInfo"&&(U.userData.worldInfo=Q)}return U}function l(z){z.DEF&&(n[z.DEF]=z);let F=z.fields;for(let U=0,Z=F.length;U<Z;U++){let G=F[U];if(G.type==="node"){let ee=G.values;for(let Q=0,ne=ee.length;Q<ne;Q++)l(ee[Q])}}}function a(z){return z.USE?X(z.USE):(z.build!==void 0||(z.build=u(z)),z.build)}function u(z){let F=z.name,U;switch(F){case"Anchor":case"Group":case"Transform":case"Collision":U=h(z);break;case"Background":U=f(z);break;case"Shape":U=d(z);break;case"Appearance":U=p(z);break;case"Material":U=g(z);break;case"ImageTexture":U=x(z);break;case"PixelTexture":U=_(z);break;case"TextureTransform":U=v(z);break;case"IndexedFaceSet":U=S(z);break;case"IndexedLineSet":U=w(z);break;case"PointSet":U=E(z);break;case"Box":U=D(z);break;case"Cone":U=N(z);break;case"Cylinder":U=O(z);break;case"Sphere":U=B(z);break;case"ElevationGrid":U=k(z);break;case"Extrusion":U=Y(z);break;case"Color":case"Coordinate":case"Normal":case"TextureCoordinate":U=T(z);break;case"WorldInfo":U=I(z);break;case"Billboard":case"Inline":case"LOD":case"Switch":case"AudioClip":case"DirectionalLight":case"PointLight":case"Script":case"Sound":case"SpotLight":case"CylinderSensor":case"PlaneSensor":case"ProximitySensor":case"SphereSensor":case"TimeSensor":case"TouchSensor":case"VisibilitySensor":case"Text":case"FontStyle":case"MovieTexture":case"ColorInterpolator":case"CoordinateInterpolator":case"NormalInterpolator":case"OrientationInterpolator":case"PositionInterpolator":case"ScalarInterpolator":case"Fog":case"NavigationInfo":case"Viewpoint":break;default:console.warn("THREE.VRMLLoader: Unknown node:",F);break}return U!==void 0&&z.DEF!==void 0&&U.hasOwnProperty("name")===!0&&(U.name=z.DEF),U}function h(z){let F=new _t,U=z.fields;for(let Z=0,G=U.length;Z<G;Z++){let ee=U[Z],Q=ee.name,ne=ee.values;switch(Q){case"bboxCenter":break;case"bboxSize":break;case"center":break;case"children":j(ne,F);break;case"description":break;case"collide":break;case"parameter":break;case"rotation":let ce=new H(ne[0],ne[1],ne[2]).normalize(),pe=ne[3];F.quaternion.setFromAxisAngle(ce,pe);break;case"scale":F.scale.set(ne[0],ne[1],ne[2]);break;case"scaleOrientation":break;case"translation":F.position.set(ne[0],ne[1],ne[2]);break;case"proxy":break;case"url":break;default:console.warn("THREE.VRMLLoader: Unknown field:",Q);break}}return F}function f(z){let F=new _t,U,Z,G,ee,Q=z.fields;for(let ce=0,pe=Q.length;ce<pe;ce++){let ye=Q[ce],ke=ye.name,rt=ye.values;switch(ke){case"groundAngle":U=rt;break;case"groundColor":Z=rt;break;case"backUrl":break;case"bottomUrl":break;case"frontUrl":break;case"leftUrl":break;case"rightUrl":break;case"topUrl":break;case"skyAngle":G=rt;break;case"skyColor":ee=rt;break;default:console.warn("THREE.VRMLLoader: Unknown field:",ke);break}}let ne=1e4;if(ee){let ce=new ir(ne,32,16),pe=new Gt({fog:!1,side:Ps,depthWrite:!1,depthTest:!1});ee.length>3?(Ke(ce,ne,G,ge(ee),!0),pe.vertexColors=!0):pe.color.setRGB(ee[0],ee[1],ee[2],Me);let ye=new lt(ce,pe);F.add(ye)}if(Z&&Z.length>0){let ce=new ir(ne,32,16,0,2*Math.PI,.5*Math.PI,1.5*Math.PI),pe=new Gt({fog:!1,side:Ps,vertexColors:!0,depthWrite:!1,depthTest:!1});Ke(ce,ne,U,ge(Z),!1);let ye=new lt(ce,pe);F.add(ye)}return F.renderOrder=-1/0,F}function d(z){let F=z.fields,U=new Gt({name:Je.DEFAULT_MATERIAL_NAME,color:0}),Z;for(let ee=0,Q=F.length;ee<Q;ee++){let ne=F[ee],ce=ne.name,pe=ne.values;switch(ce){case"appearance":pe[0]!==null&&(U=a(pe[0]));break;case"geometry":pe[0]!==null&&(Z=a(pe[0]));break;default:console.warn("THREE.VRMLLoader: Unknown field:",ce);break}}let G;if(Z&&Z.attributes.position){let ee=Z._type;if(ee==="points"){let Q=new Zt({name:Je.DEFAULT_MATERIAL_NAME,color:16777215,opacity:U.opacity,transparent:U.transparent});Z.attributes.color!==void 0?Q.vertexColors=!0:U.isMeshPhongMaterial&&Q.color.copy(U.emissive),G=new Qt(Z,Q)}else if(ee==="line"){let Q=new qt({name:Je.DEFAULT_MATERIAL_NAME,color:16777215,opacity:U.opacity,transparent:U.transparent});Z.attributes.color!==void 0?Q.vertexColors=!0:U.isMeshPhongMaterial&&Q.color.copy(U.emissive),G=new Cn(Z,Q)}else Z._solid!==void 0&&(U.side=Z._solid?wn:yn),Z.attributes.color!==void 0&&(U.vertexColors=!0),G=new lt(Z,U)}else G=new mt,G.visible=!1;return G}function p(z){let F=new At,U,Z=z.fields;for(let G=0,ee=Z.length;G<ee;G++){let Q=Z[G],ne=Q.name,ce=Q.values;switch(ne){case"material":if(ce[0]!==null){let ye=a(ce[0]);ye.diffuseColor&&F.color.copy(ye.diffuseColor),ye.emissiveColor&&F.emissive.copy(ye.emissiveColor),ye.shininess&&(F.shininess=ye.shininess),ye.specularColor&&F.specular.copy(ye.specularColor),ye.transparency&&(F.opacity=1-ye.transparency),ye.transparency>0&&(F.transparent=!0)}else F=new Gt({name:Je.DEFAULT_MATERIAL_NAME,color:0});break;case"texture":let pe=ce[0];pe!==null&&(pe.name==="ImageTexture"||pe.name==="PixelTexture")&&(F.map=a(pe));break;case"textureTransform":ce[0]!==null&&(U=a(ce[0]));break;default:console.warn("THREE.VRMLLoader: Unknown field:",ne);break}}if(F.map){if(F.map.__type){switch(F.map.__type){case Pn.INTENSITY_ALPHA:F.opacity=1;break;case Pn.RGB:F.color.set(16777215);break;case Pn.RGBA:F.color.set(16777215),F.opacity=1;break;default:}delete F.map.__type}U&&(F.map.center.copy(U.center),F.map.rotation=U.rotation,F.map.repeat.copy(U.scale),F.map.offset.copy(U.translation))}return F}function g(z){let F={},U=z.fields;for(let Z=0,G=U.length;Z<G;Z++){let ee=U[Z],Q=ee.name,ne=ee.values;switch(Q){case"ambientIntensity":break;case"diffuseColor":F.diffuseColor=new _e().setRGB(ne[0],ne[1],ne[2],Me);break;case"emissiveColor":F.emissiveColor=new _e().setRGB(ne[0],ne[1],ne[2],Me);break;case"shininess":F.shininess=ne[0];break;case"specularColor":F.specularColor=new _e().setRGB(ne[0],ne[1],ne[2],Me);break;case"transparency":F.transparency=ne[0];break;default:console.warn("THREE.VRMLLoader: Unknown field:",Q);break}}return F}function m(z,F,U){let Z;switch(F){case Pn.INTENSITY:Z=parseInt(z),U.r=Z,U.g=Z,U.b=Z,U.a=1;break;case Pn.INTENSITY_ALPHA:Z=parseInt("0x"+z.substring(2,4)),U.r=Z,U.g=Z,U.b=Z,U.a=parseInt("0x"+z.substring(4,6));break;case Pn.RGB:U.r=parseInt("0x"+z.substring(2,4)),U.g=parseInt("0x"+z.substring(4,6)),U.b=parseInt("0x"+z.substring(6,8)),U.a=1;break;case Pn.RGBA:U.r=parseInt("0x"+z.substring(2,4)),U.g=parseInt("0x"+z.substring(4,6)),U.b=parseInt("0x"+z.substring(6,8)),U.a=parseInt("0x"+z.substring(8,10));break;default:}}function y(z){let F;switch(z){case 1:F=Pn.INTENSITY;break;case 2:F=Pn.INTENSITY_ALPHA;break;case 3:F=Pn.RGB;break;case 4:F=Pn.RGBA;break;default:}return F}function _(z){let F,U=bt,Z=bt,G=z.fields;for(let ee=0,Q=G.length;ee<Q;ee++){let ne=G[ee],ce=ne.name,pe=ne.values;switch(ce){case"image":let ye=pe[0],ke=pe[1],rt=pe[2],Rt=y(rt),ot=new Uint8Array(4*ye*ke),He={r:0,g:0,b:0,a:0};for(let We=3,ut=0,gt=pe.length;We<gt;We++,ut++){m(pe[We],Rt,He);let it=ut*4;ot[it+0]=He.r,ot[it+1]=He.g,ot[it+2]=He.b,ot[it+3]=He.a}F=new Mi(ot,ye,ke),F.colorSpace=Me,F.needsUpdate=!0,F.__type=Rt;break;case"repeatS":pe[0]===!1&&(U=Lt);break;case"repeatT":pe[0]===!1&&(Z=Lt);break;default:console.warn("THREE.VRMLLoader: Unknown field:",ce);break}}return F&&(F.wrapS=U,F.wrapT=Z),F}function x(z){let F,U=bt,Z=bt,G=z.fields;for(let ee=0,Q=G.length;ee<Q;ee++){let ne=G[ee],ce=ne.name,pe=ne.values;switch(ce){case"url":let ye=pe[0];ye&&(F=nt.load(ye));break;case"repeatS":pe[0]===!1&&(U=Lt);break;case"repeatT":pe[0]===!1&&(Z=Lt);break;default:console.warn("THREE.VRMLLoader: Unknown field:",ce);break}}return F&&(F.wrapS=U,F.wrapT=Z,F.colorSpace=Me),F}function v(z){let F={center:new ze,rotation:new ze,scale:new ze,translation:new ze},U=z.fields;for(let Z=0,G=U.length;Z<G;Z++){let ee=U[Z],Q=ee.name,ne=ee.values;switch(Q){case"center":F.center.set(ne[0],ne[1]);break;case"rotation":F.rotation=ne[0];break;case"scale":F.scale.set(ne[0],ne[1]);break;case"translation":F.translation.set(ne[0],ne[1]);break;default:console.warn("THREE.VRMLLoader: Unknown field:",Q);break}}return F}function T(z){return z.fields[0].values}function I(z){let F={},U=z.fields;for(let Z=0,G=U.length;Z<G;Z++){let ee=U[Z],Q=ee.name,ne=ee.values;switch(Q){case"title":F.title=ne[0];break;case"info":F.info=ne;break;default:console.warn("THREE.VRMLLoader: Unknown field:",Q);break}}return F}function S(z){let F,U,Z,G,ee=!0,Q=!0,ne=0,ce,pe,ye,ke,rt=!0,Rt=!0,ot=z.fields;for(let yt=0,Dt=ot.length;yt<Dt;yt++){let Ft=ot[yt],Qe=Ft.name,Se=Ft.values;switch(Qe){case"color":let Pe=Se[0];Pe!==null&&(F=a(Pe));break;case"coord":let Re=Se[0];Re!==null&&(U=a(Re));break;case"normal":let Ne=Se[0];Ne!==null&&(Z=a(Ne));break;case"texCoord":let Fe=Se[0];Fe!==null&&(G=a(Fe));break;case"ccw":ee=Se[0];break;case"colorIndex":ce=Se;break;case"colorPerVertex":rt=Se[0];break;case"convex":break;case"coordIndex":pe=Se;break;case"creaseAngle":ne=Se[0];break;case"normalIndex":ye=Se;break;case"normalPerVertex":Rt=Se[0];break;case"solid":Q=Se[0];break;case"texCoordIndex":ke=Se;break;default:console.warn("THREE.VRMLLoader: Unknown field:",Qe);break}}if(pe===void 0)return console.warn("THREE.VRMLLoader: Missing coordIndex."),new Ve;let He=J(pe,ee),We,ut,gt;if(F){if(rt===!0)if(ce&&ce.length>0){let yt=J(ce,ee);We=q(He,yt,F,3)}else We=ae(He,new ve(F,3));else if(ce&&ce.length>0){let yt=re(F,ce),Dt=K(yt,pe);We=$(He,Dt)}else{let yt=K(F,pe);We=$(He,yt)}st(We)}if(Z)if(Rt===!0)if(ye&&ye.length>0){let yt=J(ye,ee);ut=q(He,yt,Z,3)}else ut=ae(He,new ve(Z,3));else if(ye&&ye.length>0){let yt=re(Z,ye),Dt=K(yt,pe);ut=$(He,Dt)}else{let yt=K(Z,pe);ut=$(He,yt)}else ut=xe(He,U,ne);if(G)if(ke&&ke.length>0){let yt=J(ke,ee);gt=q(He,yt,G,2)}else gt=ae(He,new ve(G,2));let it=new Ve,St=ae(He,new ve(U,3));return it.setAttribute("position",St),it.setAttribute("normal",ut),We&&it.setAttribute("color",We),gt&&it.setAttribute("uv",gt),it._solid=Q,it._type="mesh",it}function w(z){let F,U,Z,G,ee=!0,Q=z.fields;for(let ke=0,rt=Q.length;ke<rt;ke++){let Rt=Q[ke],ot=Rt.name,He=Rt.values;switch(ot){case"color":let We=He[0];We!==null&&(F=a(We));break;case"coord":let ut=He[0];ut!==null&&(U=a(ut));break;case"colorIndex":Z=He;break;case"colorPerVertex":ee=He[0];break;case"coordIndex":G=He;break;default:console.warn("THREE.VRMLLoader: Unknown field:",ot);break}}let ne,ce=se(G);if(F){if(ee===!0)if(Z.length>0){let ke=se(Z);ne=q(ce,ke,F,3)}else ne=ae(ce,new ve(F,3));else if(Z.length>0){let ke=re(F,Z),rt=le(ke,G);ne=ie(ce,rt)}else{let ke=le(F,G);ne=ie(ce,ke)}st(ne)}let pe=new Ve,ye=ae(ce,new ve(U,3));return pe.setAttribute("position",ye),ne&&pe.setAttribute("color",ne),pe._type="line",pe}function E(z){let F,U,Z=z.fields;for(let ee=0,Q=Z.length;ee<Q;ee++){let ne=Z[ee],ce=ne.name,pe=ne.values;switch(ce){case"color":let ye=pe[0];ye!==null&&(F=a(ye));break;case"coord":let ke=pe[0];ke!==null&&(U=a(ke));break;default:console.warn("THREE.VRMLLoader: Unknown field:",ce);break}}let G=new Ve;if(G.setAttribute("position",new ve(U,3)),F){let ee=new ve(F,3);st(ee),G.setAttribute("color",ee)}return G._type="points",G}function D(z){let F=new H(2,2,2),U=z.fields;for(let G=0,ee=U.length;G<ee;G++){let Q=U[G],ne=Q.name,ce=Q.values;switch(ne){case"size":F.x=ce[0],F.y=ce[1],F.z=ce[2];break;default:console.warn("THREE.VRMLLoader: Unknown field:",ne);break}}return new vs(F.x,F.y,F.z)}function N(z){let F=1,U=2,Z=!1,G=z.fields;for(let Q=0,ne=G.length;Q<ne;Q++){let ce=G[Q],pe=ce.name,ye=ce.values;switch(pe){case"bottom":Z=!ye[0];break;case"bottomRadius":F=ye[0];break;case"height":U=ye[0];break;case"side":break;default:console.warn("THREE.VRMLLoader: Unknown field:",pe);break}}return new Ms(F,U,16,1,Z)}function O(z){let F=1,U=2,Z=z.fields;for(let ee=0,Q=Z.length;ee<Q;ee++){let ne=Z[ee],ce=ne.name,pe=ne.values;switch(ce){case"bottom":break;case"radius":F=pe[0];break;case"height":U=pe[0];break;case"side":break;case"top":break;default:console.warn("THREE.VRMLLoader: Unknown field:",ce);break}}return new Er(F,F,U,16,1)}function B(z){let F=1,U=z.fields;for(let G=0,ee=U.length;G<ee;G++){let Q=U[G],ne=Q.name,ce=Q.values;switch(ne){case"radius":F=ce[0];break;default:console.warn("THREE.VRMLLoader: Unknown field:",ne);break}}return new ir(F,16,16)}function k(z){let F,U,Z,G,ee=!0,Q=!0,ne=!0,ce=!0,pe=0,ye=2,ke=2,rt=1,Rt=1,ot=z.fields;for(let Se=0,Pe=ot.length;Se<Pe;Se++){let Re=ot[Se],Ne=Re.name,Fe=Re.values;switch(Ne){case"color":let Et=Fe[0];Et!==null&&(F=a(Et));break;case"normal":let On=Fe[0];On!==null&&(U=a(On));break;case"texCoord":let Dn=Fe[0];Dn!==null&&(Z=a(Dn));break;case"height":G=Fe;break;case"ccw":ce=Fe[0];break;case"colorPerVertex":ee=Fe[0];break;case"creaseAngle":pe=Fe[0];break;case"normalPerVertex":Q=Fe[0];break;case"solid":ne=Fe[0];break;case"xDimension":ye=Fe[0];break;case"xSpacing":rt=Fe[0];break;case"zDimension":ke=Fe[0];break;case"zSpacing":Rt=Fe[0];break;default:console.warn("THREE.VRMLLoader: Unknown field:",Ne);break}}let He=[],We=[],ut=[],gt=[];for(let Se=0;Se<ke;Se++)for(let Pe=0;Pe<ye;Pe++){let Re=Se*ye+Pe,Ne=rt*Se,Fe=G[Re],Et=Rt*Pe;if(He.push(Ne,Fe,Et),F&&ee===!0){let On=F[Re*3+0],Dn=F[Re*3+1],Li=F[Re*3+2];ut.push(On,Dn,Li)}if(U&&Q===!0){let On=U[Re*3+0],Dn=U[Re*3+1],Li=U[Re*3+2];We.push(On,Dn,Li)}if(Z){let On=Z[Re*2+0],Dn=Z[Re*2+1];gt.push(On,Dn)}else gt.push(Se/(ye-1),Pe/(ke-1))}let it=[];for(let Se=0;Se<ye-1;Se++)for(let Pe=0;Pe<ke-1;Pe++){let Re=Se+Pe*ye,Ne=Se+(Pe+1)*ye,Fe=Se+1+(Pe+1)*ye,Et=Se+1+Pe*ye;ce===!0?(it.push(Re,Fe,Ne),it.push(Fe,Re,Et)):(it.push(Re,Ne,Fe),it.push(Fe,Et,Re))}let St=ae(it,new ve(He,3)),yt=ae(it,new ve(gt,2)),Dt,Ft;if(F){if(ee===!1){for(let Se=0;Se<ye-1;Se++)for(let Pe=0;Pe<ke-1;Pe++){let Re=Se+Pe*(ye-1),Ne=F[Re*3+0],Fe=F[Re*3+1],Et=F[Re*3+2];ut.push(Ne,Fe,Et),ut.push(Ne,Fe,Et),ut.push(Ne,Fe,Et),ut.push(Ne,Fe,Et),ut.push(Ne,Fe,Et),ut.push(Ne,Fe,Et)}Dt=new ve(ut,3)}else Dt=ae(it,new ve(ut,3));st(Dt)}if(U)if(Q===!1){for(let Se=0;Se<ye-1;Se++)for(let Pe=0;Pe<ke-1;Pe++){let Re=Se+Pe*(ye-1),Ne=U[Re*3+0],Fe=U[Re*3+1],Et=U[Re*3+2];We.push(Ne,Fe,Et),We.push(Ne,Fe,Et),We.push(Ne,Fe,Et),We.push(Ne,Fe,Et),We.push(Ne,Fe,Et),We.push(Ne,Fe,Et)}Ft=new ve(We,3)}else Ft=ae(it,new ve(We,3));else Ft=xe(it,He,pe);let Qe=new Ve;return Qe.setAttribute("position",St),Qe.setAttribute("normal",Ft),Qe.setAttribute("uv",yt),Dt&&Qe.setAttribute("color",Dt),Qe._solid=ne,Qe._type="mesh",Qe}function Y(z){let F=[1,1,1,-1,-1,-1,-1,1,1,1],U=[0,0,0,0,1,0],Z,G,ee=!0,Q=!0,ne=0,ce=!0,pe=!0,ye=z.fields;for(let Qe=0,Se=ye.length;Qe<Se;Qe++){let Pe=ye[Qe],Re=Pe.name,Ne=Pe.values;switch(Re){case"beginCap":ee=Ne[0];break;case"ccw":Q=Ne[0];break;case"convex":break;case"creaseAngle":ne=Ne[0];break;case"crossSection":F=Ne;break;case"endCap":ce=Ne[0];break;case"orientation":G=Ne;break;case"scale":Z=Ne;break;case"solid":pe=Ne[0];break;case"spine":U=Ne;break;default:console.warn("THREE.VRMLLoader: Unknown field:",Re);break}}let ke=F[0]===F[F.length-2]&&F[1]===F[F.length-1],rt=[],Rt=new H,ot=new H,He=new H,We=new H,ut=new Mt;for(let Qe=0,Se=0,Pe=0,Re=U.length;Qe<Re;Qe+=3,Se+=2,Pe+=4){Rt.fromArray(U,Qe),ot.x=Z?Z[Se+0]:1,ot.y=1,ot.z=Z?Z[Se+1]:1,He.x=G?G[Pe+0]:0,He.y=G?G[Pe+1]:0,He.z=G?G[Pe+2]:1;let Ne=G?G[Pe+3]:0;for(let Fe=0,Et=F.length;Fe<Et;Fe+=2)We.x=F[Fe+0],We.y=0,We.z=F[Fe+1],We.multiply(ot),ut.setFromAxisAngle(He,Ne),We.applyQuaternion(ut),We.add(Rt),rt.push(We.x,We.y,We.z)}let gt=[],it=U.length/3,St=F.length/2;for(let Qe=0;Qe<it-1;Qe++)for(let Se=0;Se<St-1;Se++){let Pe=Se+Qe*St,Re=Se+1+Qe*St,Ne=Se+(Qe+1)*St,Fe=Se+1+(Qe+1)*St;Se===St-2&&ke===!0&&(Re=Qe*St,Fe=(Qe+1)*St),Q===!0?(gt.push(Pe,Re,Ne),gt.push(Ne,Re,Fe)):(gt.push(Pe,Ne,Re),gt.push(Ne,Fe,Re))}if(ee===!0||ce===!0){let Qe=[];for(let Re=0,Ne=F.length;Re<Ne;Re+=2)Qe.push(new ze(F[Re],F[Re+1]));let Se=ui.triangulateShape(Qe,[]),Pe=[];for(let Re=0,Ne=Se.length;Re<Ne;Re++){let Fe=Se[Re];Pe.push(Fe[0],Fe[1],Fe[2])}if(ee===!0)for(let Re=0,Ne=Pe.length;Re<Ne;Re+=3)Q===!0?gt.push(Pe[Re+0],Pe[Re+1],Pe[Re+2]):gt.push(Pe[Re+0],Pe[Re+2],Pe[Re+1]);if(ce===!0){let Re=St*(it-1);for(let Ne=0,Fe=Pe.length;Ne<Fe;Ne+=3)Q===!0?gt.push(Re+Pe[Ne+0],Re+Pe[Ne+2],Re+Pe[Ne+1]):gt.push(Re+Pe[Ne+0],Re+Pe[Ne+1],Re+Pe[Ne+2])}}let yt=ae(gt,new ve(rt,3)),Dt=xe(gt,rt,ne),Ft=new Ve;return Ft.setAttribute("position",yt),Ft.setAttribute("normal",Dt),Ft._solid=pe,Ft._type="mesh",Ft}function X(z){let F=n[z],U=a(F);return U.isObject3D||U.isMaterial?U.clone():U}function j(z,F){for(let U=0,Z=z.length;U<Z;U++){let G=a(z[U]);G instanceof mt&&F.add(G)}}function J(z,F){let U=[],Z=0;for(let G=0,ee=z.length;G<ee;G++){let Q=z[Z],ne=z[G+(F?1:2)],ce=z[G+(F?2:1)];U.push(Q,ne,ce),(z[G+3]===-1||G+3>=ee)&&(G+=3,Z=G+1)}return U}function K(z,F){let U=[],Z=0;for(let G=0,ee=F.length;G<ee;G++){let Q=Z*3,ne=z[Q],ce=z[Q+1],pe=z[Q+2];U.push(ne,ce,pe),(F[G+3]===-1||G+3>=ee)&&(G+=3,Z++)}return U}function re(z,F){let U=[];for(let Z=0,G=F.length;Z<G;Z++){let Q=F[Z]*3,ne=z[Q],ce=z[Q+1],pe=z[Q+2];U.push(ne,ce,pe)}return U}function se(z){let F=[];for(let U=0,Z=z.length;U<Z;U++){let G=z[U],ee=z[U+1];F.push(G,ee),(z[U+2]===-1||U+2>=Z)&&(U+=2)}return F}function le(z,F){let U=[],Z=0;for(let G=0,ee=F.length;G<ee;G++){let Q=Z*3,ne=z[Q],ce=z[Q+1],pe=z[Q+2];U.push(ne,ce,pe),(F[G+2]===-1||G+2>=ee)&&(G+=2,Z++)}return U}let te=new H,he=new H,W=new H,R=new ze,P=new ze,V=new ze;function q(z,F,U,Z){let G=[];for(let ee=0,Q=z.length;ee<Q;ee+=3){let ne=F[ee],ce=F[ee+1],pe=F[ee+2];Z===2?(R.fromArray(U,ne*Z),P.fromArray(U,ce*Z),V.fromArray(U,pe*Z),G.push(R.x,R.y),G.push(P.x,P.y),G.push(V.x,V.y)):(te.fromArray(U,ne*Z),he.fromArray(U,ce*Z),W.fromArray(U,pe*Z),G.push(te.x,te.y,te.z),G.push(he.x,he.y,he.z),G.push(W.x,W.y,W.z))}return new ve(G,Z)}function $(z,F){let U=[];for(let Z=0,G=0,ee=z.length;Z<ee;Z+=3,G++)te.fromArray(F,G*3),U.push(te.x,te.y,te.z),U.push(te.x,te.y,te.z),U.push(te.x,te.y,te.z);return new ve(U,3)}function ie(z,F){let U=[];for(let Z=0,G=0,ee=z.length;Z<ee;Z+=2,G++)te.fromArray(F,G*3),U.push(te.x,te.y,te.z),U.push(te.x,te.y,te.z);return new ve(U,3)}function ae(z,F){let U=F.array,Z=F.itemSize,G=new U.constructor(z.length*Z),ee=0,Q=0;for(let ne=0,ce=z.length;ne<ce;ne++){ee=z[ne]*Z;for(let pe=0;pe<Z;pe++)G[Q++]=U[ee++]}return new ve(G,Z)}let de=new H,fe=new H;function xe(z,F,U){let Z=[],G={};for(let Q=0,ne=z.length;Q<ne;Q+=3){let ce=z[Q],pe=z[Q+1],ye=z[Q+2],ke=new ja(ce,pe,ye);te.fromArray(F,ce*3),he.fromArray(F,pe*3),W.fromArray(F,ye*3),fe.subVectors(W,he),de.subVectors(te,he),fe.cross(de),fe.normalize(),ke.normal.copy(fe),G[ce]===void 0&&(G[ce]=[]),G[pe]===void 0&&(G[pe]=[]),G[ye]===void 0&&(G[ye]=[]),G[ce].push(ke.normal),G[pe].push(ke.normal),G[ye].push(ke.normal),Z.push(ke)}let ee=[];for(let Q=0,ne=Z.length;Q<ne;Q++){let ce=Z[Q],pe=Ce(G[ce.a],ce.normal,U),ye=Ce(G[ce.b],ce.normal,U),ke=Ce(G[ce.c],ce.normal,U);te.fromArray(F,ce.a*3),he.fromArray(F,ce.b*3),W.fromArray(F,ce.c*3),ee.push(pe.x,pe.y,pe.z),ee.push(ye.x,ye.y,ye.z),ee.push(ke.x,ke.y,ke.z)}return new ve(ee,3)}function Ce(z,F,U){let Z=new H;if(U===0)Z.copy(F);else for(let G=0,ee=z.length;G<ee;G++)z[G].angleTo(F)<U&&Z.add(z[G]);return Z.normalize()}function ge(z){let F=[];for(let U=0,Z=z.length;U<Z;U+=3)F.push(new _e(z[U],z[U+1],z[U+2]));return F}function st(z){let F=new _e;for(let U=0;U<z.count;U++)F.fromBufferAttribute(z,U),tt.toWorkingColorSpace(F,Me),z.setXYZ(U,F.r,F.g,F.b)}function Ke(z,F,U,Z,G){let ee=[],Q=G===!0?0:Math.PI;for(let rt=0,Rt=Z.length;rt<Rt;rt++){let ot=rt===0?0:U[rt-1];ot=G===!0?ot:Q-ot;let He=new H;He.setFromSphericalCoords(F,ot,0),ee.push(He)}let ne=z.index,ce=z.attributes.position,pe=new ft(new Float32Array(z.attributes.position.count*3),3),ye=new H,ke=new _e;for(let rt=0;rt<ne.count;rt++){let Rt=ne.getX(rt);ye.fromBufferAttribute(ce,Rt);let ot,He,We=1;for(let it=1;it<ee.length;it++){ot=it-1,He=it;let St=ee[ot],yt=ee[He];if(G===!0){if(ye.y<=St.y&&ye.y>yt.y){We=Math.abs(St.y-ye.y)/Math.abs(St.y-yt.y);break}}else if(ye.y>=St.y&&ye.y<yt.y){We=Math.abs(St.y-ye.y)/Math.abs(St.y-yt.y);break}}let ut=Z[ot],gt=Z[He];ke.copy(ut).lerp(gt,We),tt.toWorkingColorSpace(ke,Me),pe.setXYZ(Rt,ke.r,ke.g,ke.b)}z.setAttribute("color",pe)}let nt=new Yt(this.manager);if(nt.setPath(this.resourcePath||t).setCrossOrigin(this.crossOrigin),e.indexOf("#VRML V2.0")===-1)throw Error("THREE.VRMLLexer: Version of VRML asset not supported.");let Ze=i(e);return c(Ze)}},qa=class{constructor(e){this.lexer=new cr.Lexer(e)}lex(e){let t=this.lexer.tokenize(e);if(t.errors.length>0)throw console.error(t.errors),Error("THREE.VRMLLexer: Lexing errors detected.");return t}},ym=cr.CstParser,Ya=class extends ym{constructor(e){super(e);let t=this,n=e.Version,i=e.LCurly,r=e.RCurly,s=e.LSquare,c=e.RSquare,l=e.Identifier,a=e.RouteIdentifier,u=e.StringLiteral,h=e.HexLiteral,f=e.NumberLiteral,d=e.TrueLiteral,p=e.FalseLiteral,g=e.NullLiteral,m=e.DEF,y=e.USE,_=e.ROUTE,x=e.TO,v=e.NodeName;t.RULE("vrml",function(){t.SUBRULE(t.version),t.AT_LEAST_ONE(function(){t.SUBRULE(t.node)}),t.MANY(function(){t.SUBRULE(t.route)})}),t.RULE("version",function(){t.CONSUME(n)}),t.RULE("node",function(){t.OPTION(function(){t.SUBRULE(t.def)}),t.CONSUME(v),t.CONSUME(i),t.MANY(function(){t.SUBRULE(t.field)}),t.CONSUME(r)}),t.RULE("field",function(){t.CONSUME(l),t.OR2([{ALT:function(){t.SUBRULE(t.singleFieldValue)}},{ALT:function(){t.SUBRULE(t.multiFieldValue)}}])}),t.RULE("def",function(){t.CONSUME(m),t.OR([{ALT:function(){t.CONSUME(l)}},{ALT:function(){t.CONSUME(v)}}])}),t.RULE("use",function(){t.CONSUME(y),t.OR([{ALT:function(){t.CONSUME(l)}},{ALT:function(){t.CONSUME(v)}}])}),t.RULE("singleFieldValue",function(){t.AT_LEAST_ONE(function(){t.OR([{ALT:function(){t.SUBRULE(t.node)}},{ALT:function(){t.SUBRULE(t.use)}},{ALT:function(){t.CONSUME(u)}},{ALT:function(){t.CONSUME(h)}},{ALT:function(){t.CONSUME(f)}},{ALT:function(){t.CONSUME(d)}},{ALT:function(){t.CONSUME(p)}},{ALT:function(){t.CONSUME(g)}}])})}),t.RULE("multiFieldValue",function(){t.CONSUME(s),t.MANY(function(){t.OR([{ALT:function(){t.SUBRULE(t.node)}},{ALT:function(){t.SUBRULE(t.use)}},{ALT:function(){t.CONSUME(u)}},{ALT:function(){t.CONSUME(h)}},{ALT:function(){t.CONSUME(f)}},{ALT:function(){t.CONSUME(g)}}])}),t.CONSUME(c)}),t.RULE("route",function(){t.CONSUME(_),t.CONSUME(a),t.CONSUME(x),t.CONSUME2(a)}),this.performSelfAnalysis()}},ja=class{constructor(e,t,n){this.a=e,this.b=t,this.c=n,this.normal=new H}},Pn={INTENSITY:1,INTENSITY_ALPHA:2,RGB:3,RGBA:4};/*!
fflate - fast JavaScript compression/decompression
<https://101arrowz.github.io/fflate>
Licensed under MIT. https://github.com/101arrowz/fflate/blob/master/LICENSE
version 0.8.2
*/var fn=Uint8Array,lr=Uint16Array,vm=Int32Array,ru=new fn([0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0,0,0,0]),su=new fn([0,0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13,0,0]),xm=new fn([16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15]),ou=function(o,e){for(var t=new lr(31),n=0;n<31;++n)t[n]=e+=1<<o[n-1];for(var i=new vm(t[30]),n=1;n<30;++n)for(var r=t[n];r<t[n+1];++r)i[r]=r-t[n]<<5|n;return{b:t,r:i}},au=ou(ru,2),cu=au.b,_m=au.r;cu[28]=258,_m[258]=28;var lu=ou(su,0),bm=lu.b,o0=lu.r,$a=new lr(32768);for(pt=0;pt<32768;++pt)Jn=(pt&43690)>>1|(pt&21845)<<1,Jn=(Jn&52428)>>2|(Jn&13107)<<2,Jn=(Jn&61680)>>4|(Jn&3855)<<4,$a[pt]=((Jn&65280)>>8|(Jn&255)<<8)>>1;var Jn,pt,Dr=function(o,e,t){for(var n=o.length,i=0,r=new lr(e);i<n;++i)o[i]&&++r[o[i]-1];var s=new lr(e);for(i=1;i<e;++i)s[i]=s[i-1]+r[i-1]<<1;var c;if(t){c=new lr(1<<e);var l=15-e;for(i=0;i<n;++i)if(o[i])for(var a=i<<4|o[i],u=e-o[i],h=s[o[i]-1]++<<u,f=h|(1<<u)-1;h<=f;++h)c[$a[h]>>l]=a}else for(c=new lr(n),i=0;i<n;++i)o[i]&&(c[i]=$a[s[o[i]-1]++]>>15-o[i]);return c},Fr=new fn(288);for(pt=0;pt<144;++pt)Fr[pt]=8;var pt;for(pt=144;pt<256;++pt)Fr[pt]=9;var pt;for(pt=256;pt<280;++pt)Fr[pt]=7;var pt;for(pt=280;pt<288;++pt)Fr[pt]=8;var pt,uu=new fn(32);for(pt=0;pt<32;++pt)uu[pt]=5;var pt;var Am=Dr(Fr,9,1);var Tm=Dr(uu,5,1),Ka=function(o){for(var e=o[0],t=1;t<o.length;++t)o[t]>e&&(e=o[t]);return e},Ln=function(o,e,t){var n=e/8|0;return(o[n]|o[n+1]<<8)>>(e&7)&t},Za=function(o,e){var t=e/8|0;return(o[t]|o[t+1]<<8|o[t+2]<<16)>>(e&7)},Em=function(o){return(o+7)/8|0},ec=function(o,e,t){return(e==null||e<0)&&(e=0),(t==null||t>o.length)&&(t=o.length),new fn(o.subarray(e,t))};var Sm=["unexpected EOF","invalid block type","invalid length/literal","invalid distance","stream finished","no stream handler",,"no callback","invalid UTF-8 data","extra field too long","date not in range 1980-2099","filename too long","stream finishing","invalid zip data"],nn=function(o,e,t){var n=new Error(e||Sm[o]);if(n.code=o,Error.captureStackTrace&&Error.captureStackTrace(n,nn),!t)throw n;return n},hu=function(o,e,t,n){var i=o.length,r=n?n.length:0;if(!i||e.f&&!e.l)return t||new fn(0);var s=!t,c=s||e.i!=2,l=e.i;s&&(t=new fn(i*3));var a=function(ie){var ae=t.length;if(ie>ae){var de=new fn(Math.max(ae*2,ie));de.set(t),t=de}},u=e.f||0,h=e.p||0,f=e.b||0,d=e.l,p=e.d,g=e.m,m=e.n,y=i*8;do{if(!d){u=Ln(o,h,1);var _=Ln(o,h+1,3);if(h+=3,_)if(_==1)d=Am,p=Tm,g=9,m=5;else if(_==2){var I=Ln(o,h,31)+257,S=Ln(o,h+10,15)+4,w=I+Ln(o,h+5,31)+1;h+=14;for(var E=new fn(w),D=new fn(19),N=0;N<S;++N)D[xm[N]]=Ln(o,h+N*3,7);h+=S*3;for(var O=Ka(D),B=(1<<O)-1,k=Dr(D,O,1),N=0;N<w;){var Y=k[Ln(o,h,B)];h+=Y&15;var x=Y>>4;if(x<16)E[N++]=x;else{var X=0,j=0;for(x==16?(j=3+Ln(o,h,3),h+=2,X=E[N-1]):x==17?(j=3+Ln(o,h,7),h+=3):x==18&&(j=11+Ln(o,h,127),h+=7);j--;)E[N++]=X}}var J=E.subarray(0,I),K=E.subarray(I);g=Ka(J),m=Ka(K),d=Dr(J,g,1),p=Dr(K,m,1)}else nn(1);else{var x=Em(h)+4,v=o[x-4]|o[x-3]<<8,T=x+v;if(T>i){l&&nn(0);break}c&&a(f+v),t.set(o.subarray(x,T),f),e.b=f+=v,e.p=h=T*8,e.f=u;continue}if(h>y){l&&nn(0);break}}c&&a(f+131072);for(var re=(1<<g)-1,se=(1<<m)-1,le=h;;le=h){var X=d[Za(o,h)&re],te=X>>4;if(h+=X&15,h>y){l&&nn(0);break}if(X||nn(2),te<256)t[f++]=te;else if(te==256){le=h,d=null;break}else{var he=te-254;if(te>264){var N=te-257,W=ru[N];he=Ln(o,h,(1<<W)-1)+cu[N],h+=W}var R=p[Za(o,h)&se],P=R>>4;R||nn(3),h+=R&15;var K=bm[P];if(P>3){var W=su[P];K+=Za(o,h)&(1<<W)-1,h+=W}if(h>y){l&&nn(0);break}c&&a(f+131072);var V=f+he;if(f<K){var q=r-K,$=Math.min(K,V);for(q+f<0&&nn(3);f<$;++f)t[f]=n[q+f]}for(;f<V;++f)t[f]=t[f-K]}}e.l=d,e.p=le,e.b=f,e.f=u,d&&(u=1,e.m=g,e.d=p,e.n=m)}while(!u);return f!=t.length&&s?ec(t,0,f):t.subarray(0,f)};var Mm=new fn(0);var Bn=function(o,e){return o[e]|o[e+1]<<8},Nn=function(o,e){return(o[e]|o[e+1]<<8|o[e+2]<<16|o[e+3]<<24)>>>0},Ja=function(o,e){return Nn(o,e)+Nn(o,e+4)*4294967296};var wm=function(o,e){return((o[0]&15)!=8||o[0]>>4>7||(o[0]<<8|o[1])%31)&&nn(6,"invalid zlib data"),(o[1]>>5&1)==+!e&&nn(6,"invalid zlib data: "+(o[1]&32?"need":"unexpected")+" dictionary"),(o[1]>>3&4)+2};function Rm(o,e){return hu(o,{i:2},e&&e.out,e&&e.dictionary)}function Gs(o,e){return hu(o.subarray(wm(o,e&&e.dictionary),-4),{i:2},e&&e.out,e&&e.dictionary)}var Qa=typeof TextDecoder<"u"&&new TextDecoder,Cm=0;try{Qa.decode(Mm,{stream:!0}),Cm=1}catch{}var Im=function(o){for(var e="",t=0;;){var n=o[t++],i=(n>127)+(n>223)+(n>239);if(t+i>o.length)return{s:e,r:ec(o,t-1)};i?i==3?(n=((n&15)<<18|(o[t++]&63)<<12|(o[t++]&63)<<6|o[t++]&63)-65536,e+=String.fromCharCode(55296|n>>10,56320|n&1023)):i&1?e+=String.fromCharCode((n&31)<<6|o[t++]&63):e+=String.fromCharCode((n&15)<<12|(o[t++]&63)<<6|o[t++]&63):e+=String.fromCharCode(n)}};function Pm(o,e){if(e){for(var t="",n=0;n<o.length;n+=16384)t+=String.fromCharCode.apply(null,o.subarray(n,n+16384));return t}else{if(Qa)return Qa.decode(o);var i=Im(o),r=i.s,t=i.r;return t.length&&nn(8),r}}var Lm=function(o,e){return e+30+Bn(o,e+26)+Bn(o,e+28)},Nm=function(o,e,t){var n=Bn(o,e+28),i=Pm(o.subarray(e+46,e+46+n),!(Bn(o,e+8)&2048)),r=e+46+n,s=Nn(o,e+20),c=t&&s==4294967295?Om(o,r):[s,Nn(o,e+24),Nn(o,e+42)],l=c[0],a=c[1],u=c[2];return[Bn(o,e+10),l,a,i,r+Bn(o,e+30)+Bn(o,e+32),u]},Om=function(o,e){for(;Bn(o,e)!=1;e+=4+Bn(o,e+2));return[Ja(o,e+12),Ja(o,e+4),Ja(o,e+20)]};function Hs(o,e){for(var t={},n=o.length-22;Nn(o,n)!=101010256;--n)(!n||o.length-n>65558)&&nn(13);var i=Bn(o,n+8);if(!i)return{};var r=Nn(o,n+16),s=r==4294967295||i==65535;if(s){var c=Nn(o,n-12);s=Nn(o,c)==101075792,s&&(i=Nn(o,c+32),r=Nn(o,c+48))}for(var l=e&&e.filter,a=0;a<i;++a){var u=Nm(o,r,s),h=u[0],f=u[1],d=u[2],p=u[3],g=u[4],m=u[5],y=Lm(o,m);r=g,(!l||l({name:p,size:f,originalSize:d,compression:h}))&&(h?h==8?t[p]=Rm(o.subarray(y,y+f),{out:new fn(d)}):nn(14,"unknown compression type "+h):t[p]=ec(o,y,y+f))}return t}var tc=Me,Xs=class extends Je{constructor(e){super(e),this.availableExtensions=[]}load(e,t,n,i){let r=this,s=new Tt(r.manager);s.setPath(r.path),s.setResponseType("arraybuffer"),s.setRequestHeader(r.requestHeader),s.setWithCredentials(r.withCredentials),s.load(e,function(c){try{t(r.parse(c))}catch(l){i?i(l):console.error(l),r.manager.itemError(e)}},n,i)}parse(e){let t=this,n=new Yt(this.manager);function i(R){let P=null,V=null,q,$,ie=[],ae=[],de,fe={},xe={},Ce={},ge=new TextDecoder;try{P=Hs(new Uint8Array(R))}catch(Ze){if(Ze instanceof ReferenceError)return console.error("THREE.3MFLoader: fflate missing and file is compressed."),null}for(V in P)V.match(/\_rels\/.rels$/)?q=V:V.match(/3D\/_rels\/.*\.model\.rels$/)?$=V:V.match(/^3D\/.*\.model$/)?ie.push(V):V.match(/^3D\/Textures?\/.*/)&&ae.push(V);if(q===void 0)throw new Error("THREE.ThreeMFLoader: Cannot find relationship file `rels` in 3MF archive.");let st=P[q],Ke=ge.decode(st),nt=r(Ke);if($){let Ze=P[$],Ge=ge.decode(Ze);de=r(Ge)}for(let Ze=0;Ze<ie.length;Ze++){let Ge=ie[Ze],z=P[Ge],F=ge.decode(z),U=new DOMParser().parseFromString(F,"application/xml");U.documentElement.nodeName.toLowerCase()!=="model"&&console.error("THREE.3MFLoader: Error loading 3MF - no 3MF document found: ",Ge);let Z=U.querySelector("model"),G={};for(let Q=0;Q<Z.attributes.length;Q++){let ne=Z.attributes[Q];ne.name.match(/^xmlns:(.+)$/)&&(G[ne.value]=RegExp.$1)}let ee=I(Z);ee.xml=Z,0<Object.keys(G).length&&(ee.extensions=G),fe[Ge]=ee}for(let Ze=0;Ze<ae.length;Ze++){let Ge=ae[Ze];Ce[Ge]=P[Ge].buffer}return{rels:nt,modelRels:de,model:fe,printTicket:xe,texture:Ce}}function r(R){let P=[],q=new DOMParser().parseFromString(R,"application/xml").querySelectorAll("Relationship");for(let $=0;$<q.length;$++){let ie=q[$],ae={target:ie.getAttribute("Target"),id:ie.getAttribute("Id"),type:ie.getAttribute("Type")};P.push(ae)}return P}function s(R){let P={};for(let V=0;V<R.length;V++){let q=R[V],$=q.getAttribute("name");0<=["Title","Designer","Description","Copyright","LicenseTerms","Rating","CreationDate","ModificationDate"].indexOf($)&&(P[$]=q.textContent)}return P}function c(R){let P={id:R.getAttribute("id"),basematerials:[]},V=R.querySelectorAll("base");for(let q=0;q<V.length;q++){let $=V[q],ie=p($);ie.index=q,P.basematerials.push(ie)}return P}function l(R){return{id:R.getAttribute("id"),path:R.getAttribute("path"),contenttype:R.getAttribute("contenttype"),tilestyleu:R.getAttribute("tilestyleu"),tilestylev:R.getAttribute("tilestylev"),filter:R.getAttribute("filter")}}function a(R){let P={id:R.getAttribute("id"),texid:R.getAttribute("texid"),displaypropertiesid:R.getAttribute("displaypropertiesid")},V=R.querySelectorAll("tex2coord"),q=[];for(let $=0;$<V.length;$++){let ie=V[$],ae=ie.getAttribute("u"),de=ie.getAttribute("v");q.push(parseFloat(ae),parseFloat(de))}return P.uvs=new Float32Array(q),P}function u(R){let P={id:R.getAttribute("id"),displaypropertiesid:R.getAttribute("displaypropertiesid")},V=R.querySelectorAll("color"),q=[],$=new _e;for(let ie=0;ie<V.length;ie++){let de=V[ie].getAttribute("color");$.setStyle(de.substring(0,7),tc),q.push($.r,$.g,$.b)}return P.colors=new Float32Array(q),P}function h(R){let P=R.children,V={};for(let q=0;q<P.length;q++){let $={type:P[q].nodeName.substring(2)};for(let ie=0;ie<P[q].attributes.length;ie++){let ae=P[q].attributes[ie];ae.specified&&($[ae.name]=ae.value)}V[P[q].getAttribute("identifier")]=$}return V}function f(R){let P={id:R.getAttribute("id"),displayname:R.getAttribute("displayname")},V=R.children,q={};for(let $=0;$<V.length;$++){let ie=V[$];if(ie.nodeName==="i:in"||ie.nodeName==="i:out")q[ie.nodeName==="i:in"?"inputs":"outputs"]=h(ie);else{let ae=ie.children,de={op:ie.nodeName.substring(2),identifier:ie.getAttribute("identifier")};for(let fe=0;fe<ae.length;fe++)de[ae[fe].nodeName.substring(2)]=h(ae[fe]);q[de.identifier]=de}}return P.operations=q,P}function d(R){let P={id:R.getAttribute("id")},V=R.querySelectorAll("pbmetallic"),q=[];for(let $=0;$<V.length;$++){let ie=V[$];q.push({name:ie.getAttribute("name"),metallicness:parseFloat(ie.getAttribute("metallicness")),roughness:parseFloat(ie.getAttribute("roughness"))})}return P.data=q,P}function p(R){let P={};return P.name=R.getAttribute("name"),P.displaycolor=R.getAttribute("displaycolor"),P.displaypropertiesid=R.getAttribute("displaypropertiesid"),P}function g(R){let P={},V=[],q=R.querySelectorAll("vertices vertex");for(let de=0;de<q.length;de++){let fe=q[de],xe=fe.getAttribute("x"),Ce=fe.getAttribute("y"),ge=fe.getAttribute("z");V.push(parseFloat(xe),parseFloat(Ce),parseFloat(ge))}P.vertices=new Float32Array(V);let $=[],ie=[],ae=R.querySelectorAll("triangles triangle");for(let de=0;de<ae.length;de++){let fe=ae[de],xe=fe.getAttribute("v1"),Ce=fe.getAttribute("v2"),ge=fe.getAttribute("v3"),st=fe.getAttribute("p1"),Ke=fe.getAttribute("p2"),nt=fe.getAttribute("p3"),Ze=fe.getAttribute("pid"),Ge={};Ge.v1=parseInt(xe,10),Ge.v2=parseInt(Ce,10),Ge.v3=parseInt(ge,10),ie.push(Ge.v1,Ge.v2,Ge.v3),st&&(Ge.p1=parseInt(st,10)),Ke&&(Ge.p2=parseInt(Ke,10)),nt&&(Ge.p3=parseInt(nt,10)),Ze&&(Ge.pid=Ze),0<Object.keys(Ge).length&&$.push(Ge)}return P.triangleProperties=$,P.triangles=new Uint32Array(ie),P}function m(R){let P=[],V=R.querySelectorAll("component");for(let q=0;q<V.length;q++){let $=V[q],ie=y($);P.push(ie)}return P}function y(R){let P={};P.objectId=R.getAttribute("objectid");let V=R.getAttribute("transform");return V&&(P.transform=_(V)),P}function _(R){let P=[];R.split(" ").forEach(function(q){P.push(parseFloat(q))});let V=new Ae;return V.set(P[0],P[3],P[6],P[9],P[1],P[4],P[7],P[10],P[2],P[5],P[8],P[11],0,0,0,1),V}function x(R){let P={type:R.getAttribute("type")},V=R.getAttribute("id");V&&(P.id=V);let q=R.getAttribute("pid");q&&(P.pid=q);let $=R.getAttribute("pindex");$&&(P.pindex=$);let ie=R.getAttribute("thumbnail");ie&&(P.thumbnail=ie);let ae=R.getAttribute("partnumber");ae&&(P.partnumber=ae);let de=R.getAttribute("name");de&&(P.name=de);let fe=R.querySelector("mesh");fe&&(P.mesh=g(fe));let xe=R.querySelector("components");return xe&&(P.components=m(xe)),P}function v(R){let P={};P.basematerials={};let V=R.querySelectorAll("basematerials");for(let xe=0;xe<V.length;xe++){let Ce=V[xe],ge=c(Ce);P.basematerials[ge.id]=ge}P.texture2d={};let q=R.querySelectorAll("texture2d");for(let xe=0;xe<q.length;xe++){let Ce=q[xe],ge=l(Ce);P.texture2d[ge.id]=ge}P.colorgroup={};let $=R.querySelectorAll("colorgroup");for(let xe=0;xe<$.length;xe++){let Ce=$[xe],ge=u(Ce);P.colorgroup[ge.id]=ge}let ie=R.querySelectorAll("implicitfunction");ie.length>0&&(P.implicitfunction={});for(let xe=0;xe<ie.length;xe++){let Ce=ie[xe],ge=f(Ce);P.implicitfunction[ge.id]=ge}P.pbmetallicdisplayproperties={};let ae=R.querySelectorAll("pbmetallicdisplayproperties");for(let xe=0;xe<ae.length;xe++){let Ce=ae[xe],ge=d(Ce);P.pbmetallicdisplayproperties[ge.id]=ge}P.texture2dgroup={};let de=R.querySelectorAll("texture2dgroup");for(let xe=0;xe<de.length;xe++){let Ce=de[xe],ge=a(Ce);P.texture2dgroup[ge.id]=ge}P.object={};let fe=R.querySelectorAll("object");for(let xe=0;xe<fe.length;xe++){let Ce=fe[xe],ge=x(Ce);P.object[ge.id]=ge}return P}function T(R){let P=[],V=R.querySelectorAll("item");for(let q=0;q<V.length;q++){let $=V[q],ie={objectId:$.getAttribute("objectid")},ae=$.getAttribute("transform");ae&&(ie.transform=_(ae)),P.push(ie)}return P}function I(R){let P={unit:R.getAttribute("unit")||"millimeter"},V=R.querySelectorAll("metadata");V&&(P.metadata=s(V));let q=R.querySelector("resources");q&&(P.resources=v(q));let $=R.querySelector("build");return $&&(P.build=T($)),P}function S(R,P,V,q){let $=R.texid,ae=V.resources.texture2d[$];if(ae){let de=q[ae.path],fe=ae.contenttype,xe=new Blob([de],{type:fe}),Ce=URL.createObjectURL(xe),ge=n.load(Ce,function(){URL.revokeObjectURL(Ce)});switch(ge.colorSpace=tc,ae.tilestyleu){case"wrap":ge.wrapS=bt;break;case"mirror":ge.wrapS=Ei;break;case"none":case"clamp":ge.wrapS=Lt;break;default:ge.wrapS=bt}switch(ae.tilestylev){case"wrap":ge.wrapT=bt;break;case"mirror":ge.wrapT=Ei;break;case"none":case"clamp":ge.wrapT=Lt;break;default:ge.wrapT=bt}switch(ae.filter){case"auto":ge.magFilter=an,ge.minFilter=Un;break;case"linear":ge.magFilter=an,ge.minFilter=an,ge.generateMipmaps=!1;break;case"nearest":ge.magFilter=ai,ge.minFilter=ai,ge.generateMipmaps=!1;break;default:ge.magFilter=an,ge.minFilter=Un}return ge}else return null}function w(R,P,V,q,$,ie,ae){let de=ae.pindex,fe={};for(let ge=0,st=P.length;ge<st;ge++){let Ke=P[ge],nt=Ke.p1!==void 0?Ke.p1:de;fe[nt]===void 0&&(fe[nt]=[]),fe[nt].push(Ke)}let xe=Object.keys(fe),Ce=[];for(let ge=0,st=xe.length;ge<st;ge++){let Ke=xe[ge],nt=fe[Ke],Ze=R.basematerials[Ke],Ge=j(Ze,q,$,ie,ae,J),z=new Ve,F=[],U=V.vertices;for(let G=0,ee=nt.length;G<ee;G++){let Q=nt[G];F.push(U[Q.v1*3+0]),F.push(U[Q.v1*3+1]),F.push(U[Q.v1*3+2]),F.push(U[Q.v2*3+0]),F.push(U[Q.v2*3+1]),F.push(U[Q.v2*3+2]),F.push(U[Q.v3*3+0]),F.push(U[Q.v3*3+1]),F.push(U[Q.v3*3+2])}z.setAttribute("position",new ve(F,3));let Z=new lt(z,Ge);Ce.push(Z)}return Ce}function E(R,P,V,q,$,ie,ae){let de=new Ve,fe=[],xe=[],Ce=V.vertices,ge=R.uvs;for(let Ze=0,Ge=P.length;Ze<Ge;Ze++){let z=P[Ze];fe.push(Ce[z.v1*3+0]),fe.push(Ce[z.v1*3+1]),fe.push(Ce[z.v1*3+2]),fe.push(Ce[z.v2*3+0]),fe.push(Ce[z.v2*3+1]),fe.push(Ce[z.v2*3+2]),fe.push(Ce[z.v3*3+0]),fe.push(Ce[z.v3*3+1]),fe.push(Ce[z.v3*3+2]),xe.push(ge[z.p1*2+0]),xe.push(ge[z.p1*2+1]),xe.push(ge[z.p2*2+0]),xe.push(ge[z.p2*2+1]),xe.push(ge[z.p3*2+0]),xe.push(ge[z.p3*2+1])}de.setAttribute("position",new ve(fe,3)),de.setAttribute("uv",new ve(xe,2));let st=j(R,q,$,ie,ae,S),Ke=new At({map:st,flatShading:!0});return new lt(de,Ke)}function D(R,P,V,q){let $=new Ve,ie=[],ae=[],de=V.vertices,fe=R.colors;for(let ge=0,st=P.length;ge<st;ge++){let Ke=P[ge],nt=Ke.v1,Ze=Ke.v2,Ge=Ke.v3;ie.push(de[nt*3+0]),ie.push(de[nt*3+1]),ie.push(de[nt*3+2]),ie.push(de[Ze*3+0]),ie.push(de[Ze*3+1]),ie.push(de[Ze*3+2]),ie.push(de[Ge*3+0]),ie.push(de[Ge*3+1]),ie.push(de[Ge*3+2]);let z=Ke.p1!==void 0?Ke.p1:q.pindex,F=Ke.p2!==void 0?Ke.p2:z,U=Ke.p3!==void 0?Ke.p3:z;ae.push(fe[z*3+0]),ae.push(fe[z*3+1]),ae.push(fe[z*3+2]),ae.push(fe[F*3+0]),ae.push(fe[F*3+1]),ae.push(fe[F*3+2]),ae.push(fe[U*3+0]),ae.push(fe[U*3+1]),ae.push(fe[U*3+2])}$.setAttribute("position",new ve(ie,3)),$.setAttribute("color",new ve(ae,3));let xe=new At({vertexColors:!0,flatShading:!0});return new lt($,xe)}function N(R){let P=new Ve;P.setIndex(new ft(R.triangles,1)),P.setAttribute("position",new ft(R.vertices,3));let V=new At({name:Je.DEFAULT_MATERIAL_NAME,color:16777215,flatShading:!0});return new lt(P,V)}function O(R,P,V,q,$,ie){let ae=Object.keys(R),de=[];for(let fe=0,xe=ae.length;fe<xe;fe++){let Ce=ae[fe],ge=R[Ce];switch(B(Ce,q)){case"material":let Ke=q.resources.basematerials[Ce],nt=w(Ke,ge,P,V,q,$,ie);for(let z=0,F=nt.length;z<F;z++)de.push(nt[z]);break;case"texture":let Ze=q.resources.texture2dgroup[Ce];de.push(E(Ze,ge,P,V,q,$,ie));break;case"vertexColors":let Ge=q.resources.colorgroup[Ce];de.push(D(Ge,ge,P,ie));break;case"default":de.push(N(P));break;default:console.error("THREE.3MFLoader: Unsupported resource type.")}}if(ie.name)for(let fe=0;fe<de.length;fe++)de[fe].name=ie.name;return de}function B(R,P){return P.resources.texture2dgroup[R]!==void 0?"texture":P.resources.basematerials[R]!==void 0?"material":P.resources.colorgroup[R]!==void 0?"vertexColors":R==="default"?"default":void 0}function k(R,P){let V={},q=R.triangleProperties,$=P.pid;for(let ie=0,ae=q.length;ie<ae;ie++){let de=q[ie],fe=de.pid!==void 0?de.pid:$;fe===void 0&&(fe="default"),V[fe]===void 0&&(V[fe]=[]),V[fe].push(de)}return V}function Y(R,P,V,q,$){let ie=new _t,ae=k(R,$),de=O(ae,R,P,V,q,$);for(let fe=0,xe=de.length;fe<xe;fe++)ie.add(de[fe]);return ie}function X(R,P,V){if(!R)return;let q=[],$=Object.keys(R);for(let ie=0;ie<$.length;ie++){let ae=$[ie];for(let de=0;de<t.availableExtensions.length;de++){let fe=t.availableExtensions[de];fe.ns===ae&&q.push(fe)}}for(let ie=0;ie<q.length;ie++){let ae=q[ie];ae.apply(V,R[ae.ns],P)}}function j(R,P,V,q,$,ie){return R.build!==void 0||(R.build=ie(R,P,V,q,$)),R.build}function J(R,P,V){let q,$=R.displaypropertiesid,ie=V.resources.pbmetallicdisplayproperties;if($!==null&&ie[$]!==void 0){let xe=ie[$].data[R.index];q=new mn({flatShading:!0,roughness:xe.roughness,metalness:xe.metallicness})}else q=new At({flatShading:!0});q.name=R.name;let ae=R.displaycolor,de=ae.substring(0,7);return q.color.setStyle(de,tc),ae.length===9&&(q.opacity=parseInt(ae.charAt(7)+ae.charAt(8),16)/255),q}function K(R,P,V,q){let $=new _t;for(let ie=0;ie<R.length;ie++){let ae=R[ie],de=P[ae.objectId];de===void 0&&(re(ae.objectId,P,V,q),de=P[ae.objectId]);let fe=de.clone(),xe=ae.transform;xe&&fe.applyMatrix4(xe),$.add(fe)}return $}function re(R,P,V,q){let $=V.resources.object[R];if($.mesh){let ie=$.mesh,ae=V.extensions,de=V.xml;X(ae,ie,de),P[$.id]=j(ie,P,V,q,$,Y)}else{let ie=$.components;P[$.id]=j(ie,P,V,q,$,K)}$.name&&(P[$.id].name=$.name),V.resources.implicitfunction&&console.warn("THREE.ThreeMFLoader: Implicit Functions are implemented in data-only.",V.resources.implicitfunction)}function se(R){let P=R.model,V=R.modelRels,q={},$=Object.keys(P),ie={};if(V)for(let ae=0,de=V.length;ae<de;ae++){let fe=V[ae],xe=fe.target.substring(1);R.texture[xe]&&(ie[fe.target]=R.texture[xe])}for(let ae=0;ae<$.length;ae++){let de=$[ae],fe=P[de],xe=Object.keys(fe.resources.object);for(let Ce=0;Ce<xe.length;Ce++){let ge=xe[Ce];re(ge,q,fe,ie)}}return q}function le(R){for(let P=0;P<R.length;P++){let V=R[P];if(V.target.split(".").pop().toLowerCase()==="model")return V}}function te(R,P){let V=new _t,q=le(P.rels),$=P.model[q.target.substring(1)].build;for(let ie=0;ie<$.length;ie++){let ae=$[ie],de=R[ae.objectId].clone(),fe=ae.transform;fe&&de.applyMatrix4(fe),V.add(de)}return V}let he=i(e),W=se(he);return te(W,he)}addExtension(e){this.availableExtensions.push(e)}};var qs=class extends Je{constructor(e){super(e)}load(e,t,n,i){let r=this,s=new Tt(r.manager);s.setPath(r.path),s.setResponseType("arraybuffer"),s.setRequestHeader(r.requestHeader),s.setWithCredentials(r.withCredentials),s.load(e,function(c){try{t(r.parse(c))}catch(l){i?i(l):console.error(l),r.manager.itemError(e)}},n,i)}parse(e){function t(v){let T=new DataView(v);if(String.fromCharCode(T.getUint8(0),T.getUint8(1))==="PK"){let E=null,D=null;console.log("THREE.AMFLoader: Loading Zip");try{E=Hs(new Uint8Array(v))}catch(N){if(N instanceof ReferenceError)return console.log("THREE.AMFLoader: fflate missing and file is compressed."),null}for(D in E)if(D.toLowerCase().slice(-4)===".amf")break;console.log("THREE.AMFLoader: Trying to load file asset: "+D),T=new DataView(E[D].buffer)}let S=new TextDecoder().decode(T),w=new DOMParser().parseFromString(S,"application/xml");return w.documentElement.nodeName.toLowerCase()!=="amf"?(console.log("THREE.AMFLoader: Error loading AMF - no AMF document found."),null):w}function n(v){let T=1,I="millimeter";v.documentElement.attributes.unit!==void 0&&(I=v.documentElement.attributes.unit.value.toLowerCase());let S={millimeter:1,inch:25.4,feet:304.8,meter:1e3,micron:.001};return S[I]!==void 0&&(T=S[I]),console.log("THREE.AMFLoader: Unit scale: "+T),T}function i(v){let T="AMF Material",I=v.attributes.id.textContent,S={r:1,g:1,b:1,a:1},w=null;for(let E=0;E<v.childNodes.length;E++){let D=v.childNodes[E];D.nodeName==="metadata"&&D.attributes.type!==void 0?D.attributes.type.value==="name"&&(T=D.textContent):D.nodeName==="color"&&(S=r(D))}return w=new At({flatShading:!0,color:new _e(S.r,S.g,S.b),name:T}),S.a!==1&&(w.transparent=!0,w.opacity=S.a),{id:I,material:w}}function r(v){let T={r:1,g:1,b:1,a:1};for(let I=0;I<v.childNodes.length;I++){let S=v.childNodes[I];S.nodeName==="r"?T.r=S.textContent:S.nodeName==="g"?T.g=S.textContent:S.nodeName==="b"?T.b=S.textContent:S.nodeName==="a"&&(T.a=S.textContent)}return T}function s(v){let T={name:"",triangles:[],materialid:null},I=v.firstElementChild;for(v.attributes.materialid!==void 0&&(T.materialId=v.attributes.materialid.nodeValue);I;){if(I.nodeName==="metadata")I.attributes.type!==void 0&&I.attributes.type.value==="name"&&(T.name=I.textContent);else if(I.nodeName==="triangle"){let S=I.getElementsByTagName("v1")[0].textContent,w=I.getElementsByTagName("v2")[0].textContent,E=I.getElementsByTagName("v3")[0].textContent;T.triangles.push(S,w,E)}I=I.nextElementSibling}return T}function c(v){let T=[],I=[],S=v.firstElementChild;for(;S;){if(S.nodeName==="vertex"){let w=S.firstElementChild;for(;w;){if(w.nodeName==="coordinates"){let E=w.getElementsByTagName("x")[0].textContent,D=w.getElementsByTagName("y")[0].textContent,N=w.getElementsByTagName("z")[0].textContent;T.push(E,D,N)}else if(w.nodeName==="normal"){let E=w.getElementsByTagName("nx")[0].textContent,D=w.getElementsByTagName("ny")[0].textContent,N=w.getElementsByTagName("nz")[0].textContent;I.push(E,D,N)}w=w.nextElementSibling}}S=S.nextElementSibling}return{vertices:T,normals:I}}function l(v){let T=v.attributes.id.textContent,I={name:"amfobject",meshes:[]},S=null,w=v.firstElementChild;for(;w;){if(w.nodeName==="metadata")w.attributes.type!==void 0&&w.attributes.type.value==="name"&&(I.name=w.textContent);else if(w.nodeName==="color")S=r(w);else if(w.nodeName==="mesh"){let E=w.firstElementChild,D={vertices:[],normals:[],volumes:[],color:S};for(;E;){if(E.nodeName==="vertices"){let N=c(E);D.normals=D.normals.concat(N.normals),D.vertices=D.vertices.concat(N.vertices)}else E.nodeName==="volume"&&D.volumes.push(s(E));E=E.nextElementSibling}I.meshes.push(D)}w=w.nextElementSibling}return{id:T,obj:I}}let a=t(e),u="",h="",f=n(a),d={},p={},g=a.documentElement.childNodes,m,y;for(m=0;m<g.length;m++){let v=g[m];if(v.nodeName==="metadata")v.attributes.type!==void 0&&(v.attributes.type.value==="name"?u=v.textContent:v.attributes.type.value==="author"&&(h=v.textContent));else if(v.nodeName==="material"){let T=i(v);d[T.id]=T.material}else if(v.nodeName==="object"){let T=l(v);p[T.id]=T.obj}}let _=new _t,x=new At({name:Je.DEFAULT_MATERIAL_NAME,color:11184895,flatShading:!0});_.name=u,_.userData.author=h,_.userData.loader="AMF";for(let v in p){let T=p[v],I=T.meshes,S=new _t;for(S.name=T.name||"",m=0;m<I.length;m++){let w=x,E=I[m],D=new ve(E.vertices,3),N=null;if(E.normals.length&&(N=new ve(E.normals,3)),E.color){let B=E.color;w=x.clone(),w.color=new _e(B.r,B.g,B.b),B.a!==1&&(w.transparent=!0,w.opacity=B.a)}let O=E.volumes;for(y=0;y<O.length;y++){let B=O[y],k=new Ve,Y=w;k.setIndex(B.triangles),k.setAttribute("position",D.clone()),N&&k.setAttribute("normal",N.clone()),d[B.materialId]!==void 0&&(Y=d[B.materialId]),k.scale(f,f,f),S.add(new lt(k,Y.clone()))}}_.add(S)}return _}};var Ys=class extends Je{constructor(e){super(e)}load(e,t,n,i){let r=this,s=new Tt(r.manager);s.setPath(r.path),s.setResponseType("arraybuffer"),s.setRequestHeader(r.requestHeader),s.setWithCredentials(r.withCredentials),s.load(e,function(c){try{t(r.parse(c))}catch(l){i?i(l):console.error(l),r.manager.itemError(e)}},n,i)}parse(e){function t(a){let u=[],h=[],f=[],d=[],p,g=/^[^\d.\s-]+/,m=/(\-?\d+\.?[\d\-\+e]*)\s+(\-?\d+\.?[\d\-\+e]*)\s+(\-?\d+\.?[\d\-\+e]*)/g,y=/^(\d+)\s+([\s\d]*)/,_=/^POINTS /,x=/^POLYGONS /,v=/^TRIANGLE_STRIPS /,T=/^POINT_DATA[ ]+(\d+)/,I=/^CELL_DATA[ ]+(\d+)/,S=/^COLOR_SCALARS[ ]+(\w+)[ ]+3/,w=/^NORMALS[ ]+(\w+)[ ]+(\w+)/,E=!1,D=!1,N=!1,O=!1,B=!1,k=!1,Y=!1,X=new _e,j=a.split(`
`);for(let K in j){let re=j[K].trim();if(re.indexOf("DATASET")===0){let se=re.split(" ")[1];if(se!=="POLYDATA")throw new Error("Unsupported DATASET type: "+se)}else if(E)for(;(p=m.exec(re))!==null&&g.exec(re)===null;){let se=parseFloat(p[1]),le=parseFloat(p[2]),te=parseFloat(p[3]);h.push(se,le,te)}else if(D){if((p=y.exec(re))!==null){let se=parseInt(p[1]),le=p[2].split(/\s+/);if(se>=3){let te=parseInt(le[0]),he=1;for(let W=0;W<se-2;++W){let R=parseInt(le[he]),P=parseInt(le[he+1]);u.push(te,R,P),he++}}}}else if(N){if((p=y.exec(re))!==null){let se=parseInt(p[1]),le=p[2].split(/\s+/);if(se>=3)for(let te=0;te<se-2;te++)if(te%2===1){let he=parseInt(le[te]),W=parseInt(le[te+2]),R=parseInt(le[te+1]);u.push(he,W,R)}else{let he=parseInt(le[te]),W=parseInt(le[te+1]),R=parseInt(le[te+2]);u.push(he,W,R)}}}else if(O||B){if(k)for(;(p=m.exec(re))!==null&&g.exec(re)===null;){let se=parseFloat(p[1]),le=parseFloat(p[2]),te=parseFloat(p[3]);X.setRGB(se,le,te,Me),f.push(X.r,X.g,X.b)}else if(Y)for(;(p=m.exec(re))!==null&&g.exec(re)===null;){let se=parseFloat(p[1]),le=parseFloat(p[2]),te=parseFloat(p[3]);d.push(se,le,te)}}x.exec(re)!==null?(D=!0,E=!1,N=!1):_.exec(re)!==null?(D=!1,E=!0,N=!1):v.exec(re)!==null?(D=!1,E=!1,N=!0):T.exec(re)!==null?(O=!0,E=!1,D=!1,N=!1):I.exec(re)!==null?(B=!0,E=!1,D=!1,N=!1):S.exec(re)!==null?(k=!0,Y=!1,E=!1,D=!1,N=!1):w.exec(re)!==null&&(Y=!0,k=!1,E=!1,D=!1,N=!1)}let J=new Ve;if(J.setIndex(u),J.setAttribute("position",new ve(h,3)),d.length===h.length&&J.setAttribute("normal",new ve(d,3)),f.length!==u.length)f.length===h.length&&J.setAttribute("color",new ve(f,3));else{J=J.toNonIndexed();let K=J.attributes.position.count/3;if(f.length===K*3){let re=[];for(let se=0;se<K;se++){let le=f[3*se+0],te=f[3*se+1],he=f[3*se+2];X.setRGB(le,te,he,Me),re.push(X.r,X.g,X.b),re.push(X.r,X.g,X.b),re.push(X.r,X.g,X.b)}J.setAttribute("color",new ve(re,3))}}return J}function n(a){let u=new Uint8Array(a),h=new DataView(a),f=[],d=[],p=[],g=0;function m(v,T){let I=T,S=v[I],w=[];for(;S!==10;)w.push(String.fromCharCode(S)),I++,S=v[I];return{start:T,end:I,next:I+1,parsedString:w.join("")}}let y,_;for(;;){if(y=m(u,g),_=y.parsedString,_.indexOf("DATASET")===0){let v=_.split(" ")[1];if(v!=="POLYDATA")throw new Error("Unsupported DATASET type: "+v)}else if(_.indexOf("POINTS")===0){let v=parseInt(_.split(" ")[1],10),T=v*4*3;f=new Float32Array(v*3);let I=y.next;for(let S=0;S<v;S++)f[3*S]=h.getFloat32(I,!1),f[3*S+1]=h.getFloat32(I+4,!1),f[3*S+2]=h.getFloat32(I+8,!1),I=I+12;y.next=y.next+T+1}else if(_.indexOf("TRIANGLE_STRIPS")===0){let v=parseInt(_.split(" ")[1],10),T=parseInt(_.split(" ")[2],10),I=T*4;p=new Uint32Array(3*T-9*v);let S=0,w=y.next;for(let E=0;E<v;E++){let D=h.getInt32(w,!1),N=[];w+=4;for(let O=0;O<D;O++)N.push(h.getInt32(w,!1)),w+=4;for(let O=0;O<D-2;O++)O%2?(p[S++]=N[O],p[S++]=N[O+2],p[S++]=N[O+1]):(p[S++]=N[O],p[S++]=N[O+1],p[S++]=N[O+2])}y.next=y.next+I+1}else if(_.indexOf("POLYGONS")===0){let v=parseInt(_.split(" ")[1],10),T=parseInt(_.split(" ")[2],10),I=T*4;p=new Uint32Array(3*T-9*v);let S=0,w=y.next;for(let E=0;E<v;E++){let D=h.getInt32(w,!1),N=[];w+=4;for(let O=0;O<D;O++)N.push(h.getInt32(w,!1)),w+=4;for(let O=1;O<D-1;O++)p[S++]=N[0],p[S++]=N[O],p[S++]=N[O+1]}y.next=y.next+I+1}else if(_.indexOf("POINT_DATA")===0){let v=parseInt(_.split(" ")[1],10);y=m(u,y.next);let T=v*4*3;d=new Float32Array(v*3);let I=y.next;for(let S=0;S<v;S++)d[3*S]=h.getFloat32(I,!1),d[3*S+1]=h.getFloat32(I+4,!1),d[3*S+2]=h.getFloat32(I+8,!1),I+=12;y.next=y.next+T}if(g=y.next,g>=u.byteLength)break}let x=new Ve;return x.setIndex(new ft(p,1)),x.setAttribute("position",new ft(f,3)),d.length===f.length&&x.setAttribute("normal",new ft(d,3)),x}function i(a,u){let h=a.length,f=new Float32Array(h+u.length);return f.set(a),f.set(u,h),f}function r(a,u){let h=a.length,f=new Int32Array(h+u.length);return f.set(a),f.set(u,h),f}function s(a){function u(x){let v={};if(x.nodeType===1){if(x.attributes&&x.attributes.length>0){v.attributes={};for(let T=0;T<x.attributes.length;T++){let I=x.attributes.item(T);v.attributes[I.nodeName]=I.nodeValue.trim()}}}else x.nodeType===3&&(v=x.nodeValue.trim());if(x.hasChildNodes())for(let T=0;T<x.childNodes.length;T++){let I=x.childNodes.item(T),S=I.nodeName;if(typeof v[S]>"u"){let w=u(I);w!==""&&(Array.isArray(w["#text"])&&(w["#text"]=w["#text"][0]),v[S]=w)}else{if(typeof v[S].push>"u"){let E=v[S];v[S]=[E]}let w=u(I);w!==""&&(Array.isArray(w["#text"])&&(w["#text"]=w["#text"][0]),v[S].push(w))}}return v}function h(x){let v=typeof Uint8Array<"u"?Uint8Array:Array,T=[],I="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";for(let k=0,Y=I.length;k<Y;++k)T[I.charCodeAt(k)]=k;T[45]=62,T[95]=63;let S=x.length;if(S%4>0)throw new Error("Invalid string. Length must be a multiple of 4");let w=x[S-2]==="="?2:x[S-1]==="="?1:0,E=new v(S*3/4-w),D=w>0?S-4:S,N=0,O,B;for(O=0,B=0;O<D;O+=4,B+=3){let k=T[x.charCodeAt(O)]<<18|T[x.charCodeAt(O+1)]<<12|T[x.charCodeAt(O+2)]<<6|T[x.charCodeAt(O+3)];E[N++]=(k&16711680)>>16,E[N++]=(k&65280)>>8,E[N++]=k&255}if(w===2){let k=T[x.charCodeAt(O)]<<2|T[x.charCodeAt(O+1)]>>4;E[N++]=k&255}else if(w===1){let k=T[x.charCodeAt(O)]<<10|T[x.charCodeAt(O+1)]<<4|T[x.charCodeAt(O+2)]>>2;E[N++]=k>>8&255,E[N++]=k&255}return E}function f(x,v){let T=0;g.attributes.header_type==="UInt64"?T=8:g.attributes.header_type==="UInt32"&&(T=4);let I,S;if(x.attributes.format==="binary"&&v){x.attributes.type==="Float32"?I=new Float32Array:(x.attributes.type==="Int32"||x.attributes.type==="Int64")&&(I=new Int32Array);let w=x["#text"],E=Array.isArray(w)?w[0]:w,D=h(E),N=8,O=D[0];for(let J=1;J<T-1;J++)O=O|D[J]<<J*N;let B=(O+3)*T,k=B%3>0?3-B%3:0;B=B+k;let Y=[],X=B;Y.push(X);let j=3*T;for(let J=0;J<O;J++){let K=D[J*T+j];for(let re=1;re<T-1;re++)K=K|D[J*T+j+re]<<re*N;X=X+K,Y.push(X)}for(let J=0;J<Y.length-1;J++)S=Gs(D.slice(Y[J],Y[J+1])).buffer,x.attributes.type==="Float32"?(S=new Float32Array(S),I=i(I,S)):(x.attributes.type==="Int32"||x.attributes.type==="Int64")&&(S=new Int32Array(S),I=r(I,S));delete x["#text"],x.attributes.type==="Int64"&&x.attributes.format==="binary"&&(I=I.filter(function(J,K){if(K%2!==1)return!0}))}else x.attributes.format==="binary"&&!v?(S=h(x["#text"]),S=S.slice(T).buffer):x["#text"]?S=x["#text"].split(/\s+/).filter(function(w){if(w!=="")return w}):S=new Int32Array(0).buffer,delete x["#text"],x.attributes.type==="Float32"?I=new Float32Array(S):x.attributes.type==="Int32"?I=new Int32Array(S):x.attributes.type==="Int64"&&(I=new Int32Array(S),x.attributes.format==="binary"&&(I=I.filter(function(w,E){if(E%2!==1)return!0})));return I}let p=new DOMParser().parseFromString(a,"application/xml").documentElement,g=u(p),m=[],y=[],_=[];if(g.AppendedData){let x=g.AppendedData["#text"].slice(1),v=g.PolyData.Piece,T=["PointData","CellData","Points","Verts","Lines","Strips","Polys"],I=0,S=T.map(w=>{let E=v[w];return E&&E.DataArray?(Array.isArray(E.DataArray)?E.DataArray:[E.DataArray]).map(N=>N.attributes.offset):[]}).flat();for(let w of T){let E=v[w];if(E&&E.DataArray)if(Array.isArray(E.DataArray))for(let D of E.DataArray)D["#text"]=x.slice(S[I],S[I+1]),D.attributes.format="binary",I++;else E.DataArray["#text"]=x.slice(S[I],S[I+1]),E.DataArray.attributes.format="binary",I++}}if(g.PolyData){let x=g.PolyData.Piece,v=g.attributes.hasOwnProperty("compressor"),T=["PointData","Points","Strips","Polys"],I=0,S=T.length;for(;I<S;){let E=x[T[I]];if(E&&E.DataArray){let D;Array.isArray(E.DataArray)?D=E.DataArray:D=[E.DataArray];let N=0,O=D.length;for(;N<O;)"#text"in D[N]&&D[N]["#text"].length>0&&(D[N].text=f(D[N],v)),N++;switch(T[I]){case"PointData":{let B=parseInt(x.attributes.NumberOfPoints),k=E.attributes.Normals;if(B>0){for(let Y=0,X=D.length;Y<X;Y++)if(k===D[Y].attributes.Name){let j=D[Y].attributes.NumberOfComponents;y=new Float32Array(B*j),y.set(D[Y].text,0)}}}break;case"Points":{let B=parseInt(x.attributes.NumberOfPoints);if(B>0){let k=E.DataArray.attributes.NumberOfComponents;m=new Float32Array(B*k),m.set(E.DataArray.text,0)}}break;case"Strips":{let B=parseInt(x.attributes.NumberOfStrips);if(B>0){let k=new Int32Array(E.DataArray[0].text.length),Y=new Int32Array(E.DataArray[1].text.length);k.set(E.DataArray[0].text,0),Y.set(E.DataArray[1].text,0);let X=B+k.length;_=new Uint32Array(3*X-9*B);let j=0;for(let J=0,K=B;J<K;J++){let re=[];for(let se=0,le=Y[J],te=0;se<le-te;se++)re.push(k[se]),J>0&&(te=Y[J-1]);for(let se=0,le=Y[J],te=0;se<le-te-2;se++)se%2?(_[j++]=re[se],_[j++]=re[se+2],_[j++]=re[se+1]):(_[j++]=re[se],_[j++]=re[se+1],_[j++]=re[se+2]),J>0&&(te=Y[J-1])}}}break;case"Polys":{let B=parseInt(x.attributes.NumberOfPolys);if(B>0){let k=new Int32Array(E.DataArray[0].text.length),Y=new Int32Array(E.DataArray[1].text.length);k.set(E.DataArray[0].text,0),Y.set(E.DataArray[1].text,0);let X=B+k.length;_=new Uint32Array(3*X-9*B);let j=0,J=0,K=0,re=0,se=B;for(;K<se;){let le=[],te=0,he=Y[K];for(;te<he-re;)le.push(k[J++]),te++;let W=1;for(;W<he-re-1;)_[j++]=le[0],_[j++]=le[W],_[j++]=le[W+1],W++;K++,re=Y[K-1]}}}break;default:break}}I++}let w=new Ve;return w.setIndex(new ft(_,1)),w.setAttribute("position",new ft(m,3)),y.length===m.length&&w.setAttribute("normal",new ft(y,3)),w}else throw new Error("Unsupported DATASET type")}let c=new TextDecoder,l=c.decode(new Uint8Array(e,0,250)).split(`
`);return l[0].indexOf("xml")!==-1?s(c.decode(e)):l[2].includes("ASCII")?t(c.decode(e)):n(e)}};var kr=class extends Cs{constructor(e){super(e)}parse(e){function t(X){switch(X.image_type){case f:case g:if(X.colormap_length>256||X.colormap_size!==24||X.colormap_type!==1)throw new Error("THREE.TGALoader: Invalid type colormap data for indexed type.");break;case d:case p:case m:case y:if(X.colormap_type)throw new Error("THREE.TGALoader: Invalid type colormap data for colormap type.");break;case h:throw new Error("THREE.TGALoader: No data.");default:throw new Error("THREE.TGALoader: Invalid type "+X.image_type)}if(X.width<=0||X.height<=0)throw new Error("THREE.TGALoader: Invalid image size.");if(X.pixel_size!==8&&X.pixel_size!==16&&X.pixel_size!==24&&X.pixel_size!==32)throw new Error("THREE.TGALoader: Invalid pixel size "+X.pixel_size)}function n(X,j,J,K,re){let se,le,te=J.pixel_size>>3,he=J.width*J.height*te;if(j&&(le=re.subarray(K,K+=J.colormap_length*(J.colormap_size>>3))),X){se=new Uint8Array(he);let W,R,P,V=0,q=new Uint8Array(te);for(;V<he;)if(W=re[K++],R=(W&127)+1,W&128){for(P=0;P<te;++P)q[P]=re[K++];for(P=0;P<R;++P)se.set(q,V+P*te);V+=te*R}else{for(R*=te,P=0;P<R;++P)se[V+P]=re[K++];V+=R}}else se=re.subarray(K,K+=j?J.width*J.height:he);return{pixel_data:se,palettes:le}}function i(X,j,J,K,re,se,le,te,he){let W=he,R,P=0,V,q,$=D.width;for(q=j;q!==K;q+=J)for(V=re;V!==le;V+=se,P++)R=te[P],X[(V+$*q)*4+3]=255,X[(V+$*q)*4+2]=W[R*3+0],X[(V+$*q)*4+1]=W[R*3+1],X[(V+$*q)*4+0]=W[R*3+2];return X}function r(X,j,J,K,re,se,le,te){let he,W=0,R,P,V=D.width;for(P=j;P!==K;P+=J)for(R=re;R!==le;R+=se,W+=2)he=te[W+0]+(te[W+1]<<8),X[(R+V*P)*4+0]=(he&31744)>>7,X[(R+V*P)*4+1]=(he&992)>>2,X[(R+V*P)*4+2]=(he&31)<<3,X[(R+V*P)*4+3]=he&32768?0:255;return X}function s(X,j,J,K,re,se,le,te){let he=0,W,R,P=D.width;for(R=j;R!==K;R+=J)for(W=re;W!==le;W+=se,he+=3)X[(W+P*R)*4+3]=255,X[(W+P*R)*4+2]=te[he+0],X[(W+P*R)*4+1]=te[he+1],X[(W+P*R)*4+0]=te[he+2];return X}function c(X,j,J,K,re,se,le,te){let he=0,W,R,P=D.width;for(R=j;R!==K;R+=J)for(W=re;W!==le;W+=se,he+=4)X[(W+P*R)*4+2]=te[he+0],X[(W+P*R)*4+1]=te[he+1],X[(W+P*R)*4+0]=te[he+2],X[(W+P*R)*4+3]=te[he+3];return X}function l(X,j,J,K,re,se,le,te){let he,W=0,R,P,V=D.width;for(P=j;P!==K;P+=J)for(R=re;R!==le;R+=se,W++)he=te[W],X[(R+V*P)*4+0]=he,X[(R+V*P)*4+1]=he,X[(R+V*P)*4+2]=he,X[(R+V*P)*4+3]=255;return X}function a(X,j,J,K,re,se,le,te){let he=0,W,R,P=D.width;for(R=j;R!==K;R+=J)for(W=re;W!==le;W+=se,he+=2)X[(W+P*R)*4+0]=te[he+0],X[(W+P*R)*4+1]=te[he+0],X[(W+P*R)*4+2]=te[he+0],X[(W+P*R)*4+3]=te[he+1];return X}function u(X,j,J,K,re){let se,le,te,he,W,R;switch((D.flags&_)>>x){default:case I:se=0,te=1,W=j,le=0,he=1,R=J;break;case v:se=0,te=1,W=j,le=J-1,he=-1,R=-1;break;case S:se=j-1,te=-1,W=-1,le=0,he=1,R=J;break;case T:se=j-1,te=-1,W=-1,le=J-1,he=-1,R=-1;break}if(B)switch(D.pixel_size){case 8:l(X,le,he,R,se,te,W,K);break;case 16:a(X,le,he,R,se,te,W,K);break;default:throw new Error("THREE.TGALoader: Format not supported.")}else switch(D.pixel_size){case 8:i(X,le,he,R,se,te,W,K,re);break;case 16:r(X,le,he,R,se,te,W,K);break;case 24:s(X,le,he,R,se,te,W,K);break;case 32:c(X,le,he,R,se,te,W,K);break;default:throw new Error("THREE.TGALoader: Format not supported.")}return X}let h=0,f=1,d=2,p=3,g=9,m=10,y=11,_=48,x=4,v=0,T=1,I=2,S=3;if(e.length<19)throw new Error("THREE.TGALoader: Not enough data to contain header.");let w=0,E=new Uint8Array(e),D={id_length:E[w++],colormap_type:E[w++],image_type:E[w++],colormap_index:E[w++]|E[w++]<<8,colormap_length:E[w++]|E[w++]<<8,colormap_size:E[w++],origin:[E[w++]|E[w++]<<8,E[w++]|E[w++]<<8],width:E[w++]|E[w++]<<8,height:E[w++]|E[w++]<<8,pixel_size:E[w++],flags:E[w++]};if(t(D),D.id_length+w>e.length)throw new Error("THREE.TGALoader: No data.");w+=D.id_length;let N=!1,O=!1,B=!1;switch(D.image_type){case g:N=!0,O=!0;break;case f:O=!0;break;case m:N=!0;break;case d:break;case y:N=!0,B=!0;break;case p:B=!0;break}let k=new Uint8Array(D.width*D.height*4),Y=n(N,O,D,w,E);return u(k,D.width,D.height,Y.pixel_data,Y.palettes),{data:k,width:D.width,height:D.height,flipY:!0,generateMipmaps:!0,minFilter:Un}}};var js=class extends Je{load(e,t,n,i){let r=this,s=r.path===""?Vt.extractUrlBase(e):r.path,c=new Tt(r.manager);c.setPath(r.path),c.setRequestHeader(r.requestHeader),c.setWithCredentials(r.withCredentials),c.load(e,function(l){try{t(r.parse(l,s))}catch(a){i?i(a):console.error(a),r.manager.itemError(e)}},n,i)}parse(e,t){function n(A,b){let C=[],M=A.childNodes;for(let L=0,oe=M.length;L<oe;L++){let ue=M[L];ue.nodeName===b&&C.push(ue)}return C}function i(A){if(A.length===0)return[];let b=A.trim().split(/\s+/),C=new Array(b.length);for(let M=0,L=b.length;M<L;M++)C[M]=b[M];return C}function r(A){if(A.length===0)return[];let b=A.trim().split(/\s+/),C=new Array(b.length);for(let M=0,L=b.length;M<L;M++)C[M]=parseFloat(b[M]);return C}function s(A){if(A.length===0)return[];let b=A.trim().split(/\s+/),C=new Array(b.length);for(let M=0,L=b.length;M<L;M++)C[M]=parseInt(b[M]);return C}function c(A){return A.substring(1)}function l(){return"three_default_"+Yu++}function a(A){return Object.keys(A).length===0}function u(A){return{unit:h(n(A,"unit")[0]),upAxis:f(n(A,"up_axis")[0])}}function h(A){return A!==void 0&&A.hasAttribute("meter")===!0?parseFloat(A.getAttribute("meter")):1}function f(A){return A!==void 0?A.textContent:"Y_UP"}function d(A,b,C,M){let L=n(A,b)[0];if(L!==void 0){let oe=n(L,C);for(let ue=0;ue<oe.length;ue++)M(oe[ue])}}function p(A,b){for(let C in A){let M=A[C];M.build=b(A[C])}}function g(A,b){return A.build!==void 0||(A.build=b(A)),A.build}function m(A){let b={sources:{},samplers:{},channels:{}},C=!1;for(let M=0,L=A.childNodes.length;M<L;M++){let oe=A.childNodes[M];if(oe.nodeType!==1)continue;let ue;switch(oe.nodeName){case"source":ue=oe.getAttribute("id"),b.sources[ue]=gt(oe);break;case"sampler":ue=oe.getAttribute("id"),b.samplers[ue]=y(oe);break;case"channel":ue=oe.getAttribute("target"),b.channels[ue]=_(oe);break;case"animation":m(oe),C=!0;break;default:console.log(oe)}}C===!1&&(Be.animations[A.getAttribute("id")||wt.generateUUID()]=b)}function y(A){let b={inputs:{}};for(let C=0,M=A.childNodes.length;C<M;C++){let L=A.childNodes[C];if(L.nodeType===1)switch(L.nodeName){case"input":let oe=c(L.getAttribute("source")),ue=L.getAttribute("semantic");b.inputs[ue]=oe;break}}return b}function _(A){let b={},M=A.getAttribute("target").split("/"),L=M.shift(),oe=M.shift(),ue=oe.indexOf("(")!==-1,we=oe.indexOf(".")!==-1;if(we)M=oe.split("."),oe=M.shift(),b.member=M.shift();else if(ue){let be=oe.split("(");oe=be.shift();for(let Te=0;Te<be.length;Te++)be[Te]=parseInt(be[Te].replace(/\)/,""));b.indices=be}return b.id=L,b.sid=oe,b.arraySyntax=ue,b.memberSyntax=we,b.sampler=c(A.getAttribute("source")),b}function x(A){let b=[],C=A.channels,M=A.samplers,L=A.sources;for(let oe in C)if(C.hasOwnProperty(oe)){let ue=C[oe],we=M[ue.sampler],be=we.inputs.INPUT,Te=we.inputs.OUTPUT,Oe=L[be],me=L[Te],Le=T(ue,Oe,me);D(Le,b)}return b}function v(A){return g(Be.animations[A],x)}function T(A,b,C){let M=Be.nodes[A.id],L=Oi(M.id),oe=M.transforms[A.sid],ue=M.matrix.clone().transpose(),we,be,Te,Oe,me,Le,Ie={};switch(oe){case"matrix":for(Te=0,Oe=b.array.length;Te<Oe;Te++)if(we=b.array[Te],be=Te*C.stride,Ie[we]===void 0&&(Ie[we]={}),A.arraySyntax===!0){let Ct=C.array[be],vt=A.indices[0]+4*A.indices[1];Ie[we][vt]=Ct}else for(me=0,Le=C.stride;me<Le;me++)Ie[we][me]=C.array[be+me];break;case"translate":console.warn('THREE.ColladaLoader: Animation transform type "%s" not yet implemented.',oe);break;case"rotate":console.warn('THREE.ColladaLoader: Animation transform type "%s" not yet implemented.',oe);break;case"scale":console.warn('THREE.ColladaLoader: Animation transform type "%s" not yet implemented.',oe);break}let Ue=I(Ie,ue);return{name:L.uuid,keyframes:Ue}}function I(A,b){let C=[];for(let L in A)C.push({time:parseFloat(L),value:A[L]});C.sort(M);for(let L=0;L<16;L++)N(C,L,b.elements[L]);return C;function M(L,oe){return L.time-oe.time}}let S=new H,w=new H,E=new Mt;function D(A,b){let C=A.keyframes,M=A.name,L=[],oe=[],ue=[],we=[];for(let be=0,Te=C.length;be<Te;be++){let Oe=C[be],me=Oe.time,Le=Oe.value;rn.fromArray(Le).transpose(),rn.decompose(S,E,w),L.push(me),oe.push(S.x,S.y,S.z),ue.push(E.x,E.y,E.z,E.w),we.push(w.x,w.y,w.z)}return oe.length>0&&b.push(new tn(M+".position",L,oe)),ue.length>0&&b.push(new en(M+".quaternion",L,ue)),we.length>0&&b.push(new tn(M+".scale",L,we)),b}function N(A,b,C){let M,L=!0,oe,ue;for(oe=0,ue=A.length;oe<ue;oe++)M=A[oe],M.value[b]===void 0?M.value[b]=null:L=!1;if(L===!0)for(oe=0,ue=A.length;oe<ue;oe++)M=A[oe],M.value[b]=C;else O(A,b)}function O(A,b){let C,M;for(let L=0,oe=A.length;L<oe;L++){let ue=A[L];if(ue.value[b]===null){if(C=B(A,L,b),M=k(A,L,b),C===null){ue.value[b]=M.value[b];continue}if(M===null){ue.value[b]=C.value[b];continue}Y(ue,C,M,b)}}}function B(A,b,C){for(;b>=0;){let M=A[b];if(M.value[C]!==null)return M;b--}return null}function k(A,b,C){for(;b<A.length;){let M=A[b];if(M.value[C]!==null)return M;b++}return null}function Y(A,b,C,M){if(C.time-b.time===0){A.value[M]=b.value[M];return}A.value[M]=(A.time-b.time)*(C.value[M]-b.value[M])/(C.time-b.time)+b.value[M]}function X(A){let b={name:A.getAttribute("id")||"default",start:parseFloat(A.getAttribute("start")||0),end:parseFloat(A.getAttribute("end")||0),animations:[]};for(let C=0,M=A.childNodes.length;C<M;C++){let L=A.childNodes[C];if(L.nodeType===1)switch(L.nodeName){case"instance_animation":b.animations.push(c(L.getAttribute("url")));break}}Be.clips[A.getAttribute("id")]=b}function j(A){let b=[],C=A.name,M=A.end-A.start||-1,L=A.animations;for(let oe=0,ue=L.length;oe<ue;oe++){let we=v(L[oe]);for(let be=0,Te=we.length;be<Te;be++)b.push(we[be])}return new jn(C,M,b)}function J(A){return g(Be.clips[A],j)}function K(A){let b={};for(let C=0,M=A.childNodes.length;C<M;C++){let L=A.childNodes[C];if(L.nodeType===1)switch(L.nodeName){case"skin":b.id=c(L.getAttribute("source")),b.skin=re(L);break;case"morph":b.id=c(L.getAttribute("source")),console.warn("THREE.ColladaLoader: Morph target animation not supported yet.");break}}Be.controllers[A.getAttribute("id")]=b}function re(A){let b={sources:{}};for(let C=0,M=A.childNodes.length;C<M;C++){let L=A.childNodes[C];if(L.nodeType===1)switch(L.nodeName){case"bind_shape_matrix":b.bindShapeMatrix=r(L.textContent);break;case"source":let oe=L.getAttribute("id");b.sources[oe]=gt(L);break;case"joints":b.joints=se(L);break;case"vertex_weights":b.vertexWeights=le(L);break}}return b}function se(A){let b={inputs:{}};for(let C=0,M=A.childNodes.length;C<M;C++){let L=A.childNodes[C];if(L.nodeType===1)switch(L.nodeName){case"input":let oe=L.getAttribute("semantic"),ue=c(L.getAttribute("source"));b.inputs[oe]=ue;break}}return b}function le(A){let b={inputs:{}};for(let C=0,M=A.childNodes.length;C<M;C++){let L=A.childNodes[C];if(L.nodeType===1)switch(L.nodeName){case"input":let oe=L.getAttribute("semantic"),ue=c(L.getAttribute("source")),we=parseInt(L.getAttribute("offset"));b.inputs[oe]={id:ue,offset:we};break;case"vcount":b.vcount=s(L.textContent);break;case"v":b.v=s(L.textContent);break}}return b}function te(A){let b={id:A.id},C=Be.geometries[b.id];return A.skin!==void 0&&(b.skin=he(A.skin),C.sources.skinIndices=b.skin.indices,C.sources.skinWeights=b.skin.weights),b}function he(A){let C={joints:[],indices:{array:[],stride:4},weights:{array:[],stride:4}},M=A.sources,L=A.vertexWeights,oe=L.vcount,ue=L.v,we=L.inputs.JOINT.offset,be=L.inputs.WEIGHT.offset,Te=A.sources[A.joints.inputs.JOINT],Oe=A.sources[A.joints.inputs.INV_BIND_MATRIX],me=M[L.inputs.WEIGHT.id].array,Le=0,Ie,Ue,De;for(Ie=0,De=oe.length;Ie<De;Ie++){let vt=oe[Ie],at=[];for(Ue=0;Ue<vt;Ue++){let ct=ue[Le+we],zn=ue[Le+be],Jt=me[zn];at.push({index:ct,weight:Jt}),Le+=2}for(at.sort(Ct),Ue=0;Ue<4;Ue++){let ct=at[Ue];ct!==void 0?(C.indices.array.push(ct.index),C.weights.array.push(ct.weight)):(C.indices.array.push(0),C.weights.array.push(0))}}for(A.bindShapeMatrix?C.bindMatrix=new Ae().fromArray(A.bindShapeMatrix).transpose():C.bindMatrix=new Ae().identity(),Ie=0,De=Te.array.length;Ie<De;Ie++){let vt=Te.array[Ie],at=new Ae().fromArray(Oe.array,Ie*Oe.stride).transpose();C.joints.push({name:vt,boneInverse:at})}return C;function Ct(vt,at){return at.weight-vt.weight}}function W(A){return g(Be.controllers[A],te)}function R(A){let b={init_from:n(A,"init_from")[0].textContent};Be.images[A.getAttribute("id")]=b}function P(A){return A.build!==void 0?A.build:A.init_from}function V(A){let b=Be.images[A];return b!==void 0?g(b,P):(console.warn("THREE.ColladaLoader: Couldn't find image with ID:",A),null)}function q(A){let b={};for(let C=0,M=A.childNodes.length;C<M;C++){let L=A.childNodes[C];if(L.nodeType===1)switch(L.nodeName){case"profile_COMMON":b.profile=$(L);break}}Be.effects[A.getAttribute("id")]=b}function $(A){let b={surfaces:{},samplers:{}};for(let C=0,M=A.childNodes.length;C<M;C++){let L=A.childNodes[C];if(L.nodeType===1)switch(L.nodeName){case"newparam":ie(L,b);break;case"technique":b.technique=fe(L);break;case"extra":b.extra=nt(L);break}}return b}function ie(A,b){let C=A.getAttribute("sid");for(let M=0,L=A.childNodes.length;M<L;M++){let oe=A.childNodes[M];if(oe.nodeType===1)switch(oe.nodeName){case"surface":b.surfaces[C]=ae(oe);break;case"sampler2D":b.samplers[C]=de(oe);break}}}function ae(A){let b={};for(let C=0,M=A.childNodes.length;C<M;C++){let L=A.childNodes[C];if(L.nodeType===1)switch(L.nodeName){case"init_from":b.init_from=L.textContent;break}}return b}function de(A){let b={};for(let C=0,M=A.childNodes.length;C<M;C++){let L=A.childNodes[C];if(L.nodeType===1)switch(L.nodeName){case"source":b.source=L.textContent;break}}return b}function fe(A){let b={};for(let C=0,M=A.childNodes.length;C<M;C++){let L=A.childNodes[C];if(L.nodeType===1)switch(L.nodeName){case"constant":case"lambert":case"blinn":case"phong":b.type=L.nodeName,b.parameters=xe(L);break;case"extra":b.extra=nt(L);break}}return b}function xe(A){let b={};for(let C=0,M=A.childNodes.length;C<M;C++){let L=A.childNodes[C];if(L.nodeType===1)switch(L.nodeName){case"emission":case"diffuse":case"specular":case"bump":case"ambient":case"shininess":case"transparency":b[L.nodeName]=Ce(L);break;case"transparent":b[L.nodeName]={opaque:L.hasAttribute("opaque")?L.getAttribute("opaque"):"A_ONE",data:Ce(L)};break}}return b}function Ce(A){let b={};for(let C=0,M=A.childNodes.length;C<M;C++){let L=A.childNodes[C];if(L.nodeType===1)switch(L.nodeName){case"color":b[L.nodeName]=r(L.textContent);break;case"float":b[L.nodeName]=parseFloat(L.textContent);break;case"texture":b[L.nodeName]={id:L.getAttribute("texture"),extra:ge(L)};break}}return b}function ge(A){let b={technique:{}};for(let C=0,M=A.childNodes.length;C<M;C++){let L=A.childNodes[C];if(L.nodeType===1)switch(L.nodeName){case"extra":st(L,b);break}}return b}function st(A,b){for(let C=0,M=A.childNodes.length;C<M;C++){let L=A.childNodes[C];if(L.nodeType===1)switch(L.nodeName){case"technique":Ke(L,b);break}}}function Ke(A,b){for(let C=0,M=A.childNodes.length;C<M;C++){let L=A.childNodes[C];if(L.nodeType===1)switch(L.nodeName){case"repeatU":case"repeatV":case"offsetU":case"offsetV":b.technique[L.nodeName]=parseFloat(L.textContent);break;case"wrapU":case"wrapV":L.textContent.toUpperCase()==="TRUE"?b.technique[L.nodeName]=1:L.textContent.toUpperCase()==="FALSE"?b.technique[L.nodeName]=0:b.technique[L.nodeName]=parseInt(L.textContent);break;case"bump":b[L.nodeName]=Ge(L);break}}}function nt(A){let b={};for(let C=0,M=A.childNodes.length;C<M;C++){let L=A.childNodes[C];if(L.nodeType===1)switch(L.nodeName){case"technique":b.technique=Ze(L);break}}return b}function Ze(A){let b={};for(let C=0,M=A.childNodes.length;C<M;C++){let L=A.childNodes[C];if(L.nodeType===1)switch(L.nodeName){case"double_sided":b[L.nodeName]=parseInt(L.textContent);break;case"bump":b[L.nodeName]=Ge(L);break}}return b}function Ge(A){let b={};for(let C=0,M=A.childNodes.length;C<M;C++){let L=A.childNodes[C];if(L.nodeType===1)switch(L.nodeName){case"texture":b[L.nodeName]={id:L.getAttribute("texture"),texcoord:L.getAttribute("texcoord"),extra:ge(L)};break}}return b}function z(A){return A}function F(A){return g(Be.effects[A],z)}function U(A){let b={name:A.getAttribute("name")};for(let C=0,M=A.childNodes.length;C<M;C++){let L=A.childNodes[C];if(L.nodeType===1)switch(L.nodeName){case"instance_effect":b.url=c(L.getAttribute("url"));break}}Be.materials[A.getAttribute("id")]=b}function Z(A){let b,C=A.slice((A.lastIndexOf(".")-1>>>0)+2);switch(C=C.toLowerCase(),C){case"tga":b=co;break;default:b=Ac}return b}function G(A){let b=F(A.url),C=b.profile.technique,M;switch(C.type){case"phong":case"blinn":M=new At;break;case"lambert":M=new rr;break;default:M=new Gt;break}M.name=A.name||"";function L(be,Te=null){let Oe=b.profile.samplers[be.id],me=null;if(Oe!==void 0){let Le=b.profile.surfaces[Oe.source];me=V(Le.init_from)}else console.warn("THREE.ColladaLoader: Undefined sampler. Access image directly (see #12530)."),me=V(be.id);if(me!==null){let Le=Z(me);if(Le!==void 0){let Ie=Le.load(me),Ue=be.extra;if(Ue!==void 0&&Ue.technique!==void 0&&a(Ue.technique)===!1){let De=Ue.technique;Ie.wrapS=De.wrapU?bt:Lt,Ie.wrapT=De.wrapV?bt:Lt,Ie.offset.set(De.offsetU||0,De.offsetV||0),Ie.repeat.set(De.repeatU||1,De.repeatV||1)}else Ie.wrapS=bt,Ie.wrapT=bt;return Te!==null&&(Ie.colorSpace=Te),Ie}else return console.warn("THREE.ColladaLoader: Loader for texture %s not found.",me),null}else return console.warn("THREE.ColladaLoader: Couldn't create texture with ID:",be.id),null}let oe=C.parameters;for(let be in oe){let Te=oe[be];switch(be){case"diffuse":Te.color&&M.color.fromArray(Te.color),Te.texture&&(M.map=L(Te.texture,Me));break;case"specular":Te.color&&M.specular&&M.specular.fromArray(Te.color),Te.texture&&(M.specularMap=L(Te.texture));break;case"bump":Te.texture&&(M.normalMap=L(Te.texture));break;case"ambient":Te.texture&&(M.lightMap=L(Te.texture,Me));break;case"shininess":Te.float&&M.shininess&&(M.shininess=Te.float);break;case"emission":Te.color&&M.emissive&&M.emissive.fromArray(Te.color),Te.texture&&(M.emissiveMap=L(Te.texture,Me));break}}tt.toWorkingColorSpace(M.color,Me),M.specular&&tt.toWorkingColorSpace(M.specular,Me),M.emissive&&tt.toWorkingColorSpace(M.emissive,Me);let ue=oe.transparent,we=oe.transparency;if(we===void 0&&ue&&(we={float:1}),ue===void 0&&we&&(ue={opaque:"A_ONE",data:{color:[1,1,1,1]}}),ue&&we)if(ue.data.texture)M.transparent=!0;else{let be=ue.data.color;switch(ue.opaque){case"A_ONE":M.opacity=be[3]*we.float;break;case"RGB_ZERO":M.opacity=1-be[0]*we.float;break;case"A_ZERO":M.opacity=1-be[3]*we.float;break;case"RGB_ONE":M.opacity=be[0]*we.float;break;default:console.warn('THREE.ColladaLoader: Invalid opaque type "%s" of transparent tag.',ue.opaque)}M.opacity<1&&(M.transparent=!0)}if(C.extra!==void 0&&C.extra.technique!==void 0){let be=C.extra.technique;for(let Te in be){let Oe=be[Te];switch(Te){case"double_sided":M.side=Oe===1?yn:wn;break;case"bump":M.normalMap=L(Oe.texture),M.normalScale=new ze(1,1);break}}}return M}function ee(A){return g(Be.materials[A],G)}function Q(A){let b={name:A.getAttribute("name")};for(let C=0,M=A.childNodes.length;C<M;C++){let L=A.childNodes[C];if(L.nodeType===1)switch(L.nodeName){case"optics":b.optics=ne(L);break}}Be.cameras[A.getAttribute("id")]=b}function ne(A){for(let b=0;b<A.childNodes.length;b++){let C=A.childNodes[b];switch(C.nodeName){case"technique_common":return ce(C)}}return{}}function ce(A){let b={};for(let C=0;C<A.childNodes.length;C++){let M=A.childNodes[C];switch(M.nodeName){case"perspective":case"orthographic":b.technique=M.nodeName,b.parameters=pe(M);break}}return b}function pe(A){let b={};for(let C=0;C<A.childNodes.length;C++){let M=A.childNodes[C];switch(M.nodeName){case"xfov":case"yfov":case"xmag":case"ymag":case"znear":case"zfar":case"aspect_ratio":b[M.nodeName]=parseFloat(M.textContent);break}}return b}function ye(A){let b;switch(A.optics.technique){case"perspective":b=new Rn(A.optics.parameters.yfov,A.optics.parameters.aspect_ratio,A.optics.parameters.znear,A.optics.parameters.zfar);break;case"orthographic":let C=A.optics.parameters.ymag,M=A.optics.parameters.xmag,L=A.optics.parameters.aspect_ratio;M=M===void 0?C*L:M,C=C===void 0?M/L:C,M*=.5,C*=.5,b=new Si(-M,M,C,-C,A.optics.parameters.znear,A.optics.parameters.zfar);break;default:b=new Rn;break}return b.name=A.name||"",b}function ke(A){let b=Be.cameras[A];return b!==void 0?g(b,ye):(console.warn("THREE.ColladaLoader: Couldn't find camera with ID:",A),null)}function rt(A){let b={};for(let C=0,M=A.childNodes.length;C<M;C++){let L=A.childNodes[C];if(L.nodeType===1)switch(L.nodeName){case"technique_common":b=Rt(L);break}}Be.lights[A.getAttribute("id")]=b}function Rt(A){let b={};for(let C=0,M=A.childNodes.length;C<M;C++){let L=A.childNodes[C];if(L.nodeType===1)switch(L.nodeName){case"directional":case"point":case"spot":case"ambient":b.technique=L.nodeName,b.parameters=ot(L)}}return b}function ot(A){let b={};for(let C=0,M=A.childNodes.length;C<M;C++){let L=A.childNodes[C];if(L.nodeType===1)switch(L.nodeName){case"color":let oe=r(L.textContent);b.color=new _e().fromArray(oe),tt.toWorkingColorSpace(b.color,Me);break;case"falloff_angle":b.falloffAngle=parseFloat(L.textContent);break;case"quadratic_attenuation":let ue=parseFloat(L.textContent);b.distance=ue?Math.sqrt(1/ue):0;break}}return b}function He(A){let b;switch(A.technique){case"directional":b=new mi;break;case"point":b=new Kn;break;case"spot":b=new pi;break;case"ambient":b=new or;break}return A.parameters.color&&b.color.copy(A.parameters.color),A.parameters.distance&&(b.distance=A.parameters.distance),b}function We(A){let b=Be.lights[A];return b!==void 0?g(b,He):(console.warn("THREE.ColladaLoader: Couldn't find light with ID:",A),null)}function ut(A){let b={name:A.getAttribute("name"),sources:{},vertices:{},primitives:[]},C=n(A,"mesh")[0];if(C!==void 0){for(let M=0;M<C.childNodes.length;M++){let L=C.childNodes[M];if(L.nodeType!==1)continue;let oe=L.getAttribute("id");switch(L.nodeName){case"source":b.sources[oe]=gt(L);break;case"vertices":b.vertices=it(L);break;case"polygons":console.warn("THREE.ColladaLoader: Unsupported primitive type: ",L.nodeName);break;case"lines":case"linestrips":case"polylist":case"triangles":b.primitives.push(St(L));break;default:console.log(L)}}Be.geometries[A.getAttribute("id")]=b}}function gt(A){let b={array:[],stride:3};for(let C=0;C<A.childNodes.length;C++){let M=A.childNodes[C];if(M.nodeType===1)switch(M.nodeName){case"float_array":b.array=r(M.textContent);break;case"Name_array":b.array=i(M.textContent);break;case"technique_common":let L=n(M,"accessor")[0];L!==void 0&&(b.stride=parseInt(L.getAttribute("stride")));break}}return b}function it(A){let b={};for(let C=0;C<A.childNodes.length;C++){let M=A.childNodes[C];M.nodeType===1&&(b[M.getAttribute("semantic")]=c(M.getAttribute("source")))}return b}function St(A){let b={type:A.nodeName,material:A.getAttribute("material"),count:parseInt(A.getAttribute("count")),inputs:{},stride:0,hasUV:!1};for(let C=0,M=A.childNodes.length;C<M;C++){let L=A.childNodes[C];if(L.nodeType===1)switch(L.nodeName){case"input":let oe=c(L.getAttribute("source")),ue=L.getAttribute("semantic"),we=parseInt(L.getAttribute("offset")),be=parseInt(L.getAttribute("set")),Te=be>0?ue+be:ue;b.inputs[Te]={id:oe,offset:we},b.stride=Math.max(b.stride,we+1),ue==="TEXCOORD"&&(b.hasUV=!0);break;case"vcount":b.vcount=s(L.textContent);break;case"p":b.p=s(L.textContent);break}}return b}function yt(A){let b={};for(let C=0;C<A.length;C++){let M=A[C];b[M.type]===void 0&&(b[M.type]=[]),b[M.type].push(M)}return b}function Dt(A){let b=0;for(let C=0,M=A.length;C<M;C++)A[C].hasUV===!0&&b++;b>0&&b<A.length&&(A.uvsNeedsFix=!0)}function Ft(A){let b={},C=A.sources,M=A.vertices,L=A.primitives;if(L.length===0)return{};let oe=yt(L);for(let ue in oe){let we=oe[ue];Dt(we),b[ue]=Qe(we,C,M)}return b}function Qe(A,b,C){let M={},L={array:[],stride:0},oe={array:[],stride:0},ue={array:[],stride:0},we={array:[],stride:0},be={array:[],stride:0},Te={array:[],stride:4},Oe={array:[],stride:4},me=new Ve,Le=[],Ie=0;for(let Ue=0;Ue<A.length;Ue++){let De=A[Ue],Ct=De.inputs,vt=0;switch(De.type){case"lines":case"linestrips":vt=De.count*2;break;case"triangles":vt=De.count*3;break;case"polylist":for(let at=0;at<De.count;at++){let ct=De.vcount[at];switch(ct){case 3:vt+=3;break;case 4:vt+=6;break;default:vt+=(ct-2)*3;break}}break;default:console.warn("THREE.ColladaLoader: Unknow primitive type:",De.type)}me.addGroup(Ie,vt,Ue),Ie+=vt,De.material&&Le.push(De.material);for(let at in Ct){let ct=Ct[at];switch(at){case"VERTEX":for(let zn in C){let Jt=C[zn];switch(zn){case"POSITION":let Di=L.array.length;if(Se(De,b[Jt],ct.offset,L.array),L.stride=b[Jt].stride,b.skinWeights&&b.skinIndices&&(Se(De,b.skinIndices,ct.offset,Te.array),Se(De,b.skinWeights,ct.offset,Oe.array)),De.hasUV===!1&&A.uvsNeedsFix===!0){let ju=(L.array.length-Di)/L.stride;for(let Ec=0;Ec<ju;Ec++)ue.array.push(0,0)}break;case"NORMAL":Se(De,b[Jt],ct.offset,oe.array),oe.stride=b[Jt].stride;break;case"COLOR":Se(De,b[Jt],ct.offset,be.array),be.stride=b[Jt].stride;break;case"TEXCOORD":Se(De,b[Jt],ct.offset,ue.array),ue.stride=b[Jt].stride;break;case"TEXCOORD1":Se(De,b[Jt],ct.offset,we.array),ue.stride=b[Jt].stride;break;default:console.warn('THREE.ColladaLoader: Semantic "%s" not handled in geometry build process.',zn)}}break;case"NORMAL":Se(De,b[ct.id],ct.offset,oe.array),oe.stride=b[ct.id].stride;break;case"COLOR":Se(De,b[ct.id],ct.offset,be.array,!0),be.stride=b[ct.id].stride;break;case"TEXCOORD":Se(De,b[ct.id],ct.offset,ue.array),ue.stride=b[ct.id].stride;break;case"TEXCOORD1":Se(De,b[ct.id],ct.offset,we.array),we.stride=b[ct.id].stride;break}}}return L.array.length>0&&me.setAttribute("position",new ve(L.array,L.stride)),oe.array.length>0&&me.setAttribute("normal",new ve(oe.array,oe.stride)),be.array.length>0&&me.setAttribute("color",new ve(be.array,be.stride)),ue.array.length>0&&me.setAttribute("uv",new ve(ue.array,ue.stride)),we.array.length>0&&me.setAttribute("uv1",new ve(we.array,we.stride)),Te.array.length>0&&me.setAttribute("skinIndex",new ve(Te.array,Te.stride)),Oe.array.length>0&&me.setAttribute("skinWeight",new ve(Oe.array,Oe.stride)),M.data=me,M.type=A[0].type,M.materialKeys=Le,M}function Se(A,b,C,M,L=!1){let oe=A.p,ue=A.stride,we=A.vcount;function be(me){let Le=oe[me+C]*Oe,Ie=Le+Oe;for(;Le<Ie;Le++)M.push(Te[Le]);if(L){let Ue=M.length-Oe-1;Br.setRGB(M[Ue+0],M[Ue+1],M[Ue+2],Me),M[Ue+0]=Br.r,M[Ue+1]=Br.g,M[Ue+2]=Br.b}}let Te=b.array,Oe=b.stride;if(A.vcount!==void 0){let me=0;for(let Le=0,Ie=we.length;Le<Ie;Le++){let Ue=we[Le];if(Ue===4){let De=me+ue*0,Ct=me+ue*1,vt=me+ue*2,at=me+ue*3;be(De),be(Ct),be(at),be(Ct),be(vt),be(at)}else if(Ue===3){let De=me+ue*0,Ct=me+ue*1,vt=me+ue*2;be(De),be(Ct),be(vt)}else if(Ue>4)for(let De=1,Ct=Ue-2;De<=Ct;De++){let vt=me+ue*0,at=me+ue*De,ct=me+ue*(De+1);be(vt),be(at),be(ct)}me+=ue*Ue}}else for(let me=0,Le=oe.length;me<Le;me+=ue)be(me)}function Pe(A){return g(Be.geometries[A],Ft)}function Re(A){let b={name:A.getAttribute("name")||"",joints:{},links:[]};for(let C=0;C<A.childNodes.length;C++){let M=A.childNodes[C];if(M.nodeType===1)switch(M.nodeName){case"technique_common":Et(M,b);break}}Be.kinematicsModels[A.getAttribute("id")]=b}function Ne(A){return A.build!==void 0?A.build:A}function Fe(A){return g(Be.kinematicsModels[A],Ne)}function Et(A,b){for(let C=0;C<A.childNodes.length;C++){let M=A.childNodes[C];if(M.nodeType===1)switch(M.nodeName){case"joint":b.joints[M.getAttribute("sid")]=On(M);break;case"link":b.links.push(Li(M));break}}}function On(A){let b;for(let C=0;C<A.childNodes.length;C++){let M=A.childNodes[C];if(M.nodeType===1)switch(M.nodeName){case"prismatic":case"revolute":b=Dn(M);break}}return b}function Dn(A){let b={sid:A.getAttribute("sid"),name:A.getAttribute("name")||"",axis:new H,limits:{min:0,max:0},type:A.nodeName,static:!1,zeroPosition:0,middlePosition:0};for(let C=0;C<A.childNodes.length;C++){let M=A.childNodes[C];if(M.nodeType===1)switch(M.nodeName){case"axis":let L=r(M.textContent);b.axis.fromArray(L);break;case"limits":let oe=M.getElementsByTagName("max")[0],ue=M.getElementsByTagName("min")[0];b.limits.max=parseFloat(oe.textContent),b.limits.min=parseFloat(ue.textContent);break}}return b.limits.min>=b.limits.max&&(b.static=!0),b.middlePosition=(b.limits.min+b.limits.max)/2,b}function Li(A){let b={sid:A.getAttribute("sid"),name:A.getAttribute("name")||"",attachments:[],transforms:[]};for(let C=0;C<A.childNodes.length;C++){let M=A.childNodes[C];if(M.nodeType===1)switch(M.nodeName){case"attachment_full":b.attachments.push(Mu(M));break;case"matrix":case"translate":case"rotate":b.transforms.push(dc(M));break}}return b}function Mu(A){let b={joint:A.getAttribute("joint").split("/").pop(),transforms:[],links:[]};for(let C=0;C<A.childNodes.length;C++){let M=A.childNodes[C];if(M.nodeType===1)switch(M.nodeName){case"link":b.links.push(Li(M));break;case"matrix":case"translate":case"rotate":b.transforms.push(dc(M));break}}return b}function dc(A){let b={type:A.nodeName},C=r(A.textContent);switch(b.type){case"matrix":b.obj=new Ae,b.obj.fromArray(C).transpose();break;case"translate":b.obj=new H,b.obj.fromArray(C);break;case"rotate":b.obj=new H,b.obj.fromArray(C),b.angle=wt.degToRad(C[3]);break}return b}function wu(A){let b={name:A.getAttribute("name")||"",rigidBodies:{}};for(let C=0;C<A.childNodes.length;C++){let M=A.childNodes[C];if(M.nodeType===1)switch(M.nodeName){case"rigid_body":b.rigidBodies[M.getAttribute("name")]={},Ru(M,b.rigidBodies[M.getAttribute("name")]);break}}Be.physicsModels[A.getAttribute("id")]=b}function Ru(A,b){for(let C=0;C<A.childNodes.length;C++){let M=A.childNodes[C];if(M.nodeType===1)switch(M.nodeName){case"technique_common":Cu(M,b);break}}}function Cu(A,b){for(let C=0;C<A.childNodes.length;C++){let M=A.childNodes[C];if(M.nodeType===1)switch(M.nodeName){case"inertia":b.inertia=r(M.textContent);break;case"mass":b.mass=r(M.textContent)[0];break}}}function Iu(A){let b={bindJointAxis:[]};for(let C=0;C<A.childNodes.length;C++){let M=A.childNodes[C];if(M.nodeType===1)switch(M.nodeName){case"bind_joint_axis":b.bindJointAxis.push(Pu(M));break}}Be.kinematicsScenes[c(A.getAttribute("url"))]=b}function Pu(A){let b={target:A.getAttribute("target").split("/").pop()};for(let C=0;C<A.childNodes.length;C++){let M=A.childNodes[C];if(M.nodeType===1)switch(M.nodeName){case"axis":let L=M.getElementsByTagName("param")[0];b.axis=L.textContent;let oe=b.axis.split("inst_").pop().split("axis")[0];b.jointIndex=oe.substring(0,oe.length-1);break}}return b}function Lu(A){return A.build!==void 0?A.build:A}function Nu(A){return g(Be.kinematicsScenes[A],Lu)}function Ou(){let A=Object.keys(Be.kinematicsModels)[0],b=Object.keys(Be.kinematicsScenes)[0],C=Object.keys(Be.visualScenes)[0];if(A===void 0||b===void 0)return;let M=Fe(A),L=Nu(b),oe=xc(C),ue=L.bindJointAxis,we={};for(let Oe=0,me=ue.length;Oe<me;Oe++){let Le=ue[Oe],Ie=kt.querySelector('[sid="'+Le.target+'"]');if(Ie){let Ue=Ie.parentElement;be(Le.jointIndex,Ue)}}function be(Oe,me){let Le=me.getAttribute("name"),Ie=M.joints[Oe];oe.traverse(function(Ue){Ue.name===Le&&(we[Oe]={object:Ue,transforms:Du(me),joint:Ie,position:Ie.zeroPosition})})}let Te=new Ae;Tc={joints:M&&M.joints,getJointValue:function(Oe){let me=we[Oe];if(me)return me.position;console.warn("THREE.ColladaLoader: Joint "+Oe+" doesn't exist.")},setJointValue:function(Oe,me){let Le=we[Oe];if(Le){let Ie=Le.joint;if(me>Ie.limits.max||me<Ie.limits.min)console.warn("THREE.ColladaLoader: Joint "+Oe+" value "+me+" outside of limits (min: "+Ie.limits.min+", max: "+Ie.limits.max+").");else if(Ie.static)console.warn("THREE.ColladaLoader: Joint "+Oe+" is static.");else{let Ue=Le.object,De=Ie.axis,Ct=Le.transforms;rn.identity();for(let vt=0;vt<Ct.length;vt++){let at=Ct[vt];if(at.sid&&at.sid.indexOf(Oe)!==-1)switch(Ie.type){case"revolute":rn.multiply(Te.makeRotationAxis(De,wt.degToRad(me)));break;case"prismatic":rn.multiply(Te.makeTranslation(De.x*me,De.y*me,De.z*me));break;default:console.warn("THREE.ColladaLoader: Unknown joint type: "+Ie.type);break}else switch(at.type){case"matrix":rn.multiply(at.obj);break;case"translate":rn.multiply(Te.makeTranslation(at.obj.x,at.obj.y,at.obj.z));break;case"scale":rn.scale(at.obj);break;case"rotate":rn.multiply(Te.makeRotationAxis(at.obj,at.angle));break}}Ue.matrix.copy(rn),Ue.matrix.decompose(Ue.position,Ue.quaternion,Ue.scale),we[Oe].position=me}}else console.log("THREE.ColladaLoader: "+Oe+" does not exist.")}}}function Du(A){let b=[],C=kt.querySelector('[id="'+A.id+'"]');for(let M=0;M<C.childNodes.length;M++){let L=C.childNodes[M];if(L.nodeType!==1)continue;let oe,ue;switch(L.nodeName){case"matrix":oe=r(L.textContent);let we=new Ae().fromArray(oe).transpose();b.push({sid:L.getAttribute("sid"),type:L.nodeName,obj:we});break;case"translate":case"scale":oe=r(L.textContent),ue=new H().fromArray(oe),b.push({sid:L.getAttribute("sid"),type:L.nodeName,obj:ue});break;case"rotate":oe=r(L.textContent),ue=new H().fromArray(oe);let be=wt.degToRad(oe[3]);b.push({sid:L.getAttribute("sid"),type:L.nodeName,obj:ue,angle:be});break}}return b}function Fu(A){let b=A.getElementsByTagName("node");for(let C=0;C<b.length;C++){let M=b[C];M.hasAttribute("id")===!1&&M.setAttribute("id",l())}}let rn=new Ae,Ni=new H;function oo(A){let b={name:A.getAttribute("name")||"",type:A.getAttribute("type"),id:A.getAttribute("id"),sid:A.getAttribute("sid"),matrix:new Ae,nodes:[],instanceCameras:[],instanceControllers:[],instanceLights:[],instanceGeometries:[],instanceNodes:[],transforms:{}};for(let C=0;C<A.childNodes.length;C++){let M=A.childNodes[C];if(M.nodeType!==1)continue;let L;switch(M.nodeName){case"node":b.nodes.push(M.getAttribute("id")),oo(M);break;case"instance_camera":b.instanceCameras.push(c(M.getAttribute("url")));break;case"instance_controller":b.instanceControllers.push(pc(M));break;case"instance_light":b.instanceLights.push(c(M.getAttribute("url")));break;case"instance_geometry":b.instanceGeometries.push(pc(M));break;case"instance_node":b.instanceNodes.push(c(M.getAttribute("url")));break;case"matrix":L=r(M.textContent),b.matrix.multiply(rn.fromArray(L).transpose()),b.transforms[M.getAttribute("sid")]=M.nodeName;break;case"translate":L=r(M.textContent),Ni.fromArray(L),b.matrix.multiply(rn.makeTranslation(Ni.x,Ni.y,Ni.z)),b.transforms[M.getAttribute("sid")]=M.nodeName;break;case"rotate":L=r(M.textContent);let oe=wt.degToRad(L[3]);b.matrix.multiply(rn.makeRotationAxis(Ni.fromArray(L),oe)),b.transforms[M.getAttribute("sid")]=M.nodeName;break;case"scale":L=r(M.textContent),b.matrix.scale(Ni.fromArray(L)),b.transforms[M.getAttribute("sid")]=M.nodeName;break;case"extra":break;default:console.log(M)}}return yc(b.id)?console.warn("THREE.ColladaLoader: There is already a node with ID %s. Exclude current node from further processing.",b.id):Be.nodes[b.id]=b,b}function pc(A){let b={id:c(A.getAttribute("url")),materials:{},skeletons:[]};for(let C=0;C<A.childNodes.length;C++){let M=A.childNodes[C];switch(M.nodeName){case"bind_material":let L=M.getElementsByTagName("instance_material");for(let oe=0;oe<L.length;oe++){let ue=L[oe],we=ue.getAttribute("symbol"),be=ue.getAttribute("target");b.materials[we]=c(be)}break;case"skeleton":b.skeletons.push(c(M.textContent));break;default:break}}return b}function ku(A,b){let C=[],M=[],L,oe,ue;for(L=0;L<A.length;L++){let Te=A[L],Oe;if(yc(Te))Oe=Oi(Te),mc(Oe,b,C);else if(Gu(Te)){let Le=Be.visualScenes[Te].children;for(let Ie=0;Ie<Le.length;Ie++){let Ue=Le[Ie];if(Ue.type==="JOINT"){let De=Oi(Ue.id);mc(De,b,C)}}}else console.error("THREE.ColladaLoader: Unable to find root bone of skeleton with ID:",Te)}for(L=0;L<b.length;L++)for(oe=0;oe<C.length;oe++)if(ue=C[oe],ue.bone.name===b[L].name){M[L]=ue,ue.processed=!0;break}for(L=0;L<C.length;L++)ue=C[L],ue.processed===!1&&(M.push(ue),ue.processed=!0);let we=[],be=[];for(L=0;L<M.length;L++)ue=M[L],we.push(ue.bone),be.push(ue.boneInverse);return new li(we,be)}function mc(A,b,C){A.traverse(function(M){if(M.isBone===!0){let L;for(let oe=0;oe<b.length;oe++){let ue=b[oe];if(ue.name===M.name){L=ue.boneInverse;break}}L===void 0&&(L=new Ae),C.push({bone:M,boneInverse:L,processed:!1})}})}function Uu(A){let b=[],C=A.matrix,M=A.nodes,L=A.type,oe=A.instanceCameras,ue=A.instanceControllers,we=A.instanceLights,be=A.instanceGeometries,Te=A.instanceNodes;for(let me=0,Le=M.length;me<Le;me++)b.push(Oi(M[me]));for(let me=0,Le=oe.length;me<Le;me++){let Ie=ke(oe[me]);Ie!==null&&b.push(Ie.clone())}for(let me=0,Le=ue.length;me<Le;me++){let Ie=ue[me],Ue=W(Ie.id),De=Pe(Ue.id),Ct=gc(De,Ie.materials),vt=Ie.skeletons,at=Ue.skin.joints,ct=ku(vt,at);for(let zn=0,Jt=Ct.length;zn<Jt;zn++){let Di=Ct[zn];Di.isSkinnedMesh&&(Di.bind(ct,Ue.skin.bindMatrix),Di.normalizeSkinWeights()),b.push(Di)}}for(let me=0,Le=we.length;me<Le;me++){let Ie=We(we[me]);Ie!==null&&b.push(Ie.clone())}for(let me=0,Le=be.length;me<Le;me++){let Ie=be[me],Ue=Pe(Ie.id),De=gc(Ue,Ie.materials);for(let Ct=0,vt=De.length;Ct<vt;Ct++)b.push(De[Ct])}for(let me=0,Le=Te.length;me<Le;me++)b.push(Oi(Te[me]).clone());let Oe;if(M.length===0&&b.length===1)Oe=b[0];else{Oe=L==="JOINT"?new Fn:new _t;for(let me=0;me<b.length;me++)Oe.add(b[me])}return Oe.name=L==="JOINT"?A.sid:A.name,Oe.matrix.copy(C),Oe.matrix.decompose(Oe.position,Oe.quaternion,Oe.scale),Oe}let Bu=new Gt({name:Je.DEFAULT_MATERIAL_NAME,color:16711935});function zu(A,b){let C=[];for(let M=0,L=A.length;M<L;M++){let oe=b[A[M]];oe===void 0?(console.warn("THREE.ColladaLoader: Material with key %s not found. Apply fallback material.",A[M]),C.push(Bu)):C.push(ee(oe))}return C}function gc(A,b){let C=[];for(let M in A){let L=A[M],oe=zu(L.materialKeys,b);if(oe.length===0&&(M==="lines"||M==="linestrips"?oe.push(new qt):oe.push(new At)),M==="lines"||M==="linestrips")for(let Te=0,Oe=oe.length;Te<Oe;Te++){let me=oe[Te];if(me.isMeshPhongMaterial===!0||me.isMeshLambertMaterial===!0){let Le=new qt;Le.color.copy(me.color),Le.opacity=me.opacity,Le.transparent=me.transparent,oe[Te]=Le}}let ue=L.data.attributes.skinIndex!==void 0,we=oe.length===1?oe[0]:oe,be;switch(M){case"lines":be=new Cn(L.data,we);break;case"linestrips":be=new kn(L.data,we);break;case"triangles":case"polylist":ue?be=new ci(L.data,we):be=new lt(L.data,we);break}C.push(be)}return C}function yc(A){return Be.nodes[A]!==void 0}function Oi(A){return g(Be.nodes[A],Uu)}function Vu(A){let b={name:A.getAttribute("name"),children:[]};Fu(A);let C=n(A,"node");for(let M=0;M<C.length;M++)b.children.push(oo(C[M]));Be.visualScenes[A.getAttribute("id")]=b}function vc(A){let b=new _t;b.name=A.name;let C=A.children;for(let M=0;M<C.length;M++){let L=C[M];b.add(Oi(L.id))}return b}function Gu(A){return Be.visualScenes[A]!==void 0}function xc(A){return g(Be.visualScenes[A],vc)}function Hu(A){let b=n(A,"instance_visual_scene")[0];return xc(c(b.getAttribute("url")))}function Wu(){let A=Be.clips;if(a(A)===!0){if(a(Be.animations)===!1){let b=[];for(let C in Be.animations){let M=v(C);for(let L=0,oe=M.length;L<oe;L++)b.push(M[L])}zr.push(new jn("default",-1,b))}}else for(let b in A)zr.push(J(b))}function Xu(A){let b="",C=[A];for(;C.length;){let M=C.shift();M.nodeType===Node.TEXT_NODE?b+=M.textContent:(b+=`
`,C.push.apply(C,M.childNodes))}return b.trim()}if(e.length===0)return{scene:new nr};let _c=new DOMParser().parseFromString(e,"application/xml"),kt=n(_c,"COLLADA")[0],ao=_c.getElementsByTagName("parsererror")[0];if(ao!==void 0){let A=n(ao,"div")[0],b;return A?b=A.textContent:b=Xu(ao),console.error(`THREE.ColladaLoader: Failed to parse collada file.
`,b),null}let qu=kt.getAttribute("version");console.debug("THREE.ColladaLoader: File version",qu);let bc=u(n(kt,"asset")[0]),Ac=new Yt(this.manager);Ac.setPath(this.resourcePath||t).setCrossOrigin(this.crossOrigin);let co;kr&&(co=new kr(this.manager),co.setPath(this.resourcePath||t));let Br=new _e,zr=[],Tc={},Yu=0,Be={animations:{},clips:{},controllers:{},images:{},effects:{},materials:{},cameras:{},lights:{},geometries:{},nodes:{},visualScenes:{},kinematicsModels:{},physicsModels:{},kinematicsScenes:{}};d(kt,"library_animations","animation",m),d(kt,"library_animation_clips","animation_clip",X),d(kt,"library_controllers","controller",K),d(kt,"library_images","image",R),d(kt,"library_effects","effect",q),d(kt,"library_materials","material",U),d(kt,"library_cameras","camera",Q),d(kt,"library_lights","light",rt),d(kt,"library_geometries","geometry",ut),d(kt,"library_nodes","node",oo),d(kt,"library_visual_scenes","visual_scene",Vu),d(kt,"library_kinematics_models","kinematics_model",Re),d(kt,"library_physics_models","physics_model",wu),d(kt,"scene","instance_kinematics_scene",Iu),p(Be.animations,x),p(Be.clips,j),p(Be.controllers,te),p(Be.images,P),p(Be.effects,z),p(Be.materials,G),p(Be.cameras,ye),p(Be.lights,He),p(Be.geometries,Ft),p(Be.visualScenes,vc),Wu(),Ou();let Vr=Hu(n(kt,"scene")[0]);return Vr.animations=zr,bc.upAxis==="Z_UP"&&(console.warn("THREE.ColladaLoader: You are loading an asset with a Z-UP coordinate system. The loader just rotates the asset to transform it into Y-UP. The vertex data are not converted, see #24289."),Vr.rotation.set(-Math.PI/2,0,0)),Vr.scale.multiplyScalar(bc.unit),{get animations(){return console.warn("THREE.ColladaLoader: Please access animations over scene.animations now."),zr},kinematics:Tc,library:Be,scene:Vr}}};var Ks=class extends Je{constructor(e){super(e),this.debug=!1,this.group=null,this.materials=[],this.meshes=[]}load(e,t,n,i){let r=this,s=this.path===""?Vt.extractUrlBase(e):this.path,c=new Tt(this.manager);c.setPath(this.path),c.setResponseType("arraybuffer"),c.setRequestHeader(this.requestHeader),c.setWithCredentials(this.withCredentials),c.load(e,function(l){try{t(r.parse(l,s))}catch(a){i?i(a):console.error(a),r.manager.itemError(e)}},n,i)}parse(e,t){this.group=new _t,this.materials=[],this.meshes=[],this.readFile(e,t);for(let n=0;n<this.meshes.length;n++)this.group.add(this.meshes[n]);return this.group}readFile(e,t){let n=new DataView(e),i=new nc(n,0,this.debugMessage);if(i.id===Fm||i.id===km||i.id===Dm){let r=i.readChunk();for(;r;){if(r.id===Um){let s=r.readDWord();this.debugMessage("3DS file version: "+s)}else r.id===Xm?this.readMeshData(r,t):this.debugMessage("Unknown main chunk: "+r.hexId);r=i.readChunk()}}this.debugMessage("Parsed "+this.meshes.length+" meshes")}readMeshData(e,t){let n=e.readChunk();for(;n;){if(n.id===qm){let i=+n.readDWord();this.debugMessage("Mesh Version: "+i)}else if(n.id===Ym){let i=n.readFloat();this.debugMessage("Master scale: "+i),this.group.scale.set(i,i,i)}else n.id===pg?(this.debugMessage("Named Object"),this.readNamedObject(n)):n.id===jm?(this.debugMessage("Material"),this.readMaterialEntry(n,t)):this.debugMessage("Unknown MDATA chunk: "+n.hexId);n=e.readChunk()}}readNamedObject(e){let t=e.readString(),n=e.readChunk();for(;n;){if(n.id===mg){let i=this.readMesh(n);i.name=t,this.meshes.push(i)}else this.debugMessage("Unknown named object chunk: "+n.hexId);n=e.readChunk()}}readMaterialEntry(e,t){let n=e.readChunk(),i=new At;for(;n;){if(n.id===Km)i.name=n.readString(),this.debugMessage("   Name: "+i.name);else if(n.id===ig)this.debugMessage("   Wireframe"),i.wireframe=!0;else if(n.id===rg){let r=n.readByte();i.wireframeLinewidth=r,this.debugMessage("   Wireframe Thickness: "+r)}else if(n.id===tg)i.side=yn,this.debugMessage("   DoubleSided");else if(n.id===ng)this.debugMessage("   Additive Blending"),i.blending=Il;else if(n.id===Jm)this.debugMessage("   Diffuse Color"),i.color=this.readColor(n);else if(n.id===$m)this.debugMessage("   Specular Color"),i.specular=this.readColor(n);else if(n.id===Zm)this.debugMessage("   Ambient color"),i.color=this.readColor(n);else if(n.id===Qm){let r=this.readPercentage(n);i.shininess=r*100,this.debugMessage("   Shininess : "+r)}else if(n.id===eg){let r=this.readPercentage(n);i.opacity=1-r,this.debugMessage("  Transparency : "+r),i.transparent=i.opacity<1}else n.id===sg?(this.debugMessage("   ColorMap"),i.map=this.readMap(n,t)):n.id===ag?(this.debugMessage("   BumpMap"),i.bumpMap=this.readMap(n,t)):n.id===og?(this.debugMessage("   OpacityMap"),i.alphaMap=this.readMap(n,t)):n.id===cg?(this.debugMessage("   SpecularMap"),i.specularMap=this.readMap(n,t)):this.debugMessage("   Unknown material chunk: "+n.hexId);n=e.readChunk()}this.materials[i.name]=i}readMesh(e){let t=e.readChunk(),n=new Ve,i=new At,r=new lt(n,i);for(r.name="mesh";t;){if(t.id===gg){let s=t.readWord();this.debugMessage("   Vertex: "+s);let c=[];for(let l=0;l<s;l++)c.push(t.readFloat()),c.push(t.readFloat()),c.push(t.readFloat());n.setAttribute("position",new ve(c,3))}else if(t.id===yg)this.readFaceArray(t,r);else if(t.id===xg){let s=t.readWord();this.debugMessage("   UV: "+s);let c=[];for(let l=0;l<s;l++)c.push(t.readFloat()),c.push(t.readFloat());n.setAttribute("uv",new ve(c,2))}else if(t.id===_g){this.debugMessage("   Tranformation Matrix (TODO)");let s=[];for(let a=0;a<12;a++)s[a]=t.readFloat();let c=new Ae;c.elements[0]=s[0],c.elements[1]=s[6],c.elements[2]=s[3],c.elements[3]=s[9],c.elements[4]=s[2],c.elements[5]=s[8],c.elements[6]=s[5],c.elements[7]=s[11],c.elements[8]=s[1],c.elements[9]=s[7],c.elements[10]=s[4],c.elements[11]=s[10],c.elements[12]=0,c.elements[13]=0,c.elements[14]=0,c.elements[15]=1,c.transpose();let l=new Ae;l.copy(c).invert(),n.applyMatrix4(l),c.decompose(r.position,r.quaternion,r.scale)}else this.debugMessage("   Unknown mesh chunk: "+t.hexId);t=e.readChunk()}return n.computeVertexNormals(),r}readFaceArray(e,t){let n=e.readWord();this.debugMessage("   Faces: "+n);let i=[];for(let c=0;c<n;++c)i.push(e.readWord(),e.readWord(),e.readWord()),e.readWord();t.geometry.setIndex(i);let r=0,s=0;for(;!e.endOfChunk;){let c=e.readChunk();if(c.id===vg){this.debugMessage("      Material Group");let l=this.readMaterialGroup(c),a=l.index.length*3;t.geometry.addGroup(s,a,r),s+=a,r++;let u=this.materials[l.name];Array.isArray(t.material)===!1&&(t.material=[]),u!==void 0&&t.material.push(u)}else this.debugMessage("      Unknown face array chunk: "+c.hexId)}t.material.length===1&&(t.material=t.material[0])}readMap(e,t){let n=e.readChunk(),i={},r=new Yt(this.manager);for(r.setPath(this.resourcePath||t).setCrossOrigin(this.crossOrigin);n;){if(n.id===lg){let s=n.readString();i=r.load(s),this.debugMessage("      File: "+t+s)}else n.id===fg?(i.offset.x=n.readFloat(),this.debugMessage("      OffsetX: "+i.offset.x)):n.id===dg?(i.offset.y=n.readFloat(),this.debugMessage("      OffsetY: "+i.offset.y)):n.id===ug?(i.repeat.x=n.readFloat(),this.debugMessage("      RepeatX: "+i.repeat.x)):n.id===hg?(i.repeat.y=n.readFloat(),this.debugMessage("      RepeatY: "+i.repeat.y)):this.debugMessage("      Unknown map chunk: "+n.hexId);n=e.readChunk()}return i}readMaterialGroup(e){let t=e.readString(),n=e.readWord();this.debugMessage("         Name: "+t),this.debugMessage("         Faces: "+n);let i=[];for(let r=0;r<n;++r)i.push(e.readWord());return{name:t,index:i}}readColor(e){let t=e.readChunk(),n=new _e;if(t.id===zm||t.id===Vm){let i=t.readByte(),r=t.readByte(),s=t.readByte();n.setRGB(i/255,r/255,s/255),this.debugMessage("      Color: "+n.r+", "+n.g+", "+n.b)}else if(t.id===Bm||t.id===Gm){let i=t.readFloat(),r=t.readFloat(),s=t.readFloat();n.setRGB(i,r,s),this.debugMessage("      Color: "+n.r+", "+n.g+", "+n.b)}else this.debugMessage("      Unknown color chunk: "+t.hexId);return n}readPercentage(e){let t=e.readChunk();switch(t.id){case Hm:return t.readShort()/100;case Wm:return t.readFloat();default:return this.debugMessage("      Unknown percentage chunk: "+t.hexId),0}}debugMessage(e){this.debug&&console.log(e)}},nc=class o{constructor(e,t,n){this.data=e,this.offset=t,this.position=t,this.debugMessage=n,this.debugMessage instanceof Function&&(this.debugMessage=function(){}),this.id=this.readWord(),this.size=this.readDWord(),this.end=this.offset+this.size,this.end>e.byteLength&&this.debugMessage("Bad chunk size for chunk at "+t)}readChunk(){if(this.endOfChunk)return null;try{let e=new o(this.data,this.position,this.debugMessage);return this.position+=e.size,e}catch{return this.debugMessage("Unable to read chunk at "+this.position),null}}get hexId(){return this.id.toString(16)}get endOfChunk(){return this.position>=this.end}readByte(){let e=this.data.getUint8(this.position,!0);return this.position+=1,e}readFloat(){try{let e=this.data.getFloat32(this.position,!0);return this.position+=4,e}catch(e){return this.debugMessage(e+" "+this.position+" "+this.data.byteLength),0}}readInt(){let e=this.data.getInt32(this.position,!0);return this.position+=4,e}readShort(){let e=this.data.getInt16(this.position,!0);return this.position+=2,e}readDWord(){let e=this.data.getUint32(this.position,!0);return this.position+=4,e}readWord(){let e=this.data.getUint16(this.position,!0);return this.position+=2,e}readString(){let e="",t=this.readByte();for(;t;)e+=String.fromCharCode(t),t=this.readByte();return e}},Dm=19789,Fm=15786,km=49725,Um=2,Bm=16,zm=17,Vm=18,Gm=19,Hm=48,Wm=49,Xm=15677,qm=15678,Ym=256,jm=45055,Km=40960,Zm=40976,Jm=40992,$m=41008,Qm=41024,eg=41040,tg=41089,ng=41091,ig=41093,rg=41095,sg=41472,og=41488,ag=41520,cg=41476,lg=41728,ug=41812,hg=41814,fg=41816,dg=41818,pg=16384,mg=16640,gg=16656,yg=16672,vg=16688,xg=16704,_g=16736;function fu(o,e,t){let n=t.length-o-1;if(e>=t[n])return n-1;if(e<=t[o])return o;let i=o,r=n,s=Math.floor((i+r)/2);for(;e<t[s]||e>=t[s+1];)e<t[s]?r=s:i=s,s=Math.floor((i+r)/2);return s}function bg(o,e,t,n){let i=[],r=[],s=[];i[0]=1;for(let c=1;c<=t;++c){r[c]=e-n[o+1-c],s[c]=n[o+c]-e;let l=0;for(let a=0;a<c;++a){let u=s[a+1],h=r[c-a],f=i[a]/(u+h);i[a]=l+u*f,l=h*f}i[c]=l}return i}function du(o,e,t,n){let i=fu(o,n,e),r=bg(i,n,o,e),s=new It(0,0,0,0);for(let c=0;c<=o;++c){let l=t[i-o+c],a=r[c],u=l.w*a;s.x+=l.x*u,s.y+=l.y*u,s.z+=l.z*u,s.w+=l.w*a}return s}function Ag(o,e,t,n,i){let r=[];for(let h=0;h<=t;++h)r[h]=0;let s=[];for(let h=0;h<=n;++h)s[h]=r.slice(0);let c=[];for(let h=0;h<=t;++h)c[h]=r.slice(0);c[0][0]=1;let l=r.slice(0),a=r.slice(0);for(let h=1;h<=t;++h){l[h]=e-i[o+1-h],a[h]=i[o+h]-e;let f=0;for(let d=0;d<h;++d){let p=a[d+1],g=l[h-d];c[h][d]=p+g;let m=c[d][h-1]/c[h][d];c[d][h]=f+p*m,f=g*m}c[h][h]=f}for(let h=0;h<=t;++h)s[0][h]=c[h][t];for(let h=0;h<=t;++h){let f=0,d=1,p=[];for(let g=0;g<=t;++g)p[g]=r.slice(0);p[0][0]=1;for(let g=1;g<=n;++g){let m=0,y=h-g,_=t-g;h>=g&&(p[d][0]=p[f][0]/c[_+1][y],m=p[d][0]*c[y][_]);let x=y>=-1?1:-y,v=h-1<=_?g-1:t-h;for(let I=x;I<=v;++I)p[d][I]=(p[f][I]-p[f][I-1])/c[_+1][y+I],m+=p[d][I]*c[y+I][_];h<=_&&(p[d][g]=-p[f][g-1]/c[_+1][h],m+=p[d][g]*c[h][_]),s[g][h]=m;let T=f;f=d,d=T}}let u=t;for(let h=1;h<=n;++h){for(let f=0;f<=t;++f)s[h][f]*=u;u*=t-h}return s}function Tg(o,e,t,n,i){let r=i<o?i:o,s=[],c=fu(o,n,e),l=Ag(c,n,o,r,e),a=[];for(let u=0;u<t.length;++u){let h=t[u].clone(),f=h.w;h.x*=f,h.y*=f,h.z*=f,a[u]=h}for(let u=0;u<=r;++u){let h=a[c-o].clone().multiplyScalar(l[u][0]);for(let f=1;f<=o;++f)h.add(a[c-o+f].clone().multiplyScalar(l[u][f]));s[u]=h}for(let u=r+1;u<=i+1;++u)s[u]=new It(0,0,0);return s}function Eg(o,e){let t=1;for(let i=2;i<=o;++i)t*=i;let n=1;for(let i=2;i<=e;++i)n*=i;for(let i=2;i<=o-e;++i)n*=i;return t/n}function Sg(o){let e=o.length,t=[],n=[];for(let r=0;r<e;++r){let s=o[r];t[r]=new H(s.x,s.y,s.z),n[r]=s.w}let i=[];for(let r=0;r<e;++r){let s=t[r].clone();for(let c=1;c<=r;++c)s.sub(i[r-c].clone().multiplyScalar(Eg(r,c)*n[c]));i[r]=s.divideScalar(n[0])}return i}function pu(o,e,t,n,i){let r=Tg(o,e,t,n,i);return Sg(r)}var Zs=class extends Ss{constructor(e,t,n,i,r){super();let s=t?t.length-1:0,c=n?n.length:0;this.degree=e,this.knots=t,this.controlPoints=[],this.startKnot=i||0,this.endKnot=r||s;for(let l=0;l<c;++l){let a=n[l];this.controlPoints[l]=new It(a.x,a.y,a.z,a.w)}}getPoint(e,t=new H){let n=t,i=this.knots[this.startKnot]+e*(this.knots[this.endKnot]-this.knots[this.startKnot]),r=du(this.degree,this.knots,this.controlPoints,i);return r.w!==1&&r.divideScalar(r.w),n.set(r.x,r.y,r.z)}getTangent(e,t=new H){let n=t,i=this.knots[0]+e*(this.knots[this.knots.length-1]-this.knots[0]),r=pu(this.degree,this.knots,this.controlPoints,i,1);return n.copy(r[1]).normalize(),n}toJSON(){let e=super.toJSON();return e.degree=this.degree,e.knots=[...this.knots],e.controlPoints=this.controlPoints.map(t=>t.toArray()),e.startKnot=this.startKnot,e.endKnot=this.endKnot,e}fromJSON(e){return super.fromJSON(e),this.degree=e.degree,this.knots=[...e.knots],this.controlPoints=e.controlPoints.map(t=>new It(t[0],t[1],t[2],t[3])),this.startKnot=e.startKnot,this.endKnot=e.endKnot,this}};var Ye,Nt,Ht,$s=class extends Je{constructor(e){super(e)}load(e,t,n,i){let r=this,s=r.path===""?Vt.extractUrlBase(e):r.path,c=new Tt(this.manager);c.setPath(r.path),c.setResponseType("arraybuffer"),c.setRequestHeader(r.requestHeader),c.setWithCredentials(r.withCredentials),c.load(e,function(l){try{t(r.parse(l,s))}catch(a){i?i(a):console.error(a),r.manager.itemError(e)}},n,i)}parse(e,t){if(wg(e))Ye=new lc().parse(e);else{let i=yu(e);if(!Rg(i))throw new Error("THREE.FBXLoader: Unknown format.");if(mu(i)<7e3)throw new Error("THREE.FBXLoader: FBX version not supported, FileVersion: "+mu(i));Ye=new cc().parse(i)}let n=new Yt(this.manager).setPath(this.resourcePath||t).setCrossOrigin(this.crossOrigin);return new sc(n,this.manager).parse(Ye)}},sc=class{constructor(e,t){this.textureLoader=e,this.manager=t}parse(){Nt=this.parseConnections();let e=this.parseImages(),t=this.parseTextures(e),n=this.parseMaterials(t),i=this.parseDeformers(),r=new oc().parse(i);return this.parseScene(i,r,n),Ht}parseConnections(){let e=new Map;return"Connections"in Ye&&Ye.Connections.connections.forEach(function(n){let i=n[0],r=n[1],s=n[2];e.has(i)||e.set(i,{parents:[],children:[]});let c={ID:r,relationship:s};e.get(i).parents.push(c),e.has(r)||e.set(r,{parents:[],children:[]});let l={ID:i,relationship:s};e.get(r).children.push(l)}),e}parseImages(){let e={},t={};if("Video"in Ye.Objects){let n=Ye.Objects.Video;for(let i in n){let r=n[i],s=parseInt(i);if(e[s]=r.RelativeFilename||r.Filename,"Content"in r){let c=r.Content instanceof ArrayBuffer&&r.Content.byteLength>0,l=typeof r.Content=="string"&&r.Content!=="";if(c||l){let a=this.parseImage(n[i]);t[r.RelativeFilename||r.Filename]=a}}}}for(let n in e){let i=e[n];t[i]!==void 0?e[n]=t[i]:e[n]=e[n].split("\\").pop()}return e}parseImage(e){let t=e.Content,n=e.RelativeFilename||e.Filename,i=n.slice(n.lastIndexOf(".")+1).toLowerCase(),r;switch(i){case"bmp":r="image/bmp";break;case"jpg":case"jpeg":r="image/jpeg";break;case"png":r="image/png";break;case"tif":r="image/tiff";break;case"tga":this.manager.getHandler(".tga")===null&&console.warn("FBXLoader: TGA loader not found, skipping ",n),r="image/tga";break;default:console.warn('FBXLoader: Image type "'+i+'" is not supported.');return}if(typeof t=="string")return"data:"+r+";base64,"+t;{let s=new Uint8Array(t);return window.URL.createObjectURL(new Blob([s],{type:r}))}}parseTextures(e){let t=new Map;if("Texture"in Ye.Objects){let n=Ye.Objects.Texture;for(let i in n){let r=this.parseTexture(n[i],e);t.set(parseInt(i),r)}}return t}parseTexture(e,t){let n=this.loadTexture(e,t);n.ID=e.id,n.name=e.attrName;let i=e.WrapModeU,r=e.WrapModeV,s=i!==void 0?i.value:0,c=r!==void 0?r.value:0;if(n.wrapS=s===0?bt:Lt,n.wrapT=c===0?bt:Lt,"Scaling"in e){let l=e.Scaling.value;n.repeat.x=l[0],n.repeat.y=l[1]}if("Translation"in e){let l=e.Translation.value;n.offset.x=l[0],n.offset.y=l[1]}return n}loadTexture(e,t){let n=new Set(["tga","tif","tiff","exr","dds","hdr","ktx2"]),i=e.FileName.split(".").pop().toLowerCase(),r=n.has(i)?this.manager.getHandler(`.${i}`):this.textureLoader;if(!r)return console.warn(`FBXLoader: ${i.toUpperCase()} loader not found, creating placeholder texture for`,e.RelativeFilename),new cn;let s=r.path;s||r.setPath(this.textureLoader.path);let c=Nt.get(e.id).children,l;c!==void 0&&c.length>0&&t[c[0].ID]!==void 0&&(l=t[c[0].ID],(l.indexOf("blob:")===0||l.indexOf("data:")===0)&&r.setPath(void 0));let a=r.load(l);return r.setPath(s),a}parseMaterials(e){let t=new Map;if("Material"in Ye.Objects){let n=Ye.Objects.Material;for(let i in n){let r=this.parseMaterial(n[i],e);r!==null&&t.set(parseInt(i),r)}}return t}parseMaterial(e,t){let n=e.id,i=e.attrName,r=e.ShadingModel;if(typeof r=="object"&&(r=r.value),!Nt.has(n))return null;let s=this.parseParameters(e,t,n),c;switch(r.toLowerCase()){case"phong":c=new At;break;case"lambert":c=new rr;break;default:console.warn('THREE.FBXLoader: unknown material type "%s". Defaulting to MeshPhongMaterial.',r),c=new At;break}return c.setValues(s),c.name=i,c}parseParameters(e,t,n){let i={};e.BumpFactor&&(i.bumpScale=e.BumpFactor.value),e.Diffuse?i.color=tt.toWorkingColorSpace(new _e().fromArray(e.Diffuse.value),Me):e.DiffuseColor&&(e.DiffuseColor.type==="Color"||e.DiffuseColor.type==="ColorRGB")&&(i.color=tt.toWorkingColorSpace(new _e().fromArray(e.DiffuseColor.value),Me)),e.DisplacementFactor&&(i.displacementScale=e.DisplacementFactor.value),e.Emissive?i.emissive=tt.toWorkingColorSpace(new _e().fromArray(e.Emissive.value),Me):e.EmissiveColor&&(e.EmissiveColor.type==="Color"||e.EmissiveColor.type==="ColorRGB")&&(i.emissive=tt.toWorkingColorSpace(new _e().fromArray(e.EmissiveColor.value),Me)),e.EmissiveFactor&&(i.emissiveIntensity=parseFloat(e.EmissiveFactor.value)),i.opacity=1-(e.TransparencyFactor?parseFloat(e.TransparencyFactor.value):0),(i.opacity===1||i.opacity===0)&&(i.opacity=e.Opacity?parseFloat(e.Opacity.value):null,i.opacity===null&&(i.opacity=1-(e.TransparentColor?parseFloat(e.TransparentColor.value[0]):0))),i.opacity<1&&(i.transparent=!0),e.ReflectionFactor&&(i.reflectivity=e.ReflectionFactor.value),e.Shininess&&(i.shininess=e.Shininess.value),e.Specular?i.specular=tt.toWorkingColorSpace(new _e().fromArray(e.Specular.value),Me):e.SpecularColor&&e.SpecularColor.type==="Color"&&(i.specular=tt.toWorkingColorSpace(new _e().fromArray(e.SpecularColor.value),Me));let r=this;return Nt.get(n).children.forEach(function(s){let c=s.relationship;switch(c){case"Bump":i.bumpMap=r.getTexture(t,s.ID);break;case"Maya|TEX_ao_map":i.aoMap=r.getTexture(t,s.ID);break;case"DiffuseColor":case"Maya|TEX_color_map":i.map=r.getTexture(t,s.ID),i.map!==void 0&&(i.map.colorSpace=Me);break;case"DisplacementColor":i.displacementMap=r.getTexture(t,s.ID);break;case"EmissiveColor":i.emissiveMap=r.getTexture(t,s.ID),i.emissiveMap!==void 0&&(i.emissiveMap.colorSpace=Me);break;case"NormalMap":case"Maya|TEX_normal_map":i.normalMap=r.getTexture(t,s.ID);break;case"ReflectionColor":i.envMap=r.getTexture(t,s.ID),i.envMap!==void 0&&(i.envMap.mapping=Ll,i.envMap.colorSpace=Me);break;case"SpecularColor":i.specularMap=r.getTexture(t,s.ID),i.specularMap!==void 0&&(i.specularMap.colorSpace=Me);break;case"TransparentColor":case"TransparencyFactor":i.alphaMap=r.getTexture(t,s.ID),i.transparent=!0;break;case"AmbientColor":case"ShininessExponent":case"SpecularFactor":case"VectorDisplacementColor":default:console.warn("THREE.FBXLoader: %s map is not supported in three.js, skipping texture.",c);break}}),i}getTexture(e,t){return"LayeredTexture"in Ye.Objects&&t in Ye.Objects.LayeredTexture&&(console.warn("THREE.FBXLoader: layered textures are not supported in three.js. Discarding all but first layer."),t=Nt.get(t).children[0].ID),e.get(t)}parseDeformers(){let e={},t={};if("Deformer"in Ye.Objects){let n=Ye.Objects.Deformer;for(let i in n){let r=n[i],s=Nt.get(parseInt(i));if(r.attrType==="Skin"){let c=this.parseSkeleton(s,n);c.ID=i,s.parents.length>1&&console.warn("THREE.FBXLoader: skeleton attached to more than one geometry is not supported."),c.geometryID=s.parents[0].ID,e[i]=c}else if(r.attrType==="BlendShape"){let c={id:i};c.rawTargets=this.parseMorphTargets(s,n),c.id=i,s.parents.length>1&&console.warn("THREE.FBXLoader: morph target attached to more than one geometry is not supported."),t[i]=c}}}return{skeletons:e,morphTargets:t}}parseSkeleton(e,t){let n=[];return e.children.forEach(function(i){let r=t[i.ID];if(r.attrType!=="Cluster")return;let s={ID:i.ID,indices:[],weights:[],transformLink:new Ae().fromArray(r.TransformLink.a)};"Indexes"in r&&(s.indices=r.Indexes.a,s.weights=r.Weights.a),n.push(s)}),{rawBones:n,bones:[]}}parseMorphTargets(e,t){let n=[];for(let i=0;i<e.children.length;i++){let r=e.children[i],s=t[r.ID],c={name:s.attrName,initialWeight:s.DeformPercent,id:s.id,fullWeights:s.FullWeights.a};if(s.attrType!=="BlendShapeChannel")return;c.geoID=Nt.get(parseInt(r.ID)).children.filter(function(l){return l.relationship===void 0})[0].ID,n.push(c)}return n}parseScene(e,t,n){Ht=new _t;let i=this.parseModels(e.skeletons,t,n),r=Ye.Objects.Model,s=this;i.forEach(function(l){let a=r[l.ID];s.setLookAtProperties(l,a),Nt.get(l.ID).parents.forEach(function(h){let f=i.get(h.ID);f!==void 0&&f.add(l)}),l.parent===null&&Ht.add(l)}),this.bindSkeleton(e.skeletons,t,i),this.addGlobalSceneSettings(),Ht.traverse(function(l){if(l.userData.transformData){l.parent&&(l.userData.transformData.parentMatrix=l.parent.matrix,l.userData.transformData.parentMatrixWorld=l.parent.matrixWorld);let a=gu(l.userData.transformData);l.applyMatrix4(a),l.updateWorldMatrix()}});let c=new ac().parse();Ht.children.length===1&&Ht.children[0].isGroup&&(Ht.children[0].animations=c,Ht=Ht.children[0]),Ht.animations=c}parseModels(e,t,n){let i=new Map,r=Ye.Objects.Model;for(let s in r){let c=parseInt(s),l=r[s],a=Nt.get(c),u=this.buildSkeleton(a,e,c,l.attrName);if(!u){switch(l.attrType){case"Camera":u=this.createCamera(a);break;case"Light":u=this.createLight(a);break;case"Mesh":u=this.createMesh(a,t,n);break;case"NurbsCurve":u=this.createCurve(a,t);break;case"LimbNode":case"Root":u=new Fn;break;case"Null":default:u=new _t;break}u.name=l.attrName?ht.sanitizeNodeName(l.attrName):"",u.userData.originalName=l.attrName,u.ID=c}this.getTransformData(u,l),i.set(c,u)}return i}buildSkeleton(e,t,n,i){let r=null;return e.parents.forEach(function(s){for(let c in t){let l=t[c];l.rawBones.forEach(function(a,u){if(a.ID===s.ID){let h=r;r=new Fn,r.matrixWorld.copy(a.transformLink),r.name=i?ht.sanitizeNodeName(i):"",r.userData.originalName=i,r.ID=n,l.bones[u]=r,h!==null&&r.add(h)}})}}),r}createCamera(e){let t,n;if(e.children.forEach(function(i){let r=Ye.Objects.NodeAttribute[i.ID];r!==void 0&&(n=r)}),n===void 0)t=new mt;else{let i=0;n.CameraProjectionType!==void 0&&n.CameraProjectionType.value===1&&(i=1);let r=1;n.NearPlane!==void 0&&(r=n.NearPlane.value/1e3);let s=1e3;n.FarPlane!==void 0&&(s=n.FarPlane.value/1e3);let c=window.innerWidth,l=window.innerHeight;n.AspectWidth!==void 0&&n.AspectHeight!==void 0&&(c=n.AspectWidth.value,l=n.AspectHeight.value);let a=c/l,u=45;n.FieldOfView!==void 0&&(u=n.FieldOfView.value);let h=n.FocalLength?n.FocalLength.value:null;switch(i){case 0:t=new Rn(u,a,r,s),h!==null&&t.setFocalLength(h);break;case 1:console.warn("THREE.FBXLoader: Orthographic cameras not supported yet."),t=new mt;break;default:console.warn("THREE.FBXLoader: Unknown camera type "+i+"."),t=new mt;break}}return t}createLight(e){let t,n;if(e.children.forEach(function(i){let r=Ye.Objects.NodeAttribute[i.ID];r!==void 0&&(n=r)}),n===void 0)t=new mt;else{let i;n.LightType===void 0?i=0:i=n.LightType.value;let r=16777215;n.Color!==void 0&&(r=tt.toWorkingColorSpace(new _e().fromArray(n.Color.value),Me));let s=n.Intensity===void 0?1:n.Intensity.value/100;n.CastLightOnObject!==void 0&&n.CastLightOnObject.value===0&&(s=0);let c=0;n.FarAttenuationEnd!==void 0&&(n.EnableFarAttenuation!==void 0&&n.EnableFarAttenuation.value===0?c=0:c=n.FarAttenuationEnd.value);let l=1;switch(i){case 0:t=new Kn(r,s,c,l);break;case 1:t=new mi(r,s);break;case 2:let a=Math.PI/3;n.InnerAngle!==void 0&&(a=wt.degToRad(n.InnerAngle.value));let u=0;n.OuterAngle!==void 0&&(u=wt.degToRad(n.OuterAngle.value),u=Math.max(u,1)),t=new pi(r,s,c,a,u,l);break;default:console.warn("THREE.FBXLoader: Unknown light type "+n.LightType.value+", defaulting to a PointLight."),t=new Kn(r,s);break}n.CastShadows!==void 0&&n.CastShadows.value===1&&(t.castShadow=!0)}return t}createMesh(e,t,n){let i,r=null,s=null,c=[];return e.children.forEach(function(l){t.has(l.ID)&&(r=t.get(l.ID)),n.has(l.ID)&&c.push(n.get(l.ID))}),c.length>1?s=c:c.length>0?s=c[0]:(s=new At({name:Je.DEFAULT_MATERIAL_NAME,color:13421772}),c.push(s)),"color"in r.attributes&&c.forEach(function(l){l.vertexColors=!0}),r.FBX_Deformer?(i=new ci(r,s),i.normalizeSkinWeights()):i=new lt(r,s),i}createCurve(e,t){let n=e.children.reduce(function(r,s){return t.has(s.ID)&&(r=t.get(s.ID)),r},null),i=new qt({name:Je.DEFAULT_MATERIAL_NAME,color:3342591,linewidth:1});return new kn(n,i)}getTransformData(e,t){let n={};"InheritType"in t&&(n.inheritType=parseInt(t.InheritType.value)),"RotationOrder"in t?n.eulerOrder=Ur(t.RotationOrder.value):n.eulerOrder=Ur(0),"Lcl_Translation"in t&&(n.translation=t.Lcl_Translation.value),"PreRotation"in t&&(n.preRotation=t.PreRotation.value),"Lcl_Rotation"in t&&(n.rotation=t.Lcl_Rotation.value),"PostRotation"in t&&(n.postRotation=t.PostRotation.value),"Lcl_Scaling"in t&&(n.scale=t.Lcl_Scaling.value),"ScalingOffset"in t&&(n.scalingOffset=t.ScalingOffset.value),"ScalingPivot"in t&&(n.scalingPivot=t.ScalingPivot.value),"RotationOffset"in t&&(n.rotationOffset=t.RotationOffset.value),"RotationPivot"in t&&(n.rotationPivot=t.RotationPivot.value),e.userData.transformData=n}setLookAtProperties(e,t){"LookAtProperty"in t&&Nt.get(e.ID).children.forEach(function(i){if(i.relationship==="LookAtProperty"){let r=Ye.Objects.Model[i.ID];if("Lcl_Translation"in r){let s=r.Lcl_Translation.value;e.target!==void 0?(e.target.position.fromArray(s),Ht.add(e.target)):e.lookAt(new H().fromArray(s))}}})}bindSkeleton(e,t,n){let i=this.parsePoseNodes();for(let r in e){let s=e[r];Nt.get(parseInt(s.ID)).parents.forEach(function(l){if(t.has(l.ID)){let a=l.ID;Nt.get(a).parents.forEach(function(h){n.has(h.ID)&&n.get(h.ID).bind(new li(s.bones),i[h.ID])})}})}}parsePoseNodes(){let e={};if("Pose"in Ye.Objects){let t=Ye.Objects.Pose;for(let n in t)if(t[n].attrType==="BindPose"&&t[n].NbPoseNodes>0){let i=t[n].PoseNode;Array.isArray(i)?i.forEach(function(r){e[r.Node]=new Ae().fromArray(r.Matrix.a)}):e[i.Node]=new Ae().fromArray(i.Matrix.a)}}return e}addGlobalSceneSettings(){if("GlobalSettings"in Ye){if("AmbientColor"in Ye.GlobalSettings){let e=Ye.GlobalSettings.AmbientColor.value,t=e[0],n=e[1],i=e[2];if(t!==0||n!==0||i!==0){let r=new _e().setRGB(t,n,i,Me);Ht.add(new or(r,1))}}Ht.userData.upAxis=Ye.GlobalSettings.UpAxis?.value,Ht.userData.upAxisSign=Ye.GlobalSettings.UpAxisSign?.value,"UnitScaleFactor"in Ye.GlobalSettings&&(Ht.userData.unitScaleFactor=Ye.GlobalSettings.UnitScaleFactor.value)}}},oc=class{constructor(){this.negativeMaterialIndices=!1}parse(e){let t=new Map;if("Geometry"in Ye.Objects){let n=Ye.Objects.Geometry;for(let i in n){let r=Nt.get(parseInt(i)),s=this.parseGeometry(r,n[i],e);t.set(parseInt(i),s)}}return this.negativeMaterialIndices===!0&&console.warn("THREE.FBXLoader: The FBX file contains invalid (negative) material indices. The asset might not render as expected."),t}parseGeometry(e,t,n){switch(t.attrType){case"Mesh":return this.parseMeshGeometry(e,t,n);case"NurbsCurve":return this.parseNurbsGeometry(t)}}parseMeshGeometry(e,t,n){let i=n.skeletons,r=[],s=e.parents.map(function(h){return Ye.Objects.Model[h.ID]});if(s.length===0)return;let c=e.children.reduce(function(h,f){return i[f.ID]!==void 0&&(h=i[f.ID]),h},null);e.children.forEach(function(h){n.morphTargets[h.ID]!==void 0&&r.push(n.morphTargets[h.ID])});let l=s[0],a={};"RotationOrder"in l&&(a.eulerOrder=Ur(l.RotationOrder.value)),"InheritType"in l&&(a.inheritType=parseInt(l.InheritType.value)),"GeometricTranslation"in l&&(a.translation=l.GeometricTranslation.value),"GeometricRotation"in l&&(a.rotation=l.GeometricRotation.value),"GeometricScaling"in l&&(a.scale=l.GeometricScaling.value);let u=gu(a);return this.genGeometry(t,c,r,u)}genGeometry(e,t,n,i){let r=new Ve;e.attrName&&(r.name=e.attrName);let s=this.parseGeoNode(e,t),c=this.genBuffers(s),l=new ve(c.vertex,3);if(l.applyMatrix4(i),r.setAttribute("position",l),c.colors.length>0&&r.setAttribute("color",new ve(c.colors,3)),t&&(r.setAttribute("skinIndex",new br(c.weightsIndices,4)),r.setAttribute("skinWeight",new ve(c.vertexWeights,4)),r.FBX_Deformer=t),c.normal.length>0){let a=new qe().getNormalMatrix(i),u=new ve(c.normal,3);u.applyNormalMatrix(a),r.setAttribute("normal",u)}if(c.uvs.forEach(function(a,u){let h=u===0?"uv":`uv${u}`;r.setAttribute(h,new ve(c.uvs[u],2))}),s.material&&s.material.mappingType!=="AllSame"){let a=c.materialIndex[0],u=0;if(c.materialIndex.forEach(function(h,f){h!==a&&(r.addGroup(u,f-u,a),a=h,u=f)}),r.groups.length>0){let h=r.groups[r.groups.length-1],f=h.start+h.count;f!==c.materialIndex.length&&r.addGroup(f,c.materialIndex.length-f,a)}r.groups.length===0&&r.addGroup(0,c.materialIndex.length,c.materialIndex[0])}return this.addMorphTargets(r,e,n,i),r}parseGeoNode(e,t){let n={};if(n.vertexPositions=e.Vertices!==void 0?e.Vertices.a:[],n.vertexIndices=e.PolygonVertexIndex!==void 0?e.PolygonVertexIndex.a:[],e.LayerElementColor&&(n.color=this.parseVertexColors(e.LayerElementColor[0])),e.LayerElementMaterial&&(n.material=this.parseMaterialIndices(e.LayerElementMaterial[0])),e.LayerElementNormal&&(n.normal=this.parseNormals(e.LayerElementNormal[0])),e.LayerElementUV){n.uv=[];let i=0;for(;e.LayerElementUV[i];)e.LayerElementUV[i].UV&&n.uv.push(this.parseUVs(e.LayerElementUV[i])),i++}return n.weightTable={},t!==null&&(n.skeleton=t,t.rawBones.forEach(function(i,r){i.indices.forEach(function(s,c){n.weightTable[s]===void 0&&(n.weightTable[s]=[]),n.weightTable[s].push({id:r,weight:i.weights[c]})})})),n}genBuffers(e){let t={vertex:[],normal:[],colors:[],uvs:[],materialIndex:[],vertexWeights:[],weightsIndices:[]},n=0,i=0,r=!1,s=[],c=[],l=[],a=[],u=[],h=[],f=this;return e.vertexIndices.forEach(function(d,p){let g,m=!1;d<0&&(d=d^-1,m=!0);let y=[],_=[];if(s.push(d*3,d*3+1,d*3+2),e.color){let x=Js(p,n,d,e.color);l.push(x[0],x[1],x[2])}if(e.skeleton){if(e.weightTable[d]!==void 0&&e.weightTable[d].forEach(function(x){_.push(x.weight),y.push(x.id)}),_.length>4){r||(console.warn("THREE.FBXLoader: Vertex has more than 4 skinning weights assigned to vertex. Deleting additional weights."),r=!0);let x=[0,0,0,0],v=[0,0,0,0];_.forEach(function(T,I){let S=T,w=y[I];v.forEach(function(E,D,N){if(S>E){N[D]=S,S=E;let O=x[D];x[D]=w,w=O}})}),y=x,_=v}for(;_.length<4;)_.push(0),y.push(0);for(let x=0;x<4;++x)u.push(_[x]),h.push(y[x])}if(e.normal){let x=Js(p,n,d,e.normal);c.push(x[0],x[1],x[2])}e.material&&e.material.mappingType!=="AllSame"&&(g=Js(p,n,d,e.material)[0],g<0&&(f.negativeMaterialIndices=!0,g=0)),e.uv&&e.uv.forEach(function(x,v){let T=Js(p,n,d,x);a[v]===void 0&&(a[v]=[]),a[v].push(T[0]),a[v].push(T[1])}),i++,m&&(f.genFace(t,e,s,g,c,l,a,u,h,i),n++,i=0,s=[],c=[],l=[],a=[],u=[],h=[])}),t}getNormalNewell(e){let t=new H(0,0,0);for(let n=0;n<e.length;n++){let i=e[n],r=e[(n+1)%e.length];t.x+=(i.y-r.y)*(i.z+r.z),t.y+=(i.z-r.z)*(i.x+r.x),t.z+=(i.x-r.x)*(i.y+r.y)}return t.normalize(),t}getNormalTangentAndBitangent(e){let t=this.getNormalNewell(e),i=(Math.abs(t.z)>.5?new H(0,1,0):new H(0,0,1)).cross(t).normalize(),r=t.clone().cross(i).normalize();return{normal:t,tangent:i,bitangent:r}}flattenVertex(e,t,n){return new ze(e.dot(t),e.dot(n))}genFace(e,t,n,i,r,s,c,l,a,u){let h;if(u>3){let f=[],d=t.baseVertexPositions||t.vertexPositions;for(let y=0;y<n.length;y+=3)f.push(new H(d[n[y]],d[n[y+1]],d[n[y+2]]));let{tangent:p,bitangent:g}=this.getNormalTangentAndBitangent(f),m=[];for(let y of f)m.push(this.flattenVertex(y,p,g));h=ui.triangulateShape(m,[])}else h=[[0,1,2]];for(let[f,d,p]of h)e.vertex.push(t.vertexPositions[n[f*3]]),e.vertex.push(t.vertexPositions[n[f*3+1]]),e.vertex.push(t.vertexPositions[n[f*3+2]]),e.vertex.push(t.vertexPositions[n[d*3]]),e.vertex.push(t.vertexPositions[n[d*3+1]]),e.vertex.push(t.vertexPositions[n[d*3+2]]),e.vertex.push(t.vertexPositions[n[p*3]]),e.vertex.push(t.vertexPositions[n[p*3+1]]),e.vertex.push(t.vertexPositions[n[p*3+2]]),t.skeleton&&(e.vertexWeights.push(l[f*4]),e.vertexWeights.push(l[f*4+1]),e.vertexWeights.push(l[f*4+2]),e.vertexWeights.push(l[f*4+3]),e.vertexWeights.push(l[d*4]),e.vertexWeights.push(l[d*4+1]),e.vertexWeights.push(l[d*4+2]),e.vertexWeights.push(l[d*4+3]),e.vertexWeights.push(l[p*4]),e.vertexWeights.push(l[p*4+1]),e.vertexWeights.push(l[p*4+2]),e.vertexWeights.push(l[p*4+3]),e.weightsIndices.push(a[f*4]),e.weightsIndices.push(a[f*4+1]),e.weightsIndices.push(a[f*4+2]),e.weightsIndices.push(a[f*4+3]),e.weightsIndices.push(a[d*4]),e.weightsIndices.push(a[d*4+1]),e.weightsIndices.push(a[d*4+2]),e.weightsIndices.push(a[d*4+3]),e.weightsIndices.push(a[p*4]),e.weightsIndices.push(a[p*4+1]),e.weightsIndices.push(a[p*4+2]),e.weightsIndices.push(a[p*4+3])),t.color&&(e.colors.push(s[f*3]),e.colors.push(s[f*3+1]),e.colors.push(s[f*3+2]),e.colors.push(s[d*3]),e.colors.push(s[d*3+1]),e.colors.push(s[d*3+2]),e.colors.push(s[p*3]),e.colors.push(s[p*3+1]),e.colors.push(s[p*3+2])),t.material&&t.material.mappingType!=="AllSame"&&(e.materialIndex.push(i),e.materialIndex.push(i),e.materialIndex.push(i)),t.normal&&(e.normal.push(r[f*3]),e.normal.push(r[f*3+1]),e.normal.push(r[f*3+2]),e.normal.push(r[d*3]),e.normal.push(r[d*3+1]),e.normal.push(r[d*3+2]),e.normal.push(r[p*3]),e.normal.push(r[p*3+1]),e.normal.push(r[p*3+2])),t.uv&&t.uv.forEach(function(g,m){e.uvs[m]===void 0&&(e.uvs[m]=[]),e.uvs[m].push(c[m][f*2]),e.uvs[m].push(c[m][f*2+1]),e.uvs[m].push(c[m][d*2]),e.uvs[m].push(c[m][d*2+1]),e.uvs[m].push(c[m][p*2]),e.uvs[m].push(c[m][p*2+1])})}addMorphTargets(e,t,n,i){if(n.length===0)return;e.morphTargetsRelative=!0,e.morphAttributes.position=[];let r=this;n.forEach(function(s){s.rawTargets.forEach(function(c){let l=Ye.Objects.Geometry[c.geoID];l!==void 0&&r.genMorphGeometry(e,t,l,i,c.name)})})}genMorphGeometry(e,t,n,i,r){let s=t.Vertices!==void 0?t.Vertices.a:[],c=t.PolygonVertexIndex!==void 0?t.PolygonVertexIndex.a:[],l=n.Vertices!==void 0?n.Vertices.a:[],a=n.Indexes!==void 0?n.Indexes.a:[],u=e.attributes.position.count*3,h=new Float32Array(u);for(let g=0;g<a.length;g++){let m=a[g]*3;h[m]=l[g*3],h[m+1]=l[g*3+1],h[m+2]=l[g*3+2]}let f={vertexIndices:c,vertexPositions:h,baseVertexPositions:s},d=this.genBuffers(f),p=new ve(d.vertex,3);p.name=r||n.attrName,p.applyMatrix4(i),e.morphAttributes.position.push(p)}parseNormals(e){let t=e.MappingInformationType,n=e.ReferenceInformationType,i=e.Normals.a,r=[];return n==="IndexToDirect"&&("NormalIndex"in e?r=e.NormalIndex.a:"NormalsIndex"in e&&(r=e.NormalsIndex.a)),{dataSize:3,buffer:i,indices:r,mappingType:t,referenceType:n}}parseUVs(e){let t=e.MappingInformationType,n=e.ReferenceInformationType,i=e.UV.a,r=[];return n==="IndexToDirect"&&(r=e.UVIndex.a),{dataSize:2,buffer:i,indices:r,mappingType:t,referenceType:n}}parseVertexColors(e){let t=e.MappingInformationType,n=e.ReferenceInformationType,i=e.Colors.a,r=[];n==="IndexToDirect"&&(r=e.ColorIndex.a);for(let s=0,c=new _e;s<i.length;s+=4)c.fromArray(i,s),tt.toWorkingColorSpace(c,Me),c.toArray(i,s);return{dataSize:4,buffer:i,indices:r,mappingType:t,referenceType:n}}parseMaterialIndices(e){let t=e.MappingInformationType,n=e.ReferenceInformationType;if(t==="NoMappingInformation")return{dataSize:1,buffer:[0],indices:[0],mappingType:"AllSame",referenceType:n};let i=e.Materials.a,r=[];for(let s=0;s<i.length;++s)r.push(s);return{dataSize:1,buffer:i,indices:r,mappingType:t,referenceType:n}}parseNurbsGeometry(e){let t=parseInt(e.Order);if(isNaN(t))return console.error("THREE.FBXLoader: Invalid Order %s given for geometry ID: %s",e.Order,e.id),new Ve;let n=t-1,i=e.KnotVector.a,r=[],s=e.Points.a;for(let h=0,f=s.length;h<f;h+=4)r.push(new It().fromArray(s,h));let c,l;if(e.Form==="Closed")r.push(r[0]);else if(e.Form==="Periodic"){c=n,l=i.length-1-c;for(let h=0;h<n;++h)r.push(r[h])}let u=new Zs(n,i,r,c,l).getPoints(r.length*12);return new Ve().setFromPoints(u)}},ac=class{parse(){let e=[],t=this.parseClips();if(t!==void 0)for(let n in t){let i=t[n],r=this.addClip(i);e.push(r)}return e}parseClips(){if(Ye.Objects.AnimationCurve===void 0)return;let e=this.parseAnimationCurveNodes();this.parseAnimationCurves(e);let t=this.parseAnimationLayers(e);return this.parseAnimStacks(t)}parseAnimationCurveNodes(){let e=Ye.Objects.AnimationCurveNode,t=new Map;for(let n in e){let i=e[n];if(i.attrName.match(/S|R|T|DeformPercent/)!==null){let r={id:i.id,attr:i.attrName,curves:{}};t.set(r.id,r)}}return t}parseAnimationCurves(e){let t=Ye.Objects.AnimationCurve;for(let n in t){let i={id:t[n].id,times:t[n].KeyTime.a.map(Cg),values:t[n].KeyValueFloat.a},r=Nt.get(i.id);if(r!==void 0){let s=r.parents[0].ID,c=r.parents[0].relationship;c.match(/X/)?e.get(s).curves.x=i:c.match(/Y/)?e.get(s).curves.y=i:c.match(/Z/)?e.get(s).curves.z=i:c.match(/DeformPercent/)&&e.has(s)&&(e.get(s).curves.morph=i)}}}parseAnimationLayers(e){let t=Ye.Objects.AnimationLayer,n=new Map;for(let i in t){let r=[],s=Nt.get(parseInt(i));s!==void 0&&(s.children.forEach(function(l,a){if(e.has(l.ID)){let u=e.get(l.ID);if(u.curves.x!==void 0||u.curves.y!==void 0||u.curves.z!==void 0){if(r[a]===void 0){let h=Nt.get(l.ID).parents.filter(function(f){return f.relationship!==void 0})[0].ID;if(h!==void 0){let f=Ye.Objects.Model[h.toString()];if(f===void 0){console.warn("THREE.FBXLoader: Encountered a unused curve.",l);return}let d={modelName:f.attrName?ht.sanitizeNodeName(f.attrName):"",ID:f.id,initialPosition:[0,0,0],initialRotation:[0,0,0],initialScale:[1,1,1]};Ht.traverse(function(p){p.ID===f.id&&(d.transform=p.matrix,p.userData.transformData&&(d.eulerOrder=p.userData.transformData.eulerOrder))}),d.transform||(d.transform=new Ae),"PreRotation"in f&&(d.preRotation=f.PreRotation.value),"PostRotation"in f&&(d.postRotation=f.PostRotation.value),r[a]=d}}r[a]&&(r[a][u.attr]=u)}else if(u.curves.morph!==void 0){if(r[a]===void 0){let h=Nt.get(l.ID).parents.filter(function(y){return y.relationship!==void 0})[0].ID,f=Nt.get(h).parents[0].ID,d=Nt.get(f).parents[0].ID,p=Nt.get(d).parents[0].ID,g=Ye.Objects.Model[p],m={modelName:g.attrName?ht.sanitizeNodeName(g.attrName):"",morphName:Ye.Objects.Deformer[h].attrName};r[a]=m}r[a][u.attr]=u}}}),n.set(parseInt(i),r))}return n}parseAnimStacks(e){let t=Ye.Objects.AnimationStack,n={};for(let i in t){let r=Nt.get(parseInt(i)).children;r.length>1&&console.warn("THREE.FBXLoader: Encountered an animation stack with multiple layers, this is currently not supported. Ignoring subsequent layers.");let s=e.get(r[0].ID);n[i]={name:t[i].attrName,layer:s}}return n}addClip(e){let t=[],n=this;return e.layer.forEach(function(i){t=t.concat(n.generateTracks(i))}),new jn(e.name,-1,t)}generateTracks(e){let t=[],n=new H,i=new H;if(e.transform&&e.transform.decompose(n,new Mt,i),n=n.toArray(),i=i.toArray(),e.T!==void 0&&Object.keys(e.T.curves).length>0){let r=this.generateVectorTrack(e.modelName,e.T.curves,n,"position");r!==void 0&&t.push(r)}if(e.R!==void 0&&Object.keys(e.R.curves).length>0){let r=this.generateRotationTrack(e.modelName,e.R.curves,e.preRotation,e.postRotation,e.eulerOrder);r!==void 0&&t.push(r)}if(e.S!==void 0&&Object.keys(e.S.curves).length>0){let r=this.generateVectorTrack(e.modelName,e.S.curves,i,"scale");r!==void 0&&t.push(r)}if(e.DeformPercent!==void 0){let r=this.generateMorphTrack(e);r!==void 0&&t.push(r)}return t}generateVectorTrack(e,t,n,i){let r=this.getTimesForAllAxes(t),s=this.getKeyframeTrackValues(r,t,n);return new tn(e+"."+i,r,s)}generateRotationTrack(e,t,n,i,r){let s,c;if(t.x!==void 0&&t.y!==void 0&&t.z!==void 0){let f=this.interpolateRotations(t.x,t.y,t.z,r);s=f[0],c=f[1]}let l=Ur(0);n!==void 0&&(n=n.map(wt.degToRad),n.push(l),n=new zt().fromArray(n),n=new Mt().setFromEuler(n)),i!==void 0&&(i=i.map(wt.degToRad),i.push(l),i=new zt().fromArray(i),i=new Mt().setFromEuler(i).invert());let a=new Mt,u=new zt,h=[];if(!c||!s)return new en(e+".quaternion",[0],[0]);for(let f=0;f<c.length;f+=3)u.set(c[f],c[f+1],c[f+2],r),a.setFromEuler(u),n!==void 0&&a.premultiply(n),i!==void 0&&a.multiply(i),f>2&&new Mt().fromArray(h,(f-3)/3*4).dot(a)<0&&a.set(-a.x,-a.y,-a.z,-a.w),a.toArray(h,f/3*4);return new en(e+".quaternion",s,h)}generateMorphTrack(e){let t=e.DeformPercent.curves.morph,n=t.values.map(function(r){return r/100}),i=Ht.getObjectByName(e.modelName).morphTargetDictionary[e.morphName];return new In(e.modelName+".morphTargetInfluences["+i+"]",t.times,n)}getTimesForAllAxes(e){let t=[];if(e.x!==void 0&&(t=t.concat(e.x.times)),e.y!==void 0&&(t=t.concat(e.y.times)),e.z!==void 0&&(t=t.concat(e.z.times)),t=t.sort(function(n,i){return n-i}),t.length>1){let n=1,i=t[0];for(let r=1;r<t.length;r++){let s=t[r];s!==i&&(t[n]=s,i=s,n++)}t=t.slice(0,n)}return t}getKeyframeTrackValues(e,t,n){let i=n,r=[],s=-1,c=-1,l=-1;return e.forEach(function(a){if(t.x&&(s=t.x.times.indexOf(a)),t.y&&(c=t.y.times.indexOf(a)),t.z&&(l=t.z.times.indexOf(a)),s!==-1){let u=t.x.values[s];r.push(u),i[0]=u}else r.push(i[0]);if(c!==-1){let u=t.y.values[c];r.push(u),i[1]=u}else r.push(i[1]);if(l!==-1){let u=t.z.values[l];r.push(u),i[2]=u}else r.push(i[2])}),r}interpolateRotations(e,t,n,i){let r=[],s=[];r.push(e.times[0]),s.push(wt.degToRad(e.values[0])),s.push(wt.degToRad(t.values[0])),s.push(wt.degToRad(n.values[0]));for(let c=1;c<e.values.length;c++){let l=[e.values[c-1],t.values[c-1],n.values[c-1]];if(isNaN(l[0])||isNaN(l[1])||isNaN(l[2]))continue;let a=l.map(wt.degToRad),u=[e.values[c],t.values[c],n.values[c]];if(isNaN(u[0])||isNaN(u[1])||isNaN(u[2]))continue;let h=u.map(wt.degToRad),f=[u[0]-l[0],u[1]-l[1],u[2]-l[2]],d=[Math.abs(f[0]),Math.abs(f[1]),Math.abs(f[2])];if(d[0]>=180||d[1]>=180||d[2]>=180){let g=Math.max(...d)/180,m=new zt(...a,i),y=new zt(...h,i),_=new Mt().setFromEuler(m),x=new Mt().setFromEuler(y);_.dot(x)&&x.set(-x.x,-x.y,-x.z,-x.w);let v=e.times[c-1],T=e.times[c]-v,I=new Mt,S=new zt;for(let w=0;w<1;w+=1/g)I.copy(_.clone().slerp(x.clone(),w)),r.push(v+w*T),S.setFromQuaternion(I,i),s.push(S.x),s.push(S.y),s.push(S.z)}else r.push(e.times[c]),s.push(wt.degToRad(e.values[c])),s.push(wt.degToRad(t.values[c])),s.push(wt.degToRad(n.values[c]))}return[r,s]}},cc=class{getPrevNode(){return this.nodeStack[this.currentIndent-2]}getCurrentNode(){return this.nodeStack[this.currentIndent-1]}getCurrentProp(){return this.currentProp}pushStack(e){this.nodeStack.push(e),this.currentIndent+=1}popStack(){this.nodeStack.pop(),this.currentIndent-=1}setCurrentProp(e,t){this.currentProp=e,this.currentPropName=t}parse(e){this.currentIndent=0,this.allNodes=new eo,this.nodeStack=[],this.currentProp=[],this.currentPropName="";let t=this,n=e.split(/[\r\n]+/);return n.forEach(function(i,r){let s=i.match(/^[\s\t]*;/),c=i.match(/^[\s\t]*$/);if(s||c)return;let l=i.match("^\\t{"+t.currentIndent+"}(\\w+):(.*){",""),a=i.match("^\\t{"+t.currentIndent+"}(\\w+):[\\s\\t\\r\\n](.*)"),u=i.match("^\\t{"+(t.currentIndent-1)+"}}");l?t.parseNodeBegin(i,l):a?t.parseNodeProperty(i,a,n[++r]):u?t.popStack():i.match(/^[^\s\t}]/)&&t.parseNodePropertyContinued(i)}),this.allNodes}parseNodeBegin(e,t){let n=t[1].trim().replace(/^"/,"").replace(/"$/,""),i=t[2].split(",").map(function(l){return l.trim().replace(/^"/,"").replace(/"$/,"")}),r={name:n},s=this.parseNodeAttr(i),c=this.getCurrentNode();this.currentIndent===0?this.allNodes.add(n,r):n in c?(n==="PoseNode"?c.PoseNode.push(r):c[n].id!==void 0&&(c[n]={},c[n][c[n].id]=c[n]),s.id!==""&&(c[n][s.id]=r)):typeof s.id=="number"?(c[n]={},c[n][s.id]=r):n!=="Properties70"&&(n==="PoseNode"?c[n]=[r]:c[n]=r),typeof s.id=="number"&&(r.id=s.id),s.name!==""&&(r.attrName=s.name),s.type!==""&&(r.attrType=s.type),this.pushStack(r)}parseNodeAttr(e){let t=e[0];e[0]!==""&&(t=parseInt(e[0]),isNaN(t)&&(t=e[0]));let n="",i="";return e.length>1&&(n=e[1].replace(/^(\w+)::/,""),i=e[2]),{id:t,name:n,type:i}}parseNodeProperty(e,t,n){let i=t[1].replace(/^"/,"").replace(/"$/,"").trim(),r=t[2].replace(/^"/,"").replace(/"$/,"").trim();i==="Content"&&r===","&&(r=n.replace(/"/g,"").replace(/,$/,"").trim());let s=this.getCurrentNode();if(s.name==="Properties70"){this.parseNodeSpecialProperty(e,i,r);return}if(i==="C"){let l=r.split(",").slice(1),a=parseInt(l[0]),u=parseInt(l[1]),h=r.split(",").slice(3);h=h.map(function(f){return f.trim().replace(/^"/,"")}),i="connections",r=[a,u],Pg(r,h),s[i]===void 0&&(s[i]=[])}i==="Node"&&(s.id=r),i in s&&Array.isArray(s[i])?s[i].push(r):i!=="a"?s[i]=r:s.a=r,this.setCurrentProp(s,i),i==="a"&&r.slice(-1)!==","&&(s.a=rc(r))}parseNodePropertyContinued(e){let t=this.getCurrentNode();t.a+=e,e.slice(-1)!==","&&(t.a=rc(t.a))}parseNodeSpecialProperty(e,t,n){let i=n.split('",').map(function(u){return/^[-+0-9.,eE\s]+$/.test(u)?u.trim():u.trim().replace(/^\"/,"").replace(/\s/,"_")}),r=i[0],s=i[1],c=i[2],l=i[3],a=i[4];switch(s){case"int":case"enum":case"bool":case"ULongLong":case"double":case"Number":case"FieldOfView":a=parseFloat(a);break;case"Color":case"ColorRGB":case"Vector3D":case"Lcl_Translation":case"Lcl_Rotation":case"Lcl_Scaling":a=rc(a);break}this.getPrevNode()[r]={type:s,type2:c,flag:l,value:a},this.setCurrentProp(this.getPrevNode(),r)}},lc=class{parse(e){let t=new Qs(e);t.skip(23);let n=t.getUint32();if(n<6400)throw new Error("THREE.FBXLoader: FBX version not supported, FileVersion: "+n);let i=new eo;for(;!this.endOfContent(t);){let r=this.parseNode(t,n);r!==null&&i.add(r.name,r)}return i}endOfContent(e){return e.size()%16===0?(e.getOffset()+160+16&-16)>=e.size():e.getOffset()+160+16>=e.size()}parseNode(e,t){let n={},i=t>=7500?e.getUint64():e.getUint32(),r=t>=7500?e.getUint64():e.getUint32();t>=7500?e.getUint64():e.getUint32();let s=e.getUint8(),c=e.getString(s);if(i===0)return null;let l=[];for(let f=0;f<r;f++)l.push(this.parseProperty(e));let a=l.length>0?l[0]:"",u=l.length>1?l[1]:"",h=l.length>2?l[2]:"";for(n.singleProperty=r===1&&e.getOffset()===i;i>e.getOffset();){let f=this.parseNode(e,t);f!==null&&this.parseSubNode(c,n,f)}return n.propertyList=l,typeof a=="number"&&(n.id=a),u!==""&&(n.attrName=u),h!==""&&(n.attrType=h),c!==""&&(n.name=c),n}parseSubNode(e,t,n){if(n.singleProperty===!0){let i=n.propertyList[0];Array.isArray(i)?(t[n.name]=n,n.a=i):t[n.name]=i}else if(e==="Connections"&&n.name==="C"){let i=[];n.propertyList.forEach(function(r,s){s!==0&&i.push(r)}),t.connections===void 0&&(t.connections=[]),t.connections.push(i)}else if(n.name==="Properties70")Object.keys(n).forEach(function(r){t[r]=n[r]});else if(e==="Properties70"&&n.name==="P"){let i=n.propertyList[0],r=n.propertyList[1],s=n.propertyList[2],c=n.propertyList[3],l;i.indexOf("Lcl ")===0&&(i=i.replace("Lcl ","Lcl_")),r.indexOf("Lcl ")===0&&(r=r.replace("Lcl ","Lcl_")),r==="Color"||r==="ColorRGB"||r==="Vector"||r==="Vector3D"||r.indexOf("Lcl_")===0?l=[n.propertyList[4],n.propertyList[5],n.propertyList[6]]:l=n.propertyList[4],t[i]={type:r,type2:s,flag:c,value:l}}else t[n.name]===void 0?typeof n.id=="number"?(t[n.name]={},t[n.name][n.id]=n):t[n.name]=n:n.name==="PoseNode"?(Array.isArray(t[n.name])||(t[n.name]=[t[n.name]]),t[n.name].push(n)):t[n.name][n.id]===void 0&&(t[n.name][n.id]=n)}parseProperty(e){let t=e.getString(1),n;switch(t){case"C":return e.getBoolean();case"D":return e.getFloat64();case"F":return e.getFloat32();case"I":return e.getInt32();case"L":return e.getInt64();case"R":return n=e.getUint32(),e.getArrayBuffer(n);case"S":return n=e.getUint32(),e.getString(n);case"Y":return e.getInt16();case"b":case"c":case"d":case"f":case"i":case"l":let i=e.getUint32(),r=e.getUint32(),s=e.getUint32();if(r===0)switch(t){case"b":case"c":return e.getBooleanArray(i);case"d":return e.getFloat64Array(i);case"f":return e.getFloat32Array(i);case"i":return e.getInt32Array(i);case"l":return e.getInt64Array(i)}let c=Gs(new Uint8Array(e.getArrayBuffer(s))),l=new Qs(c.buffer);switch(t){case"b":case"c":return l.getBooleanArray(i);case"d":return l.getFloat64Array(i);case"f":return l.getFloat32Array(i);case"i":return l.getInt32Array(i);case"l":return l.getInt64Array(i)}break;default:throw new Error("THREE.FBXLoader: Unknown property type "+t)}}},Qs=class{constructor(e,t){this.dv=new DataView(e),this.offset=0,this.littleEndian=t!==void 0?t:!0,this._textDecoder=new TextDecoder}getOffset(){return this.offset}size(){return this.dv.buffer.byteLength}skip(e){this.offset+=e}getBoolean(){return(this.getUint8()&1)===1}getBooleanArray(e){let t=[];for(let n=0;n<e;n++)t.push(this.getBoolean());return t}getUint8(){let e=this.dv.getUint8(this.offset);return this.offset+=1,e}getInt16(){let e=this.dv.getInt16(this.offset,this.littleEndian);return this.offset+=2,e}getInt32(){let e=this.dv.getInt32(this.offset,this.littleEndian);return this.offset+=4,e}getInt32Array(e){let t=[];for(let n=0;n<e;n++)t.push(this.getInt32());return t}getUint32(){let e=this.dv.getUint32(this.offset,this.littleEndian);return this.offset+=4,e}getInt64(){let e,t;return this.littleEndian?(e=this.getUint32(),t=this.getUint32()):(t=this.getUint32(),e=this.getUint32()),t&2147483648?(t=~t&4294967295,e=~e&4294967295,e===4294967295&&(t=t+1&4294967295),e=e+1&4294967295,-(t*4294967296+e)):t*4294967296+e}getInt64Array(e){let t=[];for(let n=0;n<e;n++)t.push(this.getInt64());return t}getUint64(){let e,t;return this.littleEndian?(e=this.getUint32(),t=this.getUint32()):(t=this.getUint32(),e=this.getUint32()),t*4294967296+e}getFloat32(){let e=this.dv.getFloat32(this.offset,this.littleEndian);return this.offset+=4,e}getFloat32Array(e){let t=[];for(let n=0;n<e;n++)t.push(this.getFloat32());return t}getFloat64(){let e=this.dv.getFloat64(this.offset,this.littleEndian);return this.offset+=8,e}getFloat64Array(e){let t=[];for(let n=0;n<e;n++)t.push(this.getFloat64());return t}getArrayBuffer(e){let t=this.dv.buffer.slice(this.offset,this.offset+e);return this.offset+=e,t}getString(e){let t=this.offset,n=new Uint8Array(this.dv.buffer,t,e);this.skip(e);let i=n.indexOf(0);return i>=0&&(n=new Uint8Array(this.dv.buffer,t,i)),this._textDecoder.decode(n)}},eo=class{add(e,t){this[e]=t}};function wg(o){let e="Kaydara FBX Binary  \0";return o.byteLength>=e.length&&e===yu(o,0,e.length)}function Rg(o){let e=["K","a","y","d","a","r","a","\\","F","B","X","\\","B","i","n","a","r","y","\\","\\"],t=0;function n(i){let r=o[i-1];return o=o.slice(t+i),t++,r}for(let i=0;i<e.length;++i)if(n(1)===e[i])return!1;return!0}function mu(o){let e=/FBXVersion: (\d+)/,t=o.match(e);if(t)return parseInt(t[1]);throw new Error("THREE.FBXLoader: Cannot find the version number for the file given.")}function Cg(o){return o/46186158e3}var Ig=[];function Js(o,e,t,n){let i;switch(n.mappingType){case"ByPolygonVertex":i=o;break;case"ByPolygon":i=e;break;case"ByVertice":i=t;break;case"AllSame":i=n.indices[0];break;default:console.warn("THREE.FBXLoader: unknown attribute mapping type "+n.mappingType)}n.referenceType==="IndexToDirect"&&(i=n.indices[i]);let r=i*n.dataSize,s=r+n.dataSize;return Lg(Ig,n.buffer,r,s)}var ic=new zt,ur=new H;function gu(o){let e=new Ae,t=new Ae,n=new Ae,i=new Ae,r=new Ae,s=new Ae,c=new Ae,l=new Ae,a=new Ae,u=new Ae,h=new Ae,f=new Ae,d=o.inheritType?o.inheritType:0;o.translation&&e.setPosition(ur.fromArray(o.translation));let p=Ur(0);if(o.preRotation){let N=o.preRotation.map(wt.degToRad);N.push(p),t.makeRotationFromEuler(ic.fromArray(N))}if(o.rotation){let N=o.rotation.map(wt.degToRad);N.push(o.eulerOrder||p),n.makeRotationFromEuler(ic.fromArray(N))}if(o.postRotation){let N=o.postRotation.map(wt.degToRad);N.push(p),i.makeRotationFromEuler(ic.fromArray(N)),i.invert()}o.scale&&r.scale(ur.fromArray(o.scale)),o.scalingOffset&&c.setPosition(ur.fromArray(o.scalingOffset)),o.scalingPivot&&s.setPosition(ur.fromArray(o.scalingPivot)),o.rotationOffset&&l.setPosition(ur.fromArray(o.rotationOffset)),o.rotationPivot&&a.setPosition(ur.fromArray(o.rotationPivot)),o.parentMatrixWorld&&(h.copy(o.parentMatrix),u.copy(o.parentMatrixWorld));let g=t.clone().multiply(n).multiply(i),m=new Ae;m.extractRotation(u);let y=new Ae;y.copyPosition(u);let _=y.clone().invert().multiply(u),x=m.clone().invert().multiply(_),v=r,T=new Ae;if(d===0)T.copy(m).multiply(g).multiply(x).multiply(v);else if(d===1)T.copy(m).multiply(x).multiply(g).multiply(v);else{let O=new Ae().scale(new H().setFromMatrixScale(h)).clone().invert(),B=x.clone().multiply(O);T.copy(m).multiply(g).multiply(B).multiply(v)}let I=a.clone().invert(),S=s.clone().invert(),w=e.clone().multiply(l).multiply(a).multiply(t).multiply(n).multiply(i).multiply(I).multiply(c).multiply(s).multiply(r).multiply(S),E=new Ae().copyPosition(w),D=u.clone().multiply(E);return f.copyPosition(D),w=f.clone().multiply(T),w.premultiply(u.invert()),w}function Ur(o){o=o||0;let e=["ZYX","YZX","XZY","ZXY","YXZ","XYZ"];return o===6?(console.warn("THREE.FBXLoader: unsupported Euler Order: Spherical XYZ. Animations and rotations may be incorrect."),e[0]):e[o]}function rc(o){return o.split(",").map(function(t){return parseFloat(t)})}function yu(o,e,t){return e===void 0&&(e=0),t===void 0&&(t=o.byteLength),new TextDecoder().decode(new Uint8Array(o,e,t))}function Pg(o,e){for(let t=0,n=o.length,i=e.length;t<i;t++,n++)o[n]=e[t]}function Lg(o,e,t,n){for(let i=t,r=0;i<n;i++,r++)o[r]=e[i];return o}var Ng=/^[og]\s*(.+)?/,Og=/^mtllib /,Dg=/^usemtl /,Fg=/^usemap /,vu=/\s+/,xu=new H,uc=new H,_u=new H,bu=new H,bn=new H,to=new _e;function kg(){let o={objects:[],object:{},vertices:[],normals:[],colors:[],uvs:[],materials:{},materialLibraries:[],startObject:function(e,t){if(this.object&&this.object.fromDeclaration===!1){this.object.name=e,this.object.fromDeclaration=t!==!1;return}let n=this.object&&typeof this.object.currentMaterial=="function"?this.object.currentMaterial():void 0;if(this.object&&typeof this.object._finalize=="function"&&this.object._finalize(!0),this.object={name:e||"",fromDeclaration:t!==!1,geometry:{vertices:[],normals:[],colors:[],uvs:[],hasUVIndices:!1},materials:[],smooth:!0,startMaterial:function(i,r){let s=this._finalize(!1);s&&(s.inherited||s.groupCount<=0)&&this.materials.splice(s.index,1);let c={index:this.materials.length,name:i||"",mtllib:Array.isArray(r)&&r.length>0?r[r.length-1]:"",smooth:s!==void 0?s.smooth:this.smooth,groupStart:s!==void 0?s.groupEnd:0,groupEnd:-1,groupCount:-1,inherited:!1,clone:function(l){let a={index:typeof l=="number"?l:this.index,name:this.name,mtllib:this.mtllib,smooth:this.smooth,groupStart:0,groupEnd:-1,groupCount:-1,inherited:!1};return a.clone=this.clone.bind(a),a}};return this.materials.push(c),c},currentMaterial:function(){if(this.materials.length>0)return this.materials[this.materials.length-1]},_finalize:function(i){let r=this.currentMaterial();if(r&&r.groupEnd===-1&&(r.groupEnd=this.geometry.vertices.length/3,r.groupCount=r.groupEnd-r.groupStart,r.inherited=!1),i&&this.materials.length>1)for(let s=this.materials.length-1;s>=0;s--)this.materials[s].groupCount<=0&&this.materials.splice(s,1);return i&&this.materials.length===0&&this.materials.push({name:"",smooth:this.smooth}),r}},n&&n.name&&typeof n.clone=="function"){let i=n.clone(0);i.inherited=!0,this.object.materials.push(i)}this.objects.push(this.object)},finalize:function(){this.object&&typeof this.object._finalize=="function"&&this.object._finalize(!0)},parseVertexIndex:function(e,t){let n=parseInt(e,10);return(n>=0?n-1:n+t/3)*3},parseNormalIndex:function(e,t){let n=parseInt(e,10);return(n>=0?n-1:n+t/3)*3},parseUVIndex:function(e,t){let n=parseInt(e,10);return(n>=0?n-1:n+t/2)*2},addVertex:function(e,t,n){let i=this.vertices,r=this.object.geometry.vertices;r.push(i[e+0],i[e+1],i[e+2]),r.push(i[t+0],i[t+1],i[t+2]),r.push(i[n+0],i[n+1],i[n+2])},addVertexPoint:function(e){let t=this.vertices;this.object.geometry.vertices.push(t[e+0],t[e+1],t[e+2])},addVertexLine:function(e){let t=this.vertices;this.object.geometry.vertices.push(t[e+0],t[e+1],t[e+2])},addNormal:function(e,t,n){let i=this.normals,r=this.object.geometry.normals;r.push(i[e+0],i[e+1],i[e+2]),r.push(i[t+0],i[t+1],i[t+2]),r.push(i[n+0],i[n+1],i[n+2])},addFaceNormal:function(e,t,n){let i=this.vertices,r=this.object.geometry.normals;xu.fromArray(i,e),uc.fromArray(i,t),_u.fromArray(i,n),bn.subVectors(_u,uc),bu.subVectors(xu,uc),bn.cross(bu),bn.normalize(),r.push(bn.x,bn.y,bn.z),r.push(bn.x,bn.y,bn.z),r.push(bn.x,bn.y,bn.z)},addColor:function(e,t,n){let i=this.colors,r=this.object.geometry.colors;i[e]!==void 0&&r.push(i[e+0],i[e+1],i[e+2]),i[t]!==void 0&&r.push(i[t+0],i[t+1],i[t+2]),i[n]!==void 0&&r.push(i[n+0],i[n+1],i[n+2])},addUV:function(e,t,n){let i=this.uvs,r=this.object.geometry.uvs;r.push(i[e+0],i[e+1]),r.push(i[t+0],i[t+1]),r.push(i[n+0],i[n+1])},addDefaultUV:function(){let e=this.object.geometry.uvs;e.push(0,0),e.push(0,0),e.push(0,0)},addUVLine:function(e){let t=this.uvs;this.object.geometry.uvs.push(t[e+0],t[e+1])},addFace:function(e,t,n,i,r,s,c,l,a){let u=this.vertices.length,h=this.parseVertexIndex(e,u),f=this.parseVertexIndex(t,u),d=this.parseVertexIndex(n,u);if(this.addVertex(h,f,d),this.addColor(h,f,d),c!==void 0&&c!==""){let p=this.normals.length;h=this.parseNormalIndex(c,p),f=this.parseNormalIndex(l,p),d=this.parseNormalIndex(a,p),this.addNormal(h,f,d)}else this.addFaceNormal(h,f,d);if(i!==void 0&&i!==""){let p=this.uvs.length;h=this.parseUVIndex(i,p),f=this.parseUVIndex(r,p),d=this.parseUVIndex(s,p),this.addUV(h,f,d),this.object.geometry.hasUVIndices=!0}else this.addDefaultUV()},addPointGeometry:function(e){this.object.geometry.type="Points";let t=this.vertices.length;for(let n=0,i=e.length;n<i;n++){let r=this.parseVertexIndex(e[n],t);this.addVertexPoint(r),this.addColor(r)}},addLineGeometry:function(e,t){this.object.geometry.type="Line";let n=this.vertices.length,i=this.uvs.length;for(let r=0,s=e.length;r<s;r++)this.addVertexLine(this.parseVertexIndex(e[r],n));for(let r=0,s=t.length;r<s;r++)this.addUVLine(this.parseUVIndex(t[r],i))}};return o.startObject("",!1),o}var no=class extends Je{constructor(e){super(e),this.materials=null}load(e,t,n,i){let r=this,s=new Tt(this.manager);s.setPath(this.path),s.setRequestHeader(this.requestHeader),s.setWithCredentials(this.withCredentials),s.load(e,function(c){try{t(r.parse(c))}catch(l){i?i(l):console.error(l),r.manager.itemError(e)}},n,i)}setMaterials(e){return this.materials=e,this}parse(e){let t=new kg;e.indexOf(`\r
`)!==-1&&(e=e.replace(/\r\n/g,`
`)),e.indexOf(`\\
`)!==-1&&(e=e.replace(/\\\n/g,""));let n=e.split(`
`),i=[];for(let c=0,l=n.length;c<l;c++){let a=n[c].trimStart();if(a.length===0)continue;let u=a.charAt(0);if(u!=="#")if(u==="v"){let h=a.split(vu);switch(h[0]){case"v":t.vertices.push(parseFloat(h[1]),parseFloat(h[2]),parseFloat(h[3])),h.length>=7?(to.setRGB(parseFloat(h[4]),parseFloat(h[5]),parseFloat(h[6]),Me),t.colors.push(to.r,to.g,to.b)):t.colors.push(void 0,void 0,void 0);break;case"vn":t.normals.push(parseFloat(h[1]),parseFloat(h[2]),parseFloat(h[3]));break;case"vt":t.uvs.push(parseFloat(h[1]),parseFloat(h[2]));break}}else if(u==="f"){let f=a.slice(1).trim().split(vu),d=[];for(let g=0,m=f.length;g<m;g++){let y=f[g];if(y.length>0){let _=y.split("/");d.push(_)}}let p=d[0];for(let g=1,m=d.length-1;g<m;g++){let y=d[g],_=d[g+1];t.addFace(p[0],y[0],_[0],p[1],y[1],_[1],p[2],y[2],_[2])}}else if(u==="l"){let h=a.substring(1).trim().split(" "),f=[],d=[];if(a.indexOf("/")===-1)f=h;else for(let p=0,g=h.length;p<g;p++){let m=h[p].split("/");m[0]!==""&&f.push(m[0]),m[1]!==""&&d.push(m[1])}t.addLineGeometry(f,d)}else if(u==="p"){let f=a.slice(1).trim().split(" ");t.addPointGeometry(f)}else if((i=Ng.exec(a))!==null){let h=(" "+i[0].slice(1).trim()).slice(1);t.startObject(h)}else if(Dg.test(a))t.object.startMaterial(a.substring(7).trim(),t.materialLibraries);else if(Og.test(a))t.materialLibraries.push(a.substring(7).trim());else if(Fg.test(a))console.warn('THREE.OBJLoader: Rendering identifier "usemap" not supported. Textures must be defined in MTL files.');else if(u==="s"){if(i=a.split(" "),i.length>1){let f=i[1].trim().toLowerCase();t.object.smooth=f!=="0"&&f!=="off"}else t.object.smooth=!0;let h=t.object.currentMaterial();h&&(h.smooth=t.object.smooth)}else{if(a==="\0")continue;console.warn('THREE.OBJLoader: Unexpected line: "'+a+'"')}}t.finalize();let r=new _t;if(r.materialLibraries=[].concat(t.materialLibraries),!(t.objects.length===1&&t.objects[0].geometry.vertices.length===0)===!0)for(let c=0,l=t.objects.length;c<l;c++){let a=t.objects[c],u=a.geometry,h=a.materials,f=u.type==="Line",d=u.type==="Points",p=!1;if(u.vertices.length===0)continue;let g=new Ve;g.setAttribute("position",new ve(u.vertices,3)),u.normals.length>0&&g.setAttribute("normal",new ve(u.normals,3)),u.colors.length>0&&(p=!0,g.setAttribute("color",new ve(u.colors,3))),u.hasUVIndices===!0&&g.setAttribute("uv",new ve(u.uvs,2));let m=[];for(let _=0,x=h.length;_<x;_++){let v=h[_],T=v.name+"_"+v.smooth+"_"+p,I=t.materials[T];if(this.materials!==null){if(I=this.materials.create(v.name),f&&I&&!(I instanceof qt)){let S=new qt;Kt.prototype.copy.call(S,I),S.color.copy(I.color),I=S}else if(d&&I&&!(I instanceof Zt)){let S=new Zt({size:10,sizeAttenuation:!1});Kt.prototype.copy.call(S,I),S.color.copy(I.color),S.map=I.map,I=S}}I===void 0&&(f?I=new qt:d?I=new Zt({size:1,sizeAttenuation:!1}):I=new At,I.name=v.name,I.flatShading=!v.smooth,I.vertexColors=p,t.materials[T]=I),m.push(I)}let y;if(m.length>1){for(let _=0,x=h.length;_<x;_++){let v=h[_];g.addGroup(v.groupStart,v.groupCount,_)}f?y=new Cn(g,m):d?y=new Qt(g,m):y=new lt(g,m)}else f?y=new Cn(g,m[0]):d?y=new Qt(g,m[0]):y=new lt(g,m[0]);y.name=a.name,r.add(y)}else if(t.vertices.length>0){let c=new Zt({size:1,sizeAttenuation:!1}),l=new Ve;l.setAttribute("position",new ve(t.vertices,3)),t.colors.length>0&&t.colors[0]!==void 0&&(l.setAttribute("color",new ve(t.colors,3)),c.vertexColors=!0);let a=new Qt(l,c);r.add(a)}return r}};var io=class extends Je{constructor(e){super(e)}load(e,t,n,i){let r=this,s=this.path===""?Vt.extractUrlBase(e):this.path,c=new Tt(this.manager);c.setPath(this.path),c.setRequestHeader(this.requestHeader),c.setWithCredentials(this.withCredentials),c.load(e,function(l){try{t(r.parse(l,s))}catch(a){i?i(a):console.error(a),r.manager.itemError(e)}},n,i)}setMaterialOptions(e){return this.materialOptions=e,this}parse(e,t){let n=e.split(`
`),i={},r=/\s+/,s={};for(let l=0;l<n.length;l++){let a=n[l];if(a=a.trim(),a.length===0||a.charAt(0)==="#")continue;let u=a.indexOf(" "),h=u>=0?a.substring(0,u):a;h=h.toLowerCase();let f=u>=0?a.substring(u+1):"";if(f=f.trim(),h==="newmtl")i={name:f},s[f]=i;else if(h==="ka"||h==="kd"||h==="ks"||h==="ke"){let d=f.split(r,3);i[h]=[parseFloat(d[0]),parseFloat(d[1]),parseFloat(d[2])]}else i[h]=f}let c=new hc(this.resourcePath||t,this.materialOptions);return c.setCrossOrigin(this.crossOrigin),c.setManager(this.manager),c.setMaterials(s),c}},hc=class{constructor(e="",t={}){this.baseUrl=e,this.options=t,this.materialsInfo={},this.materials={},this.materialsArray=[],this.nameLookup={},this.crossOrigin="anonymous",this.side=this.options.side!==void 0?this.options.side:wn,this.wrap=this.options.wrap!==void 0?this.options.wrap:bt}setCrossOrigin(e){return this.crossOrigin=e,this}setManager(e){this.manager=e}setMaterials(e){this.materialsInfo=this.convert(e),this.materials={},this.materialsArray=[],this.nameLookup={}}convert(e){if(!this.options)return e;let t={};for(let n in e){let i=e[n],r={};t[n]=r;for(let s in i){let c=!0,l=i[s],a=s.toLowerCase();switch(a){case"kd":case"ka":case"ks":this.options&&this.options.normalizeRGB&&(l=[l[0]/255,l[1]/255,l[2]/255]),this.options&&this.options.ignoreZeroRGBs&&l[0]===0&&l[1]===0&&l[2]===0&&(c=!1);break;default:break}c&&(r[a]=l)}}return t}preload(){for(let e in this.materialsInfo)this.create(e)}getIndex(e){return this.nameLookup[e]}getAsArray(){let e=0;for(let t in this.materialsInfo)this.materialsArray[e]=this.create(t),this.nameLookup[t]=e,e++;return this.materialsArray}create(e){return this.materials[e]===void 0&&this.createMaterial_(e),this.materials[e]}createMaterial_(e){let t=this,n=this.materialsInfo[e],i={name:e,side:this.side};function r(c,l){return typeof l!="string"||l===""?"":/^https?:\/\//i.test(l)?l:c+l}function s(c,l){if(i[c])return;let a=t.getTextureParams(l,i),u=t.loadTexture(r(t.baseUrl,a.url));u.repeat.copy(a.scale),u.offset.copy(a.offset),u.wrapS=t.wrap,u.wrapT=t.wrap,(c==="map"||c==="emissiveMap")&&(u.colorSpace=Me),i[c]=u}for(let c in n){let l=n[c],a;if(l!=="")switch(c.toLowerCase()){case"kd":i.color=tt.toWorkingColorSpace(new _e().fromArray(l),Me);break;case"ks":i.specular=tt.toWorkingColorSpace(new _e().fromArray(l),Me);break;case"ke":i.emissive=tt.toWorkingColorSpace(new _e().fromArray(l),Me);break;case"map_kd":s("map",l);break;case"map_ks":s("specularMap",l);break;case"map_ke":s("emissiveMap",l);break;case"norm":s("normalMap",l);break;case"map_bump":case"bump":s("bumpMap",l);break;case"map_d":s("alphaMap",l),i.transparent=!0;break;case"ns":i.shininess=parseFloat(l);break;case"d":a=parseFloat(l),a<1&&(i.opacity=a,i.transparent=!0);break;case"tr":a=parseFloat(l),this.options&&this.options.invertTrProperty&&(a=1-a),a>0&&(i.opacity=1-a,i.transparent=!0);break;default:break}}return this.materials[e]=new At(i),this.materials[e]}getTextureParams(e,t){let n={scale:new ze(1,1),offset:new ze(0,0)},i=e.split(/\s+/),r;return r=i.indexOf("-bm"),r>=0&&(t.bumpScale=parseFloat(i[r+1]),i.splice(r,2)),r=i.indexOf("-s"),r>=0&&(n.scale.set(parseFloat(i[r+1]),parseFloat(i[r+2])),i.splice(r,4)),r=i.indexOf("-o"),r>=0&&(n.offset.set(parseFloat(i[r+1]),parseFloat(i[r+2])),i.splice(r,4)),n.url=i.join(" ").trim(),n}loadTexture(e,t,n,i,r){let s=this.manager!==void 0?this.manager:la,c=s.getHandler(e);c===null&&(c=new Yt(s)),c.setCrossOrigin&&c.setCrossOrigin(this.crossOrigin);let l=c.load(e,n,i,r);return t!==void 0&&(l.mapping=t),l}};var ro=class extends Je{constructor(e){super(e)}load(e,t,n,i){let r=this,s=new Tt(this.manager);s.setPath(this.path),s.setResponseType("arraybuffer"),s.setRequestHeader(this.requestHeader),s.setWithCredentials(this.withCredentials),s.load(e,function(c){try{t(r.parse(c))}catch(l){i?i(l):console.error(l),r.manager.itemError(e)}},n,i)}parse(e){function t(a){let u=new DataView(a),h=32/8*3+32/8*3*3+16/8,f=u.getUint32(80,!0);if(80+32/8+f*h===u.byteLength)return!0;let p=[115,111,108,105,100];for(let g=0;g<5;g++)if(n(p,u,g))return!1;return!0}function n(a,u,h){for(let f=0,d=a.length;f<d;f++)if(a[f]!==u.getUint8(h+f))return!1;return!0}function i(a){let u=new DataView(a),h=u.getUint32(80,!0),f,d,p,g=!1,m,y,_,x,v;for(let N=0;N<70;N++)u.getUint32(N,!1)==1129270351&&u.getUint8(N+4)==82&&u.getUint8(N+5)==61&&(g=!0,m=new Float32Array(h*3*3),y=u.getUint8(N+6)/255,_=u.getUint8(N+7)/255,x=u.getUint8(N+8)/255,v=u.getUint8(N+9)/255);let T=84,I=12*4+2,S=new Ve,w=new Float32Array(h*3*3),E=new Float32Array(h*3*3),D=new _e;for(let N=0;N<h;N++){let O=T+N*I,B=u.getFloat32(O,!0),k=u.getFloat32(O+4,!0),Y=u.getFloat32(O+8,!0);if(g){let X=u.getUint16(O+48,!0);X&32768?(f=y,d=_,p=x):(f=(X&31)/31,d=(X>>5&31)/31,p=(X>>10&31)/31)}for(let X=1;X<=3;X++){let j=O+X*12,J=N*3*3+(X-1)*3;w[J]=u.getFloat32(j,!0),w[J+1]=u.getFloat32(j+4,!0),w[J+2]=u.getFloat32(j+8,!0),E[J]=B,E[J+1]=k,E[J+2]=Y,g&&(D.setRGB(f,d,p,Me),m[J]=D.r,m[J+1]=D.g,m[J+2]=D.b)}}return S.setAttribute("position",new ft(w,3)),S.setAttribute("normal",new ft(E,3)),g&&(S.setAttribute("color",new ft(m,3)),S.hasColors=!0,S.alpha=v),S}function r(a){let u=new Ve,h=/solid([\s\S]*?)endsolid/g,f=/facet([\s\S]*?)endfacet/g,d=/solid\s(.+)/,p=0,g=/[\s]+([+-]?(?:\d*)(?:\.\d*)?(?:[eE][+-]?\d+)?)/.source,m=new RegExp("vertex"+g+g+g,"g"),y=new RegExp("normal"+g+g+g,"g"),_=[],x=[],v=[],T=new H,I,S=0,w=0,E=0;for(;(I=h.exec(a))!==null;){w=E;let D=I[0],N=(I=d.exec(D))!==null?I[1]:"";for(v.push(N);(I=f.exec(D))!==null;){let k=0,Y=0,X=I[0];for(;(I=y.exec(X))!==null;)T.x=parseFloat(I[1]),T.y=parseFloat(I[2]),T.z=parseFloat(I[3]),Y++;for(;(I=m.exec(X))!==null;)_.push(parseFloat(I[1]),parseFloat(I[2]),parseFloat(I[3])),x.push(T.x,T.y,T.z),k++,E++;Y!==1&&console.error("THREE.STLLoader: Something isn't right with the normal of face number "+p),k!==3&&console.error("THREE.STLLoader: Something isn't right with the vertices of face number "+p),p++}let O=w,B=E-w;u.userData.groupNames=v,u.addGroup(O,B,S),S++}return u.setAttribute("position",new ve(_,3)),u.setAttribute("normal",new ve(x,3)),u}function s(a){return typeof a!="string"?new TextDecoder().decode(a):a}function c(a){if(typeof a=="string"){let u=new Uint8Array(a.length);for(let h=0;h<a.length;h++)u[h]=a.charCodeAt(h)&255;return u.buffer||u}else return a}let l=c(e);return t(l)?i(l):r(s(e))}};var yi=o=>new TextDecoder().decode(o),Pi=25e5,je=o=>{throw Error(o)};function Eu(o,e){if((e.length<3||e.length>512||e.some(l=>!Number.isInteger(l)||l<0||l*3>=o.length))&&je("面片索引不完整或超出边界"),e.length===3)return e;let t=e.map(l=>new H().fromArray(o,l*3)),n=new H;for(let l=0;l<t.length;l++)n.add(new H().crossVectors(t[l],t[(l+1)%t.length]));let i=n.toArray().map(Math.abs),r=i.indexOf(Math.max(...i)),s=t.map(l=>new ze(l.getComponent((r+1)%3),l.getComponent((r+2)%3))),c=ui.triangulateShape(s,[]);return c.length||je("多边形无法三角化"),c.flatMap(l=>(n.getComponent(r)<0&&l.reverse(),l.map(a=>e[a])))}function so(o,e,t,n=[],i={}){let r=new Ve;r.setAttribute("position",new ve(o,3)),t?.length===o.length&&r.setAttribute("color",new ve(t,3));let s={vertexColors:!!r.attributes.color,color:r.attributes.color?16777215:11982074},c;return e.length?(r.setIndex(e),r.computeVertexNormals(),c=new lt(r,new mn({...s,side:yn,roughness:.56}))):c=new Qt(r,new Zt({...s,size:4,sizeAttenuation:!1})),c.userData.scalarFields=n,c.userData.properties=i,c}function Ug(o){let e=new TextDecoder("latin1").decode(o.subarray(0,65536)),t=/^ply\r?\n([\s\S]*?)^end_header[ \t]*\r?\n/m.exec(e);(!t||t.index!==0)&&je("没有完整的 PLY 头");let n=o.subarray(t[0].length),i=[],r,s,c={char:"Int8",int8:"Int8",uchar:"Uint8",uint8:"Uint8",int16:"Int16",short:"Int16",ushort:"Uint16",uint16:"Uint16",int:"Int32",int32:"Int32",uint:"Uint32",uint32:"Uint32",float:"Float32",float32:"Float32",double:"Float64",float64:"Float64"};for(let E of t[1].split(/\r?\n/)){let[D,N,O,B,k]=E.trim().split(/\s+/);if(D==="format"&&(r=N),D==="element"){let Y=Number(O);(!Number.isSafeInteger(Y)||Y<0||Y>Pi)&&je("PLY 数量超出限制"),s={name:N,count:Y,fields:[]},i.push(s)}if(D==="property"){(!s||s.fields.length>=64)&&je("PLY 属性过多");let Y=N==="list"?{count:O,type:B,key:k}:{key:O,type:N};(!Y.key||!Object.hasOwn(c,Y.type)||Y.count&&!Object.hasOwn(c,Y.count))&&je("不支持的 PLY 字段"),s.fields.push(Y)}}["ascii","binary_little_endian","binary_big_endian"].includes(r)||je("不支持的 PLY 编码");let l=r==="ascii"?yi(n):null,a=new DataView(n.buffer,n.byteOffset,n.byteLength),u=0;function h(E){let D;if(l!==null){for(;u<l.length&&l.charCodeAt(u)<=32;)u++;let N=u;for(;u<l.length&&l.charCodeAt(u)>32;)u++;N===u&&je("PLY 数据截断"),D=Number(l.slice(N,u))}else{let N=c[E],O=Number(N.match(/[0-9]+/)[0])/8;u+O>n.length&&je("PLY 数据截断"),D=a["get"+N](u,r==="binary_little_endian"),u+=O}return Number.isFinite(D)||je("PLY 中含无效数值"),D}let f=[],d=[],p=[],g=new Map,m=new Map,y=[],_=0,x=["red","green","blue"],v=new Set(["x","y","z","nx","ny","nz","u","v","s","t","texture_u","texture_v","alpha",...x]);for(let E of i){let D=E.name==="face",N=E.name==="vertex",O=D?m:g;if(D||N)for(let B of E.fields)!B.count&&!v.has(B.key)&&!B.key.startsWith("diffuse_")&&O.set(B.key,[]);E.count*Math.max(1,E.fields.length)>18e6&&je("PLY 属性数据过大");for(let B=0;B<E.count;B++){let k=Object.create(null);for(let K of E.fields)if(!K.count)k[K.key]=h(K.type);else{let re=h(K.count);(!Number.isSafeInteger(re)||re<0||re>4096)&&je("PLY 列表过长"),k[K.key]=Array.from({length:re},()=>h(K.type))}if(!N&&!D)continue;N&&f.push(k.x,k.y,k.z);let Y=D?Eu(f,k.vertex_indices||k.vertex_index||[]):null;D&&(p.push(...Y),_++,p.length>Pi*3&&je("展开后面片过多"));let X=x.map(K=>k[K]??k["diffuse_"+K]),j=X.every(Number.isFinite)?new _e().setRGB(...X.map(K=>K/255),Me).toArray():null,J=D?Y.length:1;for(let K=0;K<J;K++){j&&(D?y:d).push(...j);for(let[re,se]of O)se.push(k[re])}}}(!f.length||!f.every(Number.isFinite))&&je("PLY 未包含有效顶点");let T={文件编码:r,顶点数:f.length/3,面数:_},I=E=>{let D=new Float32Array(p.length*3);for(let N=0;N<p.length;N++)D.set(E.slice(3*p[N],3*p[N]+3),3*N);return D},S=p.length&&(y.length||m.size),w=[];for(let[E,D]of g)w.push({name:E,unit:"",values:S?Float32Array.from(p,N=>D[N]):new Float32Array(D)});for(let[E,D]of m)w.push({name:"面 · "+E,unit:"",values:new Float32Array(D)});if(S){let E=Array.from({length:p.length},(D,N)=>N);return so(I(f),E,y.length?y:d.length?I(d):null,w,T)}return so(f,p,d,w,T)}function Bg(o){let e=yi(o).replace(/#[^\n]*/g,"").split(/\r?\n/).map(l=>l.trim()).filter(Boolean),t=e.shift()?.split(/\s+/);(!t||!["OFF","COFF"].includes(t[0]))&&je("OFF 文件头无效");let[n,i]=(t.length>1?t.slice(1):e.shift().split(/\s+/)).map(Number);(!Number.isInteger(n)||n<1||n>Pi||!Number.isInteger(i)||i<0||n+i>e.length)&&je("OFF 数量无效");let r=[],s=[],c=[];for(let l=0;l<n;l++){let a=e[l].split(/\s+/).map(Number);if((a.length<3||!a.every(Number.isFinite))&&je("OFF 坐标无效"),r.push(...a.slice(0,3)),a.length>=6){let u=a.slice(3,6),h=Math.max(...u)>1?255:1;c.push(...new _e().setRGB(...u.map(f=>f/h),Me).toArray())}}for(let l=0;l<i;l++){let[a,...u]=e[n+l].split(/\s+/).map(Number);(!Number.isSafeInteger(a)||u.length<a)&&je("OFF 面片不完整"),s.push(...Eu(r,u.slice(0,a))),s.length>Pi*3&&je("OFF 面片过多")}return so(r,s,c)}function zg(o){let e=[],t=[],n=[];for(let i of yi(o).split(/\n/)){let r=i.trim();if(!r||r.startsWith("#"))continue;let s=r.split(/[ ,;\t]+/).map(Number);if((s.length<3||!s.every(Number.isFinite)||e.length>=Pi*3)&&je("点云数据格式或数量无效"),e.push(...s.slice(0,3)),s.length===4&&n.push(s[3]),s.length>=6){let c=s.slice(-3);t.push(...new _e().setRGB(...c.map(l=>l/255),Me).toArray())}}return e.length||je("点云为空"),so(e,[],t,n.length===e.length/3?[{name:"数值",values:n,unit:""}]:[])}var Vg=o=>o.split(".").at(-1).toLowerCase();function Su(o){o.length>128*1024*1024&&je("压缩包超过 128 MiB");let e=0,t=0,n=new Set;return window.fflate.unzipSync(o,{filter(r){let s=r.name;return(++t>2048||!Number.isSafeInteger(r.originalSize)||(e+=r.originalSize)>192*1024*1024)&&je("压缩包解开后体积或数量过大"),(n.has(s)||s.startsWith("/")||s.includes("\\")||s.split("/").some(c=>c===".."||c==="__proto__")||s.includes(":"))&&je("包内文件名不安全或重名"),n.add(s),!s.endsWith("/")}})}function Au(o,e){let t=Su(o),n=Object.keys(t).find(i=>e.test(i));return n||je("压缩包缺少模型文件"),t[n]}var Tu={micron:.001,micrometer:.001,millimeter:1,centimeter:10,meter:1e3,inch:25.4,foot:304.8};function fc(o){let e=yi(o);return/<!DOCTYPE|<!ENTITY/i.test(e)&&je("模型包含不支持的 XML 外部声明"),e}function Gg(o,e){o||je("无法解码模型");let t=[],n=0;return o.updateMatrixWorld(!0),o.traverseVisible(i=>{if(!i.isMesh&&!i.isPoints)return;(i.isSkinnedMesh||i.isInstancedMesh)&&je("请先将骨骼动画和实例烘焙为静态网格");let r=i.geometry,s=r?.attributes.position,c=r?.index?.count??s?.count;if((!s||!s.count||!c||i.isMesh&&c%3)&&je("模型坐标或面片数量无效"),((n+=c)>Pi*3||s.count>Pi||t.length>=8192)&&je("请简化模型后再打开"),r.index)for(let f=0;f<c;f++){let d=r.index.getX(f);(!Number.isInteger(d)||d<0||d>=s.count)&&je("面片引用越界")}let l=r.clone();if(l.attributes.position.isInterleavedBufferAttribute){let f=new Float32Array(s.count*3),d=new H;for(let p=0;p<s.count;p++)d.fromBufferAttribute(s,p).toArray(f,3*p);l.setAttribute("position",new ve(f,3))}if(l.applyMatrix4(i.matrixWorld),l.attributes.position.array.every(Number.isFinite)||je("模型数据包含无效坐标"),i.isMesh&&i.matrixWorld.determinant()<0){l.index||l.setIndex(Array.from({length:c},(d,p)=>p));let f=l.index.array;for(let d=0;d<c;d+=3)[f[d+1],f[d+2]]=[f[d+2],f[d+1]]}!l.attributes.normal&&i.isMesh&&l.computeVertexNormals();let a=Array.isArray(i.material)?i.material.map(f=>f.clone()):i.material.clone(),u=i.isPoints?new Qt(l,a):new lt(l,a);u.name=i.name||e,u.userData.scalarFields=i.userData.scalarFields||[],u.userData.properties={...i.userData.properties,来源:e,源节点:i.name||"未命名"};for(let[f,d]of Object.entries(i.userData))["string","number","boolean"].includes(typeof d)&&!f.startsWith("_")&&(u.userData.properties[f]=d);let h=new Set;for(let f of[a].flat())for(let d of Object.values(f))d?.isTexture&&h.add(d);u.userData.kantuOwnedMaps=Array.from(h),t.push(u)}),t.length||je("文件没有可绘制的静态面或点集"),t}async function Hg(o,e,t={}){(!e?.length||e.length>128*1024*1024)&&je("模型为空或超过 128 MiB");let n=Vg(o),i=e.buffer.slice(e.byteOffset,e.byteOffset+e.byteLength),r=new Rr,s=new Map,c=null,l,a,u,h=o.slice(0,o.lastIndexOf("/")+1);r.onStart=()=>{c=new Promise(f=>{a=f})},r.onLoad=()=>a?.(),r.onError=()=>{u=!0},r.setURLModifier(f=>{if(/^(blob:|data:)/i.test(f))return f;let d=h+decodeURIComponent(f.replace(/^(?:[.][/])+/g,""));return Object.hasOwn(t,d)||je("外部纹理或缓冲区未包含在本地模型包内"),s.has(d)||s.set(d,URL.createObjectURL(new Blob([t[d]]))),s.get(d)});try{if(n==="ply")l=Ug(e);else if(n==="off"||n==="coff")l=Bg(e);else if(n==="xyz")l=zg(e);else if(n==="3mf"){let f=fc(Au(e,/^3d\/[^/]+[.]model$/i)),d=/<model\b[^>]*\bunit=["']([^"']+)["']/i.exec(f)?.[1]||"millimeter";Object.hasOwn(Tu,d)||je("未知的 3MF 文件单位"),l=new Xs(r).parse(i),l.scale.multiplyScalar(Tu[d])}else if(n==="amf"){let f=e[0]===80?Au(e,/[.]amf$/i):e;fc(f),l=new qs(r).parse(f.slice().buffer)}else if(n==="vtk"||n==="vtp"){let f=i;if(e.length<250){let p=yi(e);!p.startsWith("<?xml")&&!/^ASCII\s*$/im.test(p)&&je("二进制 VTK 内容过短");let g=new Uint8Array(250).fill(32);g.set(e),f=g.buffer}let d=new Ys(r).parse(f);l=new lt(d,new mn({side:yn,vertexColors:!!d.attributes.color}))}else if(n==="wrl"||n==="vrml")l=new Vs(r).parse(yi(e),""),l.scale.multiplyScalar(1e3);else if(n==="dae"){let f=fc(e),d=new DOMParser().parseFromString(f,"application/xml");l=new js(r).parse(f,"").scene,d.querySelector("asset > up_axis")?.textContent.trim()==="X_UP"&&l.rotateZ(Math.PI/2),l.scale.multiplyScalar(1e3)}else if(n==="3ds")l=new Ks(r).parse(i,""),l.rotateX(-Math.PI/2);else if(n==="fbx"){l=new $s(r).parse(i,"");let f=l.userData,d=f.unitScaleFactor,p=Number(f.upAxis??1),g=Number(f.upAxisSign??1);(![0,1,2].includes(p)||![1,-1].includes(g)||d!==void 0&&(!Number.isFinite(d)||d<=0))&&je("FBX 轴向或长度单位无效");let m=new _t;m.add(l),p===0&&(m.rotation.z=g*Math.PI/2),p===2&&(m.rotation.x=-g*Math.PI/2),p===1&&g===-1&&(m.rotation.x=Math.PI),m.scale.setScalar(d===void 0?1:d*10),l=m}else if(n==="gltf"||n==="glb")l=(await new Os(r).parseAsync(i,"")).scene,l.scale.multiplyScalar(1e3);else if(n==="obj"){let f=yi(e),d=/^mtllib\s+(.+)$/m.exec(f),p=new no(r);if(d){let g=h+d[1].trim();Object.hasOwn(t,g)||je("请将 OBJ、MTL 和贴图在本地打包为 ZIP");let m=new io(r).parse(yi(t[g]),"");m.preload(),p.setMaterials(m)}l=p.parse(f)}else if(n==="stl"){let f=new ro(r).parse(i);l=new lt(f,new mn({side:yn}))}else je("无法识别此网格格式");return c&&await c,u&&je("有纹理或缓冲区未能解码，已保留原场景"),Gg(l,o)}finally{for(let f of s.values())URL.revokeObjectURL(f)}}window.KantuExtendedMesh={decode:Hg,packageFiles:Su,types:{CanvasTexture:Es,EdgesGeometry:ws,Points:Qt,PointsMaterial:Zt,SRGBColorSpace:Me}};})();
