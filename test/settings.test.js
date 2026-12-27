const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

test('pengaturan menyimpan tema terang dan gelap', () => {
  const root = {
    attributes: {},
    setAttribute(name, value) { this.attributes[name] = value; },
    removeAttribute(name) { delete this.attributes[name]; }
  };
  const select = {
    value: 'system',
    addEventListener(event, listener) {
      if (event === 'change') this.listener = listener;
    }
  };
  const dialog = {
    addEventListener() {},
    setAttribute() {},
    removeAttribute() {},
    close() {}
  };
  const storage = new Map();
  const context = {
    CustomEvent: class CustomEvent {
      constructor(type, init) {
        this.type = type;
        this.detail = init?.detail;
      }
    },
    window: {
      matchMedia: () => ({ matches: false, addEventListener() {}, addListener() {} }),
      dispatchEvent() {}
    },
    document: {
      documentElement: root,
      getElementById: id => id === 'tema' ? select : id === 'pengaturan' ? dialog : null,
      querySelector: () => ({ setAttribute() {} })
    },
    localStorage: {
      getItem: key => storage.get(key) || null,
      setItem: (key, value) => storage.set(key, value)
    }
  };

  vm.runInNewContext(fs.readFileSync('src/settings.js', 'utf8'), context);
  select.value = 'dark';
  select.listener();
  assert.equal(root.attributes['data-theme'], 'dark');
  assert.equal(storage.get('theme'), 'dark');

  select.value = 'light';
  select.listener();
  assert.equal(root.attributes['data-theme'], 'light');
  assert.equal(storage.get('theme'), 'light');
});
