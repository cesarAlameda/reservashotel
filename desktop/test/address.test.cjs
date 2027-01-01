const test = require('node:test');
const assert = require('node:assert/strict');
const { toOrigin, isExposed } = require('../src/address.cjs');

test('a local address needs neither scheme nor port', () => {
  assert.equal(toOrigin('192.168.1.20'), 'http://192.168.1.20:9525');
  assert.equal(toOrigin(' localhost '), 'http://localhost:9525');
  assert.equal(toOrigin('recepcion-pc'), 'http://recepcion-pc:9525');
  assert.equal(toOrigin('172.20.0.4:8080/app'), 'http://172.20.0.4:8080');
  assert.equal(toOrigin('servidor:80'), 'http://servidor');
});

test('an address on the internet uses https', () => {
  assert.equal(toOrigin('reservas.mihotel.es'), 'https://reservas.mihotel.es');
  assert.equal(toOrigin('reservas.mihotel.es:8443/app'), 'https://reservas.mihotel.es:8443');
  assert.equal(toOrigin('172.40.0.4'), 'https://172.40.0.4');
});

test('a written scheme is respected and the rest is discarded', () => {
  assert.equal(toOrigin('https://x.es/app/planning?a=1'), 'https://x.es');
  assert.ok(isExposed(toOrigin('http://x.es')));
  assert.ok(!isExposed(toOrigin('http://10.0.0.2')));
  assert.ok(!isExposed(toOrigin('https://x.es')));
});

test('anything else is refused', () => {
  for (const bad of ['', '   ', 'file:///etc/passwd', 'javascript://x', 'http://', 'https://user:pass@x.es', 'a b']) assert.equal(toOrigin(bad), null, bad);
});
