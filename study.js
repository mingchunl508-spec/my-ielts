import {icon,esc,url,labelRef,partStamp,safeGet,safeSet} from './ui.js';
const groupNames={heading:'Heading · 段落标题',contain:'Contain · 段落信息匹配',mc:'选择题',tf:'判断题 · T / F / NG',yn:'观点判断 · Y / N / NG',fill:'填空题',wordbank:'选词填空',short:'简答题',ending:'句尾匹配',match:'信息配对'};
const shortNames={diagram:'图示标注',heading:'Heading',contain:'Contain',mc:'选择',tf:'T / F / NG',yn:'Y / N / NG',ynng:'Y / N / NG',fill:'填空',wordbank:'选词',short:'简答',ending:'句尾匹配',match:'配对'};
const groupHints={heading:'从段落要点回想正确标题。',contain:'从题干中的细节回想它出现的段落。',mc:'点开题干，查看正确选项的中英文。',tf:'对照原文的事实，检查对象、范围和时间。',yn:'判断陈述是否符合作者的观点。',fill:'看保留空格的中文，回想英文原词。',wordbank:'根据中文空格回想英文词库中的答案。',short:'先用中文回想，再检查英文答案。',ending:'读完句首，回想能使原意完整的句尾。',match:'从题干的观点或特征定位对应的人物、地点或类别。'};
const zhTitles={article:'文章+题目',questions:'文章+题目',language:'语言考点'};
const referenceRevision=4;
let showTranslation = safeGet('ruby.ielts.show-translation.v1', false);

let localDict = {};
fetch('./data/dictionary.json').then(r => r.ok ? r.json() : {}).then(d => { localDict = d || {}; }).catch(() => {});

let questionOpen=new Map();
const openHeadings = new Map();

function addr(ref,note){if(!ref)return '';const [p,s]=ref.split('.');return note.paragraphs.find(x=>x.id===p)?.sentences[Number(s)-1]?.[0]||''}
function loc(id,ref,returnTo,from='questions'){if(!ref)return '';return `<a class="ref-link" href="${esc(url(id,'article',{at:ref,rev:referenceRevision,back:returnTo,from}))}">${icon('pin')}${esc(labelRef(ref))}</a>`}
function jumpLink(target,txt){return `<button type="button" class="q-shortcut" data-scroll="${esc(target)}">${esc(txt)}</button>`}

function bilingualLine([english, chinese], ref, selected, returnLink = '', heading = false) {
  const tag = heading ? 'h3' : 'span';
  const classes = ['sentence', heading && 'source-subheading', ref === selected && 'hit'].filter(Boolean).join(' ');
  const zhClass = showTranslation ? 'zh-line' : 'zh-line hidden-zh-line';
  return `<div id="s-${esc(ref)}" class="${classes}"><${tag} class="en-line" lang="en">${esc(english)}</${tag}><div class="${zhClass}">${esc(chinese)}</div>${ref === selected ? returnLink : ''}</div>`;
}

function translationToggle() {
  const pressed = showTranslation ? 'true' : 'false';
  const label = showTranslation ? '隐藏译文' : '显示译文';
  return `<button type="button" class="btn translation-toggle" data-translation-toggle aria-pressed="${pressed}">${label}</button>`;
}

function paragraphGist(paragraph, inDirectory = false) {
  const gist = paragraph.gist || paragraph.brief;
  if (!gist) return '';
  const ref = labelRef(paragraph.id);
  const title = inDirectory ? [ref, paragraph.role].filter(Boolean).join(' · ') : '本段大意';
  const label = inDirectory ? ref + '的段落大意' : '本段大意，' + ref;
  return `<details class="${inDirectory ? 'directory-gist' : 'paragraph-gist'}"><summary aria-label="${esc(label)}"><span>${esc(title)}</span>${icon('chevron')}</summary><p>${esc(gist)}</p></details>`;
}

function beforeText(params, id) {
  const back = params.get('back');
  if (!back) return '';
  const from = params.get('from') === 'language' ? 'language' : 'questions';
  let label = '回到 Q' + back.replace(/^q-/, '');
  if (from === 'language') label = back.startsWith('vocab-') ? '回到这个词条' : '回到语言考点';
  else if (back.startsWith('heading-options')) label = '回到标题列表';
  else if (back.startsWith('heading-flow')) label = '回到行文流程';
  return `<a class="jumpback" href="${esc(url(id, from, {at: back}))}">${icon('rotate')}${esc(label)}</a>`;
}

function supplementaryBlock(title, lines, prefix, selected) {
  if (!lines?.length) return '';
  const content = lines.map((line, i) => bilingualLine(line, prefix + '.' + (i + 1), selected)).join(' ');
  return `<section class="passage-lead"><h3>${esc(title)}</h3>${content}</section>`;
}

function paragraphHeadingOptions(groups) {
  const matches = new Map();
  for (const group of groups) {
    if (group.type !== 'heading') continue;
    for (const option of group.options || []) {
      if (option[3]) matches.set(option[3], option);
    }
  }
  return matches;
}

function paragraphHeadingControl(id, visible) {
  const verb = visible ? '隐藏' : '显示';
  return `<button type="button" class="heading-toggle" data-heading-toggle="${esc(id)}" aria-expanded="${visible}" aria-controls="matched-heading-${esc(id)}" aria-label="${verb}${esc(labelRef(id))}的匹配标题">${verb}标题</button>`;
}

function renderPassageParagraph(paragraph, selected, returnLink, match, visible = false) {
  const {id, role, sectionTitle, sentences, dialogueTurns} = paragraph;
  const heading = sectionTitle ? bilingualLine(sectionTitle, 'section.' + id, selected, returnLink, true) : '';
  const lines = sentences.map((sentence, i) => bilingualLine(sentence, id + '.' + (i + 1), selected, returnLink));
  let body = lines.join(' ');
  if (dialogueTurns?.length) {
    const turns = dialogueTurns.map((first, i) => {
      const end = i + 1 < dialogueTurns.length ? dialogueTurns[i + 1] - 1 : lines.length;
      return `<div class="dialogue-turn">${lines.slice(first - 1, end).join(' ')}</div>`;
    });
    body = lines.slice(0, dialogueTurns[0] - 1).join(' ') + `<blockquote class="passage-dialogue">${turns.join('')}</blockquote>`;
  } else if (paragraph.paragraphBreaks?.length) {
    const starts = [1, ...paragraph.paragraphBreaks];
    body = starts.map((first, i) => {
      const end = i + 1 < starts.length ? starts[i + 1] - 1 : lines.length;
      return `<div class="source-paragraph">${lines.slice(first - 1, end).join(' ')}</div>`;
    }).join('');
  }
  const toggle = match ? paragraphHeadingControl(id, visible) : '';
  const matchedTitle = match ? `<div id="matched-heading-${esc(id)}" class="matched-heading"${visible ? '' : ' hidden'}>
    <span class="heading-number">${esc(match[0])}</span>
    <span><strong lang="en">${esc(match[1])}</strong><span class="heading-translation">${esc(match[2])}</span></span>
  </div>` : '';
  return `<section class="passage-section" id="p-${esc(id)}">${heading}<div class="paragraph-bar"><h3 class="para-title"><span class="para-id">${esc(id)}</span>${esc(role)}</h3>${toggle}</div>${matchedTitle}<div>${body}</div>${paragraphGist(paragraph)}</section>`;
}

function renderLogicStep([span, action], index, grouped) {
  if (!span) return `<div class="flow-step"><b>${index + 1}</b><span>${esc(action)}</span></div>`;
  const firstParagraph = span.split(/[–—-]/)[0];
  const label = grouped ? `第 ${span} 段` : span;
  return `<button type="button" data-scroll="p-${esc(firstParagraph)}"><b>${esc(label)}</b><span>${esc(action)}</span></button>`;
}

function renderPassageOnly(a, n, params) {
  const paragraphs = n.paragraphs;
  const selected = params.get('at') || '';
  const lead = supplementaryBlock('导语', n.lead, 'lead', selected);
  const notes = supplementaryBlock('原文注释', n.footnotes, 'note', selected);
  const returnLink = beforeText(params, a.id);
  const matches = paragraphHeadingOptions(n.groups);
  const headingKey = a.variants?.some(([id]) => id === params.get('v')) ? params.get('v') : a.id;
  const visibleHeadings = openHeadings.get(headingKey);
  const allVisible = matches.size > 0 && [...matches.keys()].every(id => visibleHeadings?.has(id));
  const headingControl = matches.size ? `<button type="button" id="heading-all" class="toolbtn" aria-expanded="${allVisible}" aria-controls="${[...matches.keys()].map(id => 'matched-heading-' + esc(id)).join(' ')}">${allVisible ? '隐藏' : '显示'}全部段落标题</button>` : '';
  const paragraphNote = n.paragraphNote ? `<p class="section-hint">${esc(n.paragraphNote)}</p>` : '';
  const text = `<section class="study-card para-card" id="passage" data-heading-note="${esc(headingKey)}">
    <div class="switch-line">
      <h2 class="source-heading">${n.guideSource ? '分段双语提要' : '文章主体'}</h2>
      <div class="passage-tools">${translationToggle()}${headingControl}</div>
    </div>
    ${paragraphNote}
    <div id="passage-body" class="${showTranslation ? '' : 'hide-translations'}">${lead}${paragraphs.map(p => renderPassageParagraph(p, selected, returnLink, matches.get(p.id), visibleHeadings?.has(p.id))).join('')}${notes}</div>
  </section>`;
  return text;
}

function headingBank(opts,a,n,bankId){return `<details class="head-library"><summary>${icon('list')} 全部 ${opts.length} 个标题与中文 <span class="chev">${icon('chevron')}</span></summary><div class="head-opts">${opts.map(([num,en,zh,par,ref,why])=>`<div class="opt"><span class="opt-en" lang="en"><b>${esc(num)}</b>${esc(en)}</span><p>${esc(zh)}</p><details><summary>查看匹配或排除理由</summary><p><strong>${par?esc(par)+' 段':'干扰项'}</strong> · ${esc(why)}</p>${ref?`<blockquote class="evidence" lang="en">${esc(addr(ref,n))}</blockquote>${loc(a.id,ref,bankId)}`:''}</details></div>`).join('')}</div></details>`}

function headingFlow(articleId, group, note) {
  const stages = group.flow || note.logic.map(([, title]) => [[], title, '']);
  if (!stages.length) return '';
  const id = 'heading-flow-' + group.anchor;
  const steps = stages.map(([paragraphs, title, explanation], index) => {
    const stepId = id + '-' + (index + 1);
    const first = paragraphs[0];
    const span = paragraphs.length > 1 ? first + '–' + paragraphs[paragraphs.length - 1] : first;
    const link = first ? `<a class="flow-ref" href="${esc(url(articleId, 'article', {at: first + '.1', rev: referenceRevision, back: stepId, from: 'questions'}))}">${esc(labelRef(span))}</a>` : '';
    return `<li id="${esc(stepId)}"><div class="flow-title">${link}<strong>${esc(title)}</strong></div>${explanation ? `<p>${esc(explanation)}</p>` : ''}</li>`;
  }).join('');
  return `<section class="heading-flow" id="${esc(id)}" aria-labelledby="${esc(id)}-title"><h4 id="${esc(id)}-title">全文行文流程</h4><ol>${steps}</ol></section>`;
}

function questionChoices(choices) {
  if (!choices?.length) return '';
  const items = choices.map(([label, english, chinese]) =>
    `<span class="q-choice" role="listitem"><b>${esc(label)}</b><span><span lang="en">${esc(english)}</span><span class="q-zh">${esc(chinese)}</span></span></span>`
  ).join('');
  return `<span class="q-choices" role="list" aria-label="备选项">${items}</span>`;
}

function questionDiagram(figure) {
  if (!figure) return '';
  return `<figure class="question-diagram"><a href="${esc(figure.src)}" target="_blank" rel="noopener" aria-label="打开结构图大图（新标签页）"><img src="${esc(figure.src)}" width="${esc(figure.width)}" height="${esc(figure.height)}" alt="${esc(figure.alt)}" loading="lazy"></a><figcaption>${esc(figure.caption)} · 点图可查看大图</figcaption></figure>`;
}

function summaryContext(group) {
  if (!group.context?.length) return '';
  const [title, translation] = group.contextTitle || [];
  const heading = title ? `<h4><span lang="en">${esc(title)}</span> <small>${esc(translation)}</small></h4>` : '';
  const english = group.context.map(([en]) => `<p lang="en">${esc(en)}</p>`).join('');
  const chinese = group.context.map(([, zh]) => `<p>${esc(zh)}</p>`).join('');
  return `<div class="question-context">${heading}${english}<details class="source-block"><summary>查看摘要中文 ${icon('chevron')}</summary>${chinese}</details></div>`;
}

function questionCard(a,n,g,q){
  const qid='q-'+q.no;const key=a.id+':'+(new URLSearchParams(location.hash.split('?')[1]).get('v')||'')+':'+qid;const isOpen=questionOpen.get(key)===true;
  const headingCue=q.cue?`<span class="heading-cue">${esc(q.cue)}</span>`:'';
  const clue=q.clue?`<span class="clue-line">定位词　${esc(q.clue)}</span>`:'';
  const refs = [...new Set([q.ref, ...(q.refs || []), ...(q.correct || []).map(c => c[3])].filter(Boolean))];
  let answer;
  if(q.correct){
    answer=q.correct.map(([ltr,en,zh])=>`<div class="correct-row"><b>${esc(ltr)}</b> <span class="q-en" lang="en">${esc(en)}</span><p>${esc(zh)}</p></div>`).join('');
  } else {
    const value=g.type==='contain'?q.answer+' 段':q.answer;
    const initial=n.questionNote?'参考答案':g.type==='contain'?'所在段落':g.type==='heading'?'正确标题':'答案';
    const contextOnly=q.contextOnly||q.answer==='NOT GIVEN';
    const evidenceLabel=q.evidenceLabel||(n.guideSource?'本页段意定位':n.questionNote?'本页背景对照':contextOnly?'相关原文':'');
    const referenceQuote=q.referenceQuote?`<span class="evidence-label">参考解析所引文字</span><blockquote class="evidence" lang="en">${esc(q.referenceQuote)}</blockquote>`:'';
    const evidence=g.type!=='ending'&&q.ref?`${evidenceLabel?`<span class="evidence-label">${esc(evidenceLabel)}</span>`:''}<blockquote class="evidence" lang="en">${esc(addr(q.ref,n))}</blockquote>`:'';
    const glossLabel = g.type === 'fill' ? '<span class="answer-label">答案中文</span> ' : '';
    const solution = q.solution ? `<p class="answer-zh">${glossLabel}${esc(q.solution)}</p>` : '';
    answer=`<div class="q-answer"><span class="answer-label">${initial}</span><strong>${esc(value)}</strong></div>${solution}${q.why?`<p class="reason">${esc(q.why)}</p>`:''}${referenceQuote}${evidence}`;
  }
  const dataRefs = refs.length ? ` data-refs="${esc(refs.join(','))}"` : '';
  const noteBox = `<div class="tf-note-wrap"><textarea class="tf-note" data-note-key="${esc(key)}" rows="2" placeholder="写笔记…"></textarea></div>`;
  return `<details id="${esc(qid)}" class="q-card has-note" data-qtype="${esc(g.type)}" data-qkey="${esc(key)}"${dataRefs} ${isOpen?'open':''}><summary><span class="q-num">Q${esc(q.no)}</span><span class="q-main"><span class="q-en" lang="en">${esc(q.en)}</span><span class="q-zh">${esc(q.zh)}</span>${questionChoices(q.choices)}${headingCue}${clue}</span><span class="reveal-cue"><span class="show">看答案</span><span class="hide">收起</span><span class="chev">${icon('chevron')}</span></span></summary>${noteBox}<div class="q-detail">${answer}</div></details>`;
}

function questionsOnly(a, n) {
  if (a.sourceKind === 'background' && !n.groups.length) {
    return `<section class="study-card overview"><h2>背景阅读资料</h2><p>这份背景材料未附题目。可在左侧文章中查看逐句翻译和段落大意。</p></section>`;
  }
  if (!n.groups.length) return `<section class="study-card overview"><h2>纯阅读篇目</h2><p>这篇文章没有附带题目。可以用左侧文章对照和语言考点复习。</p></section>`;
  const groups = n.groups.map((g, i) => ({...g, anchor: n.groups.slice(0, i).some(v => v.type === g.type) ? 'g-' + g.type + '-' + i : 'g-' + g.type}));
  const title = g => g.label || groupNames[g.subtype] || groupNames[g.type] || '题目';
  const nav = groups.map(g => `<button data-scroll="${g.anchor}" class="q-shortcut ${['heading','contain'].includes(g.type)?'focus-type':''}">${esc(shortNames[g.subtype] || shortNames[g.type] || '题目')} <small>Q${esc(g.range)}</small></button>`).join('');
  const note = n.questionNote || (n.inferredAnswers ? '本篇答案依据题干与原文推定。' : '');
  const head = `<div class="q-head"><div class="mini-heading"><h2>${n.questionNote ? '参考题速记' : '题型速记'}</h2><button class="toolbtn" id="q-all">${icon('cards')}<span>展开全部答案</span></button></div><div class="q-jumps">${nav}</div>${note ? `<p class="group-hint">${esc(note)}</p>` : ''}</div>`;
  const panels = groups.map(g => {
    const bankLabel = g.wordbankLabel || (g.type === 'match' ? '查看匹配选项' : '查看备选词');
    const bank = g.wordbank?.length ? `<details class="head-library"><summary>${icon('list')} ${esc(bankLabel)} <span class="chev">${icon('chevron')}</span></summary><div class="wordbank">${g.wordbank.map(([k,en,zh])=>`<span><b>${esc(k)}</b> ${esc(en)}${zh?' · '+esc(zh):''}</span>`).join('')}</div></details>` : '';
    const bankId = g.anchor === 'g-heading' ? 'heading-options' : 'heading-options-' + g.anchor;
    const opts = g.type === 'heading' && g.options?.length ? `<div id="${esc(bankId)}">${headingBank(g.options, a, n, bankId)}</div>` : '';
    const instruction = g.instructionsZh || g.hint || (g.instructions && /[\u4e00-\u9fff]/u.test(g.instructions) ? g.instructions : '') || groupHints[g.subtype] || groupHints[g.type] || '';
    const flow = g.type === 'heading' ? headingFlow(a.id, g, n) : '';
    const directions = n.guideSource && g.instructions ? `<p class="group-hint" lang="en">${esc(g.instructions)}</p>` : '';
    return `<section id="${esc(g.anchor)}" class="q-section"><h3>${esc(title(g))}<span class="range">Q${esc(g.range)}</span></h3>${directions}<p class="group-hint">${esc(instruction)}</p>${questionDiagram(g.figure)}${summaryContext(g)}${opts}${bank}${g.items.map(q => questionCard(a, n, g, q)).join('')}${flow}</section>`;
  }).join('');
  return head + panels;
}

function vocabularyCard(articleId, words) {
  if (!words?.length) return '';
  const entries = words.map(([term, part, meaning, ref], index) => {
    const id = 'vocab-' + (index + 1);
    return `<li id="${id}"><div class="vocab-term"><strong lang="en">${esc(term)}</strong><span lang="en">${esc(part)}</span></div><p>${esc(meaning)}</p>${loc(articleId, ref, id, 'language')}</li>`;
  }).join('');
  return `<section class="study-card vocabulary" id="vocabulary" aria-labelledby="vocabulary-title"><h2 id="vocabulary-title">本篇核心词汇 <small>${words.length} 个</small></h2><ul>${entries}</ul></section>`;
}

function languageView(a, n) {
  const vocabulary = vocabularyCard(a.id, n.vocabulary);
  const pairHint = n.guideSource ? '按题号对照题干与段意中的表达。' : n.questionNote ? '按题号对照参考题表达与背景文措辞。' : n.groups.length ? '按题号对照题干与原文，按段落复习词义。' : '对照原文表达和释义。';
  const pairs = `<section class="study-card" id="pairs"><h2>同义替换</h2><p class="section-hint">${pairHint}</p>${n.pairs.map(([qs,from,to,zh,ref,kind])=>`<div class="pair"><small>${esc(qs)}${kind?' · '+esc(kind):''}</small><div class="pair-main"><span lang="en">${esc(from)}</span><span class="swap">${kind==='原文释义'?'意为':'对应'}</span><mark lang="en">${esc(to)}</mark></div><p>${esc(zh)}</p>${loc(a.id,ref,'pairs','language')}</div>`).join('')}</section>`;
  const points = `<section class="study-card" id="points"><h2>高频考点解析</h2>${n.points.map(([title,num,body,ref])=>`<div class="point"><small>${esc(num)}</small><h3>${esc(title)}</h3><p>${esc(body)}</p>${loc(a.id,ref,'points','language')}</div>`).join('')}</section>`;
  const clauses = `<section class="study-card" id="clauses"><h2>从句拆解</h2>${n.clauses.map(([ref,title,main,scope,step])=>{const [p,s]=ref.split('.');const zh=n.paragraphs.find(x=>x.id===p).sentences[Number(s)-1][1];return `<div class="clause"><h3>${esc(title)}</h3><blockquote lang="en">${esc(addr(ref,n))}</blockquote><p><span class="term">主干　</span><span lang="en">${esc(main)}</span></p><p><span class="term">从句　</span>${esc(scope)}</p><p><span class="term">顺读　</span>${esc(step)}</p><details class="source-block"><summary>整句译文 ${icon('chevron')}</summary><p>${esc(zh)}</p></details>${loc(a.id,ref,'clauses','language')}</div>`}).join('')}</section>`;
  const sections = [...(vocabulary ? [['vocabulary','核心词汇']] : []), ['pairs','同义替换'], ['points','高频考点'], ['clauses','从句拆解']];
  const jumps = `<nav class="language-jumps" aria-label="语言考点导航">${sections.map(([id, title]) => jumpLink(id, title)).join('')}</nav>`;
  return { main: jumps + vocabulary + pairs + points + clauses, side: '' };
}

function studyPage(article, n, tab, params, marked) {
  const version = article.variants?.find(([id]) => id === params.get('v'));
  const chosen = version?.[0] || article.id;
  const a = version?.[2] ? {...article, ...version[2]} : article;
  const readingLabel = a.sourceKind === 'background' ? '背景资料（非原题）' : '纯阅读';
  const sourceLabel = n.questionNote ? a.sourceLabel : !n.groups.length ? readingLabel : '';
  const studyGroups = a.studyGroupCount ? `<span class="meta-inline">${esc(a.studyGroupCount)} 个速记主题</span>` : '';
  const meta = `<div class="meta">${partStamp(a.part)}${n.paragraphs.length ? `<span class="meta-inline">${n.paragraphs.length} 段</span>` : ''}${studyGroups}${sourceLabel ? `<span class="meta-inline">${esc(sourceLabel)}</span>` : ''}</div>`;
  const variants = a.variants ? `<div class="variants"><span>${esc(a.versionLabel || '题型版本')}</span>${a.variants.map(([id, name]) => `<a class="${chosen === id ? 'active' : ''}"${chosen === id ? ' aria-current="true"' : ''} href="${esc(url(a.id, tab, {v: id === a.id ? null : id}))}">${esc(name)}</a>`).join('')}</div>` : '';
  const titles = n.questionNote ? {...zhTitles, article: '文章+题目', questions: '文章+题目'} : zhTitles;
  const tabs = `<nav class="study-tabs" aria-label="速记分区">${Object.entries(titles).filter(([key]) => key !== 'questions').map(([key, label]) => `<a href="${esc(url(a.id, key))}" class="${(tab === key || (key === 'article' && tab === 'questions')) ? 'active' : ''}" ${(tab === key || (key === 'article' && tab === 'questions')) ? 'aria-current="page"' : ''}>${icon({article: 'book', language: 'pen'}[key])}${label}</a>`).join('')}</nav>`;

  let content;
  if (tab === 'language') {
    const view = languageView(a, n);
    content = `<div class="study-grid wide-reader"><div class="reader-col">${view.main}</div></div>`;
  } else {
    // Combined article + questions view
    const related = a.relatedReading;
    const relatedLink = related ? `<a class="text-link" href="${esc(url(related.id))}">同主题阅读 · ${esc(related.title)}</a>` : '';
    const overview = n.summary || true ? `<section class="study-card overview" id="abstract" data-article-id="${esc(a.id)}">
      <div class="switch-line">
        <h2>文章大意</h2>
        <button type="button" class="toolbtn" id="edit-summary">编辑</button>
      </div>
      <div id="summary-display">${esc(n.summary || '')}</div>
      <div id="summary-editor" class="summary-editor" contenteditable="true" role="textbox" aria-label="编辑文章大意" aria-multiline="true" style="display:none; min-height:120px; padding:10px; border:1px solid #c5d0b8; border-radius:6px; background:#fbfcf7;"></div>
      <div class="summary-actions" style="display:none; margin-top:8px;">
        <button type="button" class="btn" id="mark-red">标红</button>
        <button type="button" class="btn" id="save-summary" style="margin-left:8px">保存</button>
        <button type="button" class="btn" id="cancel-summary" style="margin-left:8px">取消</button>
      </div>
      <div class="review-summary-area" style="margin-top:14px; padding-top:12px; border-top:1px solid #e4eadc;">
        <button type="button" class="btn" id="copy-all-content" style="margin-right:8px;">复制本页全部内容</button>
        <button type="button" class="btn" id="gen-review-summary">生成复习总结</button>
        <div id="review-result" style="display:none; margin-top:10px;">
          <div id="review-text" style="line-height:1.7; color:#333;"></div>
          <button type="button" class="btn" id="copy-review" style="margin-top:8px; font-size:0.85rem;">复制</button>
        </div>
      </div>
      ${relatedLink}
    </section>` : '';
    const grouped = Boolean(a.studyGroupCount);
    const outline = (n.logic || []).map((step, index) => renderLogicStep(step, index, grouped)).join('');
    const flow = n.logic && n.logic.length ? `<section class="study-card" id="logic"><h2>行文逻辑</h2><div class="logic-links${grouped ? ' study-outline' : ''}">${outline}</div></section>` : '';
    const left = overview + flow + renderPassageOnly(a, n, params);
    const right = `<div class="questions-col">${questionsOnly(a, n)}</div>`;
    content = `<div class="study-grid split-view">${left}${right}</div>`;
  }

  const subtitle = n.subtitle ? `<p class="passage-subtitle" id="subtitle"><i lang="en">${esc(n.subtitle[0])}</i>　${esc(n.subtitle[1])}</p>` : '';
  const source = n.guideSource ? `<p class="source-note">本页按原题段落整理双语提要。 <a class="text-link" href="${esc(n.guideSource.url)}" target="_blank" rel="noopener">查看配套题文（${esc(n.guideSource.name)}）</a></p>` : '';
  return `<div class="shell article-shell"><a href="#/index" class="back-link" data-back-index>${icon('list')} 返回篇目索引</a><header class="article-heading"><div>${meta}<h1 lang="en"><span class="${a.highlight ? 'highlight-title' : ''}">${esc(a.en)}</span></h1><p class="cn">${esc(a.zh)}</p>${subtitle}${source}</div><button class="btn article-mark" data-book="${esc(a.id)}" aria-pressed="${marked}" aria-label="${marked ? '移除书签' : '加入书签'}">${icon('bookmark')}${marked ? '已加书签' : '加入书签'}</button></header>${variants}${tabs}${content}</div>`;
}

function scrollElement(id, moveFocus = false) {
  const el = document.getElementById(id);
  if (!el) return;
  el.scrollIntoView({behavior: 'instant', block: 'start'});
  if (moveFocus) {
    const t = el.matches('details') ? el.querySelector('summary') : el;
    if (t) {
      if (!t.hasAttribute('tabindex')) t.tabIndex = -1;
      t.focus({preventScroll: true});
    }
  }
}

function updateBulkLabel() {
  const button = document.querySelector('#q-all span');
  if (!button) return;
  const all = [...document.querySelectorAll('.q-card')];
  button.textContent = all.length && all.every(q => q.open) ? '遮住全部答案' : '展开全部答案';
}

function highlightAndScrollToRefs(refs) {
  // Clear previous highlights
  document.querySelectorAll('.sentence.location-highlight').forEach(el => el.classList.remove('location-highlight'));
  if (!refs || !refs.length) return;
  const firstId = 's-' + refs[0];
  const firstEl = document.getElementById(firstId);
  refs.forEach(ref => {
    const el = document.getElementById('s-' + ref);
    if (el) el.classList.add('location-highlight');
  });
  if (firstEl) {
    firstEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}

function afterStudy(params, tab) {
  document.querySelectorAll('.q-card').forEach(el => el.addEventListener('toggle', () => {
    questionOpen.set(el.dataset.qkey, el.open);
    updateBulkLabel();
    if (el.open && el.dataset.refs) {
      const refs = el.dataset.refs.split(',').filter(Boolean);
      highlightAndScrollToRefs(refs);
    } else if (!el.open) {
      document.querySelectorAll('.sentence.location-highlight').forEach(s => s.classList.remove('location-highlight'));
    }
  }));
  updateBulkLabel();
  const target = params.get('at');
  if (target) requestAnimationFrame(() => {
    if (document.getElementById('s-' + target)) scrollElement('s-' + target, true);
    else if (target.startsWith('heading-options')) {
      const el = document.getElementById(target)?.querySelector('details');
      if (el) el.open = true;
      scrollElement(target, true);
    } else {
      const el = document.getElementById(target);
      if (el?.matches('.q-card')) el.open = true;
      scrollElement(target, true);
    }
  });




  // Click word to show meaning + add to word book
  const clickTargets = document.querySelectorAll('#passage-body, .questions-col');
  clickTargets.forEach(container => {
    container.addEventListener('click', async (e) => {
      // Skip simple TF and pure fill answers
      const card = e.target.closest('.q-card');
      if (card && (card.dataset.qtype === 'tf' || card.dataset.qtype === 'yn' || card.dataset.qtype === 'fill')) return;

      const el = e.target.closest('.en-line, .q-en, .q-detail');
      if (!el) return;
      const text = el.textContent || '';
      const range = document.caretRangeFromPoint?.(e.clientX, e.clientY);
      if (!range) return;
      const word = getWordAt(range);
      if (!word || word.length < 2) return;
      e.stopPropagation();
      showWordPopup(word, el.textContent.trim(), e.clientX, e.clientY);
    });
  });

  function getWordAt(range) {
    const node = range.startContainer;
    if (node.nodeType !== 3) return '';
    const text = node.textContent;
    let start = range.startOffset;
    let end = start;
    while (start > 0 && /[A-Za-z'-]/.test(text[start - 1])) start--;
    while (end < text.length && /[A-Za-z'-]/.test(text[end])) end++;
    return text.slice(start, end).replace(/^['-]+|['-]+$/g, '');
  }

  function showWordPopup(word, sentence, x, y) {
    document.querySelectorAll('.word-popup').forEach(p => p.remove());
    const popup = document.createElement('div');
    popup.className = 'word-popup';
    const youdaoUrl = 'https://dict.youdao.com/result?word=' + encodeURIComponent(word) + '&lang=en';
    popup.innerHTML = `
      <div class="wp-word">${esc(word)}</div>
      <div class="wp-meaning" id="wp-meaning">加载中…</div>
      <a class="wp-youdao" href="${youdaoUrl}" target="_blank" rel="noopener">在有道词典查看 →</a>
      <div style="margin-top:10px">
        <button type="button" class="btn" id="wp-add">加入单词本</button>
        <button type="button" class="btn" id="wp-close" style="margin-left:8px">关闭</button>
      </div>
    `;
    popup.style.left = Math.min(x, window.innerWidth - 300) + 'px';
    popup.style.top = (y + 12) + 'px';
    document.body.appendChild(popup);

    fetchChinese(word).then(zh => {
      const m = document.getElementById('wp-meaning');
      if (m) m.textContent = zh || '（暂无翻译，可点下方有道链接查看）';
    });

    document.getElementById('wp-add').onclick = () => {
      const zh = document.getElementById('wp-meaning')?.textContent || '';
      const clean = zh.includes('点上方') ? '' : zh;
      addToWordBook(word, clean, sentence);
      popup.remove();
    };
    document.getElementById('wp-close').onclick = () => popup.remove();
    setTimeout(() => document.addEventListener('click', () => popup.remove(), { once: true }), 50);
  }

  async function fetchChinese(word) {
    const key = word.toLowerCase();
    if (localDict[key]) return localDict[key];
    // Fallback only if not in local dict
    try {
      const r = await fetch('https://api.mymemory.translated.net/get?q=' + encodeURIComponent(word) + '&langpair=en|zh-CN');
      if (!r.ok) return '';
      const d = await r.json();
      const text = d.responseData?.translatedText || '';
      if (!text || text.toLowerCase() === key) return '';
      return text;
    } catch {
      return '';
    }
  }

  function addToWordBook(word, meaning, sentence) {
    const key = 'ruby.ielts.wordbook.v1';
    const list = JSON.parse(localStorage.getItem(key) || '[]');
    const today = new Date().toISOString().slice(0, 10);
    list.unshift({ word, meaning, sentence, date: today, ts: Date.now() });
    localStorage.setItem(key, JSON.stringify(list.slice(0, 500)));
    // silent add
  }


  // Hard question marking (right-click on question number)
  const hardKey = 'hard-questions-' + (document.querySelector('[data-article-id]')?.dataset.articleId || 'unknown');
  let hardSet = new Set(JSON.parse(localStorage.getItem(hardKey) || '[]'));

  function applyHardMarks() {
    document.querySelectorAll('.q-num').forEach(el => {
      const num = el.textContent.replace(/^Q/, '');
      el.classList.toggle('hard-q', hardSet.has(num));
    });
  }
  applyHardMarks();

  document.querySelectorAll('.q-num').forEach(el => {
    el.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const num = el.textContent.replace(/^Q/, '');
      document.querySelectorAll('.hard-menu').forEach(m => m.remove());
      const menu = document.createElement('div');
      menu.className = 'hard-menu';
      const isHard = hardSet.has(num);
      menu.innerHTML = `<button type="button" class="btn">${isHard ? '取消难题' : '标记难题'}</button>`;
      menu.style.left = e.clientX + 'px';
      menu.style.top = e.clientY + 'px';
      document.body.appendChild(menu);
      menu.querySelector('button').onclick = () => {
        if (isHard) hardSet.delete(num);
        else hardSet.add(num);
        localStorage.setItem(hardKey, JSON.stringify([...hardSet]));
        applyHardMarks();
        menu.remove();
      };
      setTimeout(() => document.addEventListener('click', () => menu.remove(), { once: true }), 10);
    });
  });

  setupTextHighlights();

  // TF note boxes
  document.querySelectorAll('.tf-note').forEach(ta => {
    const key = ta.dataset.noteKey;
    if (!key) return;
    const saved = localStorage.getItem('tfnote-' + key);
    if (saved != null) ta.value = saved;
    ta.addEventListener('input', () => {
      localStorage.setItem('tfnote-' + key, ta.value);
    });
  });



  // Copy all visible content
  const copyAllBtn = document.getElementById('copy-all-content');
  if (copyAllBtn) {
    copyAllBtn.addEventListener('click', () => {
      const parts = [];
      // Title
      const title = document.querySelector('.article-heading h1')?.textContent || '';
      const zh = document.querySelector('.article-heading .cn')?.textContent || '';
      if (title) parts.push('【文章】' + title + (zh ? ' / ' + zh : ''));
      // Summary
      const summary = document.getElementById('summary-display')?.textContent?.trim();
      if (summary) parts.push('\n【文章大意】\n' + summary);
      // Highlights
      const hls = [...document.querySelectorAll('.user-hl-span')].map(s => s.textContent.trim()).filter(Boolean);
      if (hls.length) parts.push('\n【高亮内容】\n' + hls.join('\n'));
      // Passage text (visible)
      const passage = document.getElementById('passage-body')?.innerText?.trim();
      if (passage) parts.push('\n【原文】\n' + passage);
      // Questions and notes
      document.querySelectorAll('.q-card').forEach(card => {
        const num = card.querySelector('.q-num')?.textContent || '';
        const qen = card.querySelector('.q-en')?.textContent || '';
        const note = card.querySelector('.tf-note')?.value?.trim();
        const detail = card.querySelector('.q-detail')?.innerText?.trim();
        let block = '\n【' + num + '】' + qen;
        if (note) block += '\n笔记：' + note;
        if (detail) block += '\n' + detail;
        parts.push(block);
      });
      const text = parts.join('\n');
      navigator.clipboard.writeText(text).then(() => {
        copyAllBtn.textContent = '已复制';
        setTimeout(() => copyAllBtn.textContent = '复制本页全部内容', 1500);
      }).catch(() => {
        // fallback
        const ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
        copyAllBtn.textContent = '已复制';
        setTimeout(() => copyAllBtn.textContent = '复制本页全部内容', 1500);
      });
    });
  }

  // Generate review summary
  const genBtn = document.getElementById('gen-review-summary');
  const resultBox = document.getElementById('review-result');
  const resultText = document.getElementById('review-text');
  const copyBtn = document.getElementById('copy-review');
  if (genBtn) {
    genBtn.addEventListener('click', async () => {
      genBtn.disabled = true;
      genBtn.textContent = '生成中…';
      // Collect data
      const highlights = JSON.parse(localStorage.getItem('highlights-text-' + (document.querySelector('[data-article-id]')?.dataset.articleId || '')) || '[]');
      const notes = [];
      document.querySelectorAll('.tf-note').forEach(ta => {
        if (ta.value.trim()) notes.push(ta.value.trim());
      });
      const summary = document.getElementById('summary-display')?.textContent || '';
      const promptData = {
        highlights: highlights.slice(0, 8).map(item => typeof item === 'string' ? item : item.text),
        notes: notes.slice(0, 6),
        summary: summary.slice(0, 200)
      };
      // Simulated AI generation (replace with real API call)
      const generated = await simulateReviewSummary(promptData);
      if (resultText) resultText.textContent = generated;
      if (resultBox) resultBox.style.display = 'block';
      genBtn.disabled = false;
      genBtn.textContent = '生成复习总结';
    });
  }
  if (copyBtn) {
    copyBtn.addEventListener('click', () => {
      const text = resultText?.textContent || '';
      navigator.clipboard.writeText(text).then(() => {
        copyBtn.textContent = '已复制';
        setTimeout(() => copyBtn.textContent = '复制', 1500);
      });
    });
  }

  async function simulateReviewSummary(data) {
    // TODO: Replace this with a real AI API call
    // Example: fetch('https://your-backend/summarize', { method:'POST', body: JSON.stringify(data) })
    await new Promise(r => setTimeout(r, 800));
    const hl = data.highlights.length ? data.highlights.join('；') : '文章核心观点';
    return `本文围绕相关主题展开讨论。${hl}。结合题目中的关键信息和笔记要点，可以看出文章强调了主要矛盾与解决思路，提醒读者注意背景条件与作者立场的差异，并建议从文本本身出发理解其论证逻辑。`;
  }

  // Editable summary
  const editBtn = document.getElementById('edit-summary');
  const display = document.getElementById('summary-display');
  const editor = document.getElementById('summary-editor');
  const actions = document.querySelector('.summary-actions');
  const saveBtn = document.getElementById('save-summary');
  const cancelBtn = document.getElementById('cancel-summary');
  if (editBtn && display && editor) {
    const artId = document.getElementById('abstract')?.dataset.articleId || '';
    const key = 'summary-' + artId;
    const saved = localStorage.getItem(key);
    if (saved != null) display.textContent = saved;
    const formatKey = 'summary-format-' + artId;
    const formatted = safeGet(formatKey, null);
    if (formatted?.text === display.textContent && typeof formatted.html === 'string') {
      display.innerHTML = cleanSummaryHtml(formatted.html);
    }
    editor.innerHTML = display.innerHTML;

    editBtn.addEventListener('click', () => {
      editor.innerHTML = display.innerHTML;
      display.style.display = 'none';
      editor.style.display = 'block';
      if (actions) actions.style.display = 'block';
      editor.focus();
    });
    const markRed = document.getElementById('mark-red');
    if (markRed) {
      markRed.addEventListener('mousedown', event => event.preventDefault());
      markRed.addEventListener('click', () => {
        const selection = window.getSelection();
        if (!selection?.rangeCount || selection.isCollapsed) return;
        const range = selection.getRangeAt(0);
        if (!editor.contains(range.commonAncestorContainer)) return;
        const span = document.createElement('span');
        span.style.color = '#e74c3c';
        span.style.fontWeight = '600';
        span.append(range.extractContents());
        range.insertNode(span);
        selection.removeAllRanges();
      });
    }
    if (saveBtn) saveBtn.addEventListener('click', () => {
      const val = editor.innerText.trim();
      const html = cleanSummaryHtml(editor.innerHTML);
      localStorage.setItem(key, val);
      safeSet(formatKey, { text: val, html });
      display.innerHTML = html;
      display.style.display = 'block';
      editor.style.display = 'none';
      if (actions) actions.style.display = 'none';
    });
    if (cancelBtn) cancelBtn.addEventListener('click', () => {
      editor.innerHTML = display.innerHTML;
      display.style.display = 'block';
      editor.style.display = 'none';
      if (actions) actions.style.display = 'none';
    });
  }

}

function setupTextHighlights() {
  const articleId = document.querySelector('[data-article-id]')?.dataset.articleId || location.hash.split('/')[2] || 'unknown';
  const key = 'highlights-text-' + articleId;
  const containers = [...document.querySelectorAll('#passage-body, .questions-col')];
  const containerId = container => container.id === 'passage-body' ? 'passage' : 'questions';
  let records = recoverHighlightTexts(articleId);

  function textNodes(container) {
    const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
    const nodes = [];
    let node;
    while (node = walker.nextNode()) nodes.push(node);
    return nodes;
  }

  function render() {
    document.querySelectorAll('.user-hl-span').forEach(span => {
      const parent = span.parentNode;
      span.replaceWith(document.createTextNode(span.textContent));
      parent.normalize();
    });
    for (const container of containers) {
      const nodes = textNodes(container);
      const text = nodes.map(node => node.textContent).join('');
      const ranges = [];
      for (const record of records) {
        const saved = typeof record === 'string' ? { text: record } : record;
        if (!saved.text || (saved.container && saved.container !== containerId(container))) continue;
        let start = saved.start;
        const exact = Number.isInteger(start) && text.slice(start, start + saved.text.length) === saved.text;
        if (!exact) {
          const contextStart = saved.context ? text.indexOf(saved.context) : -1;
          start = contextStart >= 0 ? text.indexOf(saved.text, contextStart) : text.indexOf(saved.text);
        }
        if (start >= 0) ranges.push([start, start + saved.text.length]);
      }
      ranges.sort((a, b) => a[0] - b[0]);
      let position = 0;
      for (const node of nodes) {
        const value = node.textContent;
        const segments = ranges.filter(([start, end]) => end > position && start < position + value.length);
        if (segments.length && !node.parentElement.closest('textarea, button, script, style')) {
          const fragment = document.createDocumentFragment();
          let cursor = 0;
          for (const [start, end] of segments) {
            const from = Math.max(cursor, start - position, 0);
            const to = Math.min(end - position, value.length);
            if (to <= from) continue;
            fragment.append(value.slice(cursor, from));
            const span = document.createElement('span');
            span.className = 'user-hl-span';
            span.textContent = value.slice(from, to);
            fragment.append(span);
            cursor = to;
          }
          fragment.append(value.slice(cursor));
          node.replaceWith(fragment);
        }
        position += value.length;
      }
    }
  }

  render();
  for (const container of containers) {
    container.addEventListener('contextmenu', event => {
      const selection = window.getSelection();
      if (!selection?.rangeCount || selection.isCollapsed) return;
      const range = selection.getRangeAt(0);
      if (!container.contains(range.commonAncestorContainer)) return;
      const text = selection.toString();
      if (!text.trim()) return;
      const prefix = document.createRange();
      prefix.selectNodeContents(container);
      prefix.setEnd(range.startContainer, range.startOffset);
      const start = prefix.toString().length;
      const end = start + text.length;
      const id = containerId(container);
      const existing = records.findIndex(record => typeof record === 'object'
        ? record.container === id && record.start <= start && record.start + record.text.length >= end
        : record === text);
      event.preventDefault();
      document.querySelectorAll('.hl-menu').forEach(menu => menu.remove());
      const menu = document.createElement('div');
      menu.className = 'hl-menu';
      menu.style.left = event.clientX + 'px';
      menu.style.top = event.clientY + 'px';
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'btn';
      button.textContent = existing >= 0 ? '取消高亮' : '高亮';
      button.addEventListener('mousedown', event => event.preventDefault());
      button.onclick = () => {
        if (existing >= 0) records.splice(existing, 1);
        else records.push({ text, container: id, start, context: container.textContent.slice(Math.max(0, start - 20), end + 20) });
        safeSet(key, records);
        selection.removeAllRanges();
        render();
        menu.remove();
      };
      menu.append(button);
      document.body.append(menu);
      setTimeout(() => document.addEventListener('click', () => menu.remove(), { once: true }), 10);
    });
  }
}


function cleanSummaryHtml(html) {
  const template = document.createElement('template');
  template.innerHTML = html;
  for (const element of [...template.content.querySelectorAll('*')].reverse()) {
    if (!['SPAN', 'DIV', 'P', 'BR'].includes(element.tagName)) {
      element.replaceWith(...element.childNodes);
      continue;
    }
    const red = element.style.color === 'rgb(231, 76, 60)';
    for (const attribute of [...element.attributes]) element.removeAttribute(attribute.name);
    if (red) {
      element.style.color = '#e74c3c';
      element.style.fontWeight = '600';
    }
  }
  return template.innerHTML;
}

function recoverHighlightTexts(articleId) {
  const currentKey = 'highlights-text-' + articleId;
  const variantId = document.querySelector('[data-heading-note]')?.dataset.headingNote;
  const keys = [...new Set([
    currentKey,
    variantId && 'highlights-text-' + variantId,
    'highlights-' + articleId,
    'user-highlights-' + articleId,
    'hl-' + articleId,
  ].filter(Boolean))];
  const questionLines = [...document.querySelectorAll('.questions-col .q-en, .questions-col .q-zh, .questions-col .q-choice [lang="en"], .questions-col .evidence, .questions-col .opt-en, .questions-col .opt > p, .questions-col .question-context > p, .questions-col .question-context h4 > span, .questions-col .q-answer > strong, .questions-col .answer-zh, .questions-col .reason')];

  function textForRecord(record) {
    if (record && typeof record.text === 'string') return record;
    if (typeof record === 'string') {
      const sentence = document.getElementById('s-' + record);
      return sentence?.querySelector('.en-line')?.textContent?.trim() || record;
    }
    if (!record || typeof record !== 'object' || typeof record.line !== 'string') return '';
    const questionIndex = /^question-line-(\d+)$/.exec(record.line);
    const sentenceLine = /^(s-.+):(en|zh)$/.exec(record.line);
    const line = questionIndex ? questionLines[Number(questionIndex[1])]
      : sentenceLine && document.getElementById(sentenceLine[1])?.querySelector('.' + sentenceLine[2] + '-line');
    if (!line || !Number.isInteger(record.start) || !Number.isInteger(record.end)) return '';
    return line.textContent.slice(record.start, record.end).trim();
  }

  for (const key of keys) {
    const saved = safeGet(key, []);
    if (!Array.isArray(saved)) continue;
    const records = saved.flat().map(textForRecord).filter(Boolean);
    const texts = [...new Map(records.map(record => [JSON.stringify(record), record])).values()];
    if (texts.length) {
      safeSet(currentKey, texts);
      return texts;
    }
  }
  return [];
}

function toggleParagraphHeadings(control) {
  const passage = control.closest('[data-heading-note]');
  const buttons = [...passage.querySelectorAll('[data-heading-toggle]')];
  const all = passage.querySelector('#heading-all');
  const key = passage.dataset.headingNote;
  const selection = openHeadings.get(key) || new Set();
  const show = control.getAttribute('aria-expanded') !== 'true';
  const nextAction = show ? '隐藏' : '显示';
  for (const button of control === all ? buttons : [control]) {
    const id = button.dataset.headingToggle;
    if (show) selection.add(id); else selection.delete(id);
    document.getElementById(button.getAttribute('aria-controls')).hidden = !show;
    button.setAttribute('aria-expanded', String(show));
    button.setAttribute('aria-label', nextAction + labelRef(id) + '的匹配标题');
    button.textContent = nextAction + '标题';
  }
  openHeadings.set(key, selection);
  const allVisible = buttons.every(button => selection.has(button.dataset.headingToggle));
  if (all) {
    all.setAttribute('aria-expanded', String(allVisible));
    all.textContent = (allVisible ? '隐藏' : '显示') + '全部段落标题';
  }
}

function studyAction(el) {
  const headingControl = el.closest('#heading-all, [data-heading-toggle]');
  if (headingControl) {
    toggleParagraphHeadings(headingControl);
    return;
  }
  const transToggle = el.closest('[data-translation-toggle]');
  if (transToggle) {
    showTranslation = !showTranslation;
    safeSet('ruby.ielts.show-translation.v1', showTranslation);
    const body = document.getElementById('passage-body');
    if (body) body.classList.toggle('hide-translations', !showTranslation);
    transToggle.setAttribute('aria-pressed', String(showTranslation));
    transToggle.textContent = showTranslation ? '隐藏译文' : '显示译文';
    return;
  }
  const mode = el.closest('[data-mode]')?.dataset.mode;
  if (mode) return; // old modes removed
  const tr = el.closest('[data-trans]');
  if (tr) {
    const sentence = tr.closest('.sentence');
    const revealed = sentence.classList.toggle('revealed');
    tr.setAttribute('aria-expanded', String(revealed));
    tr.textContent = revealed ? '隐藏这句译文' : '看这句译文';
    return;
  }
  const scroll = el.closest('[data-scroll]')?.dataset.scroll;
  if (scroll) {
    scrollElement(scroll, true);
    return;
  }
  if (el.closest('#q-all')) {
    const all = [...document.querySelectorAll('.q-card')];
    const open = !all.every(q => q.open);
    all.forEach(q => { q.open = open; });
    updateBulkLabel();
    return;
  }
}

export {studyPage, afterStudy, studyAction, groupNames};
