// Простой формат контента (см. content/ch*.js):
//   # id | Название главы          — глава
//   § Название параграфа            — группа пунктов внутри главы
//   ## 21 | Название пункта         — пункт учебника
//   T: строка теории                — короткое объяснение (можно несколько строк), **жирный**, $формулы$
//   F: Название | формула LaTeX (без $) — формула, которую надо выучить/выписать
//   @ trainer-id                    — подключить тренажёр из content/trainers.js
//   Q: вопрос  +  A: ответ          — карточка «вопрос → ответ»
//   Q: вопрос  +  "+ верный" / "- неверный" ...  — карточка с выбором (порядок вариантов перемешивается)
//   // комментарий
// ID карточки = p<номер пункта>-<порядковый номер>: новые карточки добавляйте В КОНЕЦ пункта, чтобы не сбить прогресс.
window.CHAPTERS = window.CHAPTERS || [];

function addContent(text) {
  let ch = null, par = '', topic = null, card = null;
  const closeCard = () => {
    if (!card) return;
    if (card.opts) { card.type = 'choice'; card.options = [card.opts.right].concat(card.opts.wrong); delete card.opts; }
    else card.type = 'qa';
    card.id = topic.id + '-' + String(topic.cards.length + 1).padStart(2, '0');
    card.topic = topic;
    topic.cards.push(card); card = null;
  };
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('//')) continue;
    if (line.startsWith('# ')) {
      closeCard();
      const [id, title] = line.slice(2).split('|').map((s) => s.trim());
      ch = window.CHAPTERS.find((c) => c.id === id);
      if (!ch) { ch = { id, title, topics: [] }; window.CHAPTERS.push(ch); }
      par = ''; topic = null;
    } else if (line.startsWith('§ ')) { closeCard(); par = line.slice(2).trim(); }
    else if (line.startsWith('## ')) {
      closeCard();
      const [num, title] = line.slice(3).split('|').map((s) => s.trim());
      topic = { id: 'p' + num, num, par, title, theory: [], formulas: [], cards: [], trainers: [], chapter: ch };
      ch.topics.push(topic);
    } else if (line.startsWith('T:')) topic.theory.push(line.slice(2).trim());
    else if (line.startsWith('F:')) {
      const body = line.slice(2);
      const cut = body.indexOf('|');
      topic.formulas.push({ id: topic.id + '-f' + (topic.formulas.length + 1), name: body.slice(0, cut).trim(), tex: body.slice(cut + 1).trim() });
    }
    else if (line.startsWith('@ ')) topic.trainers.push(line.slice(2).trim());
    else if (line.startsWith('Q:')) { closeCard(); card = { q: line.slice(2).trim() }; }
    else if (line.startsWith('A:')) card.a = line.slice(2).trim();
    else if (line.startsWith('+ ')) { card.opts = card.opts || { right: '', wrong: [] }; card.opts.right = line.slice(2).trim(); }
    else if (line.startsWith('- ')) { card.opts = card.opts || { right: '', wrong: [] }; card.opts.wrong.push(line.slice(2).trim()); }
    else throw new Error('Не понял строку контента: ' + line);
  }
  closeCard();
}
