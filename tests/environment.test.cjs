'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {classify}=require('../packages/win32-host/environment.cjs');
test('classification uses process names and does not invent webpage context',()=>{assert.equal(classify('Code'),'code');assert.equal(classify('chrome'),'browser');assert.equal(classify('vlc'),'media');assert.equal(classify('SumatraPDF'),'reading');assert.equal(classify(''),'other');});
