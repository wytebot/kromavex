import type { ProviderId, ProviderConfig } from './imageGen';

export type AgentOperation =
  | { type: 'adjust'; values: Partial<Record<'brightness'|'contrast'|'saturation'|'exposure'|'temperature'|'tint'|'highlights'|'shadows'|'sharpness'|'blur'|'vignette'|'grain'|'fade'|'whites'|'blacks'|'vibrance'|'clarity'|'dehaze', number>>; reason?: string }
  | { type: 'filter'; name: string; reason?: string }
  | { type: 'effect'; name: string; reason?: string }
  | { type: 'transform'; values: Partial<Record<'rotation'|'scale'|'opacity'|'x'|'y', number>> & Partial<Record<'flipX'|'flipY', boolean>>; reason?: string }
  | { type: 'add_text'; text: string; color?: string; font?: string; size?: number; x?: number; y?: number; reason?: string }
  | { type: 'duplicate'; reason?: string }
  | { type: 'visibility'; visible: boolean; reason?: string }
  | { type: 'image_edit'; prompt: string; reason?: string };

export type AgentPlan = { summary: string; operations: AgentOperation[]; warnings?: string[] };
export type AgentRole = 'creative-director'|'retoucher'|'colourist'|'compositor'|'restoration'|'graphic-designer'|'product-photographer';
const ROLE_GUIDANCE:Record<AgentRole,string>={
 'creative-director':'Creative Director: interpret the full brief, protect the subject, and balance the complete composition.',
 'retoucher':'Retoucher: prioritize natural skin, subtle detail correction, controlled dodge/burn and preserve identity. Never promise true frequency separation unless available.',
 'colourist':'Colourist: prioritize white balance, tonal separation, HSL, curves and a coherent grade; avoid over-saturation.',
 'compositor':'Compositor: prioritize layer-safe image edits, object/background separation, blend modes and preserving source layers.',
 'restoration':'Restoration specialist: prioritize faithful repair, neutral colour, restrained contrast and preservation of original details.',
 'graphic-designer':'Graphic designer: prioritize hierarchy, readable typography, spacing, alignment and clean layout.',
 'product-photographer':'Product photographer: preserve product geometry and labels, improve studio lighting, separation, background and shadows.'
};

const SYSTEM = `You are KromaVex, a professional photo-editing director. Convert the user's editing brief into a safe, ordered, executable plan for the CURRENT canvas. Return ONLY valid JSON: {"summary":"...","operations":[...],"warnings":[]}. Maximum 12 operations. Never claim to edit pixels unless you emit the explicit image_edit operation; all other operations are deterministic local layer edits. Do not invent image contents. Use only these operation schemas:
1) {"type":"adjust","values":{"brightness":number,"contrast":number,"saturation":number,"exposure":number,"temperature":number,"tint":number,"highlights":number,"shadows":number,"sharpness":number,"blur":number,"vignette":number,"grain":number,"fade":number,"whites":number,"blacks":number,"vibrance":number,"clarity":number,"dehaze":number}}. brightness/contrast/saturation are 0..200 with 100 neutral; exposure/temperature/tint/highlights/shadows/whites/blacks/vibrance/clarity/dehaze are -100..100; sharpness/vignette/grain/fade are 0..100; blur is 0..30.
2) {"type":"filter","name":"exact filter name from available list"}
3) {"type":"effect","name":"exact effect name from available list"}
4) {"type":"transform","values":{"rotation":number,"scale":number,"opacity":number,"x":number,"y":number,"flipX":boolean,"flipY":boolean}}. scale is multiplier 0.1..5; opacity 0..100; rotation degrees; x/y stage offsets -600..600.
5) {"type":"add_text","text":"...","color":"#RRGGBB","font":"font family","size":number,"x":number,"y":number}
6) {"type":"duplicate"}
7) {"type":"visibility","visible":boolean}
8) {"type":"image_edit","prompt":"specific image-to-image instruction"} for generative edits such as background replacement, object removal, generative fill or scene changes. Use only when the user explicitly requests pixel synthesis.
Prefer a coherent professional sequence: foundational light/colour corrections, creative look, then finishing/transform/text. Do not stack contradictory adjustments. For generative fill, object removal, background replacement or other pixel synthesis, include an image_edit operation with a precise instruction. Do not invent filter/effect names: choose exact available names or omit them. If no supported operations are possible, return an empty operations array and explain why.`;

function extractJson(raw: string): any {
  const clean = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  const start = clean.indexOf('{'), end = clean.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('The AI agent did not return a structured edit plan. Try a clearer instruction.');
  return JSON.parse(clean.slice(start, end + 1));
}

export async function planEdit(input: {
  provider: ProviderId; config: ProviderConfig; instruction: string;
  layers: Array<{name:string;kind:string;visible:boolean;locked:boolean}>;
  selectedLayer?: string; filters: string[]; effects: string[]; fonts: string[];
  role?: AgentRole; canvasPreview?: string; signal?: AbortSignal;
}): Promise<AgentPlan> {
  const {provider, config} = input;
  if (!config.key.trim() || !config.model.trim()) throw new Error('Configure an AI provider key and text-capable model first.');
  const role=input.role||'creative-director';
  const systemPrompt=`${SYSTEM}\n\nSpecialist role: ${ROLE_GUIDANCE[role]}`;
  const context = `Canvas context: ${JSON.stringify({layers:input.layers,selectedLayer:input.selectedLayer||null,filters:input.filters,effects:input.effects,fonts:input.fonts})}\nThe attached image, when present, is the current rendered canvas preview. Use it only as visual context; do not invent details that are not visible.\nUser request: ${input.instruction}`;
  const controller = new AbortController();
  const abort = () => controller.abort();
  input.signal?.addEventListener('abort', abort);
  const timer = setTimeout(() => controller.abort(), 60000);
  try {
    let raw = '';
    if (provider === 'gemini') {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(config.model)}:generateContent`;
      const res = await fetch(url, {method:'POST', signal:controller.signal, headers:{'Content-Type':'application/json','x-goog-api-key':config.key.trim()}, body:JSON.stringify({systemInstruction:{parts:[{text:systemPrompt}]},contents:[{role:'user',parts:[{text:context},...(input.canvasPreview?(()=>{const m=input.canvasPreview!.match(/^data:(image\/[^;]+);base64,(.+)$/);return m?[{inlineData:{mimeType:m[1],data:m[2]}}]:[];})():[])]}],generationConfig:{temperature:0.15,responseMimeType:'application/json'}})});
      const data:any = await res.json().catch(()=>null);
      if(!res.ok) throw new Error(data?.error?.message || `Gemini agent request failed (${res.status}).`);
      raw = data?.candidates?.[0]?.content?.parts?.map((p:any)=>p.text||'').join('') || '';
    } else {
      const base = provider === 'openai' ? 'https://api.openai.com/v1' : provider === 'xai' ? 'https://api.x.ai/v1' : provider === 'openrouter' ? 'https://openrouter.ai/api/v1' : provider === 'together' ? 'https://api.together.ai/v1' : (config.endpoint||'').trim().replace(/\/+$/,'');
      if(!/^https:\/\//i.test(base) && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(base)) throw new Error('Custom agent endpoint must use HTTPS (or localhost).');
      const res = await fetch(`${base}/chat/completions`, {method:'POST',signal:controller.signal,headers:{'Content-Type':'application/json',Authorization:`Bearer ${config.key.trim()}`},body:JSON.stringify({model:config.model.trim(),temperature:0.15,max_tokens:1800,messages:[{role:'system',content:systemPrompt},{role:'user',content:input.canvasPreview?[{type:'text',text:context},{type:'image_url',image_url:{url:input.canvasPreview}}]:context}]})});
      const data:any = await res.json().catch(()=>null);
      if(!res.ok) throw new Error(data?.error?.message || `AI agent request failed (${res.status}).`);
      raw = data?.choices?.[0]?.message?.content || '';
      if(Array.isArray(raw)) raw = raw.map((p:any)=>p.text||'').join('');
    }
    const parsed = extractJson(raw);
    if(!Array.isArray(parsed.operations)) throw new Error('The AI agent returned an invalid operation list.');
    const operations:AgentOperation[]=[];
    for(const rawOp of parsed.operations.slice(0,12)){
      if(!rawOp||typeof rawOp!=='object')continue;
      if(rawOp.type==='adjust'&&rawOp.values&&typeof rawOp.values==='object'){
        const allowed=['brightness','contrast','saturation','exposure','temperature','tint','highlights','shadows','sharpness','blur','vignette','grain','fade','whites','blacks','vibrance','clarity','dehaze'];
        const values=Object.fromEntries(Object.entries(rawOp.values).filter(([k,v])=>allowed.includes(k)&&typeof v==='number'&&Number.isFinite(v)));
        if(Object.keys(values).length)operations.push({type:'adjust',values} as AgentOperation);
      }else if((rawOp.type==='filter'||rawOp.type==='effect')&&typeof rawOp.name==='string'&&rawOp.name.length<=90){operations.push({type:rawOp.type,name:rawOp.name.trim()} as AgentOperation);}
      else if(rawOp.type==='transform'&&rawOp.values&&typeof rawOp.values==='object'){
        const v:any={};for(const k of ['rotation','scale','opacity','x','y'])if(typeof rawOp.values[k]==='number'&&Number.isFinite(rawOp.values[k]))v[k]=rawOp.values[k];for(const k of ['flipX','flipY'])if(typeof rawOp.values[k]==='boolean')v[k]=rawOp.values[k];if(Object.keys(v).length)operations.push({type:'transform',values:v});
      }else if(rawOp.type==='add_text'&&typeof rawOp.text==='string'&&rawOp.text.trim()){
        operations.push({type:'add_text',text:rawOp.text.slice(0,500),...(typeof rawOp.color==='string'?{color:rawOp.color.slice(0,20)}:{}),...(typeof rawOp.font==='string'?{font:rawOp.font.slice(0,80)}:{}),...(typeof rawOp.size==='number'&&Number.isFinite(rawOp.size)?{size:rawOp.size}:{}),...(typeof rawOp.x==='number'&&Number.isFinite(rawOp.x)?{x:rawOp.x}:{}),...(typeof rawOp.y==='number'&&Number.isFinite(rawOp.y)?{y:rawOp.y}:{})});
      }else if(rawOp.type==='duplicate')operations.push({type:'duplicate'});
      else if(rawOp.type==='visibility'&&typeof rawOp.visible==='boolean')operations.push({type:'visibility',visible:rawOp.visible});
      else if(rawOp.type==='image_edit'&&typeof rawOp.prompt==='string'&&rawOp.prompt.trim().length>=5)operations.push({type:'image_edit',prompt:rawOp.prompt.slice(0,1200)});
    }
    return {summary:typeof parsed.summary==='string'?parsed.summary.slice(0,500):'Prepared an editing plan.',operations,warnings:Array.isArray(parsed.warnings)?parsed.warnings.filter((w:any)=>typeof w==='string').map((w:string)=>w.slice(0,300)).slice(0,8):[]};
  } catch(error:any) {
    if(controller.signal.aborted) throw new Error(input.signal?.aborted?'AI task cancelled.':'AI agent timed out after 60 seconds.');
    throw error;
  } finally {
    clearTimeout(timer);
    input.signal?.removeEventListener('abort',abort);
  }
}


const dataUrlParts = (value:string) => {
  const match = value.match(/^data:([^;,]+);base64,([\s\S]+)$/);
  if(!match) throw new Error('The selected layer is not a supported image data URL.');
  return {mime:match[1],base64:match[2]};
};

export async function executeImageEdit(input:{provider:ProviderId;config:ProviderConfig;source:string;prompt:string;signal?:AbortSignal}):Promise<string>{
  const {provider,config}=input;
  if(!config.key.trim()||!config.model.trim()) throw new Error('Configure an image-edit model and API key first.');
  const source=dataUrlParts(input.source);
  const controller=new AbortController(),abort=()=>controller.abort();input.signal?.addEventListener('abort',abort);
  const timer=setTimeout(()=>controller.abort(),180000);
  try{
    if(provider==='gemini'){
      const url=`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(config.model)}:generateContent`;
      const res=await fetch(url,{method:'POST',signal:controller.signal,headers:{'Content-Type':'application/json','x-goog-api-key':config.key.trim()},body:JSON.stringify({contents:[{parts:[{text:`Edit this image according to the instruction. Preserve all unrelated details and composition. Return the edited image. Instruction: ${input.prompt}`},{inlineData:{mimeType:source.mime,data:source.base64}}]}],generationConfig:{responseModalities:['TEXT','IMAGE']}})});
      const data:any=await res.json().catch(()=>null);if(!res.ok)throw new Error(data?.error?.message||`Gemini image edit failed (${res.status}).`);
      const parts=data?.candidates?.[0]?.content?.parts||[],part=parts.find((p:any)=>p?.inlineData?.data||p?.inline_data?.data),blob=part?.inlineData||part?.inline_data;
      if(!blob?.data)throw new Error('Gemini returned no edited image. Confirm the selected model supports image editing.');
      return `data:${blob.mimeType||blob.mime_type||'image/png'};base64,${blob.data}`;
    }
    if(provider!=='openai'&&provider!=='custom')throw new Error('This provider has no compatible image-edit adapter in KromaVex yet. Use OpenAI, Gemini or a compatible Custom endpoint.');
    const base=provider==='openai'?'https://api.openai.com/v1':(config.endpoint||'').trim().replace(/\/+$/,'');
    if(!/^https:\/\//i.test(base)&&!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(base))throw new Error('Custom endpoint must use HTTPS (or localhost).');
    const bytes=Uint8Array.from(atob(source.base64),c=>c.charCodeAt(0));
    const form=new FormData();form.append('image',new Blob([bytes],{type:source.mime}),'source-image');form.append('model',config.model.trim());form.append('prompt',input.prompt);form.append('quality','medium');form.append('output_format','png');
    const res=await fetch(`${base}/images/edits`,{method:'POST',signal:controller.signal,headers:{Authorization:`Bearer ${config.key.trim()}`},body:form});
    const data:any=await res.json().catch(()=>null);if(!res.ok)throw new Error(data?.error?.message||`Image edit failed (${res.status}).`);
    const b64=data?.data?.[0]?.b64_json;if(!b64)throw new Error('Image provider returned no edited image.');return `data:image/png;base64,${b64}`;
  }catch(error:any){if(controller.signal.aborted)throw new Error(input.signal?.aborted?'Image edit cancelled.':'Image edit timed out.');throw error;}
  finally{clearTimeout(timer);input.signal?.removeEventListener('abort',abort);}
}
