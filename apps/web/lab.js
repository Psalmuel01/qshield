const methods = {
  'Hybrid 44': {label:'Ed25519 AND ML-DSA-44',description:'The recorded hybrid account initially required both an Ed25519 signature and an ML-DSA-44 signature.'},
  'Hybrid 87': {label:'Ed25519 AND ML-DSA-87',description:'The recorded successor spend required both replacement keys, with ML-DSA-87 as the post-quantum parameter set.'},
  Ed25519: {label:'Classical reference',description:'Stellar uses Ed25519 for classic-account authorization and the outer transaction envelope. The Lab measures it locally as a reference.'},
  'ML-DSA-44': {label:'Smallest ML-DSA parameter set',description:'The smallest public key and signature of the three supported ML-DSA parameter sets.'},
  'ML-DSA-65': {label:'Middle ML-DSA parameter set',description:'The default for a new QShield key. The larger encoding increases envelope size and the reserved instruction budget in the recorded sample.'},
  'ML-DSA-87': {label:'Largest ML-DSA parameter set',description:'The largest public key and signature of the supported parameter sets. A Testnet 44 → 87 rotation and successor spend are recorded.'},
};

const metrics = {
  signatureBytes:'Signature bytes',
  publicKeyBytes:'Public-key bytes',
  signMs:'Median signing ms',
  verifyMs:'Median verification ms',
  envelopeBytes:'Unsigned envelope bytes',
  instructions:'Reserved instructions',
  actualFeeStroops:'Charged stroops',
};

function format(value,metric){
  return Number(value).toLocaleString('en-US',{maximumFractionDigits:metric.endsWith('Ms')?3:0});
}
function median(values){
  const sorted=[...values].sort((a,b)=>a-b);
  const middle=Math.floor(sorted.length/2);
  return sorted.length%2?sorted[middle]:(sorted[middle-1]+sorted[middle])/2;
}
function rowsFor(data,source){
  if(source==='network')return data.network.filter(row=>methods[row.algorithm]);
  return data.local.filter(row=>methods[row.algorithm]&&row.samples.length).map(row=>({
    ...row,signMs:median(row.samples.map(s=>s.signMs)),verifyMs:median(row.samples.map(s=>s.verifyMs)),
  }));
}
function renderPlot(target,data,source,metric,selected){
  const rows=rowsFor(data,source);
  if(!rows.length){target.textContent='No measurements are available for this source.';return;}
  const max=Math.max(...rows.map(row=>Number(row[metric])),.001);
  target.innerHTML=`<div class="mono instrument-label">${metrics[metric]} / ${source==='network'?'TESTNET':'LOCAL IMPLEMENTATION'}</div>
  ${rows.map(row=>`<button class="lab-bar" type="button" data-scheme="${row.algorithm}" aria-pressed="${row.algorithm===selected}">
    <span>${row.algorithm}</span><strong class="mono">${format(row[metric],metric)}</strong>
    <meter min="0" max="${max}" value="${Number(row[metric])}" aria-label="${row.algorithm} ${metrics[metric]}"></meter>
  </button>`).join('')}`;
}
function renderFocus(target,data,scheme){
  const method=methods[scheme];
  const local=data.local.find(row=>row.algorithm===scheme);
  const onchain=data.network.find(row=>row.algorithm===scheme);
  target.innerHTML=`<div class="instrument-label mono">SCHEME / SELECTED</div><h2>${scheme}</h2>
    <p class="lab-scheme-label">${method.label}</p><p>${method.description}</p>
    ${local?`<dl><div><dt>Raw signature</dt><dd class="mono">${format(local.signatureBytes,'signatureBytes')} B</dd></div><div><dt>Public key</dt><dd class="mono">${format(local.publicKeyBytes,'publicKeyBytes')} B</dd></div></dl>`:''}
    ${onchain?`<a class="text-link" target="_blank" rel="noreferrer" href="https://stellar.expert/explorer/testnet/tx/${onchain.hash}">Open recorded spend ↗</a>`:
    '<p class="caption">No Soroban contract-spend benchmark is included for this reference.</p>'}`;
}
export function labMarkup(){
  return `<div class="lab-layout" data-crypto-lab>
      <section class="instrument lab-plot">
        <div class="instrument-label mono">BENCHMARKS / SOURCE SELECTOR</div>
        <h2>Compare signature schemes</h2>
        <div class="metrics-switch"><button type="button" data-lab-source="local" aria-pressed="true">Local benchmark</button><button type="button" data-lab-source="network" aria-pressed="false">Confirmed Testnet</button></div>
        <label for="lab-metric">Metric</label><select id="lab-metric"></select>
        <div data-lab-plot class="lab-plot-data" aria-live="polite">Loading archived measurements…</div>
        <p data-lab-provenance class="caption"></p>
      </section>
      <aside class="instrument lab-focus" data-lab-focus aria-live="polite"></aside>
    </div>
    <section class="instrument hybrid-lab" data-hybrid-lab>
      <div class="instrument-label mono">HYBRID / AND POLICY</div><h2>Two signatures. One decision.</h2>
      <p>Toggle each signature in this illustrative decision model. Actual Testnet observations appear separately below.</p>
      <div class="lab-gate"><button type="button" data-gate="ed" aria-pressed="true">Ed25519 verified</button><span aria-hidden="true">AND</span><button type="button" data-gate="pq" aria-pressed="true">ML-DSA verified</button><strong data-gate-result aria-live="polite">Both present · policy accepts</strong></div>
      <p class="caption">Illustrative. These controls do not sign or submit a transaction.</p>
      <div data-hybrid-evidence></div>
    </section>`;
}
export async function mountLab(root){
  const panel=root.querySelector('[data-crypto-lab]');
  if(!panel)return;
  const plot=panel.querySelector('[data-lab-plot]');
  const focus=panel.querySelector('[data-lab-focus]');
  const provenance=panel.querySelector('[data-lab-provenance]');
  const select=panel.querySelector('select');
  const hybrid=root.querySelector('[data-hybrid-lab]');
  const gate={ed:true,pq:true};
  hybrid.addEventListener('click',event=>{
    const button=event.target.closest('[data-gate]');
    if(!button)return;
    const kind=button.dataset.gate;gate[kind]=!gate[kind];
    button.setAttribute('aria-pressed',String(gate[kind]));
    button.textContent=`${kind==='ed'?'Ed25519':'ML-DSA'} ${gate[kind]?'verified':'missing'}`;
    hybrid.querySelector('[data-gate-result]').textContent=gate.ed&&gate.pq?'Both present · policy accepts':'Signature missing · policy rejects';
  });
  let data;
  try {
    const response=await fetch('/api/lab');
    if(!response.ok)throw Error();
    data=await response.json();
  } catch {
    plot.textContent='Archived benchmark data is temporarily unavailable.';
    return;
  }
  if(!panel.isConnected)return;
  let source='local',selected='ML-DSA-65';
  const redraw=()=>{
    renderPlot(plot,data,source,select.value,selected);
    renderFocus(focus,data,selected);
    provenance.textContent=source==='local'
      ? `Local runtime: ${data.runtime} · ${data.platform}/${data.arch}. Medians from 17 samples after three warm-ups. Raw measurements do not describe network execution.`
      : 'One confirmed native-asset spend per displayed policy. The instruction limit is the reserved envelope budget. Charged fees are ledger observations.';
  };
  const sourceOptions=()=>{
    const options=source==='local'?['signatureBytes','publicKeyBytes','signMs','verifyMs']:['instructions','envelopeBytes','actualFeeStroops'];
    select.innerHTML=options.map(key=>`<option value="${key}">${metrics[key]}</option>`).join('');
    redraw();
  };
  panel.addEventListener('click',event=>{
    const button=event.target.closest('[data-lab-source],[data-scheme]');
    if(!button)return;
    if(button.dataset.labSource){
      source=button.dataset.labSource;
      if(!rowsFor(data,source).some(row=>row.algorithm===selected))selected='ML-DSA-65';
      panel.querySelectorAll('[data-lab-source]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
      sourceOptions();
    }else{
      selected=button.dataset.scheme;
      plot.querySelectorAll('[data-scheme]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
      renderFocus(focus,data,selected);
    }
  });
  select.addEventListener('change',redraw);
  sourceOptions();
  if(data.hybrid){
    const evidence=hybrid.querySelector('[data-hybrid-evidence]');
    evidence.innerHTML=`<h3>Recorded Testnet result</h3><p>${data.hybrid.rejections} enforced RPC rejections. A spend with both successors confirmed at ledger ${data.hybrid.ledger}.</p><a class="text-link" target="_blank" rel="noreferrer" href="https://stellar.expert/explorer/testnet/tx/${data.hybrid.hash}">Open confirmed hybrid spend ↗</a>`;
  }
}
