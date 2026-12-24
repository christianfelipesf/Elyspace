// Monta dist/motor: o Three (só a parte de CPU) + as peças de motor/ no lugar das que falam com o WebGL, e gera a página principal (raiz).
import * as esbuild from 'esbuild'; import { readFileSync, writeFileSync, rmSync } from 'node:fs'; import { dirname, resolve } from 'node:path'; import { fileURLToPath } from 'node:url';
const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..'), M = f => resolve(raiz, 'motor', f), TR = resolve(raiz, 'node_modules/three/src');
const PECAS = { WebGLState: 'estado.js', WebGLAttributes: 'geometria.js', WebGLBindingStates: 'geometria.js', WebGLBufferRenderer: 'geometria.js', WebGLIndexedBufferRenderer: 'geometria.js', WebGLTextures: 'texturas.js', WebGLUniforms: 'programa.js' };
const troca = (s, a, b) => { const i = s.indexOf(a); if (i < 0 || s.indexOf(a, i + 1) >= 0) throw Error('motor: o Three mudou, não achei (ou achei 2x): ' + a.slice(0, 60)); return s.replace(a, () => b); };
const corta = (s, a, z, b) => { const i = s.indexOf(a), j = s.indexOf(z, i); if (i < 0 || j < 0) throw Error('motor: trecho sumiu do Three: ' + a.slice(0, 60)); return s.slice(0, i) + b + s.slice(j); };
const plugin = { name: 'pecas', setup(b) {
  b.onResolve({ filter: /^three$/ }, () => ({ path: resolve(TR, 'Three.js') }));
  b.onResolve({ filter: /WebGL\w+\.js$/ }, a => { const n = /(WebGL\w+)\.js$/.exec(a.path)[1]; if (a.importer.startsWith(TR) && PECAS[n]) return { path: M(PECAS[n]) }; });
  b.onLoad({ filter: /renderers[\\/]WebGLRenderer\.js$/ }, () => { let s = readFileSync(resolve(TR, 'renderers/WebGLRenderer.js'), 'utf8');
    s = `import { iniciar } from ${JSON.stringify(M('nucleo.js'))};\n` + s;
    s = corta(s, 'if ( _gl === null ) {', '\n\t\t} catch ( error ) {', `_gl = iniciar( canvas, context, { alpha: true, depth, stencil, antialias, premultipliedAlpha, preserveDrawingBuffer, powerPreference, failIfMajorPerformanceCaveat } );\n\t\t\tif ( _gl === null ) throw new Error( 'Error creating WebGL context.' );\n`);
    s = troca(s, '_gl.clear( bits );', 'state.limpar( color, depth );');
    s = corta(s, 'this.setRenderTarget = function', 'this.readRenderTargetPixels = function', `this.setRenderTarget = function ( renderTarget, activeCubeFace = 0, activeMipmapLevel = 0 ) {
		_currentRenderTarget = renderTarget; _currentActiveCubeFace = activeCubeFace; _currentActiveMipmapLevel = activeMipmapLevel; textures.ligar( renderTarget, activeCubeFace, activeMipmapLevel );
		if ( renderTarget ) { _currentViewport.copy( renderTarget.viewport ); _currentScissor.copy( renderTarget.scissor ); _currentScissorTest = renderTarget.scissorTest; }
		else { _currentViewport.copy( _viewport ).multiplyScalar( _pixelRatio ).floor(); _currentScissor.copy( _scissor ).multiplyScalar( _pixelRatio ).floor(); _currentScissorTest = _scissorTest; }
		state.viewport( _currentViewport ); state.scissor( _currentScissor ); state.setScissorTest( _currentScissorTest ); _currentMaterialId = - 1; state.limparPrograma();
	};\n\n\t`);
    s = corta(s, 'this.readRenderTargetPixels = function', 'this.copyFramebufferToTexture = function', 'this.readRenderTargetPixels = function ( rt, x, y, w, h, b ) { textures.ler( rt, x, y, w, h, b ); };\n\n\t');
    return { contents: s, resolveDir: resolve(TR, 'renderers') }; });
  b.onLoad({ filter: /webgl[\\/]WebGLProgram\.js$/ }, () => { let s = readFileSync(resolve(TR, 'renderers/webgl/WebGLProgram.js'), 'utf8');
    s = `import { montar } from ${JSON.stringify(M('programa.js'))};\n` + troca(s, 'const program = gl.createProgram();', ''); s = corta(s, 'const glVertexShader = WebGLShader(', 'export { WebGLProgram', 'montar( this, vertexGlsl, fragmentGlsl, parameters, cacheKey );\n\n}\n\n'); return { contents: s, resolveDir: resolve(TR, 'renderers/webgl') }; });
} };
rmSync(resolve(raiz, 'dist/motor'), { recursive: true, force: true });
const r = await esbuild.build({ entryPoints: [M('entrada.js')], bundle: true, format: 'esm', splitting: true, minify: !process.argv.includes('--claro'), outdir: resolve(raiz, 'dist/motor'), plugins: [plugin], target: 'es2022', metafile: true, legalComments: 'none' });
for (const f in r.metafile.outputs) console.log(f, (r.metafile.outputs[f].bytes / 1024).toFixed(0) + ' KB');
// página: three.html é o index.html da main, sem tocar. A do Babylon troca só o jeito de carregar os arquivos.
let h = readFileSync(resolve(raiz, '../three.html'), 'utf8'); const v = /js\/game\.js\?v=(\d+)/.exec(h)[1]; let n = 0;
h = h.replace(/<script src="(js\/[^"]+|vendor\/three[^"]+)"><\/script>\n?/g, (_, f) => { n++; return f.startsWith('vendor/') ? '' : `<script type="elyspace" data-src="${f}"></script>\n`; });
h = h.replace(/<script>try\{if\(!Cena\.ren\)[\s\S]*?<\/script>\n?/, '');
if (n < 60) throw Error('motor: lista de arquivos do jogo não reconhecida'); h = h.replace('</body>', `<script type="module" src="babylon/dist/motor/entrada.js?v=${v}"></script>\n</body>`).replace('<!DOCTYPE html>', '<!DOCTYPE html>\n<!-- GERADO por babylon/ferramentas/motor.mjs a partir de three.html (a página da main). Não editar à mão. -->');
writeFileSync(resolve(raiz, '../index.html'), h); console.log('index.html:', n, 'arquivos do jogo');
