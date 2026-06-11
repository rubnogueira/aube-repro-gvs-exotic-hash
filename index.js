// Reproduction entrypoint. Run with `node index.js` after installing.
//
// request-promise -> request-promise-core/configure/request2.js does:
//   const request = require('request');
//   ... request.Request.prototype ...
// If the git `request` dependency was not materialized/linked into the global
// virtual store correctly, `require('request')` resolves to an empty/undefined
// module and the property access throws:
//   TypeError: Cannot read properties of undefined (reading 'prototype')
//
// A correct install prints the OK line and exits 0.
const rp = require('request-promise');

if (typeof rp !== 'function') {
  throw new Error('request-promise did not load as a callable function');
}

// Touch the constructor that request-promise-core reaches through to prove the
// git `request` dependency actually resolved (not just that rp is a function).
const request = require('request');
if (!request || typeof request.Request !== 'function') {
  throw new Error('request.Request is not available - git dependency did not resolve');
}

console.log('OK: request-promise loaded and the git `request` dependency resolved correctly');
