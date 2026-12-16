'use strict';
(() => {
  const { guests, questions, chapters, profiles } = window.INN;
  const app = document.querySelector('#app');
  const dialog = document.querySelector('#dialog');
  const storageKey = 'nightling-inn-v1';
  let state = { answers: Array(questions.length).fill(null), index: 0, complete: false };
  let toastTimer;
  let audioContext = null;
  let audioOn = false;
  let storageAvailable = true;
  const keyIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="8" cy="8" r="4.5"/><path d="m11 11 9 9m-3-3 3-3m-6 0 3-3"/></svg>';
  try {
    const data = JSON.parse(localStorage.getItem(storageKey));
    if (data && data.version === 1 && Array.isArray(data.answers) && data.answers.length === questions.length && data.answers.every(n => n === null || (Number.isInteger(n) && n >= 0 && n < 4))) {
      state.answers = data.answers;
      const firstMissing = data.answers.indexOf(null);
      state.index = Number.isInteger(data.index) ? Math.max(0, Math.min(data.index, firstMissing < 0 ? 11 : firstMissing)) : 0;
      state.complete = data.complete === true && firstMissing < 0;
    }
  } catch { storageAvailable = false; }

  function save() {
    try { localStorage.setItem(storageKey, JSON.stringify({ version: 1, ...state })); }
    catch { storageAvailable = false; }
  }

  function creature(id) {
    return `<span class="creature painted-creature creature-${id}" aria-hidden="true"></span>`;

  }

  function navigate(screen) {
    const hash = screen === 'home' ? '#home' : screen === 'quiz' ? '#night' : '#guestbook';
    if (location.hash !== hash) history.pushState(null, '', hash);
    render(screen, true);
  }

  function render(screen, scroll = false) {
    if (screen === 'result' && !state.complete) screen = 'home';
    if (screen === 'quiz' && state.complete) screen = 'result';
    if (screen === 'quiz') renderQuiz();
    else if (screen === 'result') renderResult();
    else renderHome();
    app.dataset.screen = screen;
    document.body.dataset.screen = screen;
    if (scroll) { window.scrollTo({ top: 0, behavior: 'instant' }); app.querySelector('h1')?.focus({ preventScroll: true }); }
  }

  function renderHome() {
    document.title = '夜栖旅店 · 收留怪物，也安放自己';
    const hasProgress = state.answers.some(a => a !== null);
    app.innerHTML = `<div class="home"><section class="welcome" aria-labelledby="home-title"><div class="welcome-intro"><p class="welcome-kicker"><span aria-hidden="true">✧</span> 今晚，你是店主</p><h1 id="home-title" tabindex="-1">你会收留<br><em>哪一种怪物？</em></h1></div><div class="welcome-scene"><picture><source media="(max-width: 760px)" srcset="./assets/inn-storybook-mobile.jpg 900w" sizes="100vw"><img src="./assets/inn-storybook.jpg" width="1254" height="1254" fetchpriority="high" decoding="async" alt="月光森林中的魔法旅店，暖灯亮起，小幽灵与龙在花园里等候"></picture><div class="fireflies" aria-hidden="true">${Array.from({length:8},(_,i)=>`<i style="--i:${i}"></i>`).join('')}</div></div><div class="welcome-action"><p>经营一夜旅店，<br>看见你在关系里最真实的样子。</p><button class="primary" id="begin">${keyIcon}${hasProgress&&!state.complete?'继续今夜的故事':'成为今夜的店主'}</button><p class="welcome-duration">12 个故事 · 约 4 分钟</p>${hasProgress&&state.complete?'<button class="resume-link" id="resume">翻看我的店主手册</button>':''}</div></section><section class="home-rewards"><p class="ornament" aria-hidden="true">✦ ─── ☾ ─── ✦</p><h2>天亮时，你会更懂自己一点。</h2><div class="reward-grid"><div><span aria-hidden="true">${creature('dragon')}</span><h3>你藏着的温柔</h3></div><div><span aria-hidden="true">${creature('ghost')}</span><h3>你需要的照顾</h3></div><div><span aria-hidden="true">${creature('hedgehog')}</span><h3>适合你的陪伴</h3></div></div></section></div>`;
    document.querySelector('#begin').addEventListener('click', () => {
      if (hasProgress && !state.complete) { navigate('quiz'); return; }
      if (state.complete) { showRestart(); return; }
      navigate('quiz');
    });
    document.querySelector('#resume')?.addEventListener('click', () => navigate(state.complete ? 'result' : 'quiz'));
  }

  function renderQuiz() {
    const q = questions[state.index], c = chapters[q.chapter], g = guests.find(g => g.id === q.guest);
    const selected = state.answers[state.index];
    document.title = `${state.index+1}/12 · ${c.name} — 夜栖旅店`;
    app.innerHTML = `<div class="quiz-shell"><div class="quiz-top"><strong>${['第一章','第二章','第三章'][q.chapter]} · ${c.name}</strong><span>${state.index+1} / 12</span></div><div class="progress-track" role="progressbar" aria-label="旅程进度" aria-valuemin="0" aria-valuemax="12" aria-valuenow="${state.index}" aria-valuetext="正在阅读第 ${state.index+1} 个故事，共 12 个">${questions.map((_,i)=>`<span class="progress-piece ${i<state.index?'past':i===state.index?'current':''}"></span>`).join('')}</div><div class="quiz-layout"><aside class="quiz-aside"><div class="guest-portrait">${creature(g.id)}</div><p class="guest-name">${g.name}</p><div class="night-time"><span aria-hidden="true">☾</span>${q.time}</div></aside><section class="question scene-fade" aria-labelledby="question-title"><h1 id="question-title" tabindex="-1">${q.title}</h1><p class="story">${q.story}</p><div class="options" role="group" aria-label="选择更接近你直觉的做法">${q.options.map((o,i)=>`<button class="option ${i===selected?'selected':''}" data-answer="${i}" aria-pressed="${i===selected}"><span class="letter">${'ABCD'[i]}</span><span>${o[0]}</span><span class="option-check" aria-hidden="true">✓</span></button>`).join('')}</div><div class="response ${selected===null?'empty':''}" aria-live="polite">${selected===null?'':`<span class="response-star" aria-hidden="true">✧</span><span>${q.options[selected][1]}</span>`}</div><div class="quiz-actions"><button class="text-button" id="previous">${state.index===0?'回到门口':'上一段故事'}</button><button class="primary" id="next" ${selected===null?'disabled':''}>${state.index===11?'领取我的店主手册':(state.index===3||state.index===7)?'走进下一章':'继续这一夜'}</button></div></section></div></div>`;
    app.querySelectorAll('[data-answer]').forEach(button => button.addEventListener('click', () => choose(Number(button.dataset.answer))));
    document.querySelector('#previous').addEventListener('click', () => {
      if (state.index===0) navigate('home');
      else { state.index--; save(); render('quiz'); app.querySelector('h1').focus({preventScroll:true}); window.scrollTo({top:0,behavior:'instant'}); }
    });
    document.querySelector('#next').addEventListener('click', next);
  }

  function choose(answer) {
    state.answers[state.index] = answer;
    save();
    app.querySelectorAll('[data-answer]').forEach((b,i) => { b.classList.toggle('selected', i===answer); b.setAttribute('aria-pressed', String(i===answer)); });
    const response = app.querySelector('.response');
    response.classList.remove('empty');
    response.innerHTML = `<span class="response-star" aria-hidden="true">✧</span><span>${questions[state.index].options[answer][1]}</span>`;
    document.querySelector('#next').disabled = false;
  }

  function next() {
    if (state.answers[state.index] === null) return;
    if (state.index === questions.length-1) {
      if (state.answers.some(a => a === null)) { state.index = state.answers.indexOf(null); save(); render('quiz',true); return; }
      state.complete = true; save(); navigate('result');
    } else { state.index++; save(); render('quiz',true); }
  }

  function getResult() {
    const values = [0,0,0,0];
    state.answers.forEach((answer,i) => questions[i].options[answer][2].forEach((score,axis) => values[axis] += score/questions.length));
    const ranked = profiles.map(p => ({ profile:p, distance:p.target.reduce((total,target,i)=>total+(target-values[i])**2,0) })).sort((a,b)=>a.distance-b.distance);
    return { profile:ranked[0].profile, values };
  }

  function renderResult() {
    const { profile:p, values } = getResult();
    const g = guests.find(g=>g.id===p.guest);
    document.title = `${p.name} · 我的店主手册 — 夜栖旅店`;
    const insights = [['✧','你的温柔天赋',p.gift],['☾','容易忽略的小消耗',p.cost],['♡','你也需要的照顾',p.need],['⚿','适合同行的人',p.match]];
    const axes = [
      ['关照方式','先照顾自己','先接住别人',['先留住余力','彼此兼顾','主动关照']],
      ['边界习惯','随情境调整','偏好清楚约定',['愿意先靠近','边走边确认','偏好明确边界']],
      ['表达节奏','先安静消化','愿意直接说出',['先消化感受','选择时机表达','倾向直接表达']],
      ['恢复方式','在投入中充电','先暂停再出发',['从连接中充电','交替投入与休息','重视独处与休息']]
    ];
    app.innerHTML = `<div class="result-shell"><header class="result-heading"><h1 tabindex="-1">天亮了，这是你的店主手册。</h1></header><article class="result-card" aria-labelledby="result-title"><div class="result-stamp" aria-hidden="true">夜栖<br>留档</div><div class="result-main"><div><h2 class="result-title" id="result-title">${p.name}</h2><p class="result-en">${p.en}</p><p class="result-quote">${p.quote}</p></div><div class="result-monster">${creature(g.id)}<small>常来敲门的住客</small><p>${g.name}</p></div></div><p class="result-intro">${p.intro}</p><div class="result-ritual">☾ &nbsp; ${p.ritual}</div></article><div class="result-grid">${insights.map(([icon,title,text])=>`<section class="insight"><h2><span aria-hidden="true">${icon}</span>${title}</h2><p>${text}</p></section>`).join('')}</div><section class="practice-card"><h2>带回生活的一点小练习</h2><p>${p.practice}</p><blockquote class="script">${p.script}</blockquote><button class="copy-script" id="copy-script">复制这句话</button></section><section class="dimensions"><h2>这一晚，你的四个小倾向</h2><div class="dimension-grid">${axes.map((a,i)=>`<div><div class="dimension-labels"><span>${a[0]}</span><strong>${a[3][values[i]<1.4?0:values[i]<2.3?1:2]}</strong></div><div class="dimension-track"><span class="dimension-dot" style="left:${Math.max(3,Math.min(97,values[i]/3*100))}%"></span></div><div class="dimension-ends"><span>${a[1]}</span><span>${a[2]}</span></div></div>`).join('')}</div><details class="result-method"><summary>这份手册怎么看？</summary><p>根据你对关照、边界、表达与休息的选择，找到最接近的店主画像。它描述的是这次的倾向，不是能力高低，也不是固定不变的性格。</p></details></section><section class="guest-note">${creature(g.id)}<div><h2>为什么 ${g.name} 会常来？</h2><p>它身上有一个与你这次选择相关的提醒：${g.need} 这也是你可以留给自己的一点温柔。</p></div></section><div class="result-actions"><button class="primary" id="save-poster">${keyIcon}保存我的结果卡</button><button class="secondary" id="download">下载完整手册</button><button class="secondary" id="restart">再测一次</button></div></div>`;
    document.querySelector('#copy-script').addEventListener('click', () => copy(p.script,'这句话已经放进口袋里了'));
    document.querySelector('#download').addEventListener('click', () => {
      const text = `夜栖旅店 · 我的店主手册\n\n${p.name}\n${p.en}\n${p.quote}\n\n${p.intro}\n\n${insights.map(([,title,text])=>`${title}\n${text}`).join('\n\n')}\n\n带回生活的小练习\n${p.practice}\n\n可以试着这样说\n${p.script}\n\n常来敲门的怪物：${g.name}\n${g.intro}\n它需要：${g.need}\n\n给自己的晚安\n${p.ritual}\n\n这是一场趣味自我探索，描述本次选择的倾向，不是专业心理测评。`;
      const url = URL.createObjectURL(new Blob(['\ufeff'+text],{type:'text/plain;charset=utf-8'}));
      const link = document.createElement('a'); link.href = url; link.download = `夜栖旅店-${p.name}-店主手册.txt`; document.body.appendChild(link); link.click(); link.remove(); setTimeout(()=>URL.revokeObjectURL(url),1000); toast('店主手册已准备好，正在下载');
    });
    document.querySelector('#save-poster').addEventListener('click', () => savePoster(p,g));
    document.querySelector('#restart').addEventListener('click', showRestart);
  }

  function showRestart() {
    openDialog('再开启一个夜晚', `<h2>换一种心情，再来住一晚。</h2><p>重新开始会替换当前浏览器里的选择和手册。想留住这次结果，可以先在手册页下载文字版。</p><div class="result-actions"><button class="secondary" id="keep-result">${state.complete?'先看看这次手册':'继续这次旅程'}</button><button class="primary" id="confirm-restart">开启新的夜班</button></div>`);
    document.querySelector('#keep-result').addEventListener('click',()=>{dialog.close();navigate(state.complete?'result':'quiz');});
    document.querySelector('#confirm-restart').addEventListener('click',()=>{state={answers:Array(12).fill(null),index:0,complete:false};save();dialog.close();navigate('quiz');});
  }

  async function savePoster(profile,guest) {
    const button=document.querySelector('#save-poster');
    button.disabled=true;button.textContent='正在写下你的故事…';
    try {
      const load=src=>new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=reject;image.src=src;});
      const [scene,portraits]=await Promise.all([load('./assets/inn-storybook.jpg'),load('./assets/monster-portraits.png')]);
      await document.fonts.ready;
      const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1540;
      const ctx=canvas.getContext('2d');
      ctx.fillStyle='#23182f';ctx.fillRect(0,0,1080,1540);
      ctx.drawImage(scene,0,0,1080,1080);
      const top=ctx.createLinearGradient(0,0,0,170);top.addColorStop(0,'#21182ec7');top.addColorStop(1,'#21182e00');ctx.fillStyle=top;ctx.fillRect(0,0,1080,170);
      const fade=ctx.createLinearGradient(0,490,0,1070);fade.addColorStop(0,'#23182f00');fade.addColorStop(.6,'#23182fe6');fade.addColorStop(1,'#23182f');ctx.fillStyle=fade;ctx.fillRect(0,490,1080,1050);
      ctx.textAlign='center';ctx.fillStyle='#f5dab0';ctx.font='500 36px "PingFang SC", sans-serif';ctx.fillText('☾  夜 栖 旅 店',540,79);
      const index=guests.findIndex(g=>g.id===guest.id),cellWidth=portraits.width/3,cellHeight=portraits.height/2;
      ctx.drawImage(portraits,(index%3)*cellWidth,Math.floor(index/3)*cellHeight,cellWidth,cellHeight,390,575,300,300);
      ctx.fillStyle='#c8a9d2';ctx.font='28px "PingFang SC", sans-serif';ctx.fillText('你在这一夜，成为了',540,924);
      ctx.fillStyle='#fcf0e7';ctx.font='600 74px "PingFang SC", sans-serif';ctx.fillText(profile.name,540,1031);
      const lines=(text,y,maxWidth,lineHeight)=>{
        let line='';for(const char of text){if(ctx.measureText(line+char).width>maxWidth&&line){ctx.fillText(line,540,y);line=char;y+=lineHeight;}else line+=char;}if(line)ctx.fillText(line,540,y);return y;
      };
      ctx.fillStyle='#f1cd91';ctx.font='38px "PingFang SC", sans-serif';lines(profile.quote,1120,850,63);
      ctx.strokeStyle='#c8a9d244';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(170,1281);ctx.lineTo(910,1281);ctx.stroke();
      ctx.fillStyle='#d8c1e0';ctx.font='30px "PingFang SC", sans-serif';lines(profile.ritual,1356,850,48);
      ctx.fillStyle='#ad91b8';ctx.font='26px "PingFang SC", sans-serif';ctx.fillText('收留怪物，也安放自己。',540,1480);
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
      if(!blob)throw new Error('Cannot encode poster');
      const url=URL.createObjectURL(blob);
      openDialog('你的夜栖纪念卡', '<p class="poster-help">手机长按图片，就能保存这一夜。</p><img class="poster-image" alt="我的夜栖旅店结果卡"><div class="result-actions"><a class="primary" id="poster-download">下载结果卡</a></div>');
      dialog.querySelector('.poster-image').src=url;
      const link=document.querySelector('#poster-download');link.href=url;link.download=`夜栖旅店-${profile.name}.png`;
      dialog.addEventListener('close',()=>URL.revokeObjectURL(url),{once:true});
    } catch { toast('结果卡暂时没能生成，可以先下载完整手册'); }
    finally { button.disabled=false;button.innerHTML=`${keyIcon}保存我的结果卡`; }
  }

  function openDialog(label,html) {
    document.querySelector('#dialog-eyebrow').textContent = label;
    document.querySelector('#dialog-body').innerHTML = html;
    dialog.setAttribute('aria-label',label);
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
  }
  function showAbout() {
    openDialog('A LETTER TO THE INNKEEPER',`<h2>亲爱的临时店主：</h2><p>你继承了一间只在午夜营业的旅店。客人们有角、有刺、有一肚子雷雨，也有许多说不清的小心事。</p><p>这一晚，你会做出 12 个选择。没有需要你扮演的“完美店主”，只有你此刻自然的反应。</p><div class="about-points"><div><strong>12</strong>个故事选择</div><div><strong>12</strong>种店主类型</div><div><strong>1</strong>份自己的手册</div></div><p>天亮时，你会看到自己的关照方式、容易忽略的消耗、适合同行的人，以及一句可以带回生活的话。</p><p class="about-small">这是一场原创的趣味自我探索，不是经过心理测量学验证的量表，也不用于诊断。结果会随情境和心情变化。选择只保存在当前浏览器，不会上传到旅店。</p>`);
  }

  async function copy(value,message) {
    try { if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable'); await navigator.clipboard.writeText(value); toast(message); }
    catch {
      openDialog('把这段话带走', '<h2>可以手动复制这段文字</h2><p id="manual-copy" style="white-space:pre-wrap;user-select:text"></p>');
      document.querySelector('#manual-copy').textContent=value;
      const range = document.createRange();range.selectNodeContents(document.querySelector('#manual-copy'));const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);
    }
  }
  function toast(message) {
    const el=document.querySelector('#toast');el.textContent=message;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),3000);
  }

  document.querySelector('.brand').addEventListener('click',e=>{e.preventDefault();navigate('home');});
  document.querySelectorAll('[data-dialog]').forEach(b=>b.addEventListener('click',showAbout));
  document.querySelector('#dialog-close').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',event=>{if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();}});
  window.addEventListener('popstate',()=>render(location.hash==='#night'?'quiz':location.hash==='#guestbook'?'result':'home',true));
  document.addEventListener('keydown',e=>{
    if (dialog.open || app.dataset.screen!=='quiz' || e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
    if (/^[1-4]$/.test(e.key)) { e.preventDefault(); choose(Number(e.key)-1); }
    else if(e.key==='Enter' && state.answers[state.index]!==null && (!['BUTTON','A'].includes(document.activeElement.tagName) || document.activeElement.matches('[data-answer]'))) {e.preventDefault();next();}
  });

  document.querySelector('#sound').addEventListener('click',async()=>{
    const b=document.querySelector('#sound');
    try {
      if(!audioContext) {
        const Audio=window.AudioContext||window.webkitAudioContext;
        if(!Audio) throw new Error('No audio');
        audioContext=new Audio();
        const buffer=audioContext.createBuffer(1,audioContext.sampleRate*5,audioContext.sampleRate);
        const data=buffer.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*.25;
        const source=audioContext.createBufferSource();source.buffer=buffer;source.loop=true;
        const filter=audioContext.createBiquadFilter();filter.type='lowpass';filter.frequency.value=1800;
        const gain=audioContext.createGain();gain.gain.value=.22;source.connect(filter);filter.connect(gain);gain.connect(audioContext.destination);source.start();
      }
      if(audioOn) {await audioContext.suspend();audioOn=false;} else {await audioContext.resume();audioOn=true;}
      b.setAttribute('aria-pressed',String(audioOn));b.querySelector('span').textContent=`雨声 · ${audioOn?'开':'关'}`;
    } catch {toast('这扇窗暂时听不到雨声，请继续安静地探索');}
  });

  render(location.hash==='#night'?'quiz':location.hash==='#guestbook'?'result':'home');
})();
