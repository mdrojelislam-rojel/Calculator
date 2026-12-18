    (() => {
      'use strict';

      const expressionEl = document.getElementById('expression');
      const resultEl = document.getElementById('result');
      const historyEl = document.getElementById('history');
      const historyListEl = document.getElementById('historyList');
      const closeHistoryBtn = document.getElementById('closeHistoryBtn');
      const keysEl = document.querySelector('.keys');

      let expression = '';
      let historyItems = [];
      let memory = 0;
      let degreeMode = true;
      let secondMode = false;
      let justCalculated = false;
      let lastAnswer = 0;

      const format = value => {
        if (!Number.isFinite(value)) throw new Error('Math error');
        if (Math.abs(value) < 1e-12) value = 0;
        return Number(value.toPrecision(12)).toString();
      };

      function show() {
        expressionEl.textContent = expression;
        if (!expression) resultEl.textContent = '0';
      }

      function factorial(value) {
        if (!Number.isInteger(value) || value < 0 || value > 170) {
          throw new Error('Invalid factorial');
        }
        let answer = 1;
        for (let i = 2; i <= value; i += 1) answer *= i;
        return answer;
      }

      function permutation(n, r) {
        if (!Number.isInteger(n) || !Number.isInteger(r) || n < 0 || r < 0 || r > n) {
          throw new Error('Invalid permutation');
        }
        let answer = 1;
        for (let i = 0; i < r; i += 1) answer *= n - i;
        if (!Number.isFinite(answer)) throw new Error('Math error');
        return answer;
      }

      function combination(n, r) {
        if (!Number.isInteger(n) || !Number.isInteger(r) || n < 0 || r < 0 || r > n) {
          throw new Error('Invalid combination');
        }
        r = Math.min(r, n - r);
        let answer = 1;
        for (let i = 1; i <= r; i += 1) answer = answer * (n - i + 1) / i;
        if (!Number.isFinite(answer)) throw new Error('Math error');
        return Math.round(answer);
      }

      function tokenize(source) {
        const input = source
          .replace(/π/g, 'pi')
          .replace(/×/g, '*')
          .replace(/÷/g, '/');
        const tokens = [];
        const tokenPattern = /(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?|[a-zA-Z]+|[(),\-+*/^!,%√∛]/y;
        let index = 0;

        while (index < input.length) {
          if (/\s/.test(input[index])) {
            index += 1;
            continue;
          }
          tokenPattern.lastIndex = index;
          const match = tokenPattern.exec(input);
          if (!match) throw new Error('Invalid input');
          tokens.push(match[0]);
          index = tokenPattern.lastIndex;
        }
        return tokens;
      }

      function evaluate(source) {
        if (!source.trim()) return 0;

        const tokens = tokenize(source);
        let position = 0;

        const functions = {
          sqrt: value => {
            if (value < 0) throw new Error('Math error');
            return Math.sqrt(value);
          },
          cbrt: Math.cbrt,
          log: value => {
            if (value <= 0) throw new Error('Math error');
            return Math.log10(value);
          },
          ln: value => {
            if (value <= 0) throw new Error('Math error');
            return Math.log(value);
          },
          abs: Math.abs,
          exp: Math.exp,
          sinh: Math.sinh,
          cosh: Math.cosh,
          tanh: Math.tanh,
          pow: Math.pow,
          sin: value => Math.sin(value * (degreeMode ? Math.PI / 180 : 1)),
          cos: value => Math.cos(value * (degreeMode ? Math.PI / 180 : 1)),
          tan: value => {
            const angle = value * (degreeMode ? Math.PI / 180 : 1);
            if (Math.abs(Math.cos(angle)) < 1e-12) throw new Error('Math error');
            return Math.tan(angle);
          },
          asin: value => {
            if (value < -1 || value > 1) throw new Error('Math error');
            return Math.asin(value) * (degreeMode ? 180 / Math.PI : 1);
          },
          acos: value => {
            if (value < -1 || value > 1) throw new Error('Math error');
            return Math.acos(value) * (degreeMode ? 180 / Math.PI : 1);
          },
          atan: value => Math.atan(value) * (degreeMode ? 180 / Math.PI : 1)
        };

        const constants = { pi: Math.PI, e: Math.E, ans: lastAnswer };
        const peek = () => tokens[position];
        const isNumber = token => typeof token === 'string' && /^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(token);
        const startsPrimary = token => token !== undefined && (
          isNumber(token) || /^[a-zA-Z]+$/.test(token) || token === '(' || token === '√' || token === '∛'
        );

        function parseExpression(minPrecedence = 0) {
          let left = parsePrefix();

          while (position < tokens.length) {
            const operator = peek();

            // Postfix operators: factorial and percent.
            if ((operator === '!' || operator === '%') && 50 >= minPrecedence) {
              position += 1;
              left = operator === '!' ? factorial(left) : left / 100;
              continue;
            }

            let precedence;
            let rightAssociative = false;
            let implicitMultiplication = false;

            if (operator === '+' || operator === '-') precedence = 10;
            else if (operator === '*' || operator === '/' || operator === 'nPr' || operator === 'nCr') precedence = 20;
            else if (operator === '^') {
              precedence = 30;
              rightAssociative = true;
            } else if (startsPrimary(operator)) {
              precedence = 20;
              implicitMultiplication = true;
            } else {
              break;
            }

            if (precedence < minPrecedence) break;
            if (!implicitMultiplication) position += 1;

            const right = parseExpression(rightAssociative ? precedence : precedence + 1);

            if (operator === '+') left += right;
            else if (operator === '-') left -= right;
            else if (operator === '*') left *= right;
            else if (operator === '/') {
              if (right === 0) throw new Error('Division by zero');
              left /= right;
            } else if (operator === '^') {
              if (left === 0 && right === 0) throw new Error('Math error');
              left = Math.pow(left, right);
            } else if (operator === 'nPr') left = permutation(left, right);
            else if (operator === 'nCr') left = combination(left, right);
            else left *= right;
          }

          return left;
        }

        function parsePrefix() {
          const token = tokens[position];
          position += 1;

          if (token === undefined) throw new Error('Incomplete expression');
          if (token === '+') return parseExpression(25);
          if (token === '-') return -parseExpression(25);
          if (token === '√') {
            const value = parseExpression(25);
            if (value < 0) throw new Error('Math error');
            return Math.sqrt(value);
          }
          if (token === '∛') return Math.cbrt(parseExpression(25));

          if (token === '(') {
            const value = parseExpression();
            if (tokens[position] !== ')') throw new Error('Missing bracket');
            position += 1;
            return value;
          }

          if (isNumber(token)) {
            const value = Number(token);
            if (!Number.isFinite(value)) throw new Error('Invalid number');
            return value;
          }

          if (/^[a-zA-Z]+$/.test(token)) {
            if (Object.prototype.hasOwnProperty.call(functions, token)) {
              if (tokens[position] !== '(') throw new Error('Function needs bracket');
              position += 1;
              const args = [];

              if (tokens[position] !== ')') {
                while (true) {
                  args.push(parseExpression());
                  if (tokens[position] !== ',') break;
                  position += 1;
                }
              }

              if (tokens[position] !== ')') throw new Error('Missing bracket');
              position += 1;
              if (token === 'pow' && args.length !== 2) throw new Error('pow needs two values');
              if (token !== 'pow' && args.length !== 1) throw new Error('Function needs one value');
              return functions[token](...args);
            }

            if (Object.prototype.hasOwnProperty.call(constants, token)) return constants[token];
            throw new Error('Unknown function or constant');
          }

          throw new Error('Invalid expression');
        }

        const value = parseExpression();
        if (position !== tokens.length) throw new Error('Invalid expression');
        if (!Number.isFinite(value)) throw new Error('Math error');
        return value;
      }

      function renderHistory() {
        historyListEl.replaceChildren();
        if (!historyItems.length) {
          const empty = document.createElement('div');
          empty.className = 'history-item';
          empty.textContent = 'No calculations yet';
          historyListEl.appendChild(empty);
          return;
        }

        historyItems.forEach(item => {
          const row = document.createElement('div');
          row.className = 'history-item';
          row.textContent = item;
          historyListEl.appendChild(row);
        });
      }

      function calculate() {
        if (!expression) return;
        try {
          const original = expression;
          const value = evaluate(expression);
          const answer = format(value);
          lastAnswer = value;
          historyItems.unshift(`${original} = ${answer}`);
          historyItems = historyItems.slice(0, 30);
          expression = answer;
          resultEl.textContent = answer;
          expressionEl.textContent = original;
          justCalculated = true;
          renderHistory();
        } catch (error) {
          resultEl.textContent = 'Error';
          expressionEl.textContent = error instanceof Error ? error.message : 'Invalid expression';
          justCalculated = false;
        }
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
        if (!expression) return;

        // Remove an entire function/constant/operator token rather than leaving a broken name.
        const removableTokens = ['10^(', 'sinh(', 'cosh(', 'tanh(', 'asin(', 'acos(', 'atan(', 'sqrt(', 'cbrt(', 'exp(', 'log(', 'sin(', 'cos(', 'tan(', 'ln(', 'nPr', 'nCr', 'ans', 'π'];
        const token = removableTokens.find(item => expression.endsWith(item));
        expression = token ? expression.slice(0, -token.length) : expression.slice(0, -1);
        show();
      }

      function startsValue(value) {
        return value === 'π' || value === 'ans' || value.startsWith('(') ||
          value.startsWith('√') || value.startsWith('∛') || /^[\d.]/.test(value) || /^[a-z]+\(/i.test(value);
      }

      function insert(value) {
        if (resultEl.textContent === 'Error') clear();

        if (justCalculated) {
          const continuesAnswer = /^[+\-*/×÷^%!]/.test(value) || value === 'nPr' || value === 'nCr' || value === '*10^';
          if (continuesAnswer) justCalculated = false;
          else {
            expression = '';
            justCalculated = false;
          }
        }

        if (value === '.') {
          const currentNumber = expression.match(/(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d*)?$/);
          if (currentNumber && currentNumber[0].includes('.')) return;
          if (!expression || /[+\-*/^(]$/.test(expression)) value = '0.';
        }

        const previousEndsValue = /(?:\d|\)|π|e|s)$/.test(expression);
        const continuesNumber = /^[\d.]$/.test(value) && /[\d.]$/.test(expression);
        if (startsValue(value) && previousEndsValue && !continuesNumber) expression += '*';

        expression += value;
        show();
      }

      function wrapExpression(power) {
        if (!expression) return;
        try {
          const wrapped = `(${expression})^(${power})`;
          const answer = format(evaluate(wrapped));
          expressionEl.textContent = wrapped;
          expression = answer;
          resultEl.textContent = answer;
          lastAnswer = Number(answer);
          justCalculated = true;
        } catch (error) {
          resultEl.textContent = 'Error';
          expressionEl.textContent = error instanceof Error ? error.message : 'Math error';
          justCalculated = false;
        }
      }

      function toggleSecond() {
        secondMode = !secondMode;
        const secondButton = document.querySelector('[data-action="second"]');
        secondButton.classList.toggle('active', secondMode);
        document.querySelector('[data-insert="sin("]').textContent = secondMode ? 'sin⁻¹' : 'sin';
        document.querySelector('[data-insert="cos("]').textContent = secondMode ? 'cos⁻¹' : 'cos';
        document.querySelector('[data-insert="tan("]').textContent = secondMode ? 'tan⁻¹' : 'tan';
        document.querySelector('[data-action="square"]').textContent = secondMode ? 'x³' : 'x²';
        document.querySelector('[data-action="cube"]').textContent = secondMode ? 'x⁴' : 'x³';
        document.querySelector('[data-insert="√"]').textContent = secondMode ? '∛' : '√';
        document.querySelector('[data-action="permutation"]').textContent = secondMode ? 'nCr' : 'nPr';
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
            const lastCanClose = /(?:\d|π|e|s|\)|!|%)$/.test(expression);
            insert(opens > closes && lastCanClose ? ')' : '(');
            break;
          }
          case 'equals':
            calculate();
            break;
          case 'angle':
            degreeMode = !degreeMode;
            document.querySelector('[data-action="angle"]').textContent = degreeMode ? 'Deg' : 'Rad';
            break;
          case 'random':
            insert(String(Math.random()));
            break;
          case 'reciprocal':
            if (expression) {
              expression = `1/(${expression})`;
              justCalculated = false;
              calculate();
            }
            break;
          case 'square':
            wrapExpression(secondMode ? '3' : '2');
            break;
          case 'cube':
            wrapExpression(secondMode ? '4' : '3');
            break;
          case 'nthroot':
            if (expression) {
              expression = `(${expression})^(1/`;
              justCalculated = false;
              show();
            }
            break;
          case 'sign':
            if (!expression) expression = '-';
            else if (expression.startsWith('-(') && expression.endsWith(')')) expression = expression.slice(2, -1);
            else expression = `-(${expression})`;
            justCalculated = false;
            show();
            break;
          case 'mc':
            memory = 0;
            break;
          case 'mplus':
            try { memory += evaluate(expression || '0'); }
            catch (error) { resultEl.textContent = 'Error'; expressionEl.textContent = error.message; }
            break;
          case 'mminus':
            try { memory -= evaluate(expression || '0'); }
            catch (error) { resultEl.textContent = 'Error'; expressionEl.textContent = error.message; }
            break;
          case 'mr':
            insert(String(memory));
            break;
          case 'ee':
            if (expression && /(?:\d|\)|π|e|s)$/.test(expression)) insert('*10^');
            break;
          case 'permutation':
            insert(secondMode ? 'nCr' : 'nPr');
            break;
          default:
            console.warn(`Unknown calculator action: ${action}`);
        }
      }

      keysEl.addEventListener('click', event => {
        const button = event.target.closest('button');
        if (!button || !keysEl.contains(button)) return;

        if (button.dataset.action) {
          doAction(button.dataset.action);
        } else if (button.dataset.insert !== undefined) {
          let value = button.dataset.insert;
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
        historyEl.setAttribute('aria-hidden', String(!willShow));
      });

      function closeHistory() {
        historyEl.classList.remove('show');
        historyEl.setAttribute('aria-hidden', 'true');
      }

      closeHistoryBtn.addEventListener('click', closeHistory);
      document.getElementById('calcBtn').addEventListener('click', () => {
        closeHistory();
        clear();
      });
      document.getElementById('backspaceBtn').addEventListener('click', del);

      document.addEventListener('keydown', event => {
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        if (/^[0-9.]$/.test(event.key)) insert(event.key);
        else if (['+', '-', '*', '/', '(', ')', '%', '!', '^'].includes(event.key)) insert(event.key);
        else if (event.key === 'Enter' || event.key === '=') {
          event.preventDefault();
          calculate();
        } else if (event.key === 'Backspace') {
          event.preventDefault();
          del();
        } else if (event.key === 'Escape') {
          if (historyEl.classList.contains('show')) closeHistory();
          else clear();
        }
      });

      show();
    })();
