(() => {
  const expressionEl = document.getElementById('expression');
  const resultEl = document.getElementById('result');
  const historyEl = document.getElementById('history');
  const historyListEl = document.getElementById('historyList');
  const closeHistoryBtn = document.getElementById('closeHistoryBtn');

  let expression = '';
  let historyItems = [];
  let memory = 0;
  let degreeMode = true;
  let secondMode = false;
  let justCalculated = false;
  let lastAnswer = 0;

  const format = n => {
    if (!Number.isFinite(n)) throw Error('Math error');
    if (Math.abs(n) < 1e-12) n = 0;
    return Number(n.toPrecision(12)).toString();
  };

  function show() {
    expressionEl.textContent = expression;
    if (!expression) resultEl.textContent = '0';
  }

  function factorial(n) {
    if (!Number.isInteger(n) || n < 0 || n > 170)
      throw Error('Invalid factorial');

    let r = 1;
    for (let i = 2; i <= n; i++) r *= i;
    return r;
  }

  // Safe mathematical expression parser
  function evaluate(source) {
    if (!source.trim()) return 0;

    const input = source.replace(/π/g, 'pi');

    // ✅ FIX: tokenizer-এ √ এবং ∛ যোগ করা হলো
    const tokens = input.match(
      /(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?|[a-zA-Z]+|[()+\-*/^!,%√∛]/g
    ) || [];

    const cleaned = input.replace(/\s/g, '');
    if (tokens.join('') !== cleaned)
      throw Error('Invalid input');

    let pos = 0;

    const functions = {
      sqrt: Math.sqrt,
      cbrt: Math.cbrt,
      log: Math.log10,
      ln: Math.log,
      abs: Math.abs,
      exp: Math.exp,
      sinh: Math.sinh,
      cosh: Math.cosh,
      tanh: Math.tanh,
      pow: Math.pow,
      sin: x => Math.sin(x * (degreeMode ? Math.PI / 180 : 1)),
      cos: x => Math.cos(x * (degreeMode ? Math.PI / 180 : 1)),
      tan: x => Math.tan(x * (degreeMode ? Math.PI / 180 : 1)),
      asin: x => Math.asin(x) * (degreeMode ? 180 / Math.PI : 1),
      acos: x => Math.acos(x) * (degreeMode ? 180 / Math.PI : 1),
      atan: x => Math.atan(x) * (degreeMode ? 180 / Math.PI : 1)
    };

    const constants = {
      pi: Math.PI,
      e: Math.E,
      ans: lastAnswer 
    };

    function peek() {
      return tokens[pos];
    }

    function primaryStart(token) {
      return token !== undefined &&
        (/^(?:\d|\.)/.test(token) ||
         /^[a-zA-Z]+$/.test(token) ||
         token === '(' ||
         token === '√' ||   // ✅ FIX
         token === '∛');    // ✅ FIX
    }

    function parseExpression(minPrec = 0) {
      let left = parsePrefix();

      while (pos < tokens.length) {
        const op = peek();

        if ((op === '!' || op === '%') && 50 >= minPrec) {
          pos++;
          left = op === '!' ? factorial(left) : left / 100;
          continue;
        }

        let prec;
        let rightAssoc = false;
        let implicit = false;

        if (op === '+' || op === '-') prec = 10;
        else if (op === '*' || op === '/') prec = 20;
        else if (op === '^') {
          prec = 30;
          rightAssoc = true;
        } else if (primaryStart(op)) {
          prec = 20;
          implicit = true;
        } else {
          break;
        }

        if (prec < minPrec) break;

        if (!implicit) pos++;

        const right = parseExpression(
          rightAssoc ? prec : prec + 1
        );

        if (op === '+') left += right;
        else if (op === '-') left -= right;
        else if (op === '*') left *= right;
        else if (op === '/') left /= right;
        else if (op === '^') left = Math.pow(left, right);
        else left *= right;
      }

      return left;
    }

    function parsePrefix() {
      const token = tokens[pos++];

      if (token === undefined) throw Error('Incomplete expression');

      if (token === '+') return parseExpression(25);
      if (token === '-') return -parseExpression(25);

      // ✅ FIX: √ এবং ∛ কে prefix operator হিসেবে handle করা
      if (token === '√') return Math.sqrt(parseExpression(25));
      if (token === '∛') return Math.cbrt(parseExpression(25));

      if (token === '(') {
        const value = parseExpression();
        if (tokens[pos++] !== ')') throw Error('Missing bracket');
        return value;
      }

      if (/^(?:\d|\.)/.test(token)) {
        const n = Number(token);
        if (!Number.isFinite(n)) throw Error('Invalid number');
        return n;
      }

      if (/^[a-zA-Z]+$/.test(token)) {
        if (Object.hasOwn(functions, token)) {
          if (tokens[pos++] !== '(') throw Error('Function needs bracket');

          const args = [];
          args.push(parseExpression());

          while (peek() === ',') {
            pos++;
            args.push(parseExpression());
          }

          if (tokens[pos++] !== ')') throw Error('Missing bracket');

          const result = functions[token](...args);
          return result;
        }

        if (Object.hasOwn(constants, token)) return constants[token];

        throw Error('Unknown function');
      }

      throw Error('Invalid expression');
    }

    const result = parseExpression();

    if (pos !== tokens.length) throw Error('Invalid expression');
    if (!Number.isFinite(result)) throw Error('Math error');

    return result;
  }

  function calculate() {
    if (!expression) return;

    try {
  const original = expression;
  const value = evaluate(expression);
  const answer = format(value);
  lastAnswer = value;                       // ✅ NEW — উত্তর সংরক্ষণ

  historyItems.unshift(original + ' = ' + answer);
      historyItems = historyItems.slice(0, 30);

      expression = answer;
      resultEl.textContent = answer;
      expressionEl.textContent = original;

      justCalculated = true;
      renderHistory();

    } catch (error) {
      resultEl.textContent = 'Error';
      justCalculated = false;
    }
  }

  function renderHistory() {
    historyListEl.replaceChildren();

    if (!historyItems.length) {
      const div = document.createElement('div');
      div.className = 'history-item';
      div.textContent = 'No calculations yet';
      historyListEl.appendChild(div);
      return;
    }

    historyItems.forEach(item => {
      const div = document.createElement('div');
      div.className = 'history-item';
      div.textContent = item;
      historyListEl.appendChild(div);
    });
  }

  function clear() {
    expression = '';
    justCalculated = false;
    expressionEl.textContent = '';
    resultEl.textContent = '0';
  }

  function del() {
    if (justCalculated) {
      clear();
      return;
    }

    expression = expression.slice(0, -1);
    show();
  }

  // ✅ FIX: Implicit multiplication লজিক সম্পূর্ণ নতুন করে লেখা হলো
    function startsValue(v) {
      return v === 'π' || v === 'e' || v === 'ans'
        v.startsWith('(') ||
        v.startsWith('√') ||
        v.startsWith('∛') ||
        /^[\d.]/.test(v) ||
        /^[a-z]+\(/.test(v);
    }
  function insert(value) {
    if (resultEl.textContent === 'Error') clear();

    if (justCalculated) {
      if (/^[+\-*/^%!]$/.test(value)) {
        justCalculated = false;
      } else {
        expression = '';
        justCalculated = false;
      }
    }

    // ✅ FIX: শুধু value-এর জন্য implicit * যোগ হবে, operator-এর আগে নয়
    if (startsValue(value) && /[\dπe)]$/.test(expression)) {
      expression += '*';
    }

    expression += value;
    show();
  }

  function wrapExpression(power) {
    if (!expression) return;

    try {
      expression = '(' + expression + ')^(' + power + ')';
      const answer = format(evaluate(expression));
      resultEl.textContent = answer;
      expressionEl.textContent = expression;
      expression = answer;
      justCalculated = true;
    } catch {
      resultEl.textContent = 'Error';
    }
  }

  function toggleSecond() {
    secondMode = !secondMode;

    const btn = document.querySelector('[data-action="second"]');
    btn.classList.toggle('active', secondMode);

    document.querySelector('[data-insert="sin("]').textContent =
      secondMode ? 'sin⁻¹' : 'sin';

    document.querySelector('[data-insert="cos("]').textContent =
      secondMode ? 'cos⁻¹' : 'cos';

    document.querySelector('[data-insert="tan("]').textContent =
      secondMode ? 'tan⁻¹' : 'tan';

    document.querySelector('[data-action="square"]').textContent =
      secondMode ? 'x³' : 'x²';

    document.querySelector('[data-action="cube"]').textContent =
      secondMode ? 'x⁴' : 'x³';

    // ✅ FIX: sqrt( → √
    document.querySelector('[data-insert="√"]').textContent =
      secondMode ? '∛' : '√';
  }

  function doAction(action) {
    switch (action) {

      case 'second':
        toggleSecond();
        break;

      case 'clear':
        clear();
        break;

      case 'brackets': {
        const opens = (expression.match(/\(/g) || []).length;
        const closes = (expression.match(/\)/g) || []).length;
        const last = expression.slice(-1);

        const canClose =
          opens > closes && /[\dπe)!%]$/.test(last);

        insert(canClose ? ')' : '(');
        break;
      }

      case 'equals':
        calculate();
        break;

      case 'angle':
        degreeMode = !degreeMode;

        document.querySelector('[data-action="angle"]').textContent =
          degreeMode ? 'Deg' : 'Rad';
        break;

      case 'random':
        insert(String(Math.random()));
        break;

      case 'reciprocal':
        wrapExpression('-1');
        break;

      case 'square':
        wrapExpression(secondMode ? '3' : '2');
        break;

      case 'cube':
        wrapExpression(secondMode ? '4' : '3');
        break;

      case 'nthroot':
        if (expression) {
          expression = '(' + expression + ')^(1/';
          justCalculated = false;
          show();
        }
        break;

      case 'sign':
        if (!expression) {
          expression = '-';
        } else {
          expression = expression.startsWith('-(') &&
            expression.endsWith(')')
            ? expression.slice(2, -1)
            : '-(' + expression + ')';
        }
        justCalculated = false;
        show();
        break;

      case 'mc':
        memory = 0;
        break;

      case 'mplus':
        try {
          memory += evaluate(expression || '0');
        } catch {
          resultEl.textContent = 'Error';
        }
        break;

      case 'mminus':
        try {
          memory -= evaluate(expression || '0');
        } catch {
          resultEl.textContent = 'Error';
        }
        break;

      case 'mr':
        insert(String(memory));
        break;

      case 'ee':
        insert('e');
        break;
    }
  }

  // Calculator button events
  document.querySelector('.keys').addEventListener('click', event => {
    const btn = event.target.closest('button');
    if (!btn) return;

    if (btn.dataset.action) {
      doAction(btn.dataset.action);
    } else if (btn.dataset.insert !== undefined) {
      let value = btn.dataset.insert;

      if (secondMode) {
        if (value === 'sin(') value = 'asin(';
        else if (value === 'cos(') value = 'acos(';
        else if (value === 'tan(') value = 'atan(';
        // ✅ FIX: sqrt( → √
        else if (value === '√') value = '∛';
      }

      insert(value);
    }
  });

  document.getElementById('historyBtn').addEventListener('click', () => {
    const willShow = !historyEl.classList.contains('show');
    renderHistory();
    historyEl.classList.toggle('show', willShow);
  });

  closeHistoryBtn.addEventListener('click', () => {
    historyEl.classList.remove('show');
  });

  document.getElementById('calcBtn').addEventListener('click', () => {
    historyEl.classList.remove('show');
    clear();
  });

  document.getElementById('backspaceBtn')
    .addEventListener('click', del);

  document.addEventListener('keydown', event => {
    if (/^[0-9.]$/.test(event.key)) {
      insert(event.key);
    } else if (
      ['+', '-', '*', '/', '(', ')', '%', '!', '^'].includes(event.key)
    ) {
      insert(event.key);
    } else if (event.key === 'Enter' || event.key === '=') {
      event.preventDefault();
      calculate();
    } else if (event.key === 'Backspace') {
      event.preventDefault();
      del();
    } else if (event.key === 'Escape') {
      clear();
    }
  });

  show();

})();
