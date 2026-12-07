
const $ = (id) => document.getElementById(id);

// The packet is the set of files loaded here. Bytes are kept because locate needs the text and
// verify needs to hash what arrived, not what the manifest says arrived.
const state = { packet: [], manifest: null, manifestName: null, sealed: null, verified: null };

// Manifest contract. Version 1 is what this page writes: the identity and integrity of the files,
// and nothing about what is inside them. `files` and `packet` keep their version 1 meaning and
// their digests do not move, so a version 2 manifest still verifies here, and a version 1 manifest
// already sealed stays checkable without being rewritten.
const MANIFEST_FORMAT = 'snapshot-manifest';
const MANIFEST_VERSION = 1;

const hex = (buffer) => [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('');
const digest = async (bytes) => hex(await crypto.subtle.digest('SHA-256', bytes));
const digestText = async (text) => digest(new TextEncoder().encode(text));

// The canonical form this page uses: keys sorted, arrays in order. The digest only means
// something to a reader who can rebuild these exact bytes.
const canon = (value) => {
  if (Array.isArray(value)) return `[${value.map(canon).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canon(value[key])}`).join(',')}}`;
  }
  return JSON.stringify(value ?? null);
};

const kib = (bytes) => (bytes < 1024 ? `${bytes} B` : `${(bytes / 1024).toFixed(1)} KiB`);
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const short = (sha) => `${sha.slice(0, 12)}…${sha.slice(-6)}`;

/* reference:S1 — begin --------------------------------------------------------------------
   The short reference, carried in this file on purpose. The page has to work as one file,
   offline, with nothing fetched: an import would be a request, and a request is what this page
   promises never to make. So the derivation is written out here rather than imported, and a
   second implementation is checked against this exact block, so the two cannot drift apart
   without a check failing.

       S1-XXXX-XXXX-XXXX-XXXX-XXXX

   Twenty Crockford Base32 characters, five bits each, carrying the first hundred bits of the
   SHA-256 digest stated beside it. The derivation every implementation reproduces is stated
   in the functions below. The short form is for people — read aloud, copied
   by hand, recognised on a page six months later. The digest is the evidence and stays on the
   page: a hundred bits makes an accidental collision extraordinarily unlikely, not impossible,
   and two sets that agree for a hundred bits are not therefore the same set.
   ------------------------------------------------------------------------------------------ */
const REFERENCE_VERSION = 'S1';
const REFERENCE_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const REFERENCE_LENGTH = 20;
const REFERENCE_GROUP = 4;
const REFERENCE_BITS = 100;
const REFERENCE_HEX = REFERENCE_BITS / 4;
const SHA256_HEX = /^[0-9a-f]{64}$/;

function bareDigest(value) {
  const hex = String(value ?? '').trim().replace(/^sha256:/i, '').toLowerCase();
  if (!SHA256_HEX.test(hex)) throw new RangeError('not a SHA-256 digest');
  return hex;
}

function formatReference(hex25) {
  if (!/^[0-9a-f]{25}$/.test(hex25)) throw new RangeError('a reference carries 25 hexadecimal characters');
  const value = BigInt(`0x${hex25}`);
  let body = '';
  for (let shift = REFERENCE_BITS - 5; shift >= 0; shift -= 5) {
    body += REFERENCE_ALPHABET[Number((value >> BigInt(shift)) & 31n)];
  }
  return `${REFERENCE_VERSION}-${body.match(new RegExp(`.{${REFERENCE_GROUP}}`, 'g')).join('-')}`;
}

function referenceFor(digest) {
  return formatReference(bareDigest(digest).slice(0, REFERENCE_HEX));
}

function referenceBits(reference) {
  const parts = String(reference ?? '').trim().toUpperCase().split('-');
  if (parts.length !== 1 + REFERENCE_LENGTH / REFERENCE_GROUP) throw new RangeError('not a reference');
  if (parts[0] !== REFERENCE_VERSION) throw new RangeError(`unknown reference version '${parts[0]}'`);
  const groups = parts.slice(1);
  if (groups.some((group) => group.length !== REFERENCE_GROUP)) throw new RangeError('not a reference');
  let value = 0n;
  for (const character of groups.join('')) {
    const index = REFERENCE_ALPHABET.indexOf(character);
    if (index < 0) throw new RangeError(`'${character}' is not in the ${REFERENCE_VERSION} alphabet`);
    value = (value << 5n) | BigInt(index);
  }
  return value.toString(16).padStart(REFERENCE_HEX, '0');
}

// What the verifier entered, read as one of the two forms it can be. A refusal, not an exception:
// the field is optional and a typo must not stop the examination of the files.
function readHandedValue(raw) {
  const text = String(raw ?? '').trim();
  if (!text) return null;
  try {
    const hex = bareDigest(text);
    return { form: 'digest', hex, bits: 256, text: `sha256:${hex}` };
  } catch { /* not a digest, so try the short form */ }
  try {
    const hex = referenceBits(text);
    return { form: 'reference', hex, bits: REFERENCE_BITS, text: formatReference(hex) };
  } catch { /* not a reference either */ }
  return { form: 'invalid', hex: null, bits: 0, text };
}
/* reference:S1 — end */

function note(target, html) {
  const box = $(target);
  if (box) box.innerHTML = `<p class="empty">${html}</p>`;
}

function callout(kind, headline, body = '') {
  return `<div class="callout ${kind}"><strong>${esc(headline)}</strong>${body}</div>`;
}

/* ------------------------------------------------------------------ packet */

function paintPacket() {
  const box = $('packetOut');
  const count = $('packetCount');
  if (count) count.textContent = state.packet.length ? `${state.packet.length} file${state.packet.length === 1 ? '' : 's'}` : 'no files';
  if (!box) return;
  if (!state.packet.length) {
    box.innerHTML = '<p class="empty">Choose files, or drop them here, to begin.</p>';
    return;
  }
  const rows = state.packet.map((file) => `<tr>
      <td>${esc(file.path)}</td>
      <td class="mono">${kib(file.size)}</td>
      <td class="mono" title="${esc(file.sha)}">${esc(short(file.sha))}</td>
    </tr>`).join('');
  box.innerHTML = `<table>
      <thead><tr><th>file</th><th>size</th><th>sha-256</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>${state.manifest ? `<p class="hint">A manifest is in the packet: <span class="mono">${esc(state.manifestName)}</span>. It is held apart from the files it describes.</p>` : ''}`;
}

async function addFiles(list) {
  const incoming = [...list].filter(Boolean);
  if (!incoming.length) return;
  for (const file of incoming) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const path = (file.webkitRelativePath || file.name || 'file').replace(/^\/+/, '');
    // A manifest arriving with the packet is kept as the manifest, not hashed as one more file:
    // it cannot describe itself, so counting it would make every verify fail.
    if (/\.json$/i.test(path)) {
      try {
        const parsed = JSON.parse(new TextDecoder().decode(bytes));
        if (parsed && parsed.format === MANIFEST_FORMAT && Array.isArray(parsed.files)) {
          state.manifest = parsed;
          state.manifestName = path;
          continue;
        }
      } catch {
        // Not a manifest; it is just a json file in the packet.
      }
    }
    const at = state.packet.findIndex((held) => held.path === path);
    const entry = { path, size: bytes.length, bytes, sha: await digest(bytes) };
    if (at === -1) state.packet.push(entry);
    else state.packet[at] = entry;
  }
  paintPacket();
}

$('pickFiles')?.addEventListener('click', () => $('fileInput')?.click());
$('pickFolder')?.addEventListener('click', () => $('dirInput')?.click());
$('fileInput')?.addEventListener('change', async (event) => { await addFiles(event.target.files); event.target.value = ''; });
$('dirInput')?.addEventListener('change', async (event) => { await addFiles(event.target.files); event.target.value = ''; });
$('clearPacket')?.addEventListener('click', () => {
  state.packet = [];
  state.manifest = null;
  state.manifestName = null;
  state.sealed = null;
  state.verified = null;
  paintPacket();
  note('sealOut', 'Nothing sealed yet.');
  note('verifyOut', 'Nothing verified yet.');
  note('locateOut', 'Nothing located yet.');
  if ($('sealCount')) $('sealCount').textContent = '—';
  if ($('verifyCount')) $('verifyCount').textContent = '—';
  if ($('locateCount')) $('locateCount').textContent = '—';
  $('sealSave')?.setAttribute('disabled', '');
  $('sealCopy')?.setAttribute('disabled', '');
  $('verifySave')?.setAttribute('disabled', '');
});

const drop = $('drop');
drop?.addEventListener('dragover', (event) => { event.preventDefault(); drop.classList.add('hot'); });
drop?.addEventListener('dragleave', () => drop.classList.remove('hot'));
drop?.addEventListener('drop', async (event) => {
  event.preventDefault();
  drop.classList.remove('hot');
  await addFiles(event.dataTransfer?.files ?? []);
});

/* -------------------------------------------------------------------- seal */

async function seal() {
  if (!state.packet.length) {
    note('sealOut', 'no files in the packet yet — there is nothing to seal.');
    return;
  }
  const files = [...state.packet]
    .sort((a, b) => (a.path < b.path ? -1 : 1))
    .map((file) => ({ path: file.path, bytes: file.size, sha256: file.sha }));
  const manifest = {
    format: MANIFEST_FORMAT,
    version: MANIFEST_VERSION,
    tool: 'snapshot',
    created: new Date().toISOString(),
    digest: 'SHA-256 of each file’s bytes, lowercase hex',
    packet: `sha256:${await digestText(canon(files))}`,
    files,
  };
  state.sealed = manifest;
  const text = JSON.stringify(manifest, null, 2);
  // The reference has an identity of its own: one value that both sides can compare through a
  // channel that is not this page. Reading it out is the cheapest form of that, and it needs no
  // account, no server and no trust in whoever sealed the packet.
  const referenceId = String(manifest.packet).replace(/^sha256:/, '');
  const held = referenceFor(referenceId);
  $('sealOut').innerHTML = `<pre class="manifest">${esc(text)}</pre>
      <p class="hint" style="margin-top:12px">Reference <span class="mono" style="font-size:14px">${esc(held)}</span> — read it out, put it in the covering letter, or send it another way. Anyone verifying this packet reports the same value.</p>
      <p class="hint">It is made from <span class="mono">sha256:${esc(referenceId)}</span>, the digest the manifest carries. The short form is for reading aloud; the digest is the evidence, and where the two ever disagree the digest governs.</p>`;
  $('sealSave')?.removeAttribute('disabled');
  $('sealCopy')?.removeAttribute('disabled');
  state.verified = null;
  $('verifySave')?.setAttribute('disabled', '');
  if ($('sealCount')) $('sealCount').textContent = `${files.length} sealed`;
}

$('sealRun')?.addEventListener('click', seal);

$('sealSave')?.addEventListener('click', () => {
  if (!state.sealed) return;
  const url = URL.createObjectURL(new Blob([JSON.stringify(state.sealed, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'snapshot-manifest.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
});

$('sealCopy')?.addEventListener('click', async (event) => {
  if (!state.sealed) return;
  const button = event.currentTarget;
  const label = button.textContent;
  try {
    await navigator.clipboard.writeText(JSON.stringify(state.sealed, null, 2));
    button.textContent = 'copied';
  } catch {
    button.textContent = 'copy refused';
  }
  setTimeout(() => { button.textContent = label; }, 1500);
});

// A pasted manifest arrives scrolled to its last line. Put the reader at the top of it instead.
$('manifestText')?.addEventListener('paste', () => {
  setTimeout(() => { const field = $('manifestText'); if (field) field.scrollTop = 0; }, 0);
});

/* ------------------------------------------------------------------ verify */

async function verify() {
  const typed = $('manifestText')?.value.trim() ?? '';
  let manifest = null;
  let source = '';
  if (typed) {
    try {
      manifest = JSON.parse(typed);
      source = 'the pasted manifest';
    } catch {
      note('verifyOut', 'the pasted manifest is not JSON.');
      return;
    }
  } else if (state.manifest) {
    manifest = state.manifest;
    source = `the manifest in the packet (${state.manifestName})`;
  } else if (state.sealed) {
    manifest = state.sealed;
    source = 'the manifest sealed above in this session';
  } else {
    note('verifyOut', 'no manifest yet — seal a packet, paste a manifest, or drop one into the packet.');
    return;
  }
  if (!manifest || manifest.format !== MANIFEST_FORMAT || !Array.isArray(manifest.files)) {
    note('verifyOut', 'that is not a snapshot manifest.');
    return;
  }
  // A manifest that declares no version is read as version 1, which is what version 1 sealed.
  const declared = Number.isInteger(manifest.version) ? manifest.version : MANIFEST_VERSION;
  if (!state.packet.length) {
    note('verifyOut', 'no files in the packet yet — a manifest can only be checked against files.');
    return;
  }
  if ($('verifyCount')) $('verifyCount').textContent = 'comparing…';

  const have = new Map(state.packet.map((file) => [file.path, file]));
  const wanted = new Map();
  const rows = [];
  for (const entry of manifest.files) {
    const path = String(entry.path ?? '');
    wanted.set(path, entry);
    const file = have.get(path);
    if (!file) {
      rows.push({ path, state: 'missing', detail: 'listed in the manifest, not in the packet' });
    } else if (file.sha === entry.sha256 && file.size === entry.bytes) {
      rows.push({ path, state: 'match', detail: 'byte-identical' });
    } else if (file.sha !== entry.sha256) {
      rows.push({ path, state: 'changed', detail: `${kib(entry.bytes ?? 0)} → ${kib(file.size)}; ${short(entry.sha256 ?? '')} → ${short(file.sha)}` });
    } else {
      rows.push({ path, state: 'changed', detail: `same bytes, different length: ${entry.bytes} → ${file.size}` });
    }
  }
  for (const file of state.packet) {
    if (!wanted.has(file.path)) rows.push({ path: file.path, state: 'extra', detail: 'in the packet, not in the manifest' });
  }

  // The list is hashed as well, so a manifest whose entries were edited after sealing is caught
  // even when every file it now names is present.
  const recomputed = `sha256:${await digestText(canon(manifest.files.map((entry) => ({ path: String(entry.path ?? ''), bytes: entry.bytes, sha256: entry.sha256 }))))}`;
  const listIntact = manifest.packet ? recomputed === manifest.packet : null;

  // Every file in the packet is accounted for on one side or the other. An extra file is a file
  // outside the reference, which means this is not the set that was sealed — the set, not the file,
  // is what a reference describes, so extras count against the verdict the same way a change does.
  const matched = rows.filter((row) => row.state === 'match');
  const changed = rows.filter((row) => row.state === 'changed');
  const missing = rows.filter((row) => row.state === 'missing');
  const extra = rows.filter((row) => row.state === 'extra');
  const off = [...changed, ...missing, ...extra];
  const tag = (kind) => `<span class="tag ${kind === 'match' ? 'ok' : kind === 'extra' ? 'skip' : 'bad'}">${kind}</span>`;
  const table = `<table>
      <thead><tr><th>file</th><th>verdict</th><th>detail</th></tr></thead>
      <tbody>${rows.map((row) => `<tr><td>${esc(row.path)}</td><td>${tag(row.state)}</td><td class="mono">${esc(row.detail)}</td></tr>`).join('')}</tbody>
    </table>`;

  // The value comes from the reference itself, not from this page, so a mismatch with what the
  // verifier was handed means the two sides were never looking at the same thing.
  const referenceId = String(manifest.packet ?? recomputed).replace(/^sha256:/, '');

  // The reference handed to the verifier, if they entered one, is compared before anything else.
  // This is the only part of the examination that reaches past the manifest: a constructed
  // manifest can be internally consistent about material the original never described.
  //
  // Either form is accepted, and the two are not the same width. The digest is compared over all
  // 256 bits; the short form over the 100 bits it carries. Saying which one was compared — in the
  // callout and in the saved record — is what stops the shorter form reading as the stronger claim.
  let held = null;
  try { held = referenceFor(referenceId); } catch { held = null; }
  const givenRaw = $('givenRef')?.value.trim() ?? '';
  const handed = readHandedValue(givenRaw);
  const givenValid = Boolean(handed) && handed.form !== 'invalid';
  const givenMatches = givenValid && handed.hex === referenceId.slice(0, handed.hex.length);
  const givenMismatch = givenValid && !givenMatches;
  const comparedOver = handed?.form === 'reference'
    ? 'the hundred bits the short form carries'
    : 'all sixty-four hexadecimal characters';
  let givenBlock = '';
  if (givenRaw && !givenValid) {
    givenBlock = callout('warn', 'that is not a reference value', `A reference is either the short form printed when the packet was sealed, <span class="mono">${esc(held ?? 'S1-…')}</span> in shape, or the 64 hexadecimal characters after <span class="mono">sha256:</span>. Nothing was compared against what you entered.`);
  } else if (givenValid && givenMatches) {
    givenBlock = callout('ok', 'This is the reference you were handed', handed.form === 'reference'
      ? 'The hundred bits it carries are the first hundred bits of this manifest&rsquo;s digest, so this is the same reference. A hundred bits is not the whole digest, and the digest is what settles the material.'
      : 'It matches the one this manifest carries in full, so what follows is an examination of that reference.');
  } else if (givenMismatch) {
    const yours = handed.form === 'reference' ? handed.text : `sha256:${handed.hex}`;
    const mine = handed.form === 'reference' ? held : `sha256:${referenceId}`;
    givenBlock = callout('bad', 'This is not the reference you were handed', `You were given <span class="mono">${esc(yours)}</span>; this manifest carries <span class="mono">${esc(mine)}</span>, compared over ${comparedOver}. Whatever is consistent below was made consistent with this manifest, not with the reference you hold.`);
  }

  let verdictKind;
  let verdictHead;
  let verdictBody;
  if (!manifest.files.length) {
    verdictKind = 'bad';
    verdictHead = 'the reference names no files';
    verdictBody = `Nothing in the packet is covered by it. ${state.packet.length} file(s) loaded, none of them named by the reference.`;
  } else if (!off.length) {
    verdictKind = 'ok';
    verdictHead = 'This packet is the set the reference describes';
    verdictBody = `${matched.length} file(s) match byte for byte, and nothing in the packet sits outside the reference.`;
  } else {
    verdictKind = 'bad';
    verdictHead = 'This packet is not the set the reference describes';
    const reason = [
      changed.length ? `${changed.length} file(s) changed` : '',
      missing.length ? `${missing.length} file(s) missing` : '',
      extra.length ? `${extra.length} file(s) outside the reference` : '',
    ].filter(Boolean).join(', ');
    verdictBody = `${reason}. ${matched.length} of ${manifest.files.length} file(s) named by the reference match byte for byte.`;
  }
  // A green line above a reference mismatch would be read as reassurance. It is not one.
  if (givenMismatch && verdictKind === 'ok') {
    verdictKind = 'warn';
    verdictHead = 'This packet matches the manifest, and the manifest is not the one you were given';
  }
  const verdict = callout(verdictKind, verdictHead, verdictBody);

  const list = listIntact === null
    ? callout('warn', 'the manifest carries no digest over its own list', 'Each file was still checked, but an edited manifest cannot be told from the original.')
    : listIntact
      ? callout('ok', 'the manifest is intact', `Its own list hashes to ${esc(String(manifest.packet).slice(0, 20))}…, the value it carries.`)
      : callout('bad', 'the manifest itself changed', `Its list hashes to ${esc(recomputed)} but it claims ${esc(String(manifest.packet))}.`);

  // A manifest written by a later version is still checked against the files, because that part of
  // the format does not move. Whatever it records beside them is outside what this page examines,
  // and saying so is better than implying the whole of it was checked.
  const newer = declared > MANIFEST_VERSION
    ? callout('warn', `sealed as manifest version ${declared}`, `The files above were checked against it. What version ${declared} records beyond the files is not examined here.`)
    : '';

  // What the verifier is holding, said in a way that helps someone who distrusts the person who
  // handed them the reference.
  // A green box over a manifest whose own list cannot be checked would be the same reassurance the
  // verdict above refuses to give, so an unverifiable list takes the warning colour with it.
  const identity = `<div class="callout ${listIntact === false ? 'bad' : listIntact === true ? 'ok' : 'warn'}">
      <strong>Reference ${esc(held ?? short(referenceId))}</strong>
      Compare this against the value you were given through some other channel — a letter, a filing, a call. If they differ, this is not the same reference, whatever the files themselves say.
      <div class="mono" style="margin-top:8px;word-break:break-all">sha256:${esc(referenceId)}</div>
      <div style="margin-top:8px">The short form carries the first hundred bits of that digest; the digest is the evidence. Compare whichever one you were handed with the same form printed here.</div>
    </div>`;

  state.verified = {
    produced: new Date().toISOString(),
    by: 'snapshot · check page, run in the verifier\u2019s own browser',
    reference: {
      value: `sha256:${referenceId}`,
      short: held,
      takenFrom: source,
      sealed: manifest.created ?? null,
      manifestFormat: manifest.format,
      manifestVersion: declared,
      handedToVerifier: givenRaw
        ? {
          entered: givenRaw,
          form: handed.form,
          bitsCompared: givenValid ? handed.bits : null,
          matched: givenValid ? givenMatches : null,
        }
        : null,
    },
    algorithm: 'SHA-256, byte for byte',
    counts: {
      compared: rows.length,
      matched: rows.filter((row) => row.state === 'match').length,
      changed: rows.filter((row) => row.state === 'changed').length,
      missing: rows.filter((row) => row.state === 'missing').length,
      extra: rows.filter((row) => row.state === 'extra').length,
      manifestIntact: listIntact,
    },
    files: rows,
    note: 'This is the verifier\u2019s own record of an examination run here. It says nothing about who the verifier is, and it does not depend on the person who sealed the packet.',
  };

  $('verifyOut').innerHTML = givenBlock + verdict + list + newer + identity + table;
  $('verifySave')?.removeAttribute('disabled');
  if ($('verifyCount')) $('verifyCount').textContent = `${rows.length} compared`;
}

$('verifySave')?.addEventListener('click', () => {
  if (!state.verified) return;
  const url = URL.createObjectURL(new Blob([JSON.stringify(state.verified, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'snapshot-verify-result.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
});

$('verifyRun')?.addEventListener('click', verify);

/* ------------------------------------------------------------------ locate */

async function locate() {
  const quote = $('quote')?.value ?? '';
  if (!quote) {
    note('locateOut', 'type the text to find.');
    return;
  }
  if (!state.packet.length) {
    note('locateOut', 'no files in the packet yet — there is nothing to search.');
    return;
  }
  const needle = quote.toLowerCase();
  const hits = [];
  const skipped = [];
  const capped = [];
  let files = 0;

  for (const file of state.packet) {
    let text;
    try {
      // fatal: true, so a file that is not UTF-8 text is named as such instead of being read
      // through replacement characters and searched with false confidence.
      text = new TextDecoder('utf-8', { fatal: true }).decode(file.bytes);
    } catch {
      skipped.push({ path: file.path, why: 'not UTF-8 text' });
      continue;
    }
    files += 1;
    const haystack = text.toLowerCase();
    let at = haystack.indexOf(needle);
    if (at === -1) continue;
    let kept = 0;
    while (at !== -1) {
      // Stop at 40 per file, and only when there is a 41st to leave out. A list that was cut
      // short has to say so: silently showing 40 of 60 reads as though 40 was all there was.
      if (kept === 40) {
        capped.push(file.path);
        break;
      }
      kept += 1;
      const before = text.slice(0, at);
      const line = before.split('\n').length;
      const column = at - before.lastIndexOf('\n');
      const lineStart = before.lastIndexOf('\n') + 1;
      const lineEnd = text.indexOf('\n', at);
      const source = text.slice(lineStart, lineEnd === -1 ? text.length : lineEnd);
      const from = at - lineStart;
      const marked = `${esc(source.slice(0, from))}<mark>${esc(source.slice(from, from + quote.length))}</mark>${esc(source.slice(from + quote.length))}`;
      hits.push({ path: file.path, line, column, marked });
      at = haystack.indexOf(needle, at + needle.length);
    }
  }

  if ($('locateCount')) $('locateCount').textContent = `${hits.length} hit${hits.length === 1 ? '' : 's'}`;

  const found = hits.length
    ? `<table>
        <thead><tr><th>file</th><th>at</th><th>line</th></tr></thead>
        <tbody>${hits.map((hit) => `<tr>
          <td>${esc(hit.path)}</td>
          <td class="mono">line ${hit.line}, column ${hit.column}</td>
          <td class="mono">${hit.marked}</td>
        </tr>`).join('')}</tbody>
      </table>`
    : `<p class="empty">Nothing in the packet contains that text.</p>`;

  const skipnote = skipped.length
    ? callout('warn', `${skipped.length} file(s) were not searched`, skipped.map((file) => `${esc(file.path)} — ${esc(file.why)}`).join('<br>'))
    : '';

  const capnote = capped.length
    ? callout('warn', `${capped.length} file(s) stopped at 40 hits`, `${capped.map((file) => esc(file)).join(', ')} ${capped.length === 1 ? 'holds' : 'hold'} more matches than are listed. The count above is of what is listed, not of everything in the packet.`)
    : '';

  $('locateOut').innerHTML = `<p class="hint" style="margin-top:12px">Searched ${files} of ${state.packet.length} file(s) as text, case-insensitively.</p>` + found + skipnote + capnote;
}

$('locateRun')?.addEventListener('click', locate);
$('quote')?.addEventListener('keydown', (event) => { if (event.key === 'Enter') locate(); });

paintPacket();
