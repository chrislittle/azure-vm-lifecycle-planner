// The report in the zip: one HTML file, made in the browser, that opens in any
// browser and prints to PDF. No scripts and nothing to load: the CSS is in the
// file. The same words as the page (details.js).

import capacity from '../data/capacity.js?v=0.9.10-beta';
import { capacityRestricted } from './planner.js?v=0.9.10-beta';
import * as F from './files.js?v=0.9.10-beta';
import { optionReason, reasonFor } from './reasons.js?v=0.9.10-beta';
import { COMPARE_HINT, cardNotes, linkParts, seriesList, sizeCard, sizeComparison, todo, whatToDo, whyLines } from './details.js?v=0.9.10-beta';
import { MBPS_NOTE, APPLIANCE_KINDS, GOOD_TO_KNOW, GROUPS, NO_CONDITIONS, OTHER_SIZES_FIT, OTHER_STEPS, PATTERNS, PROCESSOR_NOTE, NOT_FOUND, SIZE_USED, STEPS, stageShort, dateWords, capacityWords, conditionsWords, GUIDANCE, PREVIEW_LINK } from './words.js?v=0.9.10-beta';
import { GENERATION_GROUPS, GENERATION_HINT, appliancesByVendor, generationHint, generationShown, workloadFound } from './evidence.js?v=0.9.10-beta';
import version from './version.js?v=0.9.10-beta';

export const REPORT_NAME = 'vm-lifecycle-report.html';

export function reportHtml(p, table, sourceName, now = new Date()) {
    const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const short = (s) => String(s || '').replace(/^Standard_/, '');
    // A text with its named links as links (details.js, linkParts), as on the page.
    const linked = (s) => linkParts(s).map((x) => (typeof x === 'string' ? esc(x) : `<a class="url" href="${esc(x.href)}">${esc(x.text)}</a>`)).join('');

    const target = (m, g) => { if (!m.vm || ['modern', 'gate', 'nopath', 'unchecked'].includes(g)) return ''; const r = F.likelyRow(m); return r ? `${r.series === 'burstable' ? 'Burstable' : r.series}: ${short(r.option.targetSize)}` : ''; };
    const where = (m) => [m.read.resourceGroup, m.read.region].filter((x) => x).join(' · ');
    // The stage and its date on two lines, as on the page (audit, 2026-11-20: "Retired On 30 Sep 2025").
    const stageCell = (m) => { if (!m.stage) return 'Not checked'; const s = stageShort(m.stage, capacityRestricted(m.vm ? m.vm.sourceSize : m.read.size)); return `${esc(s.name)}${s.detail ? `<br><span class="muted">${esc(s.detail)}</span>` : ''}`; };

    const groups = Object.keys(GROUPS);
    const by = (key) => { const c = new Map(); for (const m of p.machines) { const k = key(m) || '(not in the list)'; c.set(k, (c.get(k) || 0) + 1); } return [...c].sort((a, b) => b[1] - a[1]); };
    const count = (g) => p.machines.filter((m) => F.groupOf(m) === g).length;
    // The same order as the page and the about file (audit, 2026-11-20).
    const ORDER = Object.keys(GROUPS);
    const TONE = { modern: 'ok', ready: 'ok', first: 'act', pool: 'pool', gate: 'act', nopath: 'no', unchecked: 'muted' };

    // The generation (evidence.js): 1 or 2 from the list, 2* when this tool found it,
    // Not given, Set by the service. The hint says what 2* and the words mean: it shows under
    // a table only when a VM in it has one of them.
    const gen = new Map(p.machines.map((m) => [m, generationShown(m)]));
    const genHint = (ms) => (generationHint(ms) ? `<p class="muted">${esc(GENERATION_HINT)}</p>` : '');
    // One count for each value, always in the same order; a value with no VM is left out.
    const genCount = () => { const c = new Map(); for (const g of gen.values()) c.set(g.group, (c.get(g.group) || 0) + 1); return GENERATION_GROUPS.filter((k) => c.has(k)).map((k) => [k, c.get(k)]); };
    // In a VM card: the value, and for 2* and "Set by the service" the note that says why.
    // The value 2* has its asterisk already (audit, 2026-11-20: "2* *").
    const genLine = (m) => { const g = gen.get(m); return `<p class="meta">Generation: ${esc(g.value)}${g.note ? ` <span class="muted">${esc(g.note)}</span>` : ''}</p>`; };

    // The workload type and the facts behind it (evidence.js).
    function workloadHtml(m) {
        const w = workloadFound(m);
        return `<h4>Workload type</h4><p><b>${esc(w.lead)}</b> ${esc(w.shown)}</p>`;
    }
    // Section 3 has a card for each VM to act on: a VM on a modern size has none.
    const hasCard = (m) => F.groupOf(m) !== 'modern';
    // A VM name: a link to its card, or plain text when it has no card.
    const nameLink = (m) => (hasCard(m) ? `<a href="#vm-${m.read.row}">${esc(m.read.name)}</a>` : esc(m.read.name));

    // The appliances, by vendor: one list to send to each vendor. The NVA list and a
    // Marketplace plan give a publisher ID, not a company name.
    const appliances = appliancesByVendor(p.machines);
    const vendorCell = (a) => (!a.vendor ? '<span class="muted">The list does not give the vendor.</span>'
        : a.kind === APPLIANCE_KINDS.storage ? esc(a.vendor) : `${esc(a.vendor)} <span class="muted">(publisher ID)</span>`);
    const appliancesHtml = !appliances.length ? '' : `
    <h3 class="label">Appliances by vendor</h3>
    <p class="muted">Send each vendor the list of its VMs. Ask the vendor which sizes they certify.</p>
    <table><thead><tr><th scope="col">Vendor</th><th scope="col">Kind</th><th scope="col">VMs</th><th scope="col">VM names</th></tr></thead><tbody>
    ${appliances.map((a) => `<tr><td>${vendorCell(a)}</td><td>${esc(a.kind)}</td><td>${a.machines.length}</td><td>${a.machines.map((x) => `${nameLink(x.m)}${x.where ? ` <span class="muted">(${esc(x.where)})</span>` : ''}`).join(', ')}</td></tr>`).join('')}
    </tbody></table>`;

    // The current size beside each new size (details.js), with each note in words.
    function compareHtml(c) {
        if (!c) return '';
        return `<div class="scroll"><table class="compare"><caption>${esc(c.caption)}</caption><thead><tr><th scope="col">Fact</th>${c.columns.map((col) => `<th scope="col">${esc(col.label)}<br><span class="mono">${esc(short(col.size))}</span></th>`).join('')}</tr></thead><tbody>${c.rows.map((r) => `<tr><th scope="row">${esc(r.label)}</th>${r.cells.map((cell) => `<td>${esc(cell.text)}${cell.less ? `<br><b class="less">${esc(cell.less)}</b>` : ''}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="muted">${esc(COMPARE_HINT)} ${esc(MBPS_NOTE)}</p>`;
    }

    // A list of notes or steps: the topic in bold, the text, and the series when the note is
    // for some series only. A step can have the link to the Microsoft page that names the
    // preview feature.
    const noteItems = (items, cls, strip) => `<ul class="${cls}">${items.map((x) => `<li><b>${esc(x.topic)}:</b> ${esc(strip ? x.text.replace(/^Check: /, '') : x.text)}${x.series.length ? ` <span class="muted">(${seriesList(x.series)} only)</span>` : ''}${x.link ? ` <a href="${GUIDANCE.tempDiskPreview}">${esc(PREVIEW_LINK)}</a>` : ''}</li>`).join('')}</ul>`;
    const notes = (title, items, cls, strip) => (items.length ? `<h4>${esc(title)}</h4>${noteItems(items, cls, strip)}` : '');

    // "What to do" (details.js, whatToDo; 0.9.6-beta): the ways to move, each in a box with
    // all its steps, as on the page.
    function wayHtml(w) {
        const cond = !w.conditions ? '' : w.steps.length ? `<p class="cond">${esc(conditionsWords(w.steps.length))}</p>${noteItems(w.steps, 'act')}`
            : w.key === 'pool' && w.after.length ? '' : `<p class="cond muted">${esc(NO_CONDITIONS)}</p>`;
        return `<div class="way${w.tag ? ' rec' : ''}">${w.label ? `<p class="way-label">${esc(w.label)}${w.tag ? ` <span class="tag ok">${esc(w.tag)}</span>` : ''}</p>` : ''}<h5>${esc(w.title)}</h5>${w.lines.map((x) => `<p>${esc(x)}</p>`).join('')}${cond}${w.info.length ? `<p class="cond">${esc(GOOD_TO_KNOW)}</p>${noteItems(w.info, 'att')}` : ''}${w.after.map((x) => `<p class="muted">${esc(x)}</p>`).join('')}</div>`;
    }

    // The Microsoft guidance for vendor approval and no supported size, as on the page.
    const guidanceHtml = `<p class="muted">Microsoft guidance: <a href="${GUIDANCE.endOfLife}">End of Life sizes</a>, <a href="${GUIDANCE.retirements}">retirements</a>.</p>`;

    function vmCard(m) {
        const g = F.groupOf(m); const t = whatToDo(m, g);
        const why = whyLines(m, g, table, now);
        let sizesHtml = '';
        if (m.vm && !['gate', 'nopath'].includes(g)) {
            const rows = m.rows.filter((r) => r.series !== 'gen1Route').map((r) => {
                const o = r.option; const name = r.series === 'burstable' ? 'Burstable' : r.series;
                if (!o.supported) return `<tr><th scope="row">${name}</th><td class="muted" colspan="2">${linked(optionReason(r, table, now))}</td></tr>`;
                const ranked = F.rankedFor(m, r, table, now);
                // The lifecycle stage of the series, the size that "What to do" uses, and the
                // ways to move to it (details.js, sizeCard), as on the page.
                const c = sizeCard(m, g, r);
                const how = c.how ? `<br><span class="muted">${esc(c.how)}${c.link ? ` <a href="${GUIDANCE.tempDiskPreview}">${esc(PREVIEW_LINK)}</a>` : ''}</span>` : '';
                // The notes of this size when "What to do" uses another size, as on the page (owner, 2026-11-20).
                const own = cardNotes(m, g, r).map((x) => `<br><span class="muted"><b>${esc(x.topic)}:</b> ${esc(x.text)}</span>`).join('');
                return `<tr${c.used ? ' class="used"' : ''}><th scope="row">${name}</th><td><b>${esc(o.targetSize)}</b>${c.stage ? ` <span class="tag muted">${esc(c.stage)}</span>` : ''}${c.used ? `<br><b class="used-note">${esc(SIZE_USED)}</b>` : ''}${how}${own}</td><td class="muted">${ranked.slice(1).map((x) => `${esc(short(x.size))} (${esc(x.why)})`).join('<br>') || '-'}</td></tr>`;
            }).join('');
            const fits = m.rows.some((r) => sizeCard(m, g, r).used) && m.rows.filter((r) => r.series !== 'gen1Route' && r.option.supported).length > 1 ? `<p class="muted">${esc(OTHER_SIZES_FIT)}</p>` : '';
            sizesHtml = `<h4>${g === 'pool' ? 'Sizes to look for in the service or pool' : 'Sizes'}</h4><table class="sizes"><thead><tr><th scope="col">Series</th><th scope="col">Size</th><th scope="col">Other sizes that fit</th></tr></thead><tbody>${rows}</tbody></table>${fits}`;
            sizesHtml += compareHtml(sizeComparison(m, table));
        }
        const todoHtml = `${t.lead ? `<p class="lead">${esc(t.lead)}</p>` : ''}${t.ways.length ? `<div class="ways${t.ways.length > 1 ? ' two' : ''}">${t.ways.map(wayHtml).join('')}</div>` : ''}${t.more.map((x) => `<p>${esc(x)}</p>`).join('')}`;
        return `<section class="vm">
      <header><h3>${esc(m.read.name)}</h3><span class="tag ${TONE[g]}">${esc(GROUPS[g].short)}</span></header>
      <p class="meta">${esc(short(m.read.size || m.read.sizeAsWritten))} · ${esc(where(m))} · ${esc(PATTERNS[m.pattern || ''].name)}</p>
      ${genLine(m)}
      <h4>What to do</h4><div class="todo">${todoHtml}</div>
      ${why.length ? `<h4>Why</h4>${why.map((w) => `<p>${linked(w)}</p>`).join('')}` : ''}
      ${m.vm && (g === 'gate' || g === 'nopath') ? guidanceHtml : ''}
      ${workloadHtml(m)}
      ${notes(t.ways.length ? OTHER_STEPS : STEPS, t.otherSteps, 'act')}
      ${notes(GOOD_TO_KNOW, t.attention, 'att')}
      ${notes('To check', t.checks, 'chk', true)}
      ${sizesHtml}
      ${m.notes.length ? `<p class="muted">${esc(`Notes about the list: ${m.notes.join(' ')}`)}</p>` : ''}
      ${m.read.resourceId ? `<p class="rid">${esc(m.read.resourceId)}</p>` : ''}
    </section>`;
    }

    const actionTables = ORDER.filter((g) => g !== 'modern' && count(g)).map((g) => {
        const ms = p.machines.filter((m) => F.groupOf(m) === g);
        return `
    <h3 class="grp"><span class="tag ${TONE[g]}">${count(g)}</span> ${esc(GROUPS[g].short)}</h3>
    <p class="muted">${esc(GROUPS[g].long)}</p>
    <table><thead><tr><th scope="col">VM</th><th scope="col">Where</th><th scope="col">Size</th><th scope="col">Generation</th><th scope="col">Lifecycle stage</th><th scope="col">Target</th><th scope="col">What to do</th></tr></thead><tbody>
    ${ms.map((m) => `<tr><td><a href="#vm-${m.read.row}">${esc(m.read.name)}</a></td><td class="muted">${esc(where(m))}</td><td>${esc(short(m.read.size || m.read.sizeAsWritten))}</td><td>${esc(gen.get(m).value)}</td><td>${stageCell(m)}</td><td>${esc(target(m, g))}</td><td>${esc(todo(m, g).main)}</td></tr>`).join('')}
    </tbody></table>${genHint(ms)}`;
    }).join('');

    const modern = p.machines.filter((m) => F.groupOf(m) === 'modern');
    // A VM on a modern size has no card. A fact of the VM itself (Azure Disk Encryption) still
    // shows, as on the page (files.js, stayNotes; audit 2026-11-20).
    const stay = modern.filter((m) => F.stayNotes(m).length);
    const stayHtml = !stay.length ? '' : `<h4>${esc(GOOD_TO_KNOW)}</h4><ul class="att">${stay.flatMap((m) => F.stayNotes(m).map((n) => `<li><b>${esc(m.read.name)}</b>: ${esc(n.topic)}: ${esc(n.text)}</li>`)).join('')}</ul>`;
    return `<!doctype html>
    <html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
    <title>VM Lifecycle Report</title>
    <style>
    :root { --text:#1b1f24; --muted:#5b6573; --line:#dde2e8; --bg:#f6f7f9; --accent:#0b6bcb; --ok:#187a34; --ok-bg:#e6f4ea; --act:#8a5a00; --act-bg:#fff4dc; --no:#b42318; --no-bg:#fdecea; --pool:#4b3aa8; --pool-bg:#ece8fc; }
    * { box-sizing: border-box; }
    body { margin: 0; font: 14px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; color: var(--text); background: #fff; }
    main { max-width: 1000px; margin: 0 auto; padding: 24px 16px 48px; }
    h1 { font-size: 24px; margin: 0 0 4px; } h2 { font-size: 18px; margin: 32px 0 8px; padding-bottom: 4px; border-bottom: 2px solid var(--text); }
    h3 { font-size: 15px; margin: 18px 0 4px; } h4, h3.label { font-size: 11px; text-transform: uppercase; letter-spacing: .04em; color: var(--muted); margin: 12px 0 4px; }
    .muted { color: var(--muted); } p { margin: 0 0 6px; }
    .cover { border-bottom: 1px solid var(--line); padding-bottom: 12px; }
    .facts { display: grid; grid-template-columns: max-content 1fr; gap: 2px 16px; margin: 10px 0 0; font-size: 13px; }
    .tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 8px; margin: 8px 0 16px; }
    .tile { border: 1px solid var(--line); border-radius: 6px; padding: 8px 10px; min-width: 0; } .tile b { display: block; font-size: 22px; } .tile .tag { white-space: normal; display: inline; line-height: 1.6; }
    .tag { display: inline-block; padding: 0 8px; border-radius: 10px; font-size: 12px; font-weight: 600; white-space: nowrap; }
    .tag.ok { background: var(--ok-bg); color: var(--ok); } .tag.act { background: var(--act-bg); color: var(--act); } .tag.no { background: var(--no-bg); color: var(--no); }
    .tag.pool { background: var(--pool-bg); color: var(--pool); } .tag.muted { background: var(--bg); color: var(--muted); }
    .sums { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; margin: 4px 0 8px; }
    th, td { text-align: left; vertical-align: top; padding: 5px 8px; border-bottom: 1px solid var(--line); }
    thead th { background: var(--bg); font-size: 12px; }
    a { color: var(--accent); }
    .vm { border: 1px solid var(--line); border-radius: 8px; padding: 12px 14px; margin: 12px 0; break-inside: avoid; }
    .vm header { display: flex; gap: 10px; align-items: baseline; flex-wrap: wrap; } .vm h3 { margin: 0; }
    .meta { color: var(--muted); font-size: 13px; }
    .todo { background: var(--bg); border-left: 3px solid var(--accent); padding: 6px 10px; margin: 4px 0 8px; }
    .todo .lead { font-weight: 600; }
    .ways { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; margin: 6px 0; } .ways:not(.two) { grid-template-columns: minmax(0, 1fr); }
    .way { background: #fff; border: 1px solid var(--line); border-radius: 6px; padding: 8px 10px; min-width: 0; break-inside: avoid; } .way.rec { border-color: var(--ok); }
    .way h5 { font-size: 14px; margin: 0 0 4px; } .way-label { font-size: 12px; font-weight: 600; color: var(--muted); margin: 0 0 2px; } .way .cond { font-weight: 600; margin: 6px 0 2px; }
    tr.used td, tr.used th { background: var(--bg); } b.used-note { font-size: 12px; color: var(--accent); }
    ul { margin: 0; padding-left: 18px; } li { margin: 2px 0; }
    ul.act li::marker { color: var(--act); } ul.att li::marker { color: var(--accent); } ul.chk li::marker { color: var(--muted); }
    table.sizes th:first-child { width: 80px; }
    table.compare caption { text-align: left; font-size: 12px; font-weight: 600; color: var(--muted); padding: 4px 0; } table.compare tbody th { color: var(--muted); white-space: nowrap; } .scroll { overflow-x: auto; } .mono { font: 12px ui-monospace, Consolas, monospace; } b.less { color: var(--act); font-size: 12px; }
    .rid { font: 11px ui-monospace, Consolas, monospace; color: var(--muted); overflow-wrap: anywhere; margin-top: 8px; }
    @media (max-width: 900px) { .sums { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    @media (max-width: 700px) { .sums { grid-template-columns: 1fr; } }
    @media (max-width: 600px) { .ways { grid-template-columns: 1fr; } }
    @media print { main { max-width: none; padding: 0; } h2 { break-after: avoid; } h3.grp { break-after: avoid; } a { color: inherit; text-decoration: none; } a[href^="http"]::after { content: " (" attr(href) ")"; overflow-wrap: anywhere; } a.url::after { content: none; } @page { margin: 14mm; } }
    </style></head><body><main>
    <div class="cover">
      <h1>VM Lifecycle Report</h1>
      <p class="muted">VM Lifecycle Planner for Azure. A community tool. Not affiliated with or endorsed by Microsoft.</p>
      <div class="facts"><span class="muted">List</span><span>${esc(sourceName)}</span><span class="muted">Made</span><span>${dateWords(now.toISOString().slice(0, 10))}, ${now.toISOString().slice(11, 16)} UTC, in your browser</span><span class="muted">VMs</span><span>${p.machines.length}</span><span class="muted">Tool version</span><span>${esc(version)}</span></div>
    </div>

    <h2>1. Summary</h2>
    <div class="tiles">${ORDER.map((g) => `<div class="tile"><b>${count(g)}</b><span class="tag ${TONE[g]}">${esc(GROUPS[g].short)}</span></div>`).join('')}</div>
    <div class="sums">
      <div><h3 class="label">Workload type</h3><table><thead><tr><th scope="col">Workload type</th><th scope="col">VMs</th></tr></thead><tbody>${by((m) => PATTERNS[m.pattern || ''].name).map(([k, v]) => `<tr><td>${esc(k)}</td><td>${v}</td></tr>`).join('')}</tbody></table></div>
      <div><h3 class="label">Region</h3><table><thead><tr><th scope="col">Region</th><th scope="col">VMs</th></tr></thead><tbody>${by((m) => m.read.region).map(([k, v]) => `<tr><td>${esc(k)}</td><td>${v}</td></tr>`).join('')}</tbody></table></div>
      <div><h3 class="label">Resource group</h3><table><thead><tr><th scope="col">Resource group</th><th scope="col">VMs</th></tr></thead><tbody>${by((m) => m.read.resourceGroup).map(([k, v]) => `<tr><td>${esc(k)}</td><td>${v}</td></tr>`).join('')}</tbody></table></div>
      <div><h3 class="label">Generation</h3><table><thead><tr><th scope="col">Generation</th><th scope="col">VMs</th></tr></thead><tbody>${genCount().map(([k, v]) => `<tr><td>${esc(k)}</td><td>${v}</td></tr>`).join('')}</tbody></table>${genHint(p.machines)}</div>
    </div>

    ${appliancesHtml}

    <h2>2. What to do, by result</h2>
    ${actionTables}
    <h3 class="grp"><span class="tag ok">${modern.length}</span> ${esc(GROUPS.modern.short)}</h3>
    <p class="muted">${modern.map((m) => esc(m.read.name)).join(', ')}</p>
    ${stayHtml}

    <h2>3. Each VM to act on</h2>
    ${p.machines.filter(hasCard).map((m) => vmCard(m).replace('<section class="vm">', `<section class="vm" id="vm-${m.read.row}">`)).join('\n')}
    <p class="muted">${esc(PROCESSOR_NOTE)}</p>

    <h2>4. Notes and sources</h2>
    <ul>
      <li>${esc(NOT_FOUND)}</li>
      <li>This tool does not check if a size is available in your region.</li>
      <li>Capacity growth restrictions: ${esc(capacityWords(capacity, now).join(' '))}</li>
      <li>Lifecycle stages: <a href="${GUIDANCE.lifecycle}">Microsoft lifecycle overview</a>, <a href="${GUIDANCE.endOfLife}">End of Life list</a>, <a href="${GUIDANCE.retirements}">retirements and capacity growth restrictions</a>.</li>
    </ul>
    </main></body></html>
    `;
}
