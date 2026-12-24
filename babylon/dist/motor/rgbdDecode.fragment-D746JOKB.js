import"./chunk-34BLAE4J.js";import{a as e}from"./chunk-L5WUWJUF.js";import"./chunk-WOT6VMZA.js";var r="rgbdDecodePixelShader",o=`varying vec2 vUV;uniform sampler2D textureSampler;
#include<helperFunctions>
#define CUSTOM_FRAGMENT_DEFINITIONS
void main(void) 
{gl_FragColor=vec4(fromRGBD(texture2D(textureSampler,vUV)),1.0);}`;e.ShadersStore[r]||(e.ShadersStore[r]=o);var a={name:r,shader:o};export{a as rgbdDecodePixelShader};
