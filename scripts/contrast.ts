import {readFile,writeFile,mkdir} from 'node:fs/promises';
const css=await readFile('apps/web/style.css','utf8');
const tokens=Object.fromEntries([...css.matchAll(/--([a-z-]+):\s*(#[0-9a-fA-F]{6})(?=[;}])/g)].map(m=>[m[1],m[2]]));
const lum=(hex:string)=>{const rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4);return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;};
const pairs=[['foreground','background',4.5],['foreground','surface',4.5],['muted-foreground','background',4.5],['muted-foreground','surface',4.5],['accent','surface',4.5],['accent','background',4.5],['accent-foreground','accent',4.5],['accent-foreground','accent-hover',4.5],['dark-muted','dark-surface',4.5],['foreground','dark-surface',4.5],['dark-focus','dark-surface',3],['success','success-surface',4.5],['success','surface',4.5],['danger','danger-surface',4.5],['danger','surface',4.5],['warning','warning-surface',4.5],['control-border','surface',3],['control-border','background',3]] as const;
const results=pairs.map(([fg,bg,min])=>{const a=lum(tokens[fg]),b=lum(tokens[bg]);const ratio=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);if(ratio<min)throw Error(`${fg}/${bg} fails: ${ratio}`);return {foreground:fg,background:bg,ratio:Number(ratio.toFixed(2)),minimum:min};});
await mkdir('output/ui',{recursive:true});
await writeFile('output/ui/contrast-results.json',JSON.stringify(results,null,2));console.log(`${results.length} designated contrast pairs pass. This does not certify full WCAG conformance.`);
