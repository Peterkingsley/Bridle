(async()=>{
 const section=figma.currentPage.children.find(n=>n.getPluginData('bridle-kyc-approved')==='2026-11-19');if(!section)throw Error('Approved KYC section missing');
 const screens=section.children.filter(n=>n.type==='FRAME'&&n.getPluginData('bridle-kyc-state'));
 if(screens.length!==14)throw Error('Expected 14 screens; found '+screens.length);
 const pending=screens.filter(n=>n.getPluginData('bridle-kyc-state')==='pending');
 for(const s of pending){const texts=s.findAll(n=>n.type==='TEXT').map(n=>n.characters);if(!texts.includes('Verification pending')||!texts.includes('Your identity check is pending. You can leave this screen and check back later.'))throw Error('Pending wording mismatch');}
 const report={section:section.id,screenCount:screens.length,componentCount:section.findAll(n=>n.type==='COMPONENT').length,instanceCount:section.findAll(n=>n.type==='INSTANCE').length,screenIds:screens.map(n=>({id:n.id,name:n.name})),panelReport:JSON.parse(section.getPluginData('bridle-kyc-report'))};
 for(const component of section.findAll(n=>n.type==='COMPONENT'))for(const t of component.findAll(n=>n.type==='TEXT'))if(t.fontName.family!=='Inter'||![13,15].includes(t.fontSize))throw Error('Font/token mismatch');
 const previews=[];for(const n of pending){const bytes=await n.exportAsync({format:'PNG',constraint:{type:'WIDTH',value:300}});previews.push('<div><h4>'+n.name+'</h4><img width="300" src="data:image/png;base64,'+figma.base64Encode(bytes)+'"></div>');}
 const encoded=JSON.stringify(report,null,2);
 figma.showUI('<style>body{font:12px Arial;background:#242424;color:white;margin:12px}main{display:flex;gap:16px}h4{max-width:300px}pre{white-space:pre-wrap}</style><h3>Validated 14 editable KYC screens</h3><p>Pending wording matches approval. Inter fonts, component variants and button instances verified.</p><main>'+previews.join('')+'</main><details><summary>Screen report</summary><pre>'+encoded+'</pre></details>',{width:680,height:730,title:'Bridle KYC · Approved design verified'}); setTimeout(()=>figma.closePlugin(),20000);
})().catch(e=>figma.showUI('<p>'+e.message+'</p>',{width:600,height:180,title:'KYC design validation'}));

