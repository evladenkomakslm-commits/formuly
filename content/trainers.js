// Генераторы задач со случайными числами. Подключаются к пункту строкой "@ id" в content/ch*.js.
// make() → { q, answers: [числа], explain, ordered? }  (ordered: порядок чисел в ответе важен, напр. пара (x; y))
// Подпись задачи = id + текст условия, поэтому одинаковое условие дважды не выдаётся (см. uniqueProblem в app.js).
const r = String.raw;
function rnd(lo, hi) { return lo + Math.floor(Math.random() * (hi - lo + 1)); }
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function nz(lo, hi) { let v; do v = rnd(lo, hi); while (v === 0); return v; }
function must(cond, msg) { if (!cond) throw new Error('trainer: ' + (msg || 'проверка не пройдена')); }
const tm = (k, v, first) => {
  if (k === 0) return '';
  const sign = k < 0 ? '-' : (first ? '' : '+');
  const abs = Math.abs(k);
  return sign + ((abs === 1 && v) ? '' : String(abs)) + v;
};
function poly(a, b, c) {
  let s = tm(a, 'x^2', true);
  s += tm(b, 'x', s === '');
  s += tm(c, '', s === '');
  return s || '0';
}
function linv(k, b, v = 'x') { return tm(k, v, true) + (b === 0 ? '' : (b > 0 ? '+' : '') + b); }
function eq2(a, b) { const s = tm(a, 'x', true); return s + tm(b, 'y', s === ''); }
function sq(v, a) { return a === 0 ? v + '^2' : '(' + v + (a > 0 ? '-' : '+') + Math.abs(a) + ')^2'; }
const uniq = (arr) => [...new Set(arr)];

window.TRAINERS = {
  // ---------- Глава I ----------
  'frac-undefined': {
    title: 'Когда дробь не имеет смысла',
    make() {
      const x0 = rnd(-12, 12), p = pick([1, 1, 1, 2, 3, 4, 5, -1, -2, -3]), q = -p * x0, c = rnd(2, 19);
      must(p * x0 + q === 0);
      return {
        q: r`При каком значении $x$ не имеет смысла дробь $\dfrac{${c}}{${linv(p, q)}}$?`,
        answers: [x0],
        explain: r`Знаменатель не может быть равен нулю: $${linv(p, q)}=0\Rightarrow x=${x0}$`
      };
    }
  },
  'frac-value-sum': {
    title: 'Сумма дробей с одинаковыми знаменателями',
    make() {
      const x0 = pick([-9, -8, -7, -6, -5, -4, -3, -2, 2, 3, 4, 5, 6, 7, 8, 9]);
      let m, a, b;
      do { m = nz(-12, 12); a = rnd(1, 25); b = x0 * m - a; } while (b === 0);
      return {
        q: r`Найдите значение выражения $\dfrac{${a}}{x}${b > 0 ? '+' : '-'}\dfrac{${Math.abs(b)}}{x}$ при $x=${x0}$`,
        answers: [m],
        explain: r`$\dfrac{${a}${b > 0 ? '+' : '-'}${Math.abs(b)}}{x}=\dfrac{${a + b}}{${x0}}=${m}$`
      };
    }
  },
  'frac-mul-value': {
    title: 'Умножение дробей',
    make() {
      let b, d; do { b = rnd(2, 9); d = rnd(2, 9); } while (b === d);
      const k = rnd(2, 9), l = rnd(2, 9);
      return {
        q: r`Найдите значение выражения $\dfrac{${d * k}}{${b}}\cdot\dfrac{${b * l}}{${d}}$`,
        answers: [k * l],
        explain: r`Сокращаем $${b}$ и $${d}$: $${k}\cdot${l}=${k * l}$`
      };
    }
  },
  'frac-div': {
    title: 'Деление дробей',
    make() {
      const c = rnd(2, 9), k = rnd(2, 9), b = rnd(2, 9), m = rnd(2, 6);
      return {
        q: r`Найдите значение выражения $\dfrac{${c * k}}{${b}}:\dfrac{${c}}{${b * m}}$`,
        answers: [k * m],
        explain: r`$\dfrac{${c * k}}{${b}}\cdot\dfrac{${b * m}}{${c}}=${k}\cdot${m}=${k * m}$`
      };
    }
  },
  'hyper-k': {
    title: 'Найди k по точке гиперболы',
    make() {
      const x0 = nz(-15, 15), y0 = nz(-15, 15);
      return {
        q: r`График функции $y=\dfrac{k}{x}$ проходит через точку $(${x0};\,${y0})$. Найдите $k$.`,
        answers: [x0 * y0],
        explain: r`$k=x\cdot y=${x0}\cdot(${y0})=${x0 * y0}$`
      };
    }
  },
  'hyper-y': {
    title: 'Значение y = k/x',
    make() {
      const x0 = pick([-9, -8, -7, -6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6, 7, 8, 9]), m = nz(-12, 12), k = x0 * m;
      return {
        q: r`Найдите значение $y$ при $x=${x0}$, если $y=\dfrac{${k}}{x}$.`,
        answers: [m],
        explain: r`$y=\dfrac{${k}}{${x0}}=${m}$`
      };
    }
  },

  // ---------- Глава II ----------
  'sqrt-val': {
    title: 'Значение квадратного корня',
    make() {
      const form = rnd(0, 2);
      if (form === 0) {
        const m = rnd(2, 45);
        return { q: r`Вычислите: $\sqrt{${m * m}}$`, answers: [m], explain: r`$${m}^2=${m * m}$, значит $\sqrt{${m * m}}=${m}$` };
      }
      if (form === 1) { // десятичные дроби: √0,09 = 0,3
        let m; do { m = rnd(2, 49); } while (m % 10 === 0);
        const sqv = String(m * m / 100).replace('.', '{,}');
        return { q: r`Вычислите: $\sqrt{${sqv}}$`, answers: [m / 10], explain: r`$(${String(m / 10).replace('.', '{,}')})^2=${sqv}$` };
      }
      const m = rnd(2, 25), n = rnd(2, 25), plus = rnd(0, 1);
      return {
        q: r`Вычислите: $\sqrt{${m * m}}${plus ? '+' : '-'}\sqrt{${n * n}}$`,
        answers: [plus ? m + n : m - n],
        explain: r`$${m}${plus ? '+' : '-'}${n}=${plus ? m + n : m - n}$`
      };
    }
  },
  'sq-eq': {
    title: 'Уравнение x² = a',
    make() {
      const m = rnd(2, 40), form = rnd(0, 2), a = rnd(2, 9);
      const eq = form === 0 ? r`x^2=${m * m}` : form === 1 ? r`x^2-${m * m}=0` : r`${a}x^2=${a * m * m}`;
      return {
        q: r`Решите уравнение $${eq}$ <small>(корни через пробел)</small>`,
        answers: [-m, m],
        explain: r`$x^2=${m * m}\Rightarrow x=\pm${m}$`
      };
    }
  },
  'sqrt-prod': {
    title: 'Корень из произведения',
    make() {
      const m = rnd(2, 15), n = rnd(2, 15);
      const form = rnd(0, 1);
      return {
        q: form ? r`Вычислите: $\sqrt{${m * m}\cdot${n * n}}$` : r`Вычислите: $\sqrt{${m * m}}\cdot\sqrt{${n * n}}$`,
        answers: [m * n],
        explain: r`$\sqrt{${m * m}}\cdot\sqrt{${n * n}}=${m}\cdot${n}=${m * n}$`
      };
    }
  },
  'sqrt-mix': {
    title: 'Произведение корней',
    make() {
      const m = pick([2, 3, 5, 6, 7, 10, 11, 13, 14, 15]), k = rnd(2, 12);
      return {
        q: r`Вычислите: $\sqrt{${m}}\cdot\sqrt{${k * k * m}}$`,
        answers: [k * m],
        explain: r`$\sqrt{${m}\cdot${k * k * m}}=\sqrt{${k * m}^2}=${k * m}$`
      };
    }
  },
  'sqrt-abs': {
    title: 'Корень из квадрата: модуль',
    make() {
      let a, b; do { a = rnd(-12, 12); b = rnd(-12, 12); } while (a === b);
      return {
        q: r`Найдите значение выражения $\sqrt{(a-b)^2}$ при $a=${a}$, $b=${b}$.`,
        answers: [Math.abs(a - b)],
        explain: r`$\sqrt{(a-b)^2}=|a-b|=|${a}-(${b})|=${Math.abs(a - b)}$`
      };
    }
  },
  'sqrt-extract': {
    title: 'Вынесение множителя из-под корня',
    make() {
      const a = rnd(2, 15), b = pick([2, 3, 5, 6, 7, 10, 11, 13, 14, 15, 17]);
      return {
        q: r`Вынесите множитель из-под знака корня: $\sqrt{${a * a * b}}=m\sqrt{${b}}$. Чему равно $m$?`,
        answers: [a],
        explain: r`$${a * a * b}=${a * a}\cdot${b}$, поэтому $\sqrt{${a * a * b}}=${a}\sqrt{${b}}$`
      };
    }
  },

  // ---------- Глава III ----------
  'quad-incomplete': {
    title: 'Неполные квадратные уравнения',
    make() {
      if (rnd(0, 1)) {
        const a = rnd(2, 9), rr = nz(-20, 20), b = -a * rr;
        const roots = uniq([0, rr]);
        return {
          q: r`Решите уравнение $${poly(a, b, 0)}=0$ <small>(корни через пробел)</small>`,
          answers: roots,
          explain: r`$x(${linv(a, b)})=0\Rightarrow x=0$ или $x=${rr}$`
        };
      }
      const a = rnd(2, 9), rr = rnd(2, 20), c = -a * rr * rr;
      return {
        q: r`Решите уравнение $${poly(a, 0, c)}=0$ <small>(корни через пробел)</small>`,
        answers: [-rr, rr],
        explain: r`$x^2=${rr * rr}\Rightarrow x=\pm${rr}$`
      };
    }
  },
  'quad-disc': {
    title: 'Найди дискриминант',
    make() {
      const a = pick([1, 1, 2, 3, 4, 5, -1, -2, -3]), b = rnd(-15, 15), c = rnd(-15, 15);
      const D = b * b - 4 * a * c;
      return {
        q: r`Найдите дискриминант: $${poly(a, b, c)}=0$`,
        answers: [D],
        explain: r`$D=b^2-4ac=(${b})^2-4\cdot(${a})\cdot(${c})=${D}$`
      };
    }
  },
  'quad-solve': {
    title: 'Реши квадратное уравнение',
    make() {
      const a = rnd(2, 4), r1 = rnd(-9, 9), r2 = rnd(-9, 9), b = -a * (r1 + r2), c = a * r1 * r2;
      must(a * r1 * r1 + b * r1 + c === 0 && a * r2 * r2 + b * r2 + c === 0);
      const D = b * b - 4 * a * c;
      return {
        q: r`Решите уравнение $${poly(a, b, c)}=0$ <small>(корни через пробел; если корень один — один)</small>`,
        answers: uniq([r1, r2]),
        explain: r`$D=${D}$, $x_{1,2}=\dfrac{${-b}\pm\sqrt{${D}}}{${2 * a}}$ ⇒ корни: $${uniq([r1, r2]).join(';\\ ')}$`
      };
    }
  },
  'quad-roots': {
    title: 'Найди корни (теорема Виета)',
    make() {
      const r1 = rnd(-15, 15), r2 = rnd(-15, 15), b = -(r1 + r2), c = r1 * r2;
      const roots = uniq([r1, r2]);
      return {
        q: r`Найдите корни: $${poly(1, b, c)}=0$ <small>(через пробел; если корень один — один)</small>`,
        answers: roots,
        explain: r`Сумма корней $=${-b}$, произведение $=${c}$ ⇒ корни: $${roots.join(';\\ ')}$`
      };
    }
  },
  'vieta-squares': {
    title: 'Сумма квадратов корней (Виета)',
    make() {
      const r1 = rnd(-12, 12), r2 = rnd(-12, 12), p = -(r1 + r2), q = r1 * r2;
      const ans = r1 * r1 + r2 * r2;
      must(ans === p * p - 2 * q);
      return {
        q: r`Не решая уравнения $${poly(1, p, q)}=0$, найдите сумму квадратов его корней.`,
        answers: [ans],
        explain: r`$x_1^2+x_2^2=(x_1+x_2)^2-2x_1x_2=(${-p})^2-2\cdot(${q})=${ans}$`
      };
    }
  },
  'quad-one-root': {
    title: 'При каком c один корень',
    make() {
      const a = rnd(1, 6), m = rnd(1, 12), sg = pick([1, -1]), b = 2 * a * m * sg;
      must(b * b - 4 * a * (a * m * m) === 0);
      return {
        q: r`При каком значении $c$ уравнение $${tm(a, 'x^2', true)}${b > 0 ? '+' : '-'}${Math.abs(b)}x+c=0$ имеет ровно один корень?`,
        answers: [a * m * m],
        explain: r`$D=b^2-4ac=0\Rightarrow c=\dfrac{b^2}{4a}=\dfrac{${b * b}}{${4 * a}}=${a * m * m}$`
      };
    }
  },
  'word-rect': {
    title: 'Задача: стороны прямоугольника',
    make() {
      const x = rnd(2, 20), d = rnd(1, 12), S = x * (x + d);
      return {
        q: r`Одна сторона прямоугольника на ${d} см длиннее другой, а его площадь равна ${S} см². Найдите меньшую сторону (в см).`,
        answers: [x],
        explain: r`Пусть меньшая сторона $x$: $x(x+${d})=${S}$, то есть $x^2+${d}x-${S}=0$. $D=${d * d + 4 * S}$, $x=\dfrac{-${d}+${2 * x + d}}{2}=${x}$`
      };
    }
  },
  'word-consec': {
    title: 'Задача: последовательные числа',
    make() {
      const n = rnd(3, 150), N = n * (n + 1);
      return {
        q: r`Произведение двух последовательных натуральных чисел равно ${N}. Найдите большее из них.`,
        answers: [n + 1],
        explain: r`$x(x+1)=${N}$, $x^2+x-${N}=0$, $D=${1 + 4 * N}=${2 * n + 1}^2$, $x=${n}$. Большее число: $${n + 1}$`
      };
    }
  },
  'circle': {
    title: 'Уравнение окружности',
    make() {
      const a = rnd(-8, 8), b = rnd(-8, 8), rad = rnd(2, 12);
      const eq = sq('x', a) + '+' + sq('y', b) + '=' + rad * rad;
      const kind = rnd(0, 1);
      return {
        q: kind
          ? r`Окружность задана уравнением $${eq}$. Найдите её радиус.`
          : r`Окружность задана уравнением $${eq}$. Найдите сумму координат её центра.`,
        answers: [kind ? rad : a + b],
        explain: r`Центр $(${a};\,${b})$, радиус $r=\sqrt{${rad * rad}}=${rad}$` + (kind ? '' : r`; сумма координат $${a}+(${b})=${a + b}$`)
      };
    }
  },
  'system-solve': {
    title: 'Решение системы уравнений',
    make() {
      let a1, b1, a2, b2;
      do { a1 = nz(-5, 5); b1 = nz(-5, 5); a2 = nz(-5, 5); b2 = nz(-5, 5); } while (a1 * b2 - a2 * b1 === 0);
      const x = rnd(-9, 9), y = rnd(-9, 9), c1 = a1 * x + b1 * y, c2 = a2 * x + b2 * y;
      return {
        q: r`Решите систему уравнений $\begin{cases}${eq2(a1, b1)}=${c1}\\${eq2(a2, b2)}=${c2}\end{cases}$ Введите $x$ и $y$ через пробел.`,
        answers: [x, y],
        ordered: true,
        explain: r`Ответ: $(${x};\,${y})$. Проверка: $${a1}\cdot(${x})+(${b1})\cdot(${y})=${c1}$, $${a2}\cdot(${x})+(${b2})\cdot(${y})=${c2}$`
      };
    }
  },

  // ---------- Глава IV ----------
  'ineq-min-int': {
    title: 'Целые решения неравенства',
    make() {
      const k = pick([2, 3, 4, 5, 6, 7, -2, -3, -4, -5, -6, -7]), b = rnd(-15, 15), c = rnd(-30, 30);
      const t = (c - b) / k;
      const ans = k > 0 ? Math.floor(t) + 1 : Math.ceil(t) - 1;
      must(k * ans + b > c && (k > 0 ? k * (ans - 1) + b <= c : k * (ans + 1) + b <= c));
      return {
        q: r`Найдите ${k > 0 ? 'наименьшее' : 'наибольшее'} целое решение неравенства $${linv(k, b)}>${c}$.`,
        answers: [ans],
        explain: r`$${tm(k, 'x', true)}>${c - b}$, ` + (k > 0 ? r`$x>${t.toFixed(2).replace(/\.?0+$/, '')}$` : r`делим на отрицательное число и меняем знак: $x<${t.toFixed(2).replace(/\.?0+$/, '')}$`) + r`. Ответ: $${ans}$`
      };
    }
  },
  'ineq-count': {
    title: 'Сколько целых решений у системы',
    make() {
      const m = rnd(-12, 8), n = m + rnd(2, 14);
      const L = pick([['>', 1], [r`\ge`, 0]]), R = pick([['<', 1], [r`\le`, 0]]);
      let count = 0;
      for (let v = m - 1; v <= n + 1; v++) if ((L[1] ? v > m : v >= m) && (R[1] ? v < n : v <= n)) count++;
      return {
        q: r`Сколько целых чисел являются решениями системы $\begin{cases}x${L[0]}${m}\\x${R[0]}${n}\end{cases}$?`,
        answers: [count],
        explain: r`Целые числа от $${L[1] ? m + 1 : m}$ до $${R[1] ? n - 1 : n}$ — всего $${count}$`
      };
    }
  },

  // ---------- Глава V ----------
  'domain-sqrt': {
    title: 'Область определения корня',
    make() {
      const p = pick([1, 2, 3, 4, 5, 6, 7]), x0 = rnd(-25, 25), q = -p * x0;
      return {
        q: r`Найдите наименьшее значение $x$ из области определения функции $y=\sqrt{${linv(p, q)}}$.`,
        answers: [x0],
        explain: r`$${linv(p, q)}\ge0\Rightarrow x\ge${x0}$`
      };
    }
  },
  'func-value-quad': {
    title: 'Значение функции в точке',
    make() {
      const a = pick([1, 2, 3, -1, -2]), b = rnd(-9, 9), c = rnd(-9, 9), x0 = rnd(-5, 5), v = a * x0 * x0 + b * x0 + c;
      return {
        q: r`Найдите $f(${x0})$, если $f(x)=${poly(a, b, c)}$.`,
        answers: [v],
        explain: r`$f(${x0})=${a}\cdot(${x0})^2+(${b})\cdot(${x0})+(${c})=${v}$`
      };
    }
  },
  'lin-value': {
    title: 'Значение линейной функции',
    make() {
      const k = nz(-9, 9), b = rnd(-20, 20), x = rnd(-9, 9), y = k * x + b;
      return {
        q: r`Найдите $y$ при $x=${x}$, если $y=${linv(k, b)}$`,
        answers: [y],
        explain: r`$y=${k}\cdot(${x})${b < 0 ? '' : '+'}${b}=${y}$`
      };
    }
  },
  'lin-zero': {
    title: 'Нуль линейной функции',
    make() {
      const rr = nz(-20, 20), k = nz(-9, 9), b = -k * rr;
      return {
        q: r`Найдите нуль функции $y=${linv(k, b)}$.`,
        answers: [rr],
        explain: r`$${linv(k, b)}=0\Rightarrow x=${rr}$`
      };
    }
  },
  'lin-k': {
    title: 'Угловой коэффициент по точкам',
    make() {
      const k = nz(-9, 9), b = rnd(-9, 9), x1 = nz(-6, 6), y1 = k * x1 + b;
      return {
        q: r`Прямая $y=kx+b$ проходит через точки $(0;\,${b})$ и $(${x1};\,${y1})$. Найдите $k$.`,
        answers: [k],
        explain: r`$b=${b}$, значит $${y1}=k\cdot(${x1})+(${b})\Rightarrow k=${k}$`
      };
    }
  }
};
