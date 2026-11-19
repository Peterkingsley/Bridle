(async()=>{
 if(!figma.root.name.startsWith('Bridle'))throw Error('Open Bridle first');
 const page=figma.currentPage,existing=page.children.find(n=>n.getPluginData('bridle-kyc-approved')==='2026-11-19');
 if(existing){figma.viewport.scrollAndZoomIntoView([existing]);figma.notify('Approved KYC states already exist');figma.closePlugin();return;}
 const sources=await Promise.all(['47:58054','47:58527'].map(id=>figma.getNodeByIdAsync(id)));
 if(sources.some(n=>!n||n.type!=='FRAME'))throw Error('Original verification frames missing');
 await figma.loadFontAsync({family:'Inter',style:'Regular'});await figma.loadFontAsync({family:'Inter',style:'Bold'});
 const color=h=>({r:parseInt(h.slice(1,3),16)/255,g:parseInt(h.slice(3,5),16)/255,b:parseInt(h.slice(5,7),16)/255});
 const fill=h=>[{type:'SOLID',color:color(h)}];
 const themes=[{name:'Dark',panel:'#171916',line:'#343833',ink:'#F6F7F0',muted:'#A6AAA3',badge:'#D9FA72'},{name:'Light',panel:'#FFFFFF',line:'#D8DDD4',ink:'#171A13',muted:'#545C4F',badge:'#395A16'}];
 const states=[
  ['Unavailable','Verification unavailable','Identity verification is temporarily unavailable. Please try again later.',[]],
  ['Unverified','Verification not started','Start your identity check when verification is available.',['Start test verification']],
  ['Started','Continue verification','Your verification session is ready. Continue or return to Home.',['Resume test verification','Submit test check','Cancel verification']],
  ['Pending','Verification pending','Your identity check is pending. You can leave this screen and check back later.',[]],
  ['Needs action','Action needed','Your check needs another attempt. Start again when you’re ready.',['Restart test verification']],
  ['Rejected','Verification not approved','Your account needs a review before you can continue.',[]],
  ['Verified','Identity verified','Your identity check is complete.',[]]
 ];
 const section=figma.createSection();section.name='Module 05 · Approved KYC status screens · 19 Nov 2026';section.x=Math.max(...page.children.filter(n=>n!==section).map(n=>n.x+n.width))+160;section.y=0;section.resizeWithoutConstraints(3260,2800);section.setPluginData('bridle-kyc-approved','2026-11-19');
 const text=(value,tone,size=15,bold=false,width=318)=>{const n=figma.createText();n.fontName={family:'Inter',style:bold?'Bold':'Regular'};n.fontSize=size;n.lineHeight={unit:'PIXELS',value:size===15?(bold?18:22):16};n.characters=value;n.fills=fill(tone);n.resize(width,20);n.textAutoResize='HEIGHT';return n;};
 const buttons=themes.map((t,ti)=>{const result={};for(const kind of ['secondary','primary']){const c=figma.createComponent();c.name='KYC button · '+t.name+' · '+kind;c.layoutMode='HORIZONTAL';c.primaryAxisAlignItems='CENTER';c.counterAxisAlignItems='CENTER';c.primaryAxisSizingMode='FIXED';c.counterAxisSizingMode='FIXED';c.resize(318,48);c.cornerRadius=13;c.fills=fill(kind==='primary'?'#D4FF1E':t.panel);c.strokes=fill(kind==='primary'?'#D4FF1E':t.line);c.strokeWeight=1;const l=text('Refresh status',kind==='primary'?'#151A08':t.ink,13,true);l.textAutoResize='WIDTH_AND_HEIGHT';c.appendChild(l);section.appendChild(c);c.x=48+(kind==='primary'?350:0);c.y=2450+ti*100;result[kind]=c;}return result;});
 const components=[],screens=[],report=[];
 for(let ti=0;ti<2;ti++)for(let si=0;si<states.length;si++){
  const t=themes[ti],[state,title,copy,actions]=states[si],screen=sources[ti].clone();section.appendChild(screen);screen.name='KYC · '+state+' · '+t.name+' · Approved';screen.resizeWithoutConstraints(400,1020);screen.x=48+si*448;screen.y=80+ti*1100;
  const content=screen.findOne(n=>n.name==='Screen content'&&n.type==='FRAME');if(!content)throw Error('Entry content missing');
  const panel=figma.createComponent();panel.name='State='+state+', Theme='+t.name;panel.layoutMode='VERTICAL';panel.primaryAxisSizingMode='AUTO';panel.counterAxisSizingMode='FIXED';panel.resize(352,100);panel.paddingTop=16;panel.paddingBottom=16;panel.paddingLeft=16;panel.paddingRight=16;panel.itemSpacing=12;panel.cornerRadius=20;panel.fills=fill(t.panel);panel.strokes=fill(t.line);panel.strokeWeight=1;
  if(state!=='Unavailable')panel.appendChild(text('Test verification · No real IDs',t.badge,13,true));
  panel.appendChild(text(title,t.ink,15,true));panel.appendChild(text(copy,t.muted));
  for(const label of [...actions,'Refresh status']){const primary=label==='Submit test check'||label==='Start test verification'||label==='Restart test verification',b=buttons[ti][primary?'primary':'secondary'].createInstance();b.findOne(n=>n.type==='TEXT').characters=label;panel.appendChild(b);}
  section.appendChild(panel);components.push(panel);panel.x=48+si*448;panel.y=2700+ti*520;
  const instance=panel.createInstance();screen.appendChild(instance);instance.x=24;instance.y=content.y+content.height+23;screens.push(screen);screen.setPluginData('bridle-kyc-state',state.toLowerCase());screen.setPluginData('bridle-policy-version','0.1-approved-2026-11-19');
  report.push({id:screen.id,state,theme:t.name,panelY:instance.y,panelHeight:instance.height,editableText:panel.findAll(n=>n.type==='TEXT').length});
 }
 const set=figma.combineAsVariants(components,section);set.name='KYC status · Approved lifecycle';set.x=48;set.y=2740;set.resizeWithoutConstraints(3160,1040);
 for(let i=0;i<components.length;i++){components[i].x=(i%7)*448+16;components[i].y=Math.floor(i/7)*500+16;}
 section.resizeWithoutConstraints(3260,3840);
 const pending=screens.filter(n=>n.getPluginData('bridle-kyc-state')==='pending');figma.currentPage.selection=pending;figma.viewport.scrollAndZoomIntoView(pending);
 const previews=[];for(const n of pending){const bytes=await n.exportAsync({format:'PNG',constraint:{type:'WIDTH',value:300}});previews.push('<div><b>'+n.name+'</b><br><img width="300" src="data:image/png;base64,'+figma.base64Encode(bytes)+'"></div>');}
 section.setPluginData('bridle-kyc-report',JSON.stringify(report));
 figma.showUI('<style>body{font:12px Inter,Arial;background:#242424;color:#fff;margin:14px}main{display:flex;gap:14px}pre{white-space:pre-wrap}</style><h3>14 editable KYC screens added</h3><p>Approved 19 November 2026. Pending copy updated. Original preparation frames preserved. Fixture controls remain explicit.</p><main>'+previews.join('')+'</main><details><summary>Screen IDs and validation</summary><pre>'+JSON.stringify(report,null,2)+'</pre></details>',{width:680,height:730,title:'Bridle · Approved KYC status screens'});
})().catch(e=>figma.showUI('<p>'+String(e.message)+'</p>',{width:600,height:180,title:'Bridle KYC design check'}));
