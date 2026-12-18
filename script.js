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
  function permutation(n, r) {
  if (!Number.isInteger(n) ||
      !Number.isInteger(r) ||
      n < 0 || r < 0 || r > n) {
    throw Error('Math error');
  }

  let result = 1;

  for (let i = 0; i < r; i++) {
    result *= n - i;
  }

  if (!Number.isFinite(result)) throw Error('Math error');

  return result;
}

function combination(n, r) {
  if (!Number.isInteger(n) ||
      !Number.isInteger(r) ||
      n < 0 || r < 0 || r > n) {
    throw Error('Math error');
  }
  r = Math.min(r, n - r);

  let result = 1;
  for (let i = 1; i <= r; i++) {
    result = result * (n - i + 1) / i;
  }
  if (!Number.isFinite(result)) throw Error('Math error');
  return Math.round(result);
}

  // Safe mathematical expression parser
  function evaluate(source) {
    if (!source.trim()) return 0;

    // Keep display-friendly operators, but parse their keyboard equivalents
    // using one canonical representation.
    const input = source
      .replace(/π/g, 'pi')
      .replace(/×/g, '*')
      .replace(/÷/g, '/');

    const tokens = input.match(
      /(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?|[a-zA-Z]+|[(),+\-*/^!,%√∛]/g
    ) || [];
    const cleaned = input.replace(/\s/g, '');
    if (tokens.join('') !== cleaned)
      throw Error('Invalid input');

    let pos = 0;

    const functions = {
      sqrt: Math.sqrt,
      cbrt: Math.cbrt,
      log: x => {
        if (x <= 0)
          throw Error('Math error');
        return Math.log10(x);
      },
      ln: x => {
        if (x <= 0)
          throw Error('Math error');
        return Math.log(x);
      },
      abs: Math.abs,
      exp: Math.exp,
      sinh: Math.sinh,
      cosh: Math.cosh,
      tanh: Math.tanh,
      pow: Math.pow,
      sin: x => Math.sin(x * (degreeMode ? Math.PI / 180 : 1)),
      cos: x => Math.cos(x * (degreeMode ? Math.PI / 180 : 1)),
      tan: x => {
        const angle =
          degreeMode
            ? x * Math.PI / 180
            : x;
        const c = Math.cos(angle);
        if (Math.abs(c) < 1e-12)
          throw Error('Math error');
        return Math.tan(angle);
      },
      asin: x => {
        if (x < -1 || x > 1)
          throw Error('Math error');
        return Math.asin(x) *
          (degreeMode ? 180 / Math.PI : 1);
      },
      acos: x => {
        if (x < -1 || x > 1)
          throw Error('Math error');
        return Math.acos(x) *
          (degreeMode ? 180 / Math.PI : 1);
      },
      atan: x => {
        return Math.atan(x) * (degreeMode ? 180 / Math.PI : 1);
      }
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
      if (token === 'nPr' || token === 'nCr') return false;
      return token !== undefined &&
        (/^(?:\d|\.)/.test(token) ||
         /^[a-zA-Z]+$/.test(token) ||
         token === '(' ||
         token === '√' || 
         token === '∛');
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
        else if (
          op === '*' ||
          op === '/' ||
          op === 'nPr' ||
          op === 'nCr'
        ) prec = 20;
        else if (op === '^') {
          prec = 30;
          rightAssoc = true;
        } else if (op === 'nPr') {
          left = permutation(left, right);
        }

        else if (op === 'nCr') {
          left = combination(left, right);
        }
        else if (primaryStart(op)) {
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
        else if (op === '/') {
          if (right === 0)
            throw Error('Division by zero');
          left /= right;
        }
        else if (op === '^') {
          if (left === 0 && right === 0)
            throw Error('Math error');
          left = Math.pow(left, right);
        }
        else left *= right;
      }
      return left;
    }

    function parsePrefix() {
      const token = tokens[pos++];

      if (token === undefined) throw Error('Incomplete expression');
      if (token === '+') return parseExpression(25);
      if (token === '-') return -parseExpression(25);
      if (token === '√') {
          const x = parseExpression(25);
          if (x < 0)
            throw Error('Math error');
          return Math.sqrt(x);
        }
      if (token === '∛') {
          return Math.cbrt(parseExpression(25));
        }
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
  lastAnswer = value;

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

    function startsValue(v) {
      return v === 'π' ||
             v === 'ans' ||
             v.startsWith('(') ||
             v.startsWith('√') ||
             v.startsWith('∛') ||
             /^[\d.]/.test(v) ||
             /^[a-z]+\(/.test(v);
    }

  function insert(value) {
    if (resultEl.textContent === 'Error') clear();

    if (justCalculated) {
      if (/^[+\-*×÷^%!]$/.test(value)) {
        justCalculated = false;
      } else {
        expression = '';
        justCalculated = false;
      }
    }

    if (startsValue(value) && !/^[\d.]$/.test(value) && /[\dπe)]$/.test(expression)) {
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

    document.querySelector('[data-insert="√"]').textContent =
      secondMode ? '∛' : '√';
    
    document.querySelector('[data-action="permutation"]').textContent =
      secondMode ? 'nCr' : 'nPr';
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
          opens > closes && /[\dπes)!%]$/.test(last);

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
      if (!expression) return;
      expression = '1/(' + expression + ')';
      calculate();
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
        } else if (expression.startsWith('-(') && expression.endsWith(')')) {
          expression = expression.slice(2, -1);
        } else {
          expression = '-(' + expression + ')';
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
        insert('*10^');
        break;

      case 'permutation':
        insert(secondMode ? 'nCr' : 'nPr');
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
