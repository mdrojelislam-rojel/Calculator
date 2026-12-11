'use strict';

const expressionInput = document.querySelector('#expression');
const resultOutput = document.querySelector('#result');
const angleButton = document.querySelector('#angle-mode');
let angleMode = 'DEG';
let answer = 0;

function tokenize(source) {
  const tokens = [];
  const pattern = /\s*(?:(\d+(?:\.\d*)?|\.\d+)(?:([eE][+-]?\d+))?|([A-Za-z]+|π)|(.))/gy;
  let position = 0;

  while (position < source.length) {
    pattern.lastIndex = position;
    const match = pattern.exec(source);
    if (!match) throw new Error('Invalid expression');
    position = pattern.lastIndex;
    if (match[1] !== undefined) tokens.push({ type: 'number', value: Number(match[1] + (match[2] || '')) });
    else if (match[3] !== undefined) tokens.push({ type: 'name', value: match[3] });
    else if ('+-*/%^!()'.includes(match[4])) tokens.push({ type: match[4], value: match[4] });
    else throw new Error(`Unknown symbol: ${match[4]}`);
  }
  return tokens;
}

function evaluate(source) {
  const tokens = tokenize(source);
  let cursor = 0;
  const peek = () => tokens[cursor];
  const take = (type) => {
    if (peek()?.type !== type) return false;
    cursor += 1;
    return true;
  };
  const expect = (type) => {
    if (!take(type)) throw new Error(`Expected ${type}`);
  };
  const angleIn = (value) => angleMode === 'DEG' ? value * Math.PI / 180 : value;
  const angleOut = (value) => angleMode === 'DEG' ? value * 180 / Math.PI : value;

  function primary() {
    if (take('(')) {
      const value = addSub();
      expect(')');
      return value;
    }
    if (peek()?.type === 'number') return tokens[cursor++].value;
    if (peek()?.type !== 'name') throw new Error('Expected a number or function');
    const name = tokens[cursor++].value;
    if (name === 'π' || name.toLowerCase() === 'pi') return Math.PI;
    if (name.toLowerCase() === 'e') return Math.E;
    if (name.toLowerCase() === 'ans') return answer;

    const functions = {
      sin: (x) => Math.sin(angleIn(x)), cos: (x) => Math.cos(angleIn(x)), tan: (x) => Math.tan(angleIn(x)),
      asin: (x) => angleOut(Math.asin(x)), acos: (x) => angleOut(Math.acos(x)), atan: (x) => angleOut(Math.atan(x)),
      sqrt: Math.sqrt, cbrt: Math.cbrt, abs: Math.abs, ln: Math.log, log: Math.log10, exp: Math.exp
    };
    const fn = functions[name.toLowerCase()];
    if (!fn) throw new Error(`Unknown function: ${name}`);
    expect('(');
    const argument = addSub();
    expect(')');
    return fn(argument);
  }

  function factorial(value) {
    if (!Number.isInteger(value) || value < 0 || value > 170) throw new Error('Factorial needs an integer from 0 to 170');
    let product = 1;
    for (let factor = 2; factor <= value; factor += 1) product *= factor;
    return product;
  }

  function power() {
    let value = primary();
    while (take('!')) value = factorial(value);
    if (take('^')) value **= unary();
    return value;
  }
  function unary() {
    if (take('+')) return unary();
    if (take('-')) return -unary();
    return power();
  }
  function multiplyDivide() {
    let value = unary();
    while (peek() && ['*', '/', '%'].includes(peek().type)) {
      const operator = tokens[cursor++].type;
      const right = unary();
      if ((operator === '/' || operator === '%') && right === 0) throw new Error('Cannot divide by zero');
      value = operator === '*' ? value * right : operator === '/' ? value / right : value % right;
    }
    return value;
  }
  function addSub() {
    let value = multiplyDivide();
    while (peek() && ['+', '-'].includes(peek().type)) {
      const operator = tokens[cursor++].type;
      const right = multiplyDivide();
      value = operator === '+' ? value + right : value - right;
    }
    return value;
  }

  if (tokens.length === 0) throw new Error('Enter an expression');
  const value = addSub();
  if (cursor !== tokens.length) throw new Error('Check the expression');
  if (!Number.isFinite(value)) throw new Error('Result is outside the supported range');
  return value;
}

function format(value) {
  return Number(value.toPrecision(12)).toString();
}

function preview() {
  const source = expressionInput.value.trim();
  if (!source) {
    resultOutput.textContent = 'Ready';
    resultOutput.classList.remove('error');
    return;
  }
  try {
    resultOutput.textContent = `= ${format(evaluate(source))}`;
    resultOutput.classList.remove('error');
  } catch (error) {
    resultOutput.textContent = error.message;
    resultOutput.classList.add('error');
  }
}

function insert(value) {
  const start = expressionInput.selectionStart ?? expressionInput.value.length;
  const end = expressionInput.selectionEnd ?? start;
  expressionInput.setRangeText(value, start, end, 'end');
  expressionInput.focus();
  preview();
}

function calculate() {
  try {
    answer = evaluate(expressionInput.value);
    expressionInput.value = format(answer);
    resultOutput.textContent = 'Answer';
    resultOutput.classList.remove('error');
  } catch (error) {
    resultOutput.textContent = error.message;
    resultOutput.classList.add('error');
  }
}

document.querySelector('.keypad').addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.dataset.action === 'clear') {
    expressionInput.value = '';
    preview();
  } else if (button.dataset.action === 'delete') {
    const start = expressionInput.selectionStart ?? expressionInput.value.length;
    const end = expressionInput.selectionEnd ?? start;
    if (start === end && start > 0) expressionInput.setRangeText('', start - 1, end, 'end');
    else expressionInput.setRangeText('', start, end, 'end');
    preview();
    expressionInput.focus();
  } else if (button.dataset.action === 'calculate') {
    calculate();
  } else if (button.dataset.value) {
    insert(button.dataset.value);
  }
});

angleButton.addEventListener('click', () => {
  angleMode = angleMode === 'DEG' ? 'RAD' : 'DEG';
  angleButton.textContent = angleMode;
  angleButton.setAttribute('aria-label', `Switch angle mode; current mode ${angleMode}`);
  preview();
});

expressionInput.addEventListener('input', preview);
expressionInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' || event.key === '=') {
    event.preventDefault();
    calculate();
  } else if (event.key === 'Escape') {
    expressionInput.value = '';
    preview();
  }
});
